# Electron 桌面版与 GitHub Actions 打包需求（PRD）

## 一眼能看懂的总结

- 给现有钢琴模拟器套一层 Electron 桌面外壳，界面和演奏逻辑不变，本地即可当独立软件运行。
- 用 GitHub Actions 自动打出 4 个软件安装包：
  - Windows 32 位（x86 / ia32）：NSIS `.exe` 安装程序。
  - Windows 64 位（x86_64 / x64）：NSIS `.exe` 安装程序。
  - macOS Intel（x64）：`.dmg` 安装镜像。
  - macOS Apple Silicon（arm64）：`.dmg` 安装镜像。
- 因 Electron 44 起官方取消了 32 位 Windows 二进制，Electron 固定为 **43.10.1**（最后一个提供 `win32-ia32` 的大版本）。
- CI 暂无付费签名证书：Windows 安装包未做 Authenticode 签名，macOS 包做 ad-hoc 签名（不做 Apple 公证）。用户首次打开时的系统提示与处理方法写在下文「未签名包的打开方式」。

## 1. 背景与目标

目前钢琴模拟器以 Web/Vite 形式运行（仓库 `northwang-lucky/piano-simulator`）。用户希望引入 Electron，并通过 GitHub CI 产出 Windows（x86、x86_64）与 macOS（Intel、Apple Silicon）的安装包。

目标：
1. 在现有代码基础上加入 Electron 主进程，不改动钢琴演奏、力度、延音、持久化、导出等业务行为。
2. 桌面环境下内置 60 个钢琴采样（ogg）、MP3 编码 WASM、Web Worker 与 IndexedDB 均能正常加载和运行。
3. GitHub Actions 一条流水线并行产出 4 个安装包，上传为 Actions 构建产物（Artifacts）；打 `v*` 标签时自动挂到 GitHub Release。
4. 新需求文档统一放在独立目录 `docs/desktop-packaging/`，不改动旧的 `docs/piano-simulator/` 文档结构。

## 2. 范围与非目标

范围内：
- Electron 主进程、本地静态资源协议、开发联调脚本、打包配置、应用图标。
- GitHub Actions 四架构打包、产物架构与完整性校验、Artifacts 上传与标签 Release。
- 本地 macOS（Apple Silicon）实际打包与启动实测，GitHub 远端 CI 四任务实际跑通并下载核验 4 个包。

非目标：
- Windows ARM64、Linux 安装包（后续按需扩展）。
- 购买或接入 Apple Developer ID 签名/公证、Windows EV 代码签名证书（后续有证书时只需在 CI secrets 配置即可扩展）。
- 自动更新服务器与版本热更新通道。
- 修改 `main` 分支保护规则或直接在本次把代码合入 `main`。

## 3. Electron 版本与依赖选型

- Electron 固定精确版本 **`43.10.1`**（`package.json` `devDependencies` 使用精确版本）。
  - 经 GitHub Releases 接口核实：Electron `43.10.1` 仍发布 `electron-v43.10.1-win32-ia32.zip`；`44.x`（44.13.4）与 `45.x`（45.8.3）均不再发布 `win32-ia32` 官方包。
  - 为保证 Windows x86 与 x86_64 两种包都由官方二进制支持，选 43.10.1 而不选最新 45.x。
- electron-builder 固定 **`26.18.0`**：负责 NSIS 安装包和 DMG 制作。
- 打包依赖源保持仓库 `.npmrc` 的官方源 `https://registry.npmjs.org/`。

## 4. 桌面端技术方案与约束

### 4.1 资源加载与 `app://bundle` 协议
- 不使用 `file://` 直接加载。原因是页面通过 `fetch` 读取 `.ogg` 采样与 `.wasm` 编码内核，`file://` 下会触发 CORS 限制。
- 在 `app` ready 前通过 `protocol.registerSchemesAsPrivileged` 注册 `app` 协议（`standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true`）。
- 页面入口固定为 `app://bundle/index.html`。协议处理器将 URL 路径映射到 `dist/` 目录：
  - 校验协议为 `app:`、主机名为 `bundle`，URL 解码失败或非普通文件拒绝访问。
  - 防目录穿越：路径解析后必须仍位于 `dist/` 内（含对 `%2f` 编码斜杠解出的 `..` 做拦截）。
  - MIME 按扩展名精确给出：`.wasm` 为 `application/wasm`，`.ogg` 为 `audio/ogg`，`.js` 为 `text/javascript`。
  - 无扩展名的前端路由回退 `index.html`；带扩展名的缺失资源返回 404，不把 HTML 当脚本或 WASM 返回。
- Vite `base` 设为 `./`，保证构建产物中的脚本、样式、Worker、`new URL(..., import.meta.url)` 采样与 WASM 地址均为相对地址，在 `app://bundle/` 下正常解析。

### 4.2 窗口与安全设置
- 自定义木纹标题窄条（方案 A）：隐藏系统默认标题栏（`titleBarStyle: "hidden"`），在舞台上方独立渲染一条 32px 高的深胡桃木纹窄条（`#2A1A0E` 木色系、底部铜金细线、丝印「钢琴模拟器」标题与迷你钢琴键图标），窄条不被弹窗遮罩压暗且保持可拖拽。
- 原生窗口按钮嵌入窄条两端：macOS 用原生红绿灯（`trafficLightPosition: { x: 12, y: 10 }`），左侧预留 96px 内边距避让（第三颗灯与图标约留 30px 间距）；Windows 用 `titleBarOverlay`（`color: #2A1A0E`、`symbolColor: #F0D9A0`、`height: 32`）把原生最小化/最大化/关闭按钮放在窄条右端，右侧预留 148px 内边距避让，保留系统最大化手感与 Windows 11 分屏预览。
- 高度补偿与尺寸精确保持：主进程开启 `useContentSize: true`，默认内容尺寸 `1440×932`（舞台 `1440×900` + 标题条 `32`），最小内容尺寸 `1024×752`（舞台 `1024×720` + 32）。`PianoApp` 接收 `topInset`（默认 0），舞台 `top: 32px` 且布局计算高度为 `window.innerHeight - 32`，使舞台尺寸与原设计完全一致；弹窗遮罩 `top` 使用 CSS 变量 `--desktop-title-bar-h` 对齐到窄条下方，弹窗在舞台内居中不越界。
- 背景色 `#22150B`（与木质舞台底色一致，避免白屏闪烁），窗口标题「钢琴模拟器」。
- `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`：渲染层仍是纯 Web 环境，不开放 Node API；通过 `electron/preload.cjs` 的 `contextBridge` 仅暴露只读平台标识 `window.pianoDesktop.platform` 供标题条避让计算，不暴露任何 IPC 或文件能力。
- `backgroundThrottling: false`：窗口最小化或失焦时不节流计时器与 RAF，避免自动演奏与录音计时跳变。
- 拦截 `window.open`；启用单实例锁（重复打开应用时聚焦已有窗口，避免多个钢琴引擎同时发声）。
- macOS 保留精简应用/编辑/窗口菜单支持 Cmd 快捷键；Windows 隐藏菜单栏。
- 辅助设置持久化沿用现有 localStorage（`app://bundle` 来源下 localStorage 与 IndexedDB 均正常持久化）。
- 导出下载处理：拦截 Electron `will-download`，直接把导出的 WAV/MP3 保存到系统「下载」目录，同名自动追加 ` (1)`、` (2)` 序号避免覆盖，不弹阻塞式原生保存框。测试可通过 `PIANO_ELECTRON_DOWNLOAD_DIR` 指定临时下载目录。

### 4.3 打包配置（electron-builder）
- `appId: com.northwang.pianosimulator`，`productName: 钢琴模拟器`，输出目录 `release/`（已加入 `.gitignore`）。
- `files` 只包含 `dist/**`、`electron/**`、`package.json`；`asar: true`；`npmRebuild: false`（项目无原生 Node 模块）。
- 应用命名规则：
  - macOS：`.app` 包名、主程序、`CFBundleName`、`CFBundleDisplayName` 与 Helper 名称统一为「钢琴模拟器」，因此应用程序文件夹、启动台、Dock 与左上角菜单栏全部显示中文名，且 Helper 查找名与 `CFBundleName` 保持一致。
  - Windows：`win.executableName: PianoSimulator` 使主程序保持 `PianoSimulator.exe`、默认安装目录保持 `PianoSimulator`（纯 ASCII 路径）；`nsis.shortcutName: 钢琴模拟器` 使桌面与开始菜单快捷方式保持「钢琴模拟器」。另有几处随顶层 `productName` 变为中文：安装向导标题与品牌文字（NSIS `PRODUCT_NAME`）、「已安装的应用」列表显示名（默认 `钢琴模拟器 0.1.0`）、exe 版本信息的 `FileDescription` 与 `ProductName`。这些仅影响文字展示，不影响安装路径与升级识别（`appId` 不变）。
  - 安装包文件名由 `artifactName` 固定为 `piano-simulator-${version}-${os}-${arch}.${ext}`，不受中文 `productName` 影响。
- Windows：NSIS 安装包（非一键静默模式 `oneClick: false`，当前用户安装 `perMachine: false`，允许改安装目录，创建桌面和开始菜单快捷方式）。
- macOS：DMG 镜像，按 `x64` 与 `arm64` 分开构建。未配置正式证书时 `identity: null` 关闭默认签名查找，并由 `electron/after-sign.cjs` 执行 `codesign --force --deep --sign -` 做 ad-hoc 签名，使 Apple Silicon 可正常启动。
- 应用图标：统一提供 `build/icon.png`、`build/icon.icns`、`build/icon.ico`。

## 5. GitHub CI 设计

### 5.1 触发条件
- **普通分支推送（含 `feat/**`）一律不触发打包**（`push.branches` 已移除，日常推代码零打包打扰）。
- `workflow_dispatch`（手动按钮）：四种架构打包并上传 Artifacts，不建 Release（工作流在默认分支 `main` 上时可在 Actions 页面点 Run workflow 选择分支运行）。
- 面向 `main` 的 Pull Request：自动打包验证并上传 Artifacts，不建 Release。
- `push` 标签 `v*`：
  - 正式标签（不含 `-rc` 或 `-test`，如 `v0.1.0`）：四个任务全过后进入 `release` 任务，自动创建或更新 GitHub Release，上传 4 个安装包本体。
    - 标题固定为 `钢琴模拟器 <tag>`（例如 `钢琴模拟器 v0.1.0`），正文由 `scripts/generate-release-notes.mjs` 生成：抽取根目录 `CHANGELOG.md` 中当前版本 `## [x.y.z]` 段落作为「本次更新」，并拼上固定下载文件表与未签名首次打开说明。
    - 生成前强校验：tag 必须等于 `v` + `package.json` 的 `version`；CHANGELOG 对应版本段必须存在、不重复且含实际条目；`packages/` 中 4 个预期安装包文件齐全且非空。任一不满足则 `release` 任务报错退出，不创建也不修改 Release。
    - 同步语义：Release 不存在时执行 `gh release create --title ... --notes-file ...`；已存在时执行 `gh release edit` 更新标题与正文，再执行 `gh release upload --clobber` 覆盖同名附件。因此重跑同一 tag 能同步新描述与新包，修改描述需先改 `CHANGELOG.md`。
  - 预发布标签（含 `-rc` 或 `-test`，如 `v0.1.0-rc.1`）：只打包上传 Artifacts，**不建 Release**。用于在工作流尚未合入 `main` 时手动试打包出新安装包。
- 并发控制：同一分支或标签新推送自动取消旧运行（`cancel-in-progress: true`）。

### 5.2 打包矩阵与 Runner 标签
| 目标 | Runner 标签 | 架构 | 包格式 |
| --- | --- | --- | --- |
| Windows x86_64 | `windows-2022` | `x64` | NSIS `.exe` |
| Windows x86 | `windows-2022` | `ia32` | NSIS `.exe` |
| macOS Intel | `macos-15-intel` | `x64` | `.dmg` |
| macOS Apple Silicon | `macos-15` | `arm64` | `.dmg` |

- 说明：GitHub 已下线 `macos-13` 标签；当前标准 Intel 标签为 `macos-15-intel`，Apple Silicon 标签为 `macos-15`。公开仓库标准 runner 免费。
- CI 使用 Node 22 + `npm ci`（走仓库 `.npmrc` 官方源）。
- CI 权限遵循最小授权：顶层默认 `permissions: contents: read`，仅 `release` 任务单独声明 `permissions: contents: write`（用于正式标签执行 `gh release` 写入安装包）。

### 5.3 产物校验与上传
- 每个任务打包后运行 `scripts/verify-desktop-artifact.mjs`：
  - 核对精确命名的产物文件存在且体积 ≥ 10 MB。
  - Windows `.exe` 校验 `MZ` PE 文件头。
  - macOS `.dmg` 额外校验同目录解包出的 `钢琴模拟器.app` 存在，且 `Info.plist` 的 `CFBundleName`、`CFBundleDisplayName` 均为「钢琴模拟器」，并按 `CFBundleExecutable` 找到主二进制核对 `file` 输出匹配目标架构（x86_64 / arm64），在 mac 系统上执行 `codesign --verify --deep --strict`。
- 校验通过后使用 `actions/upload-artifact@v4` 上传单个安装包文件（不上传 blockmap 等中间文件），产物名形如 `piano-simulator-windows-x86_64`、`piano-simulator-macos-apple-arm64`。

## 6. 未签名包的打开方式（如实说明）

- **Windows（x86 / x86_64）**：未做商业证书签名，首次运行安装包若出现 SmartScreen 蓝色提示，点「更多信息」→「仍要运行」即可正常安装。
- **macOS（Intel / Apple Silicon）**：包已做 ad-hoc 签名但未做 Apple 公证。从浏览器或聊天软件下载后带隔离属性，若首次双击提示无法验证开发者或“已损坏”：
  1. 推荐方式：在「系统设置 → 隐私与安全性」中下滑找到该应用提示，点「仍要打开」。
  2. 或将 `.app` 拖入「应用程序」后，在终端执行一次（只对当前应用去除下载隔离标记，不关闭系统 Gatekeeper）：
     `xattr -dr com.apple.quarantine /Applications/钢琴模拟器.app`
- 若后续提供 Apple 开发者证书（`CSC_LINK` / `CSC_KEY_PASSWORD`）与公证账号，可在保持现有 CI 结构的前提下扩展正式签名与公证。

## 7. 验收标准

1. `npm run typecheck`、`npm test`（含新增协议安全单测）、`npm run build` 全部退出码 0；lock 所有 `resolved` 仍为 `registry.npmjs.org`。
2. 本机 Electron 实际启动加载 `app://bundle`：采样加载完成（`samples-ready=true`）、点击琴键音频上下文恢复并正常发声、三档力度与持久化生效、WAV/MP3 导出成功且含非空音频数据。
3. 本机通过 electron-builder 打出 macOS arm64 包并实际启动验证可运行。
4. GitHub Actions 四个矩阵任务全部成功，4 个安装包成功上传为 Artifacts 并可下载；下载后的文件大小、PE 头 / Mach-O 架构切片核对正确。
5. 本地 `git commit` 使用英文 message；除用户授权推送 `feat/piano-simulator` 以触发 CI 外，不强推、不动 `main`、不提交 `release/` 或验收临时文件。
