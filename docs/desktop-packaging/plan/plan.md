# Electron 桌面版与 GitHub Actions 打包实现与使用计划（PLAN）

## 概览

在 `feat/piano-simulator` 分支上直接推进实现，文档独立存放于 `docs/desktop-packaging/`。先完成本地代码与配置、单测、本机 Electron 实测与 macOS arm64 打包实测，本地英文提交后推送 `feat/piano-simulator` 触发 GitHub Actions 四架构打包，最后下载 4 个 CI 产物核验并交付。

## 1. 文件结构与职责

- `electron/constants.cjs`：协议名、主机名、默认窗口尺寸、背景色、MIME 表等命名常量出口。
- `electron/lib/dist-protocol.cjs`：纯函数静态路径解析与 Content-Type 查找（防目录穿越、404 与路由回退区分）。
- `electron/main.cjs`：主进程入口（协议注册、请求处理、菜单、单实例锁、窗口生命周期）。
- `electron/after-sign.cjs`：macOS 未配置正式签名身份时执行 ad-hoc 重签。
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

## 2. 常用本地命令

| 命令 | 用途 |
| --- | --- |
| `npm run electron:dev` | 自动起 Vite 开发服务器并打开 Electron 桌面窗口（改代码热更新） |
| `npm run build && npm run electron:start` | 用生产构建产物 `dist/` 启动 Electron（走 `app://bundle`） |
| `npm run electron:pack:dir` | 本机快速生成免安装 `.app` 目录用于冒烟检查 |
| `npm run electron:pack:mac` | 本机打 macOS DMG（无证书时走 ad-hoc 签名） |
| `npm run electron:pack:win` | 在 Windows 或 CI 上打 Windows NSIS 安装包 |
| `node scripts/verify-desktop-artifact.mjs --platform=mac --arch=arm64 --ext=dmg` | 手动核验指定平台产物 |

说明：部分新版 npm 默认拦截依赖安装脚本（allowScripts 提示）时，如 `node_modules/electron/dist` 尚未生成，可执行一次 `node node_modules/electron/install.js` 下载官方 Electron 二进制。electron-builder 打包时会自己下载对应平台架构的 Electron 发行包，不依赖本机 `node_modules/electron/dist`。

## 3. GitHub CI 触发与取包指南

1. 推送到 `feat/**` 分支或手动触发后，在 GitHub 仓库 Actions 页面选择 **Build Desktop Packages**。
2. 四个并行任务全部通过后，在该次运行页面底部 **Artifacts** 区域可分别下载：
   - `piano-simulator-windows-x86_64`（Windows x86_64 安装程序，内含 `.exe`）
   - `piano-simulator-windows-x86`（Windows x86 32 位安装程序，内含 `.exe`）
   - `piano-simulator-macos-intel-x64`（macOS Intel DMG，内含 `.dmg`）
   - `piano-simulator-macos-apple-arm64`（macOS Apple Silicon DMG，内含 `.dmg`）
   - 注：GitHub 的 Artifacts 下载为 zip 压缩包，解压后即可得到对应安装文件。
3. 工作流合入 `main` 后，也可以在 Actions 页面直接点 **Run workflow** 手动指定分支运行（`workflow_dispatch`）。
4. 正式发布版本时，在本地或远端打 `v*` 标签并推送（例如 `git tag v0.1.0 && git push origin v0.1.0`）：四个任务全部通过后会自动创建对应 GitHub Release，4 个安装包本体（`.exe` / `.dmg`）会直接挂在 Release Assets 下，无需解压外层 zip。

## 4. 实施步骤与验收记录

1. 编写 Electron 主进程、协议层、开发脚本与单测，调整 `vite.config.ts` 与 `package.json`。
2. 生成并人工核对 `icon.png` / `icon.icns` / `icon.ico`。
3. 编写 `electron-builder.yml` 与 `.github/workflows/build-desktop.yml`，编写本目录 PRD/PLAN。
4. 本地验证：typecheck、vitest 全量通过；`npm run build` 后启动 Electron 用 CDP 检查采样加载、键盘发声力度、设置持久化、WAV/MP3 导出与窗口尺寸。
5. 本机 `electron-builder --mac dmg --arm64` 打包实测，挂载 DMG 或运行 `.app` 验证可启动、采样可加载。
6. 本地英文提交后推送 `feat/piano-simulator` 触发 GitHub Actions，确认 4 个 job 全部成功，下载 4 个 CI 产物并用脚本/工具核对平台与架构，最后向用户交付产物与运行链接。
