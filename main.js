const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, shell, dialog, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// 固定 app 名称，避免开发/打包时 userData 路径不一致
app.setName('快启宝');

// 全局变量
let mainWindow = null;
let tray = null;
let isDocked = false;
let dockEdge = null; // 'left', 'right', 'top', 'bottom'
let hiddenBounds = null;
let isAnimating = false;
let isDragging = false;
let dockHideTimer = null;
let isHidden = false;
let isStartupPhase = true; // 启动缓冲期，防止刚出来就自动停靠

// 配置文件路径
const configPath = path.join(app.getPath('userData'), 'data.json');
const logPath = path.join(app.getPath('userData'), 'debug.log');

function debugLog(msg) {
  const line = new Date().toISOString() + ' ' + msg + '\n';
  try { fs.appendFileSync(logPath, line, 'utf-8'); } catch (e) {}
  console.log(line.trim());
}

// 默认数据
const defaultData = {
  groups: [
    { id: 'g1', name: '社交', items: [] },
    { id: 'g2', name: '工作', items: [] },
    { id: 'g3', name: '系统', items: [] },
    { id: 'g4', name: '编程', items: [] },
    { id: 'g5', name: '多媒体', items: [] },
    { id: 'g6', name: '文件或文件夹', items: [] },
    { id: 'g7', name: '自编', items: [] }
  ]
};

// 读取配置
function loadData() {
  try {
    if (fs.existsSync(configPath)) {
      const data = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      // 确保有 groups 属性
      if (!data.groups) data.groups = defaultData.groups;
      return data;
    }
  } catch (e) {
    console.error('加载配置失败:', e);
  }
  return JSON.parse(JSON.stringify(defaultData));
}

// 保存配置
function saveData(data) {
  try {
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    // 日志分组数和每个分组的项目数
    if (data.groups) {
      const summary = data.groups.map(g => `${g.name}(${g.items ? g.items.length : 0})`).join(', ');
      debugLog('[saveData] groups: ' + summary);
    }
    fs.writeFileSync(configPath, JSON.stringify(data, null, 2), 'utf-8');
    debugLog('[saveData] saved OK to ' + configPath);
    return true;
  } catch (e) {
    debugLog('[saveData] FAILED: ' + e.message);
    console.error('保存配置失败:', e);
    return false;
  }
}

// 从快捷方式 (.lnk) 解析真实目标路径
function parseLnk(filePath) {
  try {
    const { execSync } = require('child_process');
    const { tmpdir } = require('os');
    
    const scriptDir = path.join(tmpdir(), 'kuaiqibao');
    if (!fs.existsSync(scriptDir)) fs.mkdirSync(scriptDir, { recursive: true });
    
    const scriptPath = path.join(scriptDir, 'parse_lnk.ps1');
    const safePath = filePath.replace(/'/g, "''");
    
    const scriptContent = `$s = New-Object -ComObject WScript.Shell
$l = $s.CreateShortcut('${safePath}')
Write-Output $l.TargetPath
`;
    // 加 UTF-8 BOM，让 Windows PowerShell 5.x 正确识别编码（否则中文路径乱码）
    fs.writeFileSync(scriptPath, '\uFEFF' + scriptContent, 'utf-8');
    
    const result = execSync(`powershell -ExecutionPolicy Bypass -File "${scriptPath}"`, { 
      encoding: 'utf-8', 
      timeout: 5000,
      windowsHide: true
    }).trim();
    
    try { fs.unlinkSync(scriptPath); } catch(e) {}
    
    return result || filePath;
  } catch (e) {
    console.error('解析 .lnk 失败:', e.message);
    return filePath;
  }
}

// 获取文件图标
function getFileIcon(filePath, isDirectory = false) {
  try {
    // Electron nativeImage 可以从 .ico 文件加载
    // 对于 exe，我们需要提取图标
    // 简单方案：使用 Electron 的 app.getFileIcon（仅支持部分类型）
    if (filePath.toLowerCase().endsWith('.ico')) {
      const icon = nativeImage.createFromPath(filePath);
      return icon.isEmpty() ? null : icon;
    }
    return null;
  } catch (e) {
    return null;
  }
}

// 降级方案：用 PowerShell System.Drawing 提取图标（同步，兜底用）
// 加了 UTF-8 BOM 解决中文路径乱码
function extractIconAsBase64PS(filePath) {
  try {
    const { execSync } = require('child_process');
    const { tmpdir } = require('os');
    
    const scriptDir = path.join(tmpdir(), 'kuaiqibao');
    if (!fs.existsSync(scriptDir)) fs.mkdirSync(scriptDir, { recursive: true });
    
    const scriptPath = path.join(scriptDir, 'extract_icon.ps1');
    const safePath = filePath.replace(/'/g, "''");
    
    const scriptContent = `Add-Type -AssemblyName System.Drawing
$p = '${safePath}'
$icon = [System.Drawing.Icon]::ExtractAssociatedIcon($p)
if ($icon) {
    $bmp = $icon.ToBitmap()
    # 缩放到统一 64x64
    $scaled = New-Object System.Drawing.Bitmap(64, 64)
    $g = [System.Drawing.Graphics]::FromImage($scaled)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($bmp, 0, 0, 64, 64)
    $stream = New-Object System.IO.MemoryStream
    $scaled.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $stream.ToArray()
    [Convert]::ToBase64String($bytes)
    $g.Dispose(); $bmp.Dispose(); $scaled.Dispose(); $icon.Dispose(); $stream.Dispose()
}
`;
    // 加 UTF-8 BOM，让 Windows PowerShell 5.x 正确识别编码
    fs.writeFileSync(scriptPath, '\uFEFF' + scriptContent, 'utf-8');
    
    const result = execSync(`powershell -ExecutionPolicy Bypass -File "${scriptPath}"`, { 
      encoding: 'utf-8', 
      timeout: 8000,
      windowsHide: true
    }).trim();
    
    try { fs.unlinkSync(scriptPath); } catch(e) {}
    
    return result || null;
  } catch (e) {
    console.error('[PS icon fallback]', e.message);
    return null;
  }
}

// 多路尝试取最大最清晰的图标，选 PNG bytes 最大那个
// 关键：对 .lnk 先 parseLnk 拿 targetPath（.exe），从 .exe 本体取图 → 没箭头
//       直接对 .lnk 取图会有 Windows 自动叠加的 shortcut overlay 箭头
async function extractIconAsBase64(filePath) {
  const candidates = [];

  function addCandidate(label, icon, pngBuf) {
    if (icon && icon.isEmpty()) return;
    if (!pngBuf || pngBuf.length === 0) return;
    candidates.push({ label, png: pngBuf });
  }

  const ext = filePath.toLowerCase();
  let extractTarget = filePath; // 最终用来提图的路径

  // 对 .lnk：先 parseLnk 找 targetPath，如果是可执行文件就用它（没箭头！）
  if (ext.endsWith('.lnk')) {
    try {
      const tp = parseLnk(filePath);
      if (tp && fs.existsSync(tp)) {
        const tpExt = tp.toLowerCase();
        // 只要 target 是 exe/dll/ico 就用它提图（这些都自带图标且没箭头）
        if (tpExt.endsWith('.exe') || tpExt.endsWith('.dll') || tpExt.endsWith('.ico')) {
          extractTarget = tp;
        }
      }
    } catch (e) { /* parseLnk 失败就退回 lnk 自身 */ }
  }

  // 策略 1：Electron getFileIcon
  try {
    const icon = await app.getFileIcon(extractTarget, { size: 'large' });
    addCandidate(extractTarget === filePath ? 'direct' : 'target-exe', icon, icon ? icon.toPNG() : null);
  } catch (e) { /* ignore */ }

  // 策略 2：PowerShell ExtractAssociatedIcon（对 exe 本体很清晰，对 lnk 会带箭头所以只对 extractTarget 跑）
  const psB64 = extractIconAsBase64PS(extractTarget);
  if (psB64) {
    addCandidate(extractTarget === filePath ? 'ps' : 'ps-target', null, Buffer.from(psB64, 'base64'));
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.png.length - a.png.length);
  return candidates[0].png.toString('base64');
}

// 获取文件/文件夹的显示名称
function getDisplayName(filePath) {
  const base = path.basename(filePath);
  // 去掉扩展名
  const ext = path.extname(base);
  if (ext && ext.length > 0 && ext !== '.') {
    return base.substring(0, base.length - ext.length);
  }
  return base;
}

// 创建主窗口
function createWindow() {
  // 隐藏 Windows 原生菜单栏（File / Edit / View... 那些英文菜单）
  Menu.setApplicationMenu(null);
  
  const { workAreaSize } = screen.getPrimaryDisplay();
  
  // 读取保存的窗口尺寸
  let savedBounds = null;
  try {
    const d = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (d.windowBounds && d.windowBounds.width >= 600 && d.windowBounds.height >= 400) {
      savedBounds = d.windowBounds;
    }
  } catch (e) {}
  
  const isSilentLaunch = process.argv.includes('--open-as-hidden');
  
  mainWindow = new BrowserWindow({
    width: savedBounds ? savedBounds.width : 800,
    height: savedBounds ? savedBounds.height : 500,
    minWidth: 600,
    minHeight: 400,
    frame: false,
    transparent: false,
    resizable: true,
    movable: true,
    thickFrame: true,
    hasShadow: true,
    backgroundColor: '#f5f5f5',
    show: !isSilentLaunch, // 静默启动时不显示
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // 静默启动时显示托盘提示
  if (isSilentLaunch) {
    setTimeout(() => {
      if (tray) {
        tray.displayBalloon({
          title: '快启宝已启动',
          content: '已后台启动，点击托盘图标打开主窗口',
          icon: nativeImage.createEmpty()
        });
      }
    }, 1500);
  }

  // 启用原生文件拖放（让用户可以从资源管理器拖入文件）
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  mainWindow.loadFile('index.html');
  
  // 取消自动停靠
  isDocked = false;
  dockEdge = null;
  
  // 监听窗口移动，检测是否靠近屏幕边缘
  mainWindow.on('moved', () => {
    if (!isDragging) {
      checkDockPosition();
    }
    scheduleSaveBounds();
  });
  mainWindow.on('resized', () => {
    checkDockPosition();
    scheduleSaveBounds();
  });

  // 防抖保存窗口尺寸（resize 过程中不频繁写磁盘）
  let boundsSaveTimer = null;
  function scheduleSaveBounds() {
    if (boundsSaveTimer) clearTimeout(boundsSaveTimer);
    boundsSaveTimer = setTimeout(() => {
      if (!mainWindow) return;
      try {
        const bounds = mainWindow.getBounds();
        const d = loadData();
        d.windowBounds = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
        saveData(d);
      } catch (e) {}
    }, 500);
  }
  
  // 点击关闭按钮时最小化到托盘
  mainWindow.on('close', (e) => {
    // 如果不是真正退出（例如通过 app.quit()），则隐藏到托盘
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
  
  // 启动 2 秒后退出缓冲期，才允许自动停靠
  setTimeout(() => {
    isStartupPhase = false;
    checkDockPosition(); // 缓冲期结束后检查一次
  }, 2000);
  
  // 监听窗口拖动（通过渲染进程发送）
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('init-dock-info', { docked: false });
  });
}

// 检查是否应该停靠到边缘
function checkDockPosition() {
  if (!mainWindow || isAnimating) return;
  if (isStartupPhase) return; // 启动缓冲期内不自动停靠
  
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const workArea = display.workArea;
  
  const threshold = 3; // 距离边缘的阈值（调小，防误触发）
  
  // 检查各个边缘
  if (bounds.x <= workArea.x + threshold) {
    dockToEdge('left', workArea);
  } else if (bounds.x + bounds.width >= workArea.x + workArea.width - threshold) {
    dockToEdge('right', workArea);
  } else if (bounds.y <= workArea.y + threshold) {
    dockToEdge('top', workArea);
  } else if (bounds.y + bounds.height >= workArea.y + workArea.height - threshold) {
    dockToEdge('bottom', workArea);
  } else {
    // 远离边缘，取消停靠
    if (isDocked) {
      undock();
    }
  }
}

// 停靠到指定边缘
function dockToEdge(edge, workArea) {
  if (isDocked && dockEdge === edge) return;
  
  const bounds = mainWindow.getBounds();
  
  // 对齐到边缘
  let newBounds = { ...bounds };
  switch (edge) {
    case 'left':
      newBounds.x = workArea.x;
      break;
    case 'right':
      newBounds.x = workArea.x + workArea.width - bounds.width;
      break;
    case 'top':
      newBounds.y = workArea.y;
      break;
    case 'bottom':
      newBounds.y = workArea.y + workArea.height - bounds.height;
      break;
  }
  
  mainWindow.setBounds(newBounds);
  hiddenBounds = { ...newBounds };
  
  dockEdge = edge;
  isDocked = true;
  isHidden = false;
  
  // 发送停靠状态到渲染进程
  if (mainWindow) {
    mainWindow.webContents.send('dock-changed', { edge, docked: true });
  }
  
  // 启动自动隐藏检测
  startAutoHideCheck();
}

// 取消停靠
function undock() {
  stopAutoHideCheck();
  
  // 如果当前是隐藏状态，先显示
  if (isHidden && hiddenBounds) {
    mainWindow.setBounds(hiddenBounds);
  }
  
  isDocked = false;
  dockEdge = null;
  isHidden = false;
  hiddenBounds = null;
  
  if (mainWindow) {
    mainWindow.webContents.send('dock-changed', { edge: null, docked: false });
  }
}

// 启动自动隐藏检测
let autoHideInterval = null;
function startAutoHideCheck() {
  stopAutoHideCheck();
  
  // 每 300ms 检查一次
  autoHideInterval = setInterval(() => {
    if (!isDocked || !mainWindow) return;
    
    const cursorPos = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    
    // 鼠标是否在窗口内
    const cursorInWindow = cursorPos.x >= bounds.x && 
                           cursorPos.x <= bounds.x + bounds.width &&
                           cursorPos.y >= bounds.y && 
                           cursorPos.y <= bounds.y + bounds.height;
    
    // 鼠标是否靠近停靠边缘（用于隐藏状态下的唤醒检测）
    const display = screen.getPrimaryDisplay();
    const workArea = display.workArea;
    const edgeProximity = 15; // 边缘附近的判定距离
    
    let cursorNearEdge = false;
    switch (dockEdge) {
      case 'left':
        cursorNearEdge = cursorPos.x <= workArea.x + edgeProximity;
        break;
      case 'right':
        cursorNearEdge = cursorPos.x >= workArea.x + workArea.width - edgeProximity;
        break;
      case 'top':
        cursorNearEdge = cursorPos.y <= workArea.y + edgeProximity;
        break;
      case 'bottom':
        cursorNearEdge = cursorPos.y >= workArea.y + workArea.height - edgeProximity;
        break;
    }
    
    if (isHidden) {
      // 当前隐藏中：如果鼠标靠近边缘，显示窗口
      if (cursorNearEdge) {
        showDockedWindow();
      }
    } else {
      // 当前显示中：如果鼠标不在窗口内且不靠近边缘，开始倒计时隐藏
      if (!cursorInWindow && !cursorNearEdge) {
        if (!dockHideTimer) {
          dockHideTimer = setTimeout(() => {
            hideDockedWindow();
          }, 800); // 800ms 后隐藏
        }
      } else {
        // 鼠标在窗口内或靠近边缘，取消隐藏定时器
        if (dockHideTimer) {
          clearTimeout(dockHideTimer);
          dockHideTimer = null;
        }
      }
    }
  }, 300);
}

function stopAutoHideCheck() {
  if (autoHideInterval) {
    clearInterval(autoHideInterval);
    autoHideInterval = null;
  }
  if (dockHideTimer) {
    clearTimeout(dockHideTimer);
    dockHideTimer = null;
  }
}

// 显示停靠窗口
function showDockedWindow() {
  if (!isDocked || !hiddenBounds || isAnimating) return;
  
  isAnimating = true;
  isHidden = false;
  mainWindow.setBounds(hiddenBounds);
  
  setTimeout(() => { isAnimating = false; }, 150);
}

// 隐藏停靠窗口
function hideDockedWindow() {
  if (!isDocked || !hiddenBounds || isAnimating) return;
  
  isAnimating = true;
  isHidden = true;
  const peekSize = 6; // 停靠时露出的边缘大小（仅露一小条）
  
  switch (dockEdge) {
    case 'left':
      mainWindow.setBounds({ 
        x: hiddenBounds.x - hiddenBounds.width + peekSize, 
        y: hiddenBounds.y, 
        width: hiddenBounds.width, 
        height: hiddenBounds.height 
      });
      break;
    case 'right':
      mainWindow.setBounds({ 
        x: hiddenBounds.x + hiddenBounds.width - peekSize, 
        y: hiddenBounds.y, 
        width: hiddenBounds.width, 
        height: hiddenBounds.height 
      });
      break;
    case 'top':
      mainWindow.setBounds({ 
        x: hiddenBounds.x, 
        y: hiddenBounds.y - hiddenBounds.height + peekSize, 
        width: hiddenBounds.width, 
        height: hiddenBounds.height 
      });
      break;
    case 'bottom':
      mainWindow.setBounds({ 
        x: hiddenBounds.x, 
        y: hiddenBounds.y + hiddenBounds.height - peekSize, 
        width: hiddenBounds.width, 
        height: hiddenBounds.height 
      });
      break;
  }
  
  setTimeout(() => { isAnimating = false; }, 150);
}

// 托盘图标
function createTray() {
  try {
    const iconPath = path.join(__dirname, 'assets', 'tray.png');
    let icon;
    
    if (fs.existsSync(iconPath)) {
      icon = nativeImage.createFromPath(iconPath);
      console.log('[tray] loaded icon from:', iconPath, 'size:', icon.getSize());
    } else {
      console.warn('[tray] icon file not found at', iconPath);
      // 用内置的 32x32 base64 PNG（青色实心圆，非空）
      const b64 = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAJklEQVRYR+3XMQ6AIAwFwQq3P/v11M/wh+D4wQ9YfGQAAAAAElFTkSuQmCC';
      icon = nativeImage.createFromBuffer(Buffer.from(b64, 'base64'));
    }
    
    if (!icon || icon.isEmpty()) {
      console.error('[tray] icon is empty, cannot create tray');
      return;
    }
    
    tray = new Tray(icon);
    console.log('[tray] tray created OK');
    
    tray.setToolTip('快启宝');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '显示主窗口', click: () => { if(mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
      { type: 'separator' },
      { label: '退出', click: () => { app.isQuitting = true; app.quit(); } }
    ]));
    
    tray.on('click', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible()) mainWindow.hide();
      else { mainWindow.show(); mainWindow.focus(); }
    });
  } catch (e) {
    console.error('[tray] FAILED:', e.message);
  }
}

// IPC 处理
ipcMain.handle('load-data', () => loadData());
ipcMain.handle('save-data', (event, data) => saveData(data));
ipcMain.handle('debug-log', (event, msg) => { debugLog('[renderer] ' + msg); return true; });

// 打开文件/文件夹
// 第一个参数 targetPath 是真实目标路径（稳定），第二个参数 lnkPath 是原始 .lnk
// 策略：targetPath 存在就直接用；否则用 lnkPath 让 Windows 解析；两个都坏就打不开
ipcMain.handle('open-item', async (event, targetPath, lnkPath) => {
  try {
    let openPath = null;

    // 1) targetPath 存在 → 直接用（这是用户想要的正常路径）
    if (targetPath && fs.existsSync(targetPath)) {
      openPath = targetPath;
    }
    // 2) lnkPath 存在 → 让 Windows 解析 .lnk
    else if (lnkPath && fs.existsSync(lnkPath)) {
      openPath = lnkPath;
    }
    // 3) 两个都不存在 → 打不开

    if (!openPath) return false;
    shell.openPath(openPath);
    return true;
  } catch (e) {
    console.error('打开失败:', e);
    return false;
  }
});

// 打开文件所在位置
ipcMain.handle('open-in-folder', (event, itemPath) => {
  try {
    let targetPath = itemPath;
    if (itemPath.toLowerCase().endsWith('.lnk')) {
      targetPath = parseLnk(itemPath);
    }
    shell.showItemInFolder(targetPath);
    return true;
  } catch (e) {
    return false;
  }
});

// 处理拖入的文件
ipcMain.handle('handle-dropped-files', async (event, filePaths) => {
  const results = [];
  
  for (const filePath of filePaths) {
    try {
      const stat = fs.statSync(filePath);
      let iconData = null;
      let targetPath = filePath;
      let isDirectory = stat.isDirectory();
      
      // 如果是 .lnk，解析目标
      if (filePath.toLowerCase().endsWith('.lnk')) {
        targetPath = parseLnk(filePath);
        try {
          const targetStat = fs.statSync(targetPath);
          isDirectory = targetStat.isDirectory();
        } catch (e) {
          // 目标可能不存在
        }
      }
      
      // 尝试提取图标：getFileIcon 对 .lnk 会自动读 IconLocation，所以直接传原始路径
      if (!isDirectory && fs.existsSync(filePath)) {
        iconData = await extractIconAsBase64(filePath);
      }
      
      // 获取显示名称
      const displayName = getDisplayName(filePath);
      
      results.push({
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: displayName,
        path: filePath,
        targetPath: targetPath,
        icon: iconData,
        isDirectory: isDirectory,
        customName: null // 自定义名称
      });
    } catch (e) {
      console.error('处理文件失败:', filePath, e);
    }
  }
  
  return results;
});

// 扫描 Windows 开始菜单，返回所有有效 .lnk
ipcMain.handle('scan-start-menu', async () => {
  const { execSync } = require('child_process');
  const results = [];
  
  // 开始菜单路径（公共 + 当前用户）
  const startMenuPaths = [
    path.join(process.env['ProgramData'] || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(process.env['APPDATA'] || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  ].filter(p => fs.existsSync(p));
  
  for (const startMenuPath of startMenuPaths) {
    try {
      // 递归找所有 .lnk
      const findScript = `Get-ChildItem -Path '${startMenuPath}' -Filter *.lnk -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }`;
      const output = execSync(`powershell -ExecutionPolicy Bypass -Command "${findScript}"`, {
        encoding: 'utf-8', timeout: 15000, windowsHide: true
      }).trim();
      
      if (!output) continue;
      
      const lnkFiles = output.split(/\r?\n/).filter(Boolean);
      
      for (const lnkPath of lnkFiles) {
        try {
          // 跳过一些无用的系统快捷方式
          const name = path.basename(lnkPath, '.lnk');
          const blacklist = ['Internet Explorer', 'Windows Media Player', '桌面', '计算机', '控制面板', '运行', '设备和打印机', '默认程序', '入门', '家庭组'];
          if (blacklist.includes(name)) continue;
          
          let targetPath = parseLnk(lnkPath);
          let isDirectory = false;
          
          // 目标必须存在
          try {
            const stat = fs.statSync(targetPath);
            isDirectory = stat.isDirectory();
          } catch (e) {
            continue; // 目标不存在，跳过
          }
          
          // 跳过非 exe 的 .lnk（如 .url / .bat 等系统项）
          if (!targetPath.toLowerCase().endsWith('.exe') && !isDirectory) continue;
          
          // 提取图标：直接传 lnkPath，getFileIcon 自动解析 IconLocation
          let iconData = null;
          if (!isDirectory && fs.existsSync(lnkPath)) {
            iconData = await extractIconAsBase64(lnkPath);
          }
          
          // 获取显示名（去掉版本号等后缀）
          let displayName = name.replace(/\s*\d+(\.\d+)*\s*$/g, '').replace(/\s*-\s*.*$/, '').trim();
          if (!displayName) displayName = name;
          
          results.push({
            id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            name: displayName,
            path: lnkPath,
            targetPath: targetPath,
            icon: iconData,
            isDirectory: isDirectory,
            customName: null
          });
        } catch (e) {
          // 单个失败不中断
        }
      }
    } catch (e) {
      console.error('扫描开始菜单失败:', startMenuPath, e.message);
    }
  }
  
  // 按名称排序
  results.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  
  return results;
});

// 取消停靠（手动）
ipcMain.handle('undock', () => undock());

// 显示停靠窗口
ipcMain.handle('show-dock', () => showDockedWindow());

// 隐藏停靠窗口
ipcMain.handle('hide-dock', () => hideDockedWindow());

// 开机自启动 —— 直接读写注册表（避开 Electron portable 路径匹配坑 + cmd.exe 壳命令行解析坑 + PowerShell 执行策略坑）
const REG_RUN_KEY = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const REG_APP_NAME = '快启宝';
// -ExecutionPolicy Bypass 是关键！便携版 exe 没管理员权限，powershell -File 会被系统执行策略拦住
// 加了 Bypass 之后完全绕过，和 powershell -Command 的行为一致，但不经过 cmd.exe 壳
const PS_PREFIX = 'powershell -NoProfile -ExecutionPolicy Bypass -File';

// 检测当前 exe 是否运行在临时目录
// Electron portable exe 运行时会自解压到 %TEMP% 的随机目录，重启后该目录会被系统清理
// 此时写入注册表指向临时路径，下次开机自启必定失败
function isTempPath(exePath) {
  const { tmpdir } = require('os');
  const tempDir = tmpdir().toLowerCase().replace(/\\/g, '/');
  const normalized = exePath.toLowerCase().replace(/\\/g, '/');
  const isInTemp = normalized.startsWith(tempDir);
  debugLog(`[autoLaunch] path check: exe="${exePath}", tempDir="${tmpdir()}", inTemp=${isInTemp}`);
  return isInTemp;
}

// 生成临时 ps1 脚本路径（加 BOM，让 PowerShell 5.x 正确识别中文 + 保留反斜杠）
function writeRegScript(content, fileName) {
  const { tmpdir } = require('os');
  const scriptDir = path.join(tmpdir(), 'kuaiqibao');
  if (!fs.existsSync(scriptDir)) fs.mkdirSync(scriptDir, { recursive: true });
  const scriptPath = path.join(scriptDir, fileName);
  // ⚠️ 关键：\uFEFF UTF-8 BOM 前缀 + 直接写单反斜杠，不做任何转义！
  fs.writeFileSync(scriptPath, '\uFEFF' + content, 'utf-8');
  return scriptPath;
}

function buildRunCommand() {
  // process.execPath 在 Windows 上已经是完整路径（单反斜杠），直接用即可
  const rawPath = process.execPath;
  const needsQuote = rawPath.includes(' ');
  const path = needsQuote ? `"${rawPath}"` : rawPath;
  return `${path} --open-as-hidden`;
}

ipcMain.handle('get-auto-launch', async () => {
  try {
    const { execSync } = require('child_process');
    const script = writeRegScript(
      `Get-ItemProperty '${REG_RUN_KEY}' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty '${REG_APP_NAME}' -ErrorAction SilentlyContinue`,
      'reg_get_autolaunch.ps1'
    );
    const out = execSync(`${PS_PREFIX} "${script}"`, { encoding: 'utf-8', timeout: 5000 }).trim();
    const result = out.length > 0;
    debugLog(`[autoLaunch] get: out="${out}", result=${result}`);
    return result;
  } catch (e) {
    debugLog(`[autoLaunch] get ERROR: ${e.message}`);
    return false;
  }
});

ipcMain.handle('set-auto-launch', async (event, enable) => {
  try {
    const { execSync } = require('child_process');
    debugLog(`[autoLaunch] set called with enable=${enable}, execPath="${process.execPath}"`);

    if (enable) {
      // ⚠️ 临时目录保护：Electron portable exe 运行时会解压到 %TEMP%，重启后路径失效
      if (isTempPath(process.execPath)) {
        debugLog('[autoLaunch] BLOCKED: running from temp directory, refuse to write registry');
        return { ok: false, reason: 'temp-path', execPath: process.execPath };
      }

      const cmdLine = buildRunCommand();
      debugLog(`[autoLaunch] cmdLine="${cmdLine}"`);

      const script = writeRegScript(
        `Set-ItemProperty -Path '${REG_RUN_KEY}' -Name '${REG_APP_NAME}' -Value '${cmdLine}' -ErrorAction Stop`,
        'reg_set_autolaunch.ps1'
      );
      debugLog(`[autoLaunch] script="${script}"`);
      execSync(`${PS_PREFIX} "${script}"`, { encoding: 'utf-8', timeout: 5000, windowsHide: true });

      const getScript = writeRegScript(
        `Get-ItemProperty '${REG_RUN_KEY}' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty '${REG_APP_NAME}' -ErrorAction SilentlyContinue`,
        'reg_get_autolaunch.ps1'
      );
      const verify = execSync(`${PS_PREFIX} "${getScript}"`, { encoding: 'utf-8', timeout: 5000 }).trim();
      debugLog(`[autoLaunch] enabled OK. Run value = "${verify}"`);
      return { ok: true };
    } else {
      const script = writeRegScript(
        `Remove-ItemProperty -Path '${REG_RUN_KEY}' -Name '${REG_APP_NAME}' -ErrorAction SilentlyContinue`,
        'reg_del_autolaunch.ps1'
      );
      execSync(`${PS_PREFIX} "${script}"`, { encoding: 'utf-8', timeout: 5000, windowsHide: true });
      debugLog('[autoLaunch] disabled OK');
      return { ok: true };
    }
  } catch (e) {
    debugLog(`[autoLaunch] set ERROR: ${e.message}`);
    return { ok: false, reason: 'unknown-error', message: e.message };
  }
});

// 显示主窗口
ipcMain.handle('show-main-window', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
  return true;
});

// 路径检查
ipcMain.handle('path-exists', async (event, filePath) => {
  try { return filePath && fs.existsSync(filePath); } catch(e) { return false; }
});

// 让 renderer 能重新 parseLnk（修复旧的乱码 targetPath）
ipcMain.handle('parse-lnk', async (event, lnkPath) => {
  try {
    if (!lnkPath || !lnkPath.toLowerCase().endsWith('.lnk')) return lnkPath || null;
    return parseLnk(lnkPath);
  } catch(e) { return null; }
});

// 隐藏到托盘
ipcMain.handle('hide-window', () => {
  if (mainWindow) {
    mainWindow.hide();
  }
  return true;
});

// 重新提取单个文件图标（renderer 启动时补全缺失 icon 用）
ipcMain.handle('refresh-icon', async (event, filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return await extractIconAsBase64(filePath);
  } catch (e) {
    return null;
  }
});

// 选择图标文件
ipcMain.handle('select-icon-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择图标文件',
    properties: ['openFile'],
    filters: [
      { name: '图标文件', extensions: ['ico', 'png'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    const filePath = result.filePaths[0];
    
    // 读取图标文件为 base64
    if (filePath.toLowerCase().endsWith('.ico') || filePath.toLowerCase().endsWith('.exe') || filePath.toLowerCase().endsWith('.lnk')) {
      const iconData = await extractIconAsBase64(filePath);
      return { path: filePath, icon: iconData, mime: 'image/x-icon' };
    } else if (filePath.toLowerCase().endsWith('.png')) {
      const data = fs.readFileSync(filePath);
      return { path: filePath, icon: data.toString('base64'), mime: 'image/png' };
    }
    return { path: filePath, icon: null };
  }
  return null;
});

// 导出备份
ipcMain.handle('export-backup', async (event, data) => {
  const defaultName = `快启宝备份_${new Date().toISOString().slice(0,10)}.json`;
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '导出备份',
    defaultPath: defaultName,
    filters: [
      { name: '快启宝备份', extensions: ['json'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });
  
  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { ok: true, path: result.filePath };
  }
  return { ok: false };
});

// 导入备份
ipcMain.handle('import-backup', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择备份文件',
    properties: ['openFile'],
    filters: [
      { name: '快启宝备份', extensions: ['json'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    try {
      const content = fs.readFileSync(result.filePaths[0], 'utf-8');
      const data = JSON.parse(content);
      // 简单校验
      if (!data.groups || !Array.isArray(data.groups)) {
        dialog.showMessageBoxSync({ type: 'error', title: '导入失败', message: '备份文件格式不正确' });
        return { ok: false };
      }
      return { ok: true, data: data };
    } catch (e) {
      dialog.showMessageBoxSync({ type: 'error', title: '导入失败', message: '无法读取文件：' + e.message });
      return { ok: false };
    }
  }
  return { ok: false };
});

// ========== 全局显示/隐藏 ==========
// 切主窗口显示/隐藏（停靠模式下切换进出）
function toggleMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    mainWindow.hide();
  } else {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
}

// 注册/注销全局快捷键（默认 Ctrl+Alt+Q）
let registeredAccelerator = null;
function registerGlobalShortcut(accelerator) {
  // 先清掉旧的
  if (registeredAccelerator) {
    try { globalShortcut.unregister(registeredAccelerator); } catch (e) {}
    registeredAccelerator = null;
  }
  if (!accelerator) return false;
  
  try {
    const ok = globalShortcut.register(accelerator, toggleMainWindow);
    if (ok) {
      registeredAccelerator = accelerator;
      console.log('[shortcut] registered:', accelerator);
    } else {
      console.warn('[shortcut] failed to register:', accelerator, '(可能被占用)');
    }
    return ok;
  } catch (e) {
    console.error('[shortcut] register error:', e.message);
    return false;
  }
}

// ========== 单实例锁 ==========
// 防止用户多次启动导致多进程数据不一致
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // 已经有实例在跑了，先弹提示再退出
  app.whenReady().then(() => {
    dialog.showMessageBoxSync({
      type: 'warning',
      title: '快启宝',
      message: '快启宝已经在运行了！',
      detail: '不能同时打开多个实例，否则数据会不同步。\n已自动激活已有窗口。',
      buttons: ['我知道了'],
      defaultId: 0,
      noLink: true
    });
    app.quit();
  });
} else {
  // 第二个实例启动时，激活已有窗口
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      // 弹个小提示告诉用户
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: '快启宝',
        message: '已有实例在运行',
        detail: '这是正在运行的快启宝窗口，已为你激活。',
        buttons: ['确定'],
        noLink: true
      });
    }
  });

  // 应用启动
  app.whenReady().then(() => {
  createWindow();
  createTray();
  
  // 启动时读取保存的快捷键设置并注册
  try {
    const savedData = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    const acc = savedData.shortcutEnabled !== false ? (savedData.shortcut || 'CommandOrControl+Alt+Q') : null;
    registerGlobalShortcut(acc);
  } catch (e) {
    // 没数据或解析失败，用默认值
    registerGlobalShortcut('CommandOrControl+Alt+Q');
  }
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
} // 单实例锁 else 块结束

// app.quit() 前标记 isQuitting，避免 close 事件拦截真正的退出
// 请求注册/注销快捷键
// 窗口控制（自绘标题栏用）
ipcMain.handle('win-minimize', () => { if (mainWindow) mainWindow.minimize(); });
ipcMain.handle('win-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize();
});
ipcMain.handle('win-close', () => { if (mainWindow) mainWindow.close(); });

ipcMain.handle('set-shortcut', async (event, accelerator) => {
  // accelerator 为空就是注销
  const ok = registerGlobalShortcut(accelerator);
  return { ok, current: registeredAccelerator };
});

// 中键切换（渲染进程从 mainWindow.webContents 里监听后发过来）
ipcMain.handle('toggle-main-window', () => {
  toggleMainWindow();
});

app.on('before-quit', () => {
  app.isQuitting = true;
  try { globalShortcut.unregisterAll(); } catch (e) {}
});

app.on('window-all-closed', () => {
  // 不退出，保留在托盘
});
