[English](README.md) | [简体中文](README.zh.md)

# 钢琴模拟器

一款可以在网页浏览器和电脑桌面（Windows / macOS，基于 Electron）运行的 88 键钢琴模拟器。采用真实三角钢琴采样，支持导入曲谱练习、自动演奏、录音回放，并能导出 WAV 和 MP3 音频。

## 下载与安装

正式安装包会在推送发布标签后自动上传到 GitHub 的 [Releases 页面](https://github.com/northwang-lucky/piano-simulator/releases)。如果 Releases 页面暂时没有可下载的版本，可以按下面的「从源码打包桌面版」在本机自行构建。

按你的电脑型号选择对应文件（文件名里的 `<version>` 是版本号，例如 `0.1.0`）：

| 你的电脑 | 下载文件 |
| --- | --- |
| Windows 64 位（绝大多数电脑） | `piano-simulator-<version>-win-x64.exe` |
| Windows 32 位（老设备） | `piano-simulator-<version>-win-ia32.exe` |
| Mac Apple 芯片（M1 / M2 / M3 / M4 等） | `piano-simulator-<version>-mac-arm64.dmg` |
| Mac Intel 芯片 | `piano-simulator-<version>-mac-x64.dmg` |

不确定 Mac 芯片型号？点屏幕左上角苹果菜单 →「关于本机」，查看「芯片」一栏。

安装后的名字与位置：

- **macOS**：双击 `.dmg`，把 `钢琴模拟器.app` 拖进「应用程序」。启动台、Dock 和左上角菜单栏都会显示中文名「钢琴模拟器」。
- **Windows**：双击 `.exe` 按提示安装。桌面和开始菜单快捷方式名为「钢琴模拟器」；主程序文件是 `PianoSimulator.exe`，默认安装目录是 `%LocalAppData%\Programs\PianoSimulator`。

### 首次打开说明（未购买商业签名证书）

安装包没有商业代码签名（macOS 包使用 ad-hoc 签名且未做 Apple 公证），系统首次打开时会提示安全警告，按下面方式放行即可：

- **Windows**：若出现 Microsoft Defender SmartScreen 蓝色提示，点「更多信息」→「仍要运行」，然后按安装向导继续。
- **macOS**：若提示无法验证开发者，打开「系统设置 → 隐私与安全性」，下滑找到提示并点「仍要打开」。也可以把 `钢琴模拟器.app` 拖进「应用程序」后，在终端执行一次下面的命令（只去除这一个 App 的下载隔离标记，不关闭系统安全检查）：

  ```bash
  xattr -dr com.apple.quarantine /Applications/钢琴模拟器.app
  ```

## 主要功能

- **88 键全音域三角钢琴（A0–C8，MIDI 21–108）**：采用 Salamander Grand Piano V3 真实采样（30 个根音 × 2 个力度层，共 60 个采样文件），通过变速移调覆盖全部琴键，最大同时发音数 96。
- **四种曲谱模式**：自动演奏、自由跟弹、等待模式（弹对目标音才继续）、区间练习（循环练习指定片段）。曲谱模式开始前带准备倒计时。
- **曲谱导入与内置示例**：
  - 支持 MIDI 文件（`.mid`、`.midi`）和未压缩的 MusicXML 文件（`.musicxml`、`.xml`）。
  - 压缩格式的 `.mxl` 暂不支持，遇到 `.mxl` 请先解压或在制谱软件里另存为未压缩的 `.musicxml`。
  - 支持多轨/多声部选择，以及左右手分手点调整。
  - 内置三首示例曲目：《小步舞曲》《卡农》《欢乐颂》，不导入文件也能直接试弹。
- **五项辅助功能**（在「辅助功能」面板设置，自动记忆，下次打开自动恢复）：
  - 自动升降调：按曲谱目标音高调整当前键位窗口，实际发声与曲谱一致。
  - 延音模式：关闭、持续延音、曲谱延音三档可选；按住空格的手动延音始终可以叠加。
  - 自动黑键：曲谱里的黑键由自动发声处理，你只需弹白键。
  - 超范围自动代弹：超出当前键位窗口的音由自动发声处理；关闭时优先由另一只手补位。
  - 自动按键力度：你弹的键按曲谱标记的力度发声，没匹配到曲谱音时按基准力度 80 发声。
- **整体音量**：底部右端提供喇叭按钮和金色滑杆，支持 0%–200% 整数音量，默认 100% 原声，线性增益最高 2 倍。点喇叭可静音并恢复最近非零音量，非零音量自动记住，刷新后保留。只改变实时声音，WAV / MP3 导出响度不变；重和弦齐奏且音量超过 100% 时可能破音。
- **自定义键位与力度**：每只手 12 个半音槽位自由改键，也支持把按键绑定到指定绝对音高。键盘三档力度（轻弹 / 基准 / 重弹）加鼠标落点力度，键位设置自动保存在本机。
- **录音、回放与音频导出**：
  - 录音只保存音符和踏板事件，不保存音频波形，存在本机 IndexedDB 数据库里。容量上限为 **50 条**或总计 **50 MB**，先到先限。
  - 回放时按录下的事件实时合成声音。开始回放需要模拟器处于空闲状态（正在进行的曲谱或演奏会阻止启动回放）。
  - 支持离线渲染导出 **WAV** 和 **MP3**。桌面版导出的文件直接存进系统「下载」目录，遇到同名文件会自动加 ` (1)` 序号，不会覆盖已有文件；网页版走浏览器正常下载。
- **桌面使用体验**：32px 深胡桃木纹窄标题栏，搭配系统原生窗口按钮（macOS 红绿灯、Windows 最小化 / 最大化 / 关闭三钮）。限制同时只开一个应用实例，窗口最小化时计时器也不会被系统降速。

## 默认键盘操作

每只手默认控制一个八度（12 个半音，含黑键）。初始音区：左手 **C3–B3**，右手 **C4–B4**。

| 操作 | 默认按键 |
| --- | --- |
| 左手音区（按 C 到 B 音高顺序） | `Z` `S` `X` `D` `C` `V` `G` `B` `H` `N` `J` `M`（白键：`Z X C V B N M`） |
| 右手音区（按 C 到 B 音高顺序） | `Y` `7` `U` `8` `I` `O` `0` `P` `-` `[` `=` `]`（白键：`Y U I O P [ ]`） |
| 左手降八度 / 升八度 | `Q` / `E` |
| 右手降八度 / 升八度 | `,`（逗号）/ `.`（句号） |
| 轻弹（力度 60） | 按住 **左 Shift** 再按琴键 |
| 基准力度（力度 80） | 不按 Shift，直接按琴键 |
| 重弹（力度 115） | 按住 **右 Shift** 再按琴键 |
| 手动延音踏板 | 按住 `空格`（Space） |
| 鼠标演奏 | 点击琴键发声，点击位置越靠琴键下端力度越大（50–115） |

关于改键的补充说明：

- 在应用里点「按键映射」可以修改任意槽位的按键，或添加绑定到指定音高的按键。
- `Q`、`E`、`,`（逗号）、`.`（句号）和 `Space`（空格）是升降八度和延音的保留键，不能绑定成音符。
- 如果你在自定义映射里把某个 Shift 键绑成了音符，那个 Shift 键会优先当音符使用，不再改变力度。

## 在浏览器里运行

环境要求：**Node.js >= 20.19** 和 npm。仓库的 `.npmrc` 已固定使用 npm 官方源（`https://registry.npmjs.org/`）。

```bash
npm ci
npm run dev
```

打开终端里 Vite 输出的网址即可使用。浏览器规定要先和页面交互才允许出声，所以第一次点一下琴键就能解锁声音（必要时页面也会弹出解锁音频提示）。

构建网页正式版：

```bash
npm run build
npm run preview
```

静态产物输出在 `dist/` 目录。

## 从源码打包桌面版

环境要求：**Node.js >= 20.19**、npm 和对应系统的打包环境。建议在你想用的系统上打对应的包（或直接用 GitHub Actions 打包），这样安装包图标和格式最稳定。

```bash
npm ci
# 如果 npm ci 后 Electron 可执行文件没下载下来，手动执行一次：
node node_modules/electron/install.js
```

常用命令：

| 命令 | 作用 |
| --- | --- |
| `npm run electron:dev` | 启动 Vite 开发服务器并打开 Electron 窗口，改代码热更新 |
| `npm run build && npm run electron:start` | 构建 `dist/` 并以正式 `app://bundle` 协议启动桌面窗口 |
| `npm run electron:pack:dir` | 在 `release/` 生成免安装的 `.app` 目录，本机快速检查最快 |
| `npm run electron:pack:mac` | 在 `release/` 打 macOS `.dmg`（Apple 芯片出 arm64，Intel 出 x64） |
| `npm run electron:pack:win` | 在 `release/` 打 Windows NSIS `.exe` 安装包 |

要分别指定 macOS 两种芯片架构打包：

```bash
npm run build
npx electron-builder --mac dmg --arm64 --publish never
npx electron-builder --mac dmg --x64 --publish never
```

## 技术栈与目录速览

- **界面**：React 19 + TypeScript + Vite（`src/ui/`），键盘与鼠标输入（`src/input/`）。
- **业务模型**：纯函数音乐模型、键位与延音逻辑（`src/core/`），曲谱、练习、辅助与录音流程（`src/app/`）。
- **音频与导出**：Web Audio 实时发声（`src/audio/`），OfflineAudioContext 离线渲染与 `wasm-media-encoders` MP3 编码（`src/export/`）。
- **本地存储**：录音存 IndexedDB（`src/storage/`），键位映射和辅助设置存 `localStorage`。
- **桌面壳**：Electron 主进程与 preload（`electron/`）、`electron-builder.yml`、GitHub Actions 工作流（`.github/workflows/`）。
- **质量检查**：`npm run typecheck`、`npm test`（Vitest）、`npm run build`。

给 AI 和开发者看的工程约定见 [AGENTS.md](AGENTS.md)，历史版本记录见 [CHANGELOG.md](CHANGELOG.md)。

## 第三方许可与音色署名

- **钢琴采样**：Salamander Grand Piano V3，作者 **Alexander Holm**（[原始发布页](https://archive.org/details/SalamanderGrandPianoV3)），采用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 许可。本项目仅挑选 30 个根音 × 2 个力度层共 60 个文件，未做转码或波形修改。完整署名与许可见 [`src/assets/licenses/Salamander-CC-BY-3.0.md`](src/assets/licenses/Salamander-CC-BY-3.0.md)。
- **MP3 编码**：使用 `wasm-media-encoders`（包封装为 MIT 许可），内嵌 **LAME 3.100** 编码内核（LGPL-2.0 许可）。编码器 WASM 文件由本地加载，用户可自行替换。
- **MIDI 解析**：`@tonejs/midi`。

完整许可全文和源码地址见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 `src/assets/licenses/` 目录。
