# 快启宝 · QuickStart

Windows 桌面快速启动器。把临时放桌面的快捷方式全部拖进来，桌面保持干净，单击图标即可启动。

## ✨ 功能

- **拖拽添加**：快捷方式（.lnk）、文件、文件夹直接拖进分组
- **高清图标**：自动提取 64×64 PNG 图标
- **分组管理**：按类别分组，支持拖拽排序
- **搜索过滤**：顶部搜索框实时过滤
- **6 套主题**：亮 3 + 暗 3，一键切换
- **自绘标题栏**：融合设计，可拖动移动窗口
- **边缘停靠**：拖到屏幕边缘自动隐藏，鼠标悬停弹出
- **全局快捷键**：默认 `Ctrl+Alt+Q` 显示/隐藏
- **开机自启动**：可选
- **窗口记忆**：关闭时的尺寸和位置下次自动恢复
- **自动修复**：启动时自动修复乱码路径、补全图标、清理失效条目
- **数据备份/导入**：一键迁移

## 📦 下载

前往 [Releases](https://github.com/tzscwl/quickstart_tzscwl/releases) 下载最新版本。

| 文件 | 说明 |
|------|------|
| `快启宝 x.x.x.exe` | 便携版（portable），双击直接运行，无需安装 |
| `快启宝-win64.zip` | 完整目录压缩包 |

## 🚀 使用

1. 运行 `快启宝.exe`
2. 在左侧创建分组（如"编程"、"社交"、"多媒体"）
3. 把桌面快捷方式拖进对应分组
4. **拖完可以删掉桌面快捷方式** —— 快启宝已保存真实目标路径
5. 单击图标启动

## 🛠️ 开发

```powershell
# 安装依赖
npm install

# 开发模式
npm start

# 打包（portable）
npm run dist
```

### 技术栈

- **Electron 33** — 跨平台桌面应用框架
- **HTML + CSS + 原生 JS** — 零前端框架依赖
- **PowerShell** — .lnk 解析 + 图标提取
- **electron-builder** — 打包发布

### 项目结构

```
快启宝/
├── main.js          # 主进程（窗口、IPC、parseLnk、extractIcon）
├── preload.js       # IPC 桥接
├── renderer.js      # 渲染进程（UI、拖放、主题）
├── index.html       # 界面结构
├── styles.css       # CSS 变量驱动的 6 套主题
├── package.json
└── assets/tray.png  # 托盘图标
```

### 数据存储

配置和数据存在 `%APPDATA%\快启宝\data.json`，JSON 格式，可直接备份/迁移。

## 📝 License

MIT
