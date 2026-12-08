// 国际化语言包
window.i18n = {
  current: 'zh',
  translations: {
    zh: {
      // index.html - 工具栏
      'app-title': '快启宝',
      'search-placeholder': '搜索...',
      'add-group': '➕ 新建分组',
      'settings': '⚙ 设置中心',
      'hide-window': '📥 最小化到托盘',

      // index.html - 内容区
      'select-group': '选择一个分组',
      'empty-title': '这里是空的',
      'empty-hint': '把快捷方式、文件或文件夹拖到这里吧',
      'dock-indicator': '📌 已停靠 - 拖离边缘取消',
      'undock-btn': '取消停靠',

      // index.html - 右键菜单（图标）
      'ctx-open': '打开',
      'ctx-open-folder': '打开所在位置',
      'ctx-rename': '重命名',
      'ctx-change-icon': '更换图标',
      'ctx-move': '移动到分组 ▸',
      'ctx-delete': '删除',

      // index.html - 分组右键菜单
      'ctx-group-rename': '重命名',
      'ctx-group-delete': '删除分组',

      // index.html - 空白区右键菜单
      'ctx-sort-name': '🔤 按名称排序',
      'ctx-sort-name-desc': '🔤 按名称排序（倒序）',

      // index.html - 重命名对话框
      'rename-title': '重命名',
      'rename-placeholder': '输入新名称...',
      'btn-cancel': '取消',
      'btn-confirm': '确定',

      // index.html - 设置中心
      'settings-title': '⚙ 设置中心',
      'set-autostart': '开机自启动',
      'set-autostart-desc': '登录 Windows 时自动启动',
      'autostart-temp-warning': '⚠ 当前程序运行在临时目录，开机自启动无法生效！\n\n请将本程序拷贝到固定位置（如 C:\\Apps\\快启宝\\ 或安装到 Program Files），再开启自启动。\n\n临时路径：',
      'autostart-failed': '开机自启动设置失败：',
      'set-minimize-tray': '关闭时最小化到托盘',
      'set-minimize-tray-desc': '点 ✕ 不退出，缩到系统托盘',
      'set-shortcut': '全局快捷键',
      'set-shortcut-desc': '按下快捷键显示/隐藏主窗口',
      'btn-capture': '录制',
      'btn-reset': '恢复默认',
      'set-import-startmenu': '从开始菜单导入',
      'set-import-startmenu-desc': '一键导入开始菜单里的应用',
      'btn-import': '导入',
      'set-backup': '数据备份',
      'set-backup-desc': '保存所有分组和快捷方式配置',
      'btn-export': '导出备份',
      'btn-import-backup': '导入备份',
      'btn-close-settings': '关闭',

      // index.html - 移动对话框
      'move-title': '移动到分组',

      // 主题名（与 CSS data-theme 对齐）
      'theme-cyan-light': '青色 · 亮',
      'theme-blue-light': '蓝色 · 亮',
      'theme-green-light': '绿色 · 亮',
      'theme-snow-light': '雪白 · 亮',
      'theme-dark': '深色 · 青',
      'theme-midnight-blue': '午夜蓝 · 暗',
      'theme-sunset': '日落紫 · 暗',

      // 设置中心 - 语言/主题标签
      'set-language': '🌐 界面语言',
      'set-language-desc': '切换软件显示语言',
      'set-theme': '🎨 主题颜色',
      'set-theme-desc': 'Choose your preferred color scheme',

      // 默认分组名
      'def-group-social': '社交',
      'def-group-work': '工作',
      'def-group-system': '系统',
      'def-group-code': '编程',
      'def-group-media': '多媒体',
      'def-group-files': '文件或文件夹',
      'def-group-misc': '自编',

      // 重命名对话框标题
      'rename-item-title': '重命名项目',
      'rename-group-title': '重命名分组',
      'add-group-title': '添加新分组',
      'new-group-default': '新分组',

      // confirm 对话框
      'confirm-delete-item': '确定要删除"{name}"吗？',
      'confirm-delete-group': '确定要删除分组"{name}"吗？其中的项目也会被删除。',
      'confirm-overwrite-backup': '⚠️ 导入备份会覆盖当前所有数据！\n确定要继续吗？',

      // alert 消息
      'shortcut-enabled': '✅ 快捷键已生效：{acc}',
      'shortcut-disabled': '✅ 快捷键已禁用',
      'shortcut-failed': '❌ 快捷键注册失败！"{acc}" 可能被其他程序占用，请换一个组合。',
      'import-none-selected': '请至少勾选一个要导入的项',
      'import-complete': '导入完成！成功 {added} 个{skipped}',
      'import-complete-skipped': '，已存在跳过 {n} 个',
      'backup-success': '✅ 备份成功！\n已保存到：{path}',
      'backup-import-success': '✅ 备份导入成功！',
      'cant-get-drop-path': '无法获取拖拽文件的路径',

      // 开始菜单导入状态
      'import-scanning': '正在扫描开始菜单，请稍候...',
      'import-scan-failed': '扫描失败：{msg}',
      'import-none-found': '开始菜单里没找到可导入的应用。',
      'import-found-count': '找到 {count} 个应用（默认全选，点击可取消勾选）',
      'import-already-in-group': '（已在当前分组）',

      // 其他
      'select-group': '选择一个分组',
      'select-all': '全选',
    },
    en: {
      'app-title': 'QuickStart',
      'search-placeholder': 'Search...',
      'add-group': '➕ New Group',
      'settings': '⚙ Settings',
      'hide-window': '📥 Minimize to Tray',

      'select-group': 'Select a Group',
      'empty-title': 'Empty Here',
      'empty-hint': 'Drag shortcuts, files or folders here',
      'dock-indicator': '📌 Docked - drag off edge to undock',
      'undock-btn': 'Undock',

      'ctx-open': 'Open',
      'ctx-open-folder': 'Open File Location',
      'ctx-rename': 'Rename',
      'ctx-change-icon': 'Change Icon',
      'ctx-move': 'Move to Group ▸',
      'ctx-delete': 'Delete',

      'ctx-group-rename': 'Rename',
      'ctx-group-delete': 'Delete Group',

      'ctx-sort-name': '🔤 Sort by Name',
      'ctx-sort-name-desc': '🔤 Sort by Name (Desc)',

      'rename-title': 'Rename',
      'rename-placeholder': 'Enter new name...',
      'btn-cancel': 'Cancel',
      'btn-confirm': 'OK',

      'settings-title': '⚙ Settings',
      'set-autostart': 'Auto-start at Login',
      'set-autostart-desc': 'Launch when you sign in to Windows',
      'autostart-temp-warning': '⚠ Running from a temp directory — auto-start will NOT work!\n\nPlease copy this program to a permanent location (e.g. C:\\Apps\\KuaiQiBao\\) or use the installer, then enable auto-start again.\n\nTemp path: ',
      'autostart-failed': 'Failed to set auto-start: ',
      'set-minimize-tray': 'Minimize to Tray on Close',
      'set-minimize-tray-desc': '✕ hides to tray instead of quitting',
      'set-shortcut': 'Global Hotkey',
      'set-shortcut-desc': 'Toggle main window visibility',
      'btn-capture': 'Capture',
      'btn-reset': 'Reset',
      'set-import-startmenu': 'Import from Start Menu',
      'set-import-startmenu-desc': 'Import all apps from Start Menu',
      'btn-import': 'Import',
      'set-backup': 'Data Backup',
      'set-backup-desc': 'Export all groups and shortcuts',
      'btn-export': 'Export',
      'btn-import-backup': 'Import',
      'btn-close-settings': 'Close',

      'move-title': 'Move to Group',

      'theme-cyan-light': 'Cyan · Light',
      'theme-blue-light': 'Blue · Light',
      'theme-green-light': 'Green · Light',
      'theme-snow-light': 'Snow · Light',
      'theme-dark': 'Dark · Cyan',
      'theme-midnight-blue': 'Midnight · Dark',
      'theme-sunset': 'Sunset · Dark',

      'set-language': '🌐 Language',
      'set-language-desc': 'Switch interface language',
      'set-theme': '🎨 Theme',
      'set-theme-desc': 'Choose your preferred color scheme',

      'def-group-social': 'Social',
      'def-group-work': 'Work',
      'def-group-system': 'System',
      'def-group-code': 'Dev',
      'def-group-media': 'Media',
      'def-group-files': 'Files & Folders',
      'def-group-misc': 'Misc',

      'rename-item-title': 'Rename Item',
      'rename-group-title': 'Rename Group',
      'add-group-title': 'Add New Group',
      'new-group-default': 'New Group',

      'confirm-delete-item': 'Delete "{name}"?',
      'confirm-delete-group': 'Delete group "{name}"? All items inside will also be removed.',
      'confirm-overwrite-backup': '⚠️ Importing backup will overwrite all current data!\nContinue?',

      'shortcut-enabled': '✅ Hotkey activated: {acc}',
      'shortcut-disabled': '✅ Hotkey disabled',
      'shortcut-failed': '❌ Hotkey registration failed! "{acc}" may be in use. Try another combination.',
      'import-none-selected': 'Please select at least one item to import',
      'import-complete': 'Import complete! {added} imported{skipped}',
      'import-complete-skipped': ', {n} skipped (already exist)',
      'backup-success': '✅ Backup saved!\nPath: {path}',
      'backup-import-success': '✅ Backup imported successfully!',
      'cant-get-drop-path': 'Cannot resolve file paths from dropped items',

      'import-scanning': 'Scanning Start Menu, please wait...',
      'import-scan-failed': 'Scan failed: {msg}',
      'import-none-found': 'No importable apps found in Start Menu.',
      'import-found-count': '{count} apps found (all selected by default; click to deselect)',
      'import-already-in-group': '(already in current group)',

      'select-group': 'Select a Group',
      'select-all': 'Select All',
    }
  },

  t(key, params) {
    const dict = this.translations[this.current] || this.translations.zh;
    let str = dict[key] || this.translations.zh[key] || key;
    if (params && typeof params === 'object') {
      for (const p in params) {
        str = str.replace(new RegExp('\\{' + p + '\\}', 'g'), String(params[p]));
      }
    }
    return str;
  },

  setLang(lang) {
    if (this.translations[lang]) {
      this.current = lang;
      this.apply();
    }
  },

  apply() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      el.textContent = this.t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.dataset.i18nPlaceholder;
      el.placeholder = this.t(key);
    });
    document.title = this.t('app-title');
  }
};
