# 快启宝 · QuickStart

Windows 桌面快速启动器。把临时放桌面的快捷方式全部拖进来，桌面保持干净，单击图标即可启动。

[![Downloads](https://img.shields.io/github/downloads/tzscwl/quickstart_tzscwl/total)](https://github.com/tzscwl/quickstart_tzscwl/releases)
[![Release](https://img.shields.io/github/v/release/tzscwl/quickstart_tzscwl)](https://github.com/tzscwl/quickstart_tzscwl/releases/latest)

---

## ✨ 功能

- **拖拽添加**：快捷方式（.lnk）、文件、文件夹直接拖进分组
- **高清图标**：自动提取 64×64 PNG 图标（Electron getFileIcon + PowerShell ExtractAssociatedIcon 双路最优）
- **图标去快捷方式箭头**：优先对 .lnk 指向的目标 exe 本体提取，Windows 自动叠加的 shortcut overlay 消失
- **分组管理**：按类别分组，支持拖拽重排序 + 按名称排序（支持中英文混排自然排序）
- **搜索过滤**：顶部搜索框实时过滤
- **6 套主题**：亮 3（青/蓝/绿）+ 暗 3（深青/深蓝/深绿），再加**雪白 · 亮**新主题
- **中英文双语**：设置中心切换语言，全局即时生效，偏好持久化
- **自绘标题栏**：融合设计，可拖动移动窗口，三个窗口控制按钮（─ ▢ ✕）
- **边缘停靠**：拖到屏幕边缘自动隐藏，鼠标悬停弹出
- **全局快捷键**：默认 `Ctrl+Alt+Q` 显示/隐藏
- **开机自启动**：直接读写注册表（避开 Electron portable 路径匹配坑 + 反斜杠转义坑）
- **窗口记忆**：关闭时的尺寸和位置下次自动恢复
- **启动菜单导入**：一键扫描公共 + 当前用户开始菜单，自动过滤无效项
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
| **开机自启没生效** | 写入注册表时手动 `replace(/\\/g, '\\\\')` 多转义一层，存进去变成 `D:\\...\\exe`，Windows 找不到 | 直接用 `process.execPath`（本身就是单反斜杠） |
| **开机自启又没生效（执行策略）** | 修复反斜杠后又被 PowerShell 执行策略拦住："在此系统上禁止运行脚本" | `powershell` 加 `-ExecutionPolicy Bypass` 参数，完全绕过执行策略限制 |
| **开机自启又又没生效（Portable 临时目录）** | 双击 `快启宝 1.0.3.exe`（portable 自解压包）运行时，Electron 解压到 `%TEMP%\随机字符\快启宝.exe`，注册表存的是这个临时路径，重启后 Temp 被系统清理 → 自启失效 | 加 `isTempPath()` 检测，Temp 目录下开自启会弹窗警告 + 阻止写入；改用 `win-unpacked` 目录或安装版 |
| **打包后界面白屏** | `package.json` 的 `build.files` 遗漏了 `i18n.js`，渲染进程第一行就崩 | `files` 数组里补上 `"i18n.js"` |
| **窗口拖不动** | `-webkit-app-region: drag` 设了整个 toolbar，子容器全 no-drag | 只在控件上设 no-drag，空白区域可拖 |
| **AddEventListener 失效** | 右键菜单点击后冒泡被某处监听器先 close 清空 target | 绕开 JS 事件绑定，HTML 内联 onclick + window 全局函数 |
| **打包报符号链接权限** | winCodeSign 在非管理员权限下无法创建 symlink | `signAndEditExecutable: false` 跳过签名 |
| **空分组被自动删** | 之前启动时会删掉空分组，导致拖放添加条目的拖放目标为 null 而失效 | 空分组永久保留 |

## 📝 更新日志

### v1.0.4（未发布）

- 🐛 **开机自启动三重修复**：
  1. 反斜杠转义 bug（`process.execPath.replace(/\\/g, '\\\\')` 多转义一层）
  2. PowerShell 执行策略拦截（加 `-ExecutionPolicy Bypass`）
  3. Electron Portable 解压到 Temp 临时目录（加 `isTempPath()` 检测 + 弹窗警告）
- 🐛 `set-auto-launch` handler 之前没 try-catch，异常直接冒泡导致前端静默失败
- ✅ 注册表写入从 `powershell -Command`（经 cmd.exe 壳解析）改成写 .ps1 文件 + `powershell -File`（完全绕开壳）
- ✅ 返回值从 `true/false` 升级为 `{ok, reason?, message?}` 结构化对象，前端能区分不同失败原因

### v1.0.3

- 🐛 **修复开机自启动失效**：注册表写入时多了一层反斜杠转义，路径变成 `D:\\...\\exe`，Windows 识别不了
- 🐛 **修复打包后界面白屏**：`package.json` 的 `files` 打包清单遗漏了 `i18n.js`，英文切换功能整个崩
- ✅ GitHub Actions Release 创建权限修复（`permissions: contents: write`）

### v1.0.2

- 🌐 **中英文双语切换**：设置中心新增语言下拉框，全局即时生效，偏好持久化
- ✅ 默认分组名（社交/工作/系统/编程...）跟随界面语言自动切换
- ✅ 设置对话框标题改为「设置中心」
- ✅ 图标区空白处右键菜单：按名称排序 / 按名称倒序（支持中英文混排自然排序）
- 🐛 空分组永久保留，不再被自动删除（之前导致拖放添加条目失效）

### v1.0.1

- 🎯 **图标去快捷方式箭头**：优先对 .lnk 指向的目标 exe 本体提取图标，Windows 自动叠加的 shortcut overlay 消失
- 🔁 **启动菜单导入**：一键扫描公共 + 当前用户开始菜单，自动过滤无效项
- 📌 开机自启动改为直写注册表 `HKCU\Run`，绕过 Electron portable 路径匹配缺陷
- 📌 分组名居中显示
- 📌 搜索框 / 工具栏按钮 / 窗口控制按钮统一圆角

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
- **No Shortcut Arrows** — Prioritizes the target `.exe` inside `.lnk` files so the Windows shortcut overlay never appears
- **Group Management** — Organize by category with drag-to-reorder **and name-based sorting** (natural sort for Chinese + English mixed text)
- **Live Search** — Real-time filter through items from the top search bar
- **7 Color Themes** — 4 light (Cyan / Blue / Green / Snow) + 3 dark (Dark Cyan / Midnight Blue / Sunset)
- **Bilingual UI** — Switch between 中文 and English in Settings; defaults auto-translate, preference persists across restarts
- **Custom Title Bar** — Frameless design with draggable toolbar and self-drawn window controls (─ ▢ ✕)
- **Edge Dock** — Drag to a screen edge to auto-hide; hover to reveal
- **Global Hotkey** — Default `Ctrl+Alt+Q` to show/hide the window
- **Auto-start at Login** — Writes directly to `HKCU\Run` (avoids Electron portable path mismatch **and** double-backslash escaping bug)
- **Window Memory** — Position and size persist across sessions
- **Import from Start Menu** — One-click bulk import of all Start Menu apps (public + user scope, auto-filters dead entries)
- **Self-healing** — On launch, auto-repairs garbled paths, backfills missing icons, and purges dead entries
- **Data Backup** — One-click export/import to migrate or restore
- **Rounded UI** — Capsule search bar (16px), buttons (6px), window controls (6px)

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
| Auto-start silently fails | Manual `replace(/\\/g, '\\\\')` double-escaped the path; registry stored `D:\\...\\exe` which Windows can't resolve | Use `process.execPath` as-is (already single backslash) |
| Blank window after build | `i18n.js` omitted from `package.json` `build.files`; renderer crashes on first line | Add `"i18n.js"` to the files array |
| Window won't drag | `-webkit-app-region: drag` on the whole toolbar; children need `no-drag` | Only mark controls `no-drag`; empty space is draggable |
| Right-click menu breaks | Event bubbling clears target before handler runs | Ditch JS binding; use inline `onclick` + window globals |
| Build symlink error | winCodeSign can't create symlinks without admin | Set `signAndEditExecutable: false` in electron-builder config |
| Empty groups deleted on startup | Launch-time cleanup was wiping all empty groups → drop-target becomes null, drag-to-add breaks | Empty groups are now preserved forever |

### Changelog

#### v1.0.3

- 🐛 **Auto-start fix** — Double backslash escaping in registry value caused Windows to miss the path
- 🐛 **Post-build blank window** — Added missing `i18n.js` to electron-builder files manifest
- ✅ GitHub Actions Release permission fix (`permissions: contents: write`)

#### v1.0.2

- 🌐 **Bilingual UI** — Language dropdown in Settings, instant global switch, preference persisted
- ✅ Default group names (Social / Work / System / Dev / Media / Files / Misc) follow the selected language
- ✅ Right-click empty area → sort by name (ascending / descending), natural sort handles Chinese + English
- 🐛 Empty groups preserved (auto-deletion disabled — was breaking drag-to-add)

#### v1.0.1

- 🎯 **No shortcut arrows** — Extract icons from the target `.exe` instead of the `.lnk`; Windows shortcut overlay disappears
- 🔁 **Import from Start Menu** — Scans public + user Start Menu, auto-filters dead entries
- 📌 Startup → registry `HKCU\Run` instead of Electron `setLoginItemSettings` (portable path mismatch)
- 📌 Group names centered; unified rounded corners across search bar, buttons, window controls

#### v1.0.0

- Initial release
