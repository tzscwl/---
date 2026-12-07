# 快启宝 · QuickStart

Windows 桌面快速启动器。把临时放桌面的快捷方式全部拖进来，桌面保持干净，单击图标即可启动。

[![Downloads](https://img.shields.io/github/downloads/tzscwl/quickstart_tzscwl/total)](https://github.com/tzscwl/quickstart_tzscwl/releases)
[![Release](https://img.shields.io/github/v/release/tzscwl/quickstart_tzscwl)](https://github.com/tzscwl/quickstart_tzscwl/releases/latest)

---

## ✨ 功能

- **拖拽添加**：快捷方式（.lnk）、文件、文件夹直接拖进分组
- **高清图标**：自动提取 64×64 PNG 图标（Electron getFileIcon + PowerShell ExtractAssociatedIcon 双路最优）
- **分组管理**：按类别分组，支持拖拽排序
- **搜索过滤**：顶部搜索框实时过滤
- **6 套主题**：亮 3（青/蓝/绿）+ 暗 3（深青/深蓝/深绿），再加**雪白 · 亮**新主题
- **自绘标题栏**：融合设计，可拖动移动窗口，三个窗口控制按钮（─ ▢ ✕）
- **边缘停靠**：拖到屏幕边缘自动隐藏，鼠标悬停弹出
- **全局快捷键**：默认 `Ctrl+Alt+Q` 显示/隐藏
- **开机自启动**：直接读写注册表（避开 Electron portable 路径匹配坑）
- **窗口记忆**：关闭时的尺寸和位置下次自动恢复
- **自动修复**：启动时自动修复乱码路径、补全图标、清理失效条目
- **数据备份/导入**：一键迁移
- **圆角设计**：搜索框胶囊形 16px，按钮 6px，窗口控制 6px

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
- **PowerShell 5.x** — .lnk 解析 + 图标提取（UTF-8 BOM 避免中文乱码）
- **electron-builder** — 打包发布（portable，关 asar）

### 项目结构

```
快启宝/
├── main.js          # 主进程（窗口、IPC、parseLnk、extractIcon、注册表自启动）
├── preload.js       # IPC 桥接
├── renderer.js      # 渲染进程（UI、拖放、主题、自动修复）
├── index.html       # 界面结构
├── styles.css       # CSS 变量驱动的 6 套主题 + 圆角 + 拖拽指示
├── package.json
├── README.md
└── assets/tray.png  # 托盘图标（16×16 青色圆形）
```

### 数据存储

配置和数据存在 `%APPDATA%\快启宝\data.json`，JSON 格式，可直接备份/迁移。

```json
{
  "theme": "snow-light",
  "shortcut": "Ctrl+Alt+Q",
  "groups": [
    {
      "id": "group_xxx",
      "name": "社交",
      "items": [
        {
          "id": "item_xxx",
          "name": "微信",
          "path": "C:\\...\\微信.lnk",
          "targetPath": "C:\\Program Files\\Tencent\\WeChat\\WeChat.exe",
          "icon": "data:image/png;base64,..."
        }
      ]
    }
  ]
}
```

## 🐛 已知的修复 & 踩过的坑

| 坑 | 根因 | 修复 |
|----|------|------|
| **图标模糊** | `ExtractAssociatedIcon` 最多 32×32，硬拉大糊 | 改用 Electron `getFileIcon({size:'large'})` 64×64 PNG |
| **.lnk 图标缩水** | Electron 对 .lnk 自身返回 882 字节 vs PS 14KB | 三路并发，选 PNG bytes 最大的 |
| **中文路径乱码** | PS 5.x `Set-Content -Encoding UTF8` 存文件时没 BOM | 所有写 .ps1 处加 `\uFEFF`（UTF-8 BOM） |
| **targetPath 乱码** | 旧版 parseLnk 没 BOM → 中文被 PS 按 GBK 解读 | 修复后重 parseLnk，启动自动回填 |
| **桌面 .lnk 被删后打不开** | 之前优先用 item.path（.lnk），删了就没了 | 优先 targetPath，三级 fallback |
| **开机自启状态重置** | Portable 两个 exe 路径不同，Electron `getLoginItemSettings()` 路径匹配失败 | 直接读写注册表 `HKCU\Run` |
| **窗口拖不动** | `-webkit-app-region: drag` 设了整个 toolbar，子容器全 no-drag | 只在控件上设 no-drag，空白区域可拖 |
| **AddEventListener 失效** | 右键菜单点击后冒泡被某处监听器先 close 清空 target | 绕开 JS 事件绑定，HTML 内联 onclick + window 全局函数 |
| **打包报符号链接权限** | winCodeSign 在非管理员权限下无法创建 symlink | `signAndEditExecutable: false` 跳过签名 |

## 📝 更新日志

### v1.0.0

- ✅ 初始发布
- ✅ 拖拽添加快捷方式/文件/文件夹
- ✅ 高清图标自动提取（64×64 PNG）
- ✅ 6 套主题（亮 3 + 暗 3 + 雪白·亮）
- ✅ 自绘标题栏 + 圆角 + 窗口控制按钮
- ✅ 边缘停靠自动隐藏
- ✅ 全局快捷键（默认 Ctrl+Alt+Q）
- ✅ 开机自启动（注册表直写）
- ✅ 窗口尺寸/位置记忆
- ✅ 分组拖拽排序
- ✅ 启动自动修复乱码路径、补全图标、清理失效条目
- ✅ 支持中文路径的 .lnk 和目录
- ✅ 数据备份/导入

## 📝 License

MIT

---

## English

QuickStart is a lightweight Windows desktop launcher. Drag all those `.lnk` shortcuts cluttering your desktop into grouped categories, keep your desktop clean, and launch anything with a single click.

### Features

- **Drag & Drop** — Drop shortcuts (`.lnk`), files, or folders directly into groups
- **HD Icons** — Automatically extracts 64×64 PNG icons (dual pipeline: Electron `getFileIcon` + PowerShell `ExtractAssociatedIcon`, picks the largest)
- **Group Management** — Organize by category with drag-to-reorder support
- **Live Search** — Real-time filter through items from the top search bar
- **7 Color Themes** — 4 light (Cyan / Blue / Green / Snow) + 3 dark (Dark Cyan / Midnight Blue / Sunset)
- **Custom Title Bar** — Frameless design with draggable toolbar and self-drawn window controls (─ ▢ ✕)
- **Edge Dock** — Drag to a screen edge to auto-hide; hover to reveal
- **Global Hotkey** — Default `Ctrl+Alt+Q` to show/hide the window
- **Auto-start at Login** — Writes directly to `HKCU\Run` (avoids Electron portable path mismatch)
- **Window Memory** — Position and size persist across sessions
- **Self-healing** — On launch, auto-repairs garbled paths, backfills missing icons, and purges dead entries
- **Import from Start Menu** — One-click bulk import of all Start Menu apps
- **Data Backup** — One-click export/import to migrate or restore
- **Rounded UI** — Capsule search bar (16px), buttons (6px), window controls (6px)
- **Bilingual UI** — Switch between 中文 and English in Settings; preference persists across restarts

### Download

Head to [Releases](https://github.com/tzscwl/quickstart_tzscwl/releases) for the latest build.

| File | Description |
|------|-------------|
| `QuickStart x.x.x.exe` | Portable build — double-click to run, no installer needed |
| `QuickStart-win64.zip` | Full unpacked directory archive |

### Quick Start

1. Run `QuickStart.exe`
2. Create groups on the left (e.g. "Dev", "Social", "Media")
3. Drag desktop shortcuts into the matching groups
4. **You can now delete the desktop shortcuts** — QuickStart stores the real target path
5. Click any icon to launch

### Development

```powershell
# Install dependencies
npm install

# Dev mode
npm start

# Build (portable)
npm run dist
```

#### Tech Stack

- **Electron 33** — Cross-platform desktop framework
- **HTML + CSS + Vanilla JS** — Zero front-end framework
- **PowerShell 5.x** — `.lnk` parsing + icon extraction (UTF-8 BOM to avoid Chinese encoding issues)
- **electron-builder** — Packaging & publishing (portable, `asar: false`)

#### Project Structure

```
quickstart_tzscwl/
├── main.js          # Main process (window, IPC, parseLnk, extractIcon, registry auto-start)
├── preload.js       # IPC bridge
├── renderer.js      # Renderer process (UI, drag & drop, themes, self-healing)
├── index.html       # UI markup
├── i18n.js          # Bilingual language pack (zh/en) with t(key, params) + apply()
├── styles.css       # 7 CSS-variable-driven themes + rounded corners + drag indicators
├── package.json
├── README.md
└── assets/tray.png  # Tray icon (16×16 cyan circle)
```

#### Data Storage

Config lives at `%APPDATA%\QuickStart\data.json` (renamed from 快启宝 on first run for English systems). Pure JSON — easy to back up or migrate manually.

```json
{
  "theme": "cyan-light",
  "lang": "en",
  "shortcut": "Ctrl+Alt+Q",
  "shortcutEnabled": true,
  "minimizeToTray": true,
  "groups": [
    {
      "id": "group_xxx",
      "name": "Dev",
      "items": [
        {
          "id": "item_xxx",
          "name": "VS Code",
          "path": "C:\\Users\\...\\VS Code.lnk",
          "targetPath": "C:\\Program Files\\Microsoft VS Code\\Code.exe",
          "icon": "data:image/png;base64,..."
        }
      ]
    }
  ]
}
```

### Known Fixes & Pitfalls

| Issue | Root Cause | Fix |
|-------|-----------|-----|
| Blurry icons | `ExtractAssociatedIcon` caps at 32×32; upscaling looks bad | Use Electron `getFileIcon({size:'large'})` for 64×64 PNG |
| `.lnk` icons tiny | Electron returns ~882 bytes for `.lnk` vs PS 14KB | Three-way pipeline; pick the largest PNG |
| Chinese path garbled | PS 5.x `Set-Content -Encoding UTF8` writes without BOM | Prepend `\uFEFF` (UTF-8 BOM) to all generated `.ps1` files |
| Desktop `.lnk` deleted → can't open | Previously prioritized `item.path` (`.lnk`) which disappears | Prioritize `targetPath` (real exe path), 3-level fallback |
| Auto-start resets | Portable build has two exe paths; Electron `getLoginItemSettings()` fails to match | Write directly to `HKCU\Run` |
| Window won't drag | `-webkit-app-region: drag` on the whole toolbar; children need `no-drag` | Only mark controls `no-drag`; empty space is draggable |
| Right-click menu breaks | Event bubbling clears target before handler runs | Ditch JS binding; use inline `onclick` + window globals |
| Build symlink error | winCodeSign can't create symlinks without admin | Set `signAndEditExecutable: false` in electron-builder config |
