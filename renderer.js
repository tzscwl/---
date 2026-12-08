// 全局状态
let appData = null;
let currentGroupId = null;
let filteredItems = null;
let searchQuery = '';

// 主题列表（name 由 i18n.t('theme-'+id) 动态提供）
const THEMES = [
  { id: 'snow-light' },
  { id: 'cyan-light' },
  { id: 'blue-light' },
  { id: 'green-light' },
  { id: 'dark' },
  { id: 'midnight-blue' },
  { id: 'sunset' }
];

// DOM 元素
const groupList = document.getElementById('group-list');
const itemsGrid = document.getElementById('items-grid');
const emptyHint = document.getElementById('empty-hint');
const currentGroupName = document.getElementById('current-group-name');
const searchInput = document.getElementById('search-input');
const dockIndicator = document.getElementById('dock-indicator');
const contextMenu = document.getElementById('context-menu');
const groupMenu = document.getElementById('group-menu');
const emptyMenu = document.getElementById('empty-menu');
const renameDialog = document.getElementById('rename-dialog');
const renameInput = document.getElementById('rename-input');
const renameTitle = document.getElementById('rename-title');
const moveDialog = document.getElementById('move-dialog');
const moveGroupList = document.getElementById('move-group-list');

let contextMenuTarget = null;
let groupMenuTarget = null;
let renameCallback = null;

// 初始化
async function init() {
  appData = await window.api.loadData();

  // 先确定语言（全新用户 appData 为空则默认 zh）
  const savedLang = (appData && appData.lang) || 'zh';
  window.i18n.setLang(savedLang);

  if (!appData || !appData.groups || appData.groups.length === 0) {
    appData = getDefaultData();
  }
  
  // 默认选中第一个分组
  if (appData.groups.length > 0) {
    currentGroupId = appData.groups[0].id;
  }
  
  // 应用保存的主题
  applyTheme(appData.theme || 'cyan-light');

  renderGroups();
  renderItems();
  setupEventListeners();

  // 后台补全缺失的图标（不阻塞启动）
  refillMissingIcons();
}

// 遍历所有条目，对 icon 为空的逐个从主进程重新提取（高清 getFileIcon）
async function refillMissingIcons() {
  let needSave = false;

  // ---- 第 0 阶段：修复 targetPath ----
  // 旧版本 parseLnk 没 UTF-8 BOM，中文路径存成乱码 → targetPath 路径失效
  // 不管 lnkPath 还在不在，只要 targetPath 不存在就重 parseLnk 修复
  // 这是最关键的——桌面 .lnk 删了后，软件应该靠 targetPath（真实 exe）打开
  for (const g of appData.groups) {
    for (const item of g.items) {
      const isLnk = item.path && item.path.toLowerCase().endsWith('.lnk');
      if (!isLnk) continue;
      // targetPath 不存在（乱码/路径丢失）→ 重解析 .lnk
      const tgtOk = item.targetPath ? await pathExists(item.targetPath) : false;
      if (!tgtOk) {
        try {
          const fixed = await window.api.parseLnk(item.path);
          if (fixed && fixed !== item.targetPath) {
            item.targetPath = fixed;
            needSave = true;
            console.log('[repair]', item.name, '->', fixed);
          }
        } catch (e) { /* 单个失败不影响 */ }
      }
    }
  }

  // ---- 第 1 阶段：清理完全失效的条目 ----
  // path（.lnk）和 targetPath（真实路径）两个都不存在 → 真没辙，删
  // 注意：path 不存在但 targetPath 好 = 正常场景（用户删了桌面 .lnk）→ 保留！
  for (const g of appData.groups) {
    const validItems = [];
    for (const item of g.items) {
      const pathOk = await pathExists(item.path);
      const tgtOk = item.targetPath ? await pathExists(item.targetPath) : false;
      if (pathOk || tgtOk) {
        validItems.push(item);
      } else {
        needSave = true;
        console.log('[purge]', g.name, item.name);
      }
    }
    g.items = validItems;
  }
  // 不再自动删除空分组——用户可能故意留空分组等以后添加
  // 只有用户手动删除分组才真删

  // ---- 第二阶段：补全缺失的图标 ----
  const iconJobs = [];
  for (const g of appData.groups) {
    for (const item of g.items) {
      if (!item.icon && !item.isDirectory && item.path) {
        iconJobs.push({ item, filePath: item.path });
      }
    }
  }

  for (const { item, filePath } of iconJobs) {
    try {
      const icon = await window.api.refreshIcon(filePath);
      if (icon) {
        item.icon = icon;
        needSave = true;
        const img = document.querySelector(`.item-card[data-item-id="${item.id}"] .item-icon img`);
        if (img) img.src = 'data:image/png;base64,' + icon;
      }
    } catch (e) { /* 单个失败不影响其他 */ }
  }

  if (needSave) {
    await save();
  }
}

// 应用主题
function applyTheme(themeId) {
  document.documentElement.dataset.theme = themeId;
}

// 渲染主题选择器
function renderThemePicker() {
  const picker = document.getElementById('theme-picker');
  if (!picker) return;
  picker.innerHTML = '';
  const current = (appData && appData.theme) || 'cyan-light';
  
  THEMES.forEach(t => {
    const swatch = document.createElement('div');
    swatch.className = 'theme-swatch' + (t.id === current ? ' active' : '');
    swatch.dataset.theme = t.id;
    swatch.title = window.i18n.t('theme-' + t.id);
    
    const top = document.createElement('div');
    top.className = 'swatch-top';
    const bottom = document.createElement('div');
    bottom.className = 'swatch-bottom';
    
    swatch.appendChild(top);
    swatch.appendChild(bottom);
    
    swatch.addEventListener('click', async () => {
      applyTheme(t.id);
      appData.theme = t.id;
      await save();
      renderThemePicker(); // 更新 active 状态
    });
    
    picker.appendChild(swatch);
  });
}

// 默认数据（首次启动，按当前语言生成分组名）
function getDefaultData() {
  return {
    theme: 'cyan-light',
    lang: window.i18n.current,
    shortcut: 'CommandOrControl+Alt+Q',
    shortcutEnabled: true,
    groups: [
      { id: 'g1', name: window.i18n.t('def-group-social'), items: [] },
      { id: 'g2', name: window.i18n.t('def-group-work'), items: [] },
      { id: 'g3', name: window.i18n.t('def-group-system'), items: [] },
      { id: 'g4', name: window.i18n.t('def-group-code'), items: [] },
      { id: 'g5', name: window.i18n.t('def-group-media'), items: [] },
      { id: 'g6', name: window.i18n.t('def-group-files'), items: [] },
      { id: 'g7', name: window.i18n.t('def-group-misc'), items: [] }
    ]
  };
}

// 保存数据
async function save() {
  try {
    const result = await window.api.saveData(appData);
    if (result !== true && result !== undefined) {
      return false;
    }
    return true;
  } catch (e) {
    console.error('[save] 保存失败:', e);
    return false;
  }
}

// 渲染分组列表
function renderGroups() {
  groupList.innerHTML = '';
  
  appData.groups.forEach(group => {
    const li = document.createElement('li');
    li.className = 'group-item' + (group.id === currentGroupId ? ' active' : '');
    li.textContent = group.name;
    li.dataset.groupId = group.id;
    li.draggable = true;
    
    li.addEventListener('click', () => {
      currentGroupId = group.id;
      searchQuery = '';
      searchInput.value = '';
      renderGroups();
      renderItems();
    });
    
    li.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      groupMenuTarget = group.id;
      showGroupMenu(e.clientX, e.clientY);
    });
    
    // 分组拖拽重排序
    li.addEventListener('dragstart', (e) => {
      if (e.target.closest('.group-item')) {
        e.dataTransfer.setData('application/x-group-reorder', group.id);
        e.dataTransfer.effectAllowed = 'move';
        li.classList.add('group-dragging');
      }
    });
    
    li.addEventListener('dragend', () => {
      li.classList.remove('group-dragging');
      groupList.querySelectorAll('.group-drop-before, .group-drop-after').forEach(el => {
        el.classList.remove('group-drop-before', 'group-drop-after');
      });
    });
    
    li.addEventListener('dragover', (e) => {
      if (e.dataTransfer.types.includes('application/x-group-reorder')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const rect = li.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        groupList.querySelectorAll('.group-drop-before, .group-drop-after').forEach(el => {
          el.classList.remove('group-drop-before', 'group-drop-after');
        });
        if (e.clientY < midY) {
          li.classList.add('group-drop-before');
        } else {
          li.classList.add('group-drop-after');
        }
      }
    });
    
    li.addEventListener('drop', async (e) => {
      if (e.dataTransfer.types.includes('application/x-group-reorder')) {
        e.preventDefault();
        e.stopPropagation();
        const draggedId = e.dataTransfer.getData('application/x-group-reorder');
        const targetId = group.id;
        if (draggedId === targetId) return;
        
        const rect = li.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        const insertAfter = e.clientY >= midY;
        
        const draggedIdx = appData.groups.findIndex(g => g.id === draggedId);
        const targetIdx = appData.groups.findIndex(g => g.id === targetId);
        if (draggedIdx === -1 || targetIdx === -1) return;
        
        const [dragged] = appData.groups.splice(draggedIdx, 1);
        let insertIdx = appData.groups.findIndex(g => g.id === targetId);
        if (insertAfter) insertIdx++;
        appData.groups.splice(insertIdx, 0, dragged);
        
        await save();
        renderGroups();
      }
    });
    
    groupList.appendChild(li);
  });
}

// 获取当前分组
function getCurrentGroup() {
  return appData.groups.find(g => g.id === currentGroupId);
}

// 渲染项目图标
function renderItems() {
  const group = getCurrentGroup();
  
  if (!group) {
    currentGroupName.textContent = window.i18n.t('select-group');
    itemsGrid.innerHTML = '';
    emptyHint.style.display = 'flex';
    return;
  }
  
  currentGroupName.textContent = group.name;
  
  let items = group.items;
  
  // 搜索过滤
  if (searchQuery) {
    items = items.filter(item => 
      (item.customName || item.name).toLowerCase().includes(searchQuery.toLowerCase())
    );
  }
  
  itemsGrid.innerHTML = '';
  
  if (items.length === 0) {
    emptyHint.style.display = 'flex';
    return;
  }
  
  emptyHint.style.display = 'none';
  
  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.dataset.itemId = item.id;
    
    // 图标
    const icon = document.createElement('div');
    icon.className = 'item-icon';
    
    if (item.icon) {
      // 有图标数据，显示图片
      const img = document.createElement('img');
      img.src = 'data:image/png;base64,' + item.icon;
      img.onerror = () => {
        // 图片加载失败，显示首字母
        icon.innerHTML = getInitials(item.customName || item.name);
      };
      icon.appendChild(img);
    } else if (item.isDirectory) {
      icon.innerHTML = '📁';
    } else {
      icon.innerHTML = getInitials(item.customName || item.name);
    }
    
    card.appendChild(icon);
    
    // 名称
    const name = document.createElement('div');
    name.className = 'item-name';
    name.textContent = item.customName || item.name;
    card.appendChild(name);
    
    // 单击打开
    card.addEventListener('click', () => {
      openItem(item);
    });
    
    // 右键菜单
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      contextMenuTarget = { groupId: group.id, itemId: item.id };
      showContextMenu(e.clientX, e.clientY);
    });
    
    itemsGrid.appendChild(card);
  });
}

// 获取首字母
function getInitials(name) {
  if (!name) return '?';
  const trimmed = name.trim();
  if (!trimmed) return '?';
  return trimmed.charAt(0).toUpperCase();
}

// 打开项目
// 优先用 targetPath（真实 exe/目录路径，稳定不随桌面变动）
// path 只是原始 .lnk 路径，用户删了桌面 .lnk 后就不存在了
async function openItem(item) {
  const openPath = item.targetPath || item.path;
  await window.api.openItem(openPath, item.path);
}

// 显示右键菜单
function showContextMenu(x, y) {
  groupMenu.style.display = 'none';
  
  contextMenu.style.display = 'block';
  contextMenu.style.left = x + 'px';
  contextMenu.style.top = y + 'px';
}

function showGroupMenu(x, y) {
  contextMenu.style.display = 'none';
  
  groupMenu.style.display = 'block';
  groupMenu.style.left = x + 'px';
  groupMenu.style.top = y + 'px';
}

function closeContextMenus() {
  contextMenu.style.display = 'none';
  groupMenu.style.display = 'none';
  emptyMenu.style.display = 'none';
}

function showEmptyMenu(x, y) {
  closeContextMenus();
  emptyMenu.style.display = 'block';
  emptyMenu.style.left = x + 'px';
  emptyMenu.style.top = y + 'px';
}

// 显示重命名对话框
function showRenameDialog(title, currentName, callback) {
  renameTitle.textContent = title;
  renameInput.value = currentName;
  renameDialog.style.display = 'flex';
  renameInput.focus();
  renameInput.select();
  renameCallback = callback;
}

function hideRenameDialog() {
  renameDialog.style.display = 'none';
  renameCallback = null;
}

// 显示移动分组对话框
function showMoveDialog(groupId, itemId) {
  moveGroupList.innerHTML = '';
  
  appData.groups.forEach(group => {
    if (group.id === groupId) return; // 跳过当前分组
    
    const li = document.createElement('li');
    li.textContent = group.name;
    li.dataset.targetGroupId = group.id;
    
    li.addEventListener('click', async () => {
      // 执行移动
      const sourceGroup = appData.groups.find(g => g.id === groupId);
      const targetGroup = appData.groups.find(g => g.id === group.id);
      
      const itemIndex = sourceGroup.items.findIndex(i => i.id === itemId);
      if (itemIndex !== -1) {
        const [item] = sourceGroup.items.splice(itemIndex, 1);
        targetGroup.items.push(item);
        await save();
        renderItems();
      }
      
      hideMoveDialog();
    });
    
    moveGroupList.appendChild(li);
  });
  
  moveDialog.style.display = 'flex';
}

function hideMoveDialog() {
  moveDialog.style.display = 'none';
}

// 设置事件监听
function setupEventListeners() {
  // 点击菜单外部关闭所有菜单
  document.addEventListener('mousedown', (e) => {
    if (!contextMenu.contains(e.target) && !groupMenu.contains(e.target) && !emptyMenu.contains(e.target)) {
      closeContextMenus();
    }
  });

  // content-area 空白区右键 → 空区域菜单（按名称排序）
  const contentArea = document.getElementById('content-area');
  contentArea.addEventListener('contextmenu', (e) => {
    // 如果点在 item-card 上，让 card 自己的 contextmenu 处理
    if (e.target.closest('.item-card')) return;
    // 如果点在 group-item 上，让分组自己的 contextmenu 处理
    if (e.target.closest('.group-item')) return;
    e.preventDefault();
    showEmptyMenu(e.clientX, e.clientY);
  });
  // Esc 关闭
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeContextMenus();
  });
  
  // 搜索
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.trim();
    renderItems();
  });
  
  // 点击 + 添加分组
  document.getElementById('btn-add-group').addEventListener('click', () => {
    addNewGroup();
  });
  
  // ☰ 菜单按钮 - 切换下拉菜单
  const toolbarMenu = document.getElementById('toolbar-menu');
  document.getElementById('btn-menu').addEventListener('click', (e) => {
    e.stopPropagation();
    toolbarMenu.style.display = toolbarMenu.style.display === 'block' ? 'none' : 'block';
  });

  // 自绘窗口控制按钮
  document.getElementById('win-min').addEventListener('click', () => window.api.winMinimize());
  document.getElementById('win-max').addEventListener('click', () => window.api.winMaximize());
  document.getElementById('win-close').addEventListener('click', () => window.api.winClose());
  
  // 下拉菜单项点击
  toolbarMenu.querySelectorAll('.toolbar-dropdown-item').forEach(item => {
    item.addEventListener('click', async () => {
      const action = item.dataset.action;
      toolbarMenu.style.display = 'none';
      
      switch (action) {
        case 'add-group':
          addNewGroup();
          break;
        case 'settings':
          openSettings();
          break;
        case 'hide-window':
          window.api.hideWindow();
          break;
      }
    });
  });
  
  // 点击空白处关闭下拉菜单
  document.addEventListener('click', () => {
    toolbarMenu.style.display = 'none';
  });
  
  // 取消停靠
  document.getElementById('btn-undock').addEventListener('click', () => {
    window.api.undock();
  });
  
  // 设置界面的关闭按钮（设置面板内部）
  document.getElementById('btn-close-settings').addEventListener('click', closeSettings);

  // 语言切换
  document.getElementById('lang-select').addEventListener('change', async (e) => {
    appData.lang = e.target.value;
    window.i18n.setLang(appData.lang);
    await save();
    renderThemePicker(); // 主题名也要刷新
  });
  
  // 开始菜单导入
  document.getElementById('btn-import-start-menu').addEventListener('click', openImportDialog);
  document.getElementById('btn-import-cancel').addEventListener('click', () => {
    document.getElementById('import-dialog').style.display = 'none';
  });
  document.getElementById('import-select-all').addEventListener('change', (e) => {
    document.querySelectorAll('#import-list input[type=checkbox]').forEach(cb => cb.checked = e.target.checked);
  });
  document.getElementById('btn-import-confirm').addEventListener('click', doImportStartMenu);
  
  // 备份/恢复
  document.getElementById('btn-export-backup').addEventListener('click', exportBackup);
  document.getElementById('btn-import-backup').addEventListener('click', importBackup);
  
  // 中键（鼠标滚轮键）切换显示/隐藏
  window.addEventListener('mousedown', (e) => {
    if (e.button === 1) {
      e.preventDefault();
      window.api.toggleMainWindow();
    }
  });
  
  // 快捷键应用按钮
  document.getElementById('btn-apply-shortcut').addEventListener('click', async () => {
    const enabled = document.getElementById('chk-shortcut-enabled').checked;
    let acc = document.getElementById('shortcut-input').value.trim();
    
    // 允许用户写 Ctrl+Alt+Q 这种，转换为 Electron 识别的格式
    acc = acc.replace(/Ctrl/gi, 'CommandOrControl').replace(/Win/gi, 'Super').replace(/Meta/gi, 'Super');
    
    appData.shortcutEnabled = enabled;
    appData.shortcut = enabled ? acc : null;
    await save();
    
    const result = await window.api.setShortcut(enabled ? acc : null);
    if (result.ok) {
      alert(enabled ? window.i18n.t('shortcut-enabled', { acc }) : window.i18n.t('shortcut-disabled'));
    } else {
      alert(window.i18n.t('shortcut-failed', { acc }));
    }
  });
  document.getElementById('chk-shortcut-enabled').addEventListener('change', async (e) => {
    const enabled = e.target.checked;
    const acc = document.getElementById('shortcut-input').value.trim() || 'CommandOrControl+Alt+Q';
    appData.shortcutEnabled = enabled;
    appData.shortcut = acc;
    await save();
    await window.api.setShortcut(enabled ? acc : null);
  });
  
  // 开机自启动开关
  document.getElementById('chk-auto-launch').addEventListener('change', async (e) => {
    const checked = e.target.checked;
    const result = await window.api.setAutoLaunch(checked);
    if (result && result.ok === false && result.reason === 'temp-path') {
      // Electron portable 运行在临时目录，阻止了自启设置
      e.target.checked = false; // 开关打回去
      alert(window.i18n.t('autostart-temp-warning') + '\n' + result.execPath);
    } else if (result && result.ok === false) {
      e.target.checked = false;
      alert(window.i18n.t('autostart-failed') + (result.message || ''));
    }
    // result.ok === true 就不用动，开关保持当前状态
  });
  
// ======== window 全局菜单 handler（直接 HTML onclick 调用） ========
window.__menuClick = async function(action) {
  closeContextMenus();
  
  if (!contextMenuTarget) return;
  
  const { groupId, itemId } = contextMenuTarget;
  const group = appData.groups.find(g => g.id === groupId);
  const item = group ? group.items.find(i => i.id === itemId) : null;
  
  contextMenuTarget = null;
  if (!group || !item) return;
  
  switch (action) {
    case 'open': openItem(item); break;
    case 'open-folder': await window.api.openInFolder(item.targetPath || item.path); break;
    case 'rename':
      showRenameDialog(window.i18n.t('rename-item-title'), item.customName || item.name, async (newName) => {
        if (newName && newName.trim()) { item.customName = newName.trim(); await save(); renderItems(); }
      });
      break;
    case 'change-icon':
      const r = await window.api.selectIconFile();
      if (r && r.icon) { item.icon = r.icon; await save(); renderItems(); }
      break;
    case 'move': showMoveDialog(groupId, itemId); break;
    case 'delete':
      if (!confirm(window.i18n.t('confirm-delete-item', { name: item.customName || item.name }))) return;
      const idx = group.items.findIndex(i => i.id === itemId);
      if (idx !== -1) {
        group.items.splice(idx, 1);
        await save();
        renderGroups();
        renderItems();
      }
      break;
  }
};

window.__groupMenuClick = async function(action) {
  closeContextMenus();
  
  if (!groupMenuTarget) return;
  
  const group = appData.groups.find(g => g.id === groupMenuTarget);
  if (!group) return;
  
  const savedTarget = groupMenuTarget;
  groupMenuTarget = null;
  
  switch (action) {
    case 'rename':
      showRenameDialog(window.i18n.t('rename-group-title'), group.name, async (newName) => {
        if (newName && newName.trim()) { group.name = newName.trim(); await save(); renderGroups(); }
      });
      break;
    case 'delete':
      if (!confirm(window.i18n.t('confirm-delete-group', { name: group.name }))) return;
      const gi = appData.groups.findIndex(g => g.id === savedTarget);
      if (gi !== -1) {
        appData.groups.splice(gi, 1);
        if (currentGroupId === savedTarget && appData.groups.length > 0) {
          currentGroupId = appData.groups[0].id;
        }
        await save();
        renderGroups();
        renderItems();
      }
      break;
  }
};

// 按名称排序当前分组的图标（自然排序，支持中英文混排）
function sortItemsByName(desc = false) {
  const group = getCurrentGroup();
  if (!group || group.items.length === 0) return;
  group.items.sort((a, b) => {
    const nameA = (a.customName || a.name || '').toLowerCase();
    const nameB = (b.customName || b.name || '').toLowerCase();
    // localeCompare 支持中文按拼音排序、中英文混排自然顺序
    const cmp = nameA.localeCompare(nameB, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' });
    return desc ? -cmp : cmp;
  });
  renderItems();
  save();
}

window.__emptyMenuClick = function(action) {
  closeContextMenus();
  switch (action) {
    case 'sort-name':
      sortItemsByName(false);
      break;
    case 'sort-name-desc':
      sortItemsByName(true);
      break;
  }
};

console.log('✅ 全局菜单函数已挂载');
  
  // （右键菜单绑定已移到脚本底部的 bindContextMenuHandlers IIFE 里）
  
  // 重命名对话框按钮
  document.getElementById('btn-cancel-rename').addEventListener('click', hideRenameDialog);
  document.getElementById('btn-confirm-rename').addEventListener('click', () => {
    if (renameCallback) {
      renameCallback(renameInput.value);
    }
    hideRenameDialog();
  });
  
  // 重命名输入框回车
  renameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('btn-confirm-rename').click();
    } else if (e.key === 'Escape') {
      hideRenameDialog();
    }
  });
  
  // 移动对话框取消
  document.getElementById('btn-cancel-move').addEventListener('click', hideMoveDialog);
  
  // 全局拖拽事件处理
  setupDragAndDrop();
  
  // 停靠状态监听
  window.api.onDockChanged((data) => {
    if (data.docked) {
      dockIndicator.style.display = 'flex';
      document.body.classList.add('docked');
    } else {
      dockIndicator.style.display = 'none';
      document.body.classList.remove('docked', 'docked-left', 'docked-right', 'docked-top', 'docked-bottom');
    }
  });
  
  // 鼠标靠边检测（停靠状态下显示/隐藏）
  setupDockHoverBehavior();
}

// 设置界面
async function openSettings() {
  const dialog = document.getElementById('settings-dialog');
  dialog.style.display = 'flex';
  
  // 渲染主题选择器
  renderThemePicker();
  
  // 设置语言下拉框当前值
  document.getElementById('lang-select').value = appData.lang || 'zh';
  
  // 填充快捷键设置
  document.getElementById('shortcut-input').value = appData.shortcut || 'CommandOrControl+Alt+Q';
  document.getElementById('chk-shortcut-enabled').checked = appData.shortcutEnabled !== false;
  
  // 读取系统真实的开机自启状态（纠正可能的偏差）
  try {
    const isAutoLaunch = await window.api.getAutoLaunch();
    document.getElementById('chk-auto-launch').checked = isAutoLaunch;
  } catch (e) {
    console.error('读取开机自启状态失败:', e);
  }
}

function closeSettings() {
  document.getElementById('settings-dialog').style.display = 'none';
}

// 打开开始菜单导入对话框
let startMenuItems = [];
async function openImportDialog() {
  const status = document.getElementById('import-status');
  const listEl = document.getElementById('import-list');
  listEl.innerHTML = '';
  status.textContent = window.i18n.t('import-scanning');
  document.getElementById('import-dialog').style.display = 'flex';
  document.getElementById('import-select-all').checked = true;
  
  try {
    startMenuItems = await window.api.scanStartMenu();
  } catch (e) {
    status.textContent = window.i18n.t('import-scan-failed', { msg: e.message });
    return;
  }
  
  if (startMenuItems.length === 0) {
    status.textContent = window.i18n.t('import-none-found');
    return;
  }
  
  status.textContent = window.i18n.t('import-found-count', { count: startMenuItems.length });
  
  // 去重：同 path 已有就标记（但还是展示让用户决定）
  const currentGroup = getCurrentGroup();
  const existingPaths = new Set(currentGroup.items.map(it => it.path.toLowerCase()));
  const existingTargets = new Set(currentGroup.items.map(it => (it.targetPath || '').toLowerCase()));
  
  startMenuItems.forEach((item, idx) => {
    const row = document.createElement('label');
    row.style.cssText = 'display:flex; align-items:center; gap:8px; padding:6px 8px; border-radius:4px; cursor:pointer; font-size:13px;';
    row.dataset.idx = idx;
    
    const already = existingPaths.has(item.path.toLowerCase()) || existingTargets.has((item.targetPath || '').toLowerCase());
    if (already) row.style.opacity = '0.45';
    
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !already; // 已有的默认不选
    cb.dataset.idx = idx;
    if (already) cb.disabled = true;
    
    const iconBox = document.createElement('div');
    iconBox.style.cssText = 'width:20px; height:20px; border-radius:4px; flex-shrink:0; background: linear-gradient(135deg, var(--icon-gradient-from), var(--icon-gradient-to)); display:flex; align-items:center; justify-content:center; overflow:hidden;';
    if (item.icon) {
      const img = document.createElement('img');
      img.src = 'data:image/png;base64,' + item.icon;
      img.style.cssText = 'width:100%; height:100%; object-fit:contain;';
      iconBox.appendChild(img);
    }
    
    const textDiv = document.createElement('div');
    textDiv.style.cssText = 'flex:1; min-width:0;';
    textDiv.innerHTML = `<div style="color:var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${item.name}</div>` +
      (already ? `<div style="font-size:11px; color:var(--scrollbar);">${window.i18n.t('import-already-in-group')}</div>` : '');
    
    row.appendChild(cb);
    row.appendChild(iconBox);
    row.appendChild(textDiv);
    listEl.appendChild(row);
  });
}

// 执行导入
async function doImportStartMenu() {
  const checked = document.querySelectorAll('#import-list input[type=checkbox]:checked:not(:disabled)');
  if (checked.length === 0) {
    alert(window.i18n.t('import-none-selected'));
    return;
  }
  
  const group = getCurrentGroup();
  const existingPaths = new Set(group.items.map(it => it.path.toLowerCase()));
  
  let added = 0, skipped = 0;
  checked.forEach(cb => {
    const idx = parseInt(cb.dataset.idx);
    const item = startMenuItems[idx];
    if (existingPaths.has(item.path.toLowerCase())) {
      skipped++;
      return;
    }
    group.items.push(item);
    added++;
  });
  
  await save();
  renderItems();
  
  document.getElementById('import-dialog').style.display = 'none';
  const skippedStr = skipped ? window.i18n.t('import-complete-skipped', { n: skipped }) : '';
  alert(window.i18n.t('import-complete', { added, skipped: skippedStr }));
}

// 导出备份
async function exportBackup() {
  const result = await window.api.exportBackup(appData);
  if (result.ok) {
    alert(window.i18n.t('backup-success', { path: result.path }));
  }
}

// 导入备份
async function importBackup() {
  if (!confirm(window.i18n.t('confirm-overwrite-backup'))) return;
  
  const result = await window.api.importBackup();
  if (!result.ok) return;
  
  appData = result.data;
  
  // 恢复选中分组
  if (appData.groups && appData.groups.length > 0) {
    const stillExists = appData.groups.find(g => g.id === currentGroupId);
    currentGroupId = stillExists ? currentGroupId : appData.groups[0].id;
  }
  
  // 恢复主题
  if (appData.theme) applyTheme(appData.theme);
  
  // 恢复语言
  if (appData.lang) window.i18n.setLang(appData.lang);
  
  await save();
  renderGroups();
  renderItems();
  
  alert(window.i18n.t('backup-import-success'));
}

// 添加新分组
async function addNewGroup() {
  const newId = 'g_' + Date.now();
  const tempName = window.i18n.t('new-group-default');
  
  showRenameDialog(window.i18n.t('add-group-title'), tempName, async (newName) => {
    if (newName && newName.trim()) {
      appData.groups.push({
        id: newId,
        name: newName.trim(),
        items: []
      });
      await save();
      renderGroups();
    }
  });
}

// 设置拖放功能
function setupDragAndDrop() {
  const dropTarget = document.getElementById('content-area');
  const sidebar = document.getElementById('sidebar');
  
  // 允许拖放
  [document.body, dropTarget, sidebar].forEach(el => {
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // 告诉 Windows 这是个可放置文件的目标（否则某些 shell 快捷方式拖不动）
      e.dataTransfer.dropEffect = 'link';
      el.classList.add('drag-active');
    });
    
    el.addEventListener('dragleave', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('drag-active');
    });
    
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('drag-active');
      
      console.log('[DROP] element:', el.id || el.tagName);
      console.log('[DROP] types:', e.dataTransfer ? Array.from(e.dataTransfer.types) : 'null');
      console.log('[DROP] files count:', e.dataTransfer ? e.dataTransfer.files.length : 'null');
      
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleDroppedFiles(e.dataTransfer.files);
      } else if (e.dataTransfer && e.dataTransfer.types.includes('text/uri-list')) {
        // 某些 shell 快捷方式用 text/uri-list 格式传递路径
        const uriList = e.dataTransfer.getData('text/uri-list');
        if (uriList) {
          const paths = uriList.split(/\r?\n/).filter(l => l && !l.startsWith('#'))
            .map(uri => {
              try { return decodeURIComponent(uri.replace(/^file:\/\//, '').replace(/^\//, '')); }
              catch { return null; }
            }).filter(Boolean);
          console.log('[DROP] uri-list paths:', paths);
          if (paths.length > 0) handleDroppedPaths(paths);
        }
      }
    });
  });
  
  // 分组列表作为拖放目标（拖到分组）
  groupList.addEventListener('dragover', (e) => {
    e.preventDefault();
    const groupItem = e.target.closest('.group-item');
    if (groupItem) {
      const groupId = groupItem.dataset.groupId;
      if (groupId !== currentGroupId) {
        // 可以高亮
      }
    }
  });
  
  groupList.addEventListener('drop', (e) => {
    e.preventDefault();
    
    const groupItem = e.target.closest('.group-item');
    if (groupItem && e.dataTransfer && e.dataTransfer.files) {
      const targetGroupId = groupItem.dataset.groupId;
      handleDroppedFilesToGroup(e.dataTransfer.files, targetGroupId);
    }
  });
}

// 直接用路径数组添加（不走 File 对象）
async function handleDroppedPaths(paths) {
  if (!paths || paths.length === 0) return;
  const result = await window.api.handleDroppedFiles(paths);
  if (result && result.length > 0) {
    const group = getCurrentGroup();
    if (group) {
      const existingPaths = new Set(group.items.map(it => it.path.toLowerCase()));
      const newItems = result.filter(item => !existingPaths.has(item.path.toLowerCase()));
      group.items.push(...newItems);
      await save();
      renderItems();
    }
  }
}

// 处理拖入当前分组
async function handleDroppedFiles(fileList) {
  if (fileList.length === 0) return;
  
  const paths = [];
  for (let i = 0; i < fileList.length; i++) {
    const realPath = window.api.getPathForFile(fileList[i]);
    if (realPath) paths.push(realPath);
  }
  
  if (paths.length === 0) {
    alert(window.i18n.t('cant-get-drop-path'));
    return;
  }
  
  const result = await window.api.handleDroppedFiles(paths);
  
  if (result && result.length > 0) {
    const group = getCurrentGroup();
    if (group) {
      // 添加前去重：同 path 不重复添加
      const existingPaths = new Set(group.items.map(it => it.path.toLowerCase()));
      const newItems = result.filter(item => !existingPaths.has(item.path.toLowerCase()));
      group.items.push(...newItems);
      if (newItems.length < result.length) {
        console.log('[drop] skipped', result.length - newItems.length, 'duplicates');
      }
      await save();
      renderItems();
    }
  }
}

// 处理拖到指定分组
async function handleDroppedFilesToGroup(fileList, targetGroupId) {
  const paths = [];
  for (let i = 0; i < fileList.length; i++) {
    const realPath = window.api.getPathForFile(fileList[i]);
    if (realPath) paths.push(realPath);
  }
  
  if (paths.length === 0) return;
  
  const result = await window.api.handleDroppedFiles(paths);
  
  if (result && result.length > 0) {
    const group = appData.groups.find(g => g.id === targetGroupId);
    if (group) {
      group.items.push(...result);
      await save();
      
      if (targetGroupId === currentGroupId) {
        renderItems();
      } else {
        renderGroups();
      }
    }
  }
}

// 停靠悬停行为
function setupDockHoverBehavior() {
  const checkInterval = setInterval(() => {
    // 检测鼠标是否靠近窗口边缘
    // 如果停靠了且鼠标在窗口外靠近边缘，调用 showDock
    // 如果停靠了且鼠标在窗口内，一会儿后隐藏
  }, 500);
  
  // 窗口失去焦点时隐藏
  window.addEventListener('blur', () => {
    // 可以添加隐藏逻辑
  });
}

// 启动应用
init();
