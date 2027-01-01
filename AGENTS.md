# AGENTS.md — 钢琴模拟器工程说明

本文件写给在本仓库工作的 AI 编码助手与开发者，记录模块边界、配置背后的原因与完成标准。仓库是浏览器（Web Audio）与 Electron 桌面双形态钢琴模拟器。用户交流语气、句式与通用编码规范遵循环境已注入的全局规则，这里不重复。

## 1. 目录职责与引用边界

各包外部成员统一通过该包的 `index.ts` 公开出口引用，包内子目录由包自己内部引用：

- `src/core/`：纯函数核心模型（音高、八度与分手、键位映射、事件模型与状态重建、延音决策、共享常量与枚举）。保持零 DOM、零 Web Audio、零 Node API 依赖，方便单测与离线渲染共用。
- `src/app/`：会话与流程逻辑（曲谱会话、倒计时、区间练习、力度决策、录音会话、回放时钟、辅助运行时）。纯状态与决策，不直接操作 DOM 或 AudioNode。
- `src/audio/`：`PianoAudioEngine`、Voice、采样加载与调度。实时演奏和离线导出共用这一个引擎类（构造入参传不同的 `BaseAudioContext`）。
- `src/input/`：键盘与指针输入控制。`src/parsers/`：MIDI（`@tonejs/midi`）与 MusicXML（DOMParser）解析。`src/storage/`：IndexedDB 录音库与 `localStorage` 偏好。`src/export/`：离线渲染、分片计划与 WAV/MP3 编码 Worker。
- `src/ui/`：React 组件、hooks、面板与样式。外部（含 `src/main.tsx`）只从 `src/ui/index.ts` 导入 `AppShell` 等公开出口，不深入引用 `components/`、`panels/` 内部文件。
- `electron/`：主进程与 preload（CommonJS `.cjs`），`electron/lib/` 放窗口运行时、协议与下载等可复用内部模块。`scripts/`：Node `.mjs` 工具脚本（对外导出需同步维护同名 `.d.mts`）与 Windows 自动化脚本。
- `tests/unit/`：Vitest 单测，统一从 `../../src/...` 或 `../../scripts/...` 相对路径导入。
- `docs/`：按需求语义分目录（`docs/piano-simulator/`、`docs/desktop-packaging/`），子目录按 `prd/`、`plan/`、`design/`、`research/` 组织，目录与文件名不带版本序号。

特殊文件与目录约定：

- `docs/piano-simulator/design/tokens.css` 是运行时样式源，`src/main.tsx` 直接 `import "../docs/piano-simulator/design/tokens.css"`。改颜色/尺寸 token 改这里；移动或改名这个文件要同步改 `src/main.tsx`。`.fig` 设计稿原地修改，不另存版本副本。
- 验收截图、报告和临时安装包放仓库外目录（例如 `~/.minimax/workspace/` 下的证据目录）。仓库只通过 Git 跟踪源码、文档与正式配置；`release/`、`dist/`、`coverage/` 已在 `.gitignore` 中。

## 2. 代码约定

- 错误通道：可预期的业务失败用命名元组首元素返回错误（如 `[err, result]`，参考 `ParseResult`、`CustomBindingResult`、`CapacityCheckResult`），由调用方显式分支处理；参数非法或内部不变量被破坏时用 `throw new Error(...)`。新增接口沿用同一风格，避免同一模块一半 throw 一半元组。
- TypeScript 严格项：`tsconfig.json` 开启 `strict`、`noUncheckedIndexedAccess`、`verbatimModuleSyntax` 和 `allowImportingTsExtensions`。数组下标取值需处理 `undefined`（用元组类型、`as const` 或先判空），类型导入写 `import type { ... }`，源码相对导入带 `.ts` 后缀。仓库未配置 ESLint，静态检查统一靠 `tsc`。
- 常量与参数：共享枚举和数值集中在 `src/core/constants.ts`（`Hand`、`EventType`、`SustainMode`、`ReservedCode` 等），桌面主进程常量在 `electron/constants.cjs`。逻辑代码引用常量而非散落字面量；函数入参超过 3 个时封装成单个参数对象（TS 类型命名 `<PascalCase函数名>Params`）。
- 成员可见性：模块内部函数默认不导出（不 `export`），只导出外部真正调用的入口。注释用简洁中文写「为什么这样设计」与边界，而不是复述代码动作。

## 3. 完成标准（每次改动交付前执行）

代码或配置改动只有同时满足下面三条才算完成：

1. `npm run typecheck`、`npm test`、`npm run build` 三条命令全部以退出码 0 结束。只跑部分测试文件通过不算全量完成。
2. 新增测试只针对高价值规则（核心状态机、容量与格式边界、协议安全、打包命名与发版规则、音频调度与延音等纯逻辑）。界面像素微调或简单文案不单独写测试文件。测试文件显式 `import { describe, it, expect, ... } from "vitest"`。
3. 改动涉及 Electron 主进程、`app://` 协议、标题条几何、preload 桥接、下载保存行为或打包配置时，单测之外补一次真实运行核验，并在结束后关闭所有测试窗口与后台进程：
   - 窗口行为：先 `npm run build`，再启动桌面应用（`npm run electron:start` 或本机打出的 `.app`），确认页面从 `app://bundle/index.html` 加载、`.piano-stage` 的 `data-samples-ready` 为 `"true"`、音频上下文可恢复 `running`。
   - macOS 安装包：执行 `node scripts/verify-desktop-artifact.mjs --platform=mac --arch=arm64 --ext=dmg`（或对应 x64）核验中文包名、`Info.plist`、CPU 架构与 `codesign --verify --deep --strict`，并真启动一次打包后的 `.app`（中文 `CFBundleName` 与 Helper 是否匹配只有真启动能验证）。

## 4. 音频、曲谱与存储的边界事实

- 曲谱支持范围：`parseScoreFile`（`src/parsers/index.ts`）支持 `.mid` / `.midi`（`ArrayBuffer`）和未压缩 `.musicxml` / `.xml`（文本）。压缩 `.mxl` 当前明确返回 `UnsupportedFormat`，尽管导入弹窗 `accept` 里列了 `.mxl`（让用户选中后能收到明确提示）。若以后要支持 `.mxl`，需要同时加解压能力和改 `src/parsers/index.ts`、`src/ui/model/file-reader.ts` 二分支读取逻辑。
- MIDI 文本 meta（轨名、曲谱名）编码：`@tonejs/midi` 的 `readString` 用 `String.fromCharCode` 逐字节映射码位，会把 UTF-8 中文读成 Latin-1 乱码。`src/parsers/midi.ts` 的 `decodeMidiMetaText` 统一把码位还原为字节后用 `TextDecoder("utf-8", { fatal: true })` 严格解码、失败保留原串（兼容 Latin-1 与 GBK）。内置 MIDI 轨名继续用 UTF-8 写入，修改解码规则时同步维护 `tests/unit/parsers.test.ts` 的非 UTF-8 回归用例。
- 存储分工：
  - `localStorage` 只存用户偏好：键位映射键名 `piano-simulator.mapping.v1`，辅助设置键名 `piano-simulator.assist.v1`（定义在 `src/storage/preferences.ts`）。
  - IndexedDB 库名 `piano-simulator-recordings`，只存音符与踏板事件的 JSON 文本（`RECORD_FORMAT_VERSION = 1`），上限 50 条或总计 50 MB（按序列化后的 UTF-8 字节数计算，见 `src/storage/limits.ts`）。修改录音事件序列化格式时，同步检查 `RECORD_FORMAT_VERSION` 与 `isRecordUsable` 的校验逻辑，保证旧数据要么兼容要么明确判为不可用。
- 实时发声与导出的关系：回放和导出都依赖 `reconstructAt` 恢复状态。导出在 `src/export/offline-render.ts` 用 `OfflineAudioContext` 按分片渲染，片首恢复踏板/延音状态并多渲染释放尾音，再截取 `[start, end)` 帧拼接。改音符释放、踏板或尾音逻辑时，同时检查实时调度和离线分片拼接两处。
- 采样与编码器许可硬约束：
  - 60 个 `.ogg` 采样来自 Salamander Grand Piano V3（作者 Alexander Holm，CC BY 3.0）。必须保留 `src/assets/licenses/Salamander-CC-BY-3.0.md`、`CC-BY-3.0.txt` 与 `THIRD_PARTY_NOTICES.md` 中的署名、来源链接和修改说明（仅选子集，未转码）。
  - MP3 编码内核 LAME 为 LGPL-2.0，因此 `src/assets/mp3.wasm` 保持独立本地文件加载（通过 `createEncoder` 传本地字节/地址），让用户可以替换自己的 WASM 重链接；保持本地加载方式，不改成在线 CDN 拉取或把 base64 内嵌进代码。

## 5. 桌面端（Electron）专属规则

改窗口、协议、标题条、签名、打包或 CI 前，先读 `docs/desktop-packaging/prd/prd.md` 与 `electron-builder.yml`、`electron/constants.cjs`。下面这些是配置本身解释不了的原因：

- Electron 精确锁定 `43.10.1`：44 及以后官方取消 `win32-ia32` 安装包。仓库 `package.json` 锁精确版本（不带 `^`）就是为了保住 Windows x86（ia32）包。升级 Electron 前先确认目标版本仍提供 `win32-ia32` 发行包，否则必须同步调整 CI 与文档。
- 桌面加载走自定义 `app://bundle` 而非 `file://`：采样 `.ogg` 和 MP3 `.wasm` 用 `fetch` 加载，`file://` 会被 CORS 拦截。`app` 特权 scheme 必须在 `app.ready` 之前注册；文件路径解析集中在 `electron/lib/dist-protocol.cjs` 并带防目录穿越检查，改协议后同步维护 `tests/unit/electron-protocol.test.ts`。`vite.config.ts` 的 `base: "./"` 也是配合这套协议与打包路径的。
- 32px 标题条几何有两份常量需手动同步：`DESKTOP_TITLE_BAR_HEIGHT` 在 `electron/constants.cjs`（主进程窗口尺寸计算）和 `src/ui/model/desktop-title-bar.ts`（渲染层布局）各定义一次。修改标题条高度或避让内边距时两处一起改，并同步单测。窗口开了 `useContentSize: true`，内容区尺寸 = 舞台尺寸 + 32（默认 `1440×932`、最小 `1024×752`），舞台内用 `topInset` 扣除标题条后仍保持 `1440×900` / `1024×720`；弹窗遮罩起点用 CSS 变量 `--desktop-title-bar-h`。
- 应用命名靠 `productName` 单源驱动：顶层 `productName: 钢琴模拟器` 同时决定 macOS 的 `.app` 目录名、`CFBundleExecutable`、`CFBundleName` 和全部 Helper 包名。Electron 运行时按 `CFBundleName` 查找 Helper，因此保持这几个值一致（只通过 `productName` 改中文名，不单独用 `mac.extendInfo` 覆盖 `CFBundleName`）。Windows 主程序与安装目录保持 ASCII 靠 `win.executableName: PianoSimulator`（`PianoSimulator.exe`、`%LocalAppData%\Programs\PianoSimulator`），而快捷方式（`nsis.shortcutName`）、安装器标题、卸载列表 DisplayName 和 exe 版本信息随 `productName` 显示中文。
- 安全与主进程稳定性：`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false` 保持开启。preload（`electron/preload.cjs`）只用 `contextBridge` 暴露最小只读接口（当前仅 `window.pianoDesktop.platform`）；新增桥接能力时按单个用途收敛方法。主进程调用 PowerShell 等外部自动化工具一律用异步 `execFile`（不要 `execFileSync`：主线程阻塞时收不到窗口消息，会和 `SetForegroundWindow` 互相等待直至 `ETIMEDOUT`）。
- 下载行为：桌面端在 `electron/lib/downloads.cjs` 拦截 `will-download` 直接存到系统下载目录，重名自动加 ` (1)` 序号，不弹保存对话框；测试可用环境变量 `PIANO_ELECTRON_DOWNLOAD_DIR` 指定临时目录。
- Windows 真机检查与 CI 触发：普通分支（含 `main`、`feat/**`）的 `push` 不触发打包或 Windows 预览工作流。改窗口外框、三钮区域或原生行为后，通过向 `main` 提 PR（或更新已有 PR）触发 `Windows Native Preview`（`.github/workflows/windows-preview.yml`）验证，它会先跑 `scripts/windows-set-resolution.ps1` 把云机分辨率设为 `1920×1080`（云机默认 1024×768 会让 1440 窗口出屏），再用 DWM 外框截图和真实鼠标事件测最小化/最大化/还原/关闭。修改 `scripts/windows-native-check.cjs` 时注意：测试入口用 `app.on("window-all-closed", e => e.preventDefault())` 保住进程把关闭报告写完，结束后用 `app.exit(...)` 按测试结果退出进程。

## 6. 版本、CHANGELOG 与正式发布（方案 B）

单一事实链：`package.json` 的 `version`（数字源）→ `CHANGELOG.md` 的 `## [x.y.z]` 段 → git tag `v<x.y.z>` → Release 标题 `钢琴模拟器 v<x.y.z>` → 安装包文件名 `piano-simulator-<version>-<os>-<arch>.<ext>`（由 `electron-builder.yml` 的 `artifactName` 生成）。README 下载表用 `<version>` 占位，避免每次发版改 README。

日常开发约定：

- 把用户可感知的改动追加到根目录 `CHANGELOG.md` 的 `## [Unreleased]` 下，按 `### 新增`、`### 变更`、`### 修复` 归类（只写有内容的分类）。条目写给使用者看，写清行为和结果，不写内部类名、commit 哈希或纯 CI 调试流水账。
- 中英文用户文档同步：改动用户可见的功能、键位、下载方式或安装说明时，`README.md`（英文）与 `README.zh.md`（中文）在同一轮一起改，两份保持相同信息结构，并保留顶部的互相跳转链接。

正式发版步骤与完成标准：

1. 确定版本号（修复升 PATCH、新功能升 MINOR、`1.0.0` 留给稳定正式版）。修改 `package.json` 的 `version`；把 `CHANGELOG.md` 的 `[Unreleased]` 内容整理进新建的 `## [x.y.z] - YYYY-MM-DD` 段，顶部保留空的 `## [Unreleased]`，并更新文件底部的 `[Unreleased]` 与 `[x.y.z]` 链接。
   - 完成标准：本地运行 `node scripts/generate-release-notes.mjs --tag=v<x.y.z>` 退出码为 0（会在 `release/release-notes.md` 生成预览正文，该目录已被 git 忽略）。
2. 跑通第 3 节的三条全量检查命令，提交版本发布 commit。征得用户明确同意后推送分支，并在该 commit 上打 tag `v<x.y.z>` 后推送 tag。
   - 完成标准：远端 tag `refs/tags/v<x.y.z>` 指向的提交里，`package.json` 的 `version` 与 CHANGELOG 对应段都存在。tag 只在本地打而不 push 不会触发 CI。
3. 在 GitHub Actions 查看 **Build Desktop Packages** 运行结果。
   - 正式标签（不含 `-rc` 或 `-test`）：四个 `build` 任务各自打包并用 `verify-desktop-artifact.mjs` 校验通过后，进入 `release` 任务。`release` 先 `actions/checkout` 取出当前 tag 文件，再运行 `generate-release-notes.mjs --packages-dir=packages`：它会核对 `tag === "v" + package.json.version`、CHANGELOG 对应段非空且无重复、4 个安装包文件齐全非空。任何一项不满足都会报错终止，不创建/修改 Release。
   - 全部通过后才执行发布：Release 不存在时用 `gh release create --title ... --notes-file ...`；已存在同名 Release 时改用 `gh release edit` 更新标题和正文，再 `gh release upload --clobber` 覆盖安装包附件。因此重跑同一 tag 可以同步新描述和新包，但修改描述必须先改 `CHANGELOG.md` 并推送对应 commit/tag 更新。
   - 预发布标签（含 `-rc` 或 `-test`）：`release` 任务被 `if:` 条件跳过，只上传 4 个 zip 形态的 Artifacts，不建 Release，也不做上面的 version 一致检查。合入 `main` 本身不会触发打包，需要正式发版时再打 `v*` tag。

## 7. 按需读取的文档指针

只在做对应类型任务时读取以下文件，日常改动无需全读：

- 改曲谱跟弹、等待/区间模式、辅助开关、录音回放、键盘映射或存储容量规则前：读 `docs/piano-simulator/prd/prd.md`（第 1–10 节按批次追加规则，后面的增量节覆盖前面的同名约定）和 `docs/piano-simulator/plan/plan.md` 的状态机与音频章节。
- 改 Electron 窗口参数、标题条避让、协议、签名或 GitHub Actions 打包策略前：读 `docs/desktop-packaging/prd/prd.md` 与 `docs/desktop-packaging/plan/plan.md`。
- 新增运行时依赖、替换采样音色、改动 LAME / MP3 WASM 构建方式前：读 `THIRD_PARTY_NOTICES.md` 和 `docs/piano-simulator/research/license-compliance.md`。
- 调整界面布局尺寸、木纹或配色时：读 `docs/piano-simulator/design/design.md` 与 `docs/piano-simulator/design/tokens.css`。
