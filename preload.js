const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // 从拖拽的 File 对象拿到真实文件系统路径（Electron 专用）
  getPathForFile: (file) => webUtils.getPathForFile(file),
  
  // 数据操作
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (data) => ipcRenderer.invoke('save-data', data),
  
  // 文件操作
  // 打开文件/文件夹（支持传 targetPath 让主进程判断乱码）
  openItem: (path, targetPathRef) => ipcRenderer.invoke('open-item', path, targetPathRef),
  openInFolder: (path) => ipcRenderer.invoke('open-in-folder', path),
  handleDroppedFiles: (paths) => ipcRenderer.invoke('handle-dropped-files', paths),
  // 扫描开始菜单
  scanStartMenu: () => ipcRenderer.invoke('scan-start-menu'),
  // 备份/恢复
  exportBackup: (data) => ipcRenderer.invoke('export-backup', data),
  importBackup: () => ipcRenderer.invoke('import-backup'),
  // 快捷键
  setShortcut: (acc) => ipcRenderer.invoke('set-shortcut', acc),
  toggleMainWindow: () => ipcRenderer.invoke('toggle-main-window'),
  // 调试
  debugLog: (msg) => ipcRenderer.invoke('debug-log', msg),
  
  // 停靠控制
  undock: () => ipcRenderer.invoke('undock'),
  showDock: () => ipcRenderer.invoke('show-dock'),
  hideDock: () => ipcRenderer.invoke('hide-dock'),
  
  // 选择图标
  selectIconFile: () => ipcRenderer.invoke('select-icon-file'),
  
  // 停靠状态监听
  onDockChanged: (callback) => {
    ipcRenderer.on('dock-changed', (event, data) => callback(data));
  },
  
  // 开机自启动
  getAutoLaunch: () => ipcRenderer.invoke('get-auto-launch'),
  setAutoLaunch: (enable) => ipcRenderer.invoke('set-auto-launch', enable),
  
  // 显示主窗口（从托盘唤起）
  showMainWindow: () => ipcRenderer.invoke('show-main-window'),
  
  // 隐藏到托盘
  hideWindow: () => ipcRenderer.invoke('hide-window'),

  // 重新提取单个文件的图标（用于启动时补全缺失图标）
  refreshIcon: (filePath) => ipcRenderer.invoke('refresh-icon', filePath),

  // 检查路径是否存在（用于判断旧 targetPath 是否乱码失效）
  pathExists: (filePath) => ipcRenderer.invoke('path-exists', filePath),

  // 重新解析 .lnk 拿到真实目标路径（用于修复乱码的 targetPath）
  parseLnk: (lnkPath) => ipcRenderer.invoke('parse-lnk', lnkPath),

  // 窗口控制（自绘标题栏）
  winMinimize: () => ipcRenderer.invoke('win-minimize'),
  winMaximize: () => ipcRenderer.invoke('win-maximize'),
  winClose: () => ipcRenderer.invoke('win-close')
});
