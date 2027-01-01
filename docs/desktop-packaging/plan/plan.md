# Electron 桌面版与 GitHub Actions 打包实现与使用计划（PLAN）

## 概览

在 `feat/piano-simulator` 分支上推进实现，文档独立存放于 `docs/desktop-packaging/`。CI 不在分支推送时自动打包：平时本地提交开发，需要新安装包时通过手动 `workflow_dispatch`、面向 `main` 的 PR，或预发布标签 `v*-rc*` / `v*-test*` 触发打包（只传 Artifacts）；正式发版推不含 `-rc`/`-test` 的 `v*` 标签自动建 Release。

## 1. 文件结构与职责

- `electron/constants.cjs`：协议名、主机名、默认窗口尺寸、背景色、MIME 表等命名常量出口。
- `electron/lib/dist-protocol.cjs`：纯函数静态路径解析与 Content-Type 查找（防目录穿越、404 与路由回退区分）。
- `electron/main.cjs`：主进程入口（协议注册、请求处理、菜单、单实例锁、窗口生命周期、`titleBarStyle: 'hidden'` + `useContentSize` + 高度补偿、Windows `titleBarOverlay`）。
- `electron/preload.cjs`：沙箱 preload，只通过 `contextBridge` 暴露只读 `window.pianoDesktop.platform`。
- `electron/after-sign.cjs`：macOS 未配置正式签名身份时执行 ad-hoc 重签。
- `src/ui/AppShell.tsx` + `src/ui/components/DesktopTitleBar.tsx`：桌面外壳与 32px 木纹标题窄条；`AppShell` 仅在 Electron 环境渲染窄条并给 `PianoApp` 传 `topInset = 32`，浏览器原样渲染 `PianoApp`。
- `src/ui/model/desktop-title-bar.ts`：窄条高度、左右原生按钮避让内边距与舞台高度换算纯函数（含单测）。
- `src/ui/styles/desktop-title-bar.css`：窄条木色纹理、丝印文字与 `-webkit-app-region: drag` 拖拽样式。
- `scripts/electron-dev.mjs`：开发联调脚本（自动分配空闲端口起 Vite dev server → 等待 HTTP 200 → 启动 Electron → 退出联动清理子进程）。
- `scripts/verify-desktop-artifact.mjs`：CI 与本地共用的产物核验脚本（含导出纯函数 `expectedArtifactFileName` 与 `verifyDesktopArtifact` 便于单测）。
- `electron-builder.yml`：electron-builder 打包配置。
- `build/icon.png`、`build/icon.icns`、`build/icon.ico`：应用图标。
- `.github/workflows/build-desktop.yml`：GitHub Actions 四架构矩阵打包工作流。
- `tests/unit/electron-protocol.test.ts`：`app://` 协议路径安全与 MIME 单测。

修改的既有文件（仅最小接线）：
- `package.json`：加 `"main": "electron/main.cjs"`，`devDependencies` 加精确版本 `electron: 43.10.1` 与 `electron-builder: 26.18.0`，`scripts` 增加桌面脚本，原有 `dev/build/test/typecheck` 不动。
- `vite.config.ts`：加 `base: "./"`。
- `.gitignore`：增加 `release/`（保留原有忽略项不动）。
- `src/ui/PianoApp.tsx`：新增可选属性 `topInset`（默认 0）并据此偏移舞台 `top` 与高度；`src/ui/hooks/use-window-size.ts` 增加可选 `topInset` 扣除高度；`src/ui/styles/panels.css` 的 `.modal-scrim` 起点用 `var(--desktop-title-bar-h, 0px)`；`src/main.tsx` 改挂公开壳组件 `AppShell`。

## 2. 常用本地命令

| 命令 | 用途 |
| --- | --- |
| `npm run electron:dev` | 自动起 Vite 开发服务器并打开 Electron 桌面窗口（改代码热更新） |
| `npm run build && npm run electron:start` | 用生产构建产物 `dist/` 启动 Electron（走 `app://bundle`） |
| `npm run electron:pack:dir` | 本机快速生成免安装 `.app` 目录用于冒烟检查 |
| `npm run electron:pack:mac` | 本机打 macOS DMG（无证书时走 ad-hoc 签名） |
| `npm run electron:pack:win` | 在 Windows 或 CI 上打 Windows NSIS 安装包 |
| `node scripts/verify-desktop-artifact.mjs --platform=mac --arch=arm64 --ext=dmg` | 手动核验指定平台产物 |
| `node scripts/generate-release-notes.mjs --tag=v<version>` | 本地预览正式 Release 标题与正文（写入 `release/release-notes.md`，目录已忽略） |

说明：部分新版 npm 默认拦截依赖安装脚本（allowScripts 提示）时，如 `node_modules/electron/dist` 尚未生成，可执行一次 `node node_modules/electron/install.js` 下载官方 Electron 二进制。electron-builder 打包时会自己下载对应平台架构的 Electron 发行包，不依赖本机 `node_modules/electron/dist`。

## 3. GitHub CI 触发与取包指南

1. 触发方式（推普通分支如 `feat/**` **不会**触发）：
   - 工作流已在 `main` 上时：Actions 页面选 **Build Desktop Packages** → **Run workflow** 手动指定分支运行，只上传 Artifacts。
   - 工作流还没合入 `main` 时想手动打一次：推送预发布标签（例如 `git tag v0.1.0-rc.1 && git push origin v0.1.0-rc.1`）。预发布标签带 `-rc` 或 `-test`，只打包上传 Artifacts，**不会创建 Release**（用完标签由你决定是否删远端标签，不自动删）。
   - 向 `main` 提 Pull Request：自动打包验证并上传 Artifacts。
2. 四个并行任务全部通过后，在该次运行页面底部 **Artifacts** 区域可分别下载：
   - `piano-simulator-windows-x86_64`（Windows x86_64 安装程序，内含 `.exe`）
   - `piano-simulator-windows-x86`（Windows x86 32 位安装程序，内含 `.exe`）
   - `piano-simulator-macos-intel-x64`（macOS Intel DMG，内含 `.dmg`）
   - `piano-simulator-macos-apple-arm64`（macOS Apple Silicon DMG，内含 `.dmg`）
   - 注：GitHub 的 Artifacts 下载为 zip 压缩包，解压后即可得到对应安装文件。
3. 正式发布版本（自动从 `CHANGELOG.md` 生成 Release）：
   - 先把 `package.json` 的 `version` 改成目标版本（如 `0.1.0`），并把 `CHANGELOG.md` 中 `[Unreleased]` 的内容整理为 `## [0.1.0] - YYYY-MM-DD` 段落（更新底部链接）。本地可先运行 `node scripts/generate-release-notes.mjs --tag=v0.1.0` 确认能生成正文。
   - 提交后推送代码分支（普通分支 push 本身不触发打包），再在该提交上推送**不含 `-rc` / `-test`** 的 `v*` 标签（如 `git tag v0.1.0 && git push origin v0.1.0`）。
   - 四个打包任务全部通过后，`release` 任务先 checkout 代码并运行 `scripts/generate-release-notes.mjs --tag="$GITHUB_REF_NAME" --packages-dir=packages`：核对 tag 与 `package.json` version 一致、CHANGELOG 对应段非空、4 个安装包齐全非空。任一不满足都会失败且不建 Release。
   - 校验通过后自动创建或更新 GitHub Release：标题 `钢琴模拟器 v0.1.0`，正文来自 CHANGELOG 对应段加固定下载与打开说明；4 个安装包本体（`.exe` / `.dmg`）直接挂在 Release Assets 下，无需解压外层 zip。若重跑同一 tag 且 Release 已存在，会先用 `gh release edit` 更新标题与正文，再覆盖上传同名附件。

## 4. 实施步骤与验收记录

1. 编写 Electron 主进程、协议层、开发脚本与单测，调整 `vite.config.ts` 与 `package.json`。
2. 生成并人工核对 `icon.png` / `icon.icns` / `icon.ico`。
3. 编写 `electron-builder.yml` 与 `.github/workflows/build-desktop.yml`，编写本目录 PRD/PLAN。
4. 本地验证：typecheck、vitest 全量通过；`npm run build` 后启动 Electron 用 CDP 检查采样加载、键盘发声力度、设置持久化、WAV/MP3 导出与窗口尺寸。
5. 本机 `electron-builder --mac dmg --arm64` 打包实测，挂载 DMG 或运行 `.app` 验证可启动、采样可加载。
6. 本地英文提交后推送 `feat/piano-simulator` 触发 GitHub Actions，确认 4 个 job 全部成功，下载 4 个 CI 产物并用脚本/工具核对平台与架构，最后向用户交付产物与运行链接。
