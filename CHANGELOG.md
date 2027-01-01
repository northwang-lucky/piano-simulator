# 更新日志

本项目的所有重要变更都会记录在此文件。
格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。

日常开发把用户可感知的变化记入 `[Unreleased]`。发布正式版时，将其整理为 `## [x.y.z] - YYYY-MM-DD` 段落，并保证版本号与 `package.json` 的 `version` 一致。

## [Unreleased]

## [0.1.0] - 2027-01-01

### 新增

- 支持浏览器与 Electron 桌面两种运行方式，桌面安装包覆盖 Windows（x64 / ia32）与 macOS（Intel x64 / Apple Silicon arm64）。
- 88 键全音域钢琴（A0–C8），使用 Salamander Grand Piano V3 双层力度采样（共 60 个采样），最大支持 96 复音。
- 电脑键盘双手演奏（默认左手 C3–B3、右手 C4–B4），支持升降八度、左/右 Shift 轻弹重弹与空格手动延音；支持鼠标点击发声与自定义键位绑定。
- 曲谱导入支持 MIDI（`.mid` / `.midi`）与未压缩 MusicXML（`.musicxml` / `.xml`），提供多轨选择与左右手分手点调整；内置《小步舞曲》《卡农》《欢乐颂》三首示例曲谱。
- 提供自动演奏、自由跟弹、等待模式、区间练习四种模式，曲谱模式开始前有准备倒计时。
- 提供自动升降调、延音模式（关闭 / 持续延音 / 曲谱延音）、自动黑键、超范围自动代弹、自动按键力度五项辅助设置，修改后自动记忆。
- 底部右端新增整体音量：0%–200% 整数调节，默认 100% 原声，线性增益最高 2 倍；喇叭一键静音并恢复最近非零值，非零音量自动记忆，仅影响实时声音，不改变 WAV / MP3 导出响度；重和弦齐奏且音量超过 100% 时可能出现削波破音。
- 支持录音保存与回放（本地 IndexedDB 存储，上限 50 条 / 50 MB），可导出 WAV 与 MP3 音频。
- 桌面端提供 32px 深胡桃木纹窄标题栏，保留 macOS 原生红绿灯与 Windows 原生窗口控制按钮；导出的音频直接保存到系统「下载」目录，重名自动加序号避免覆盖。
- GitHub Actions 自动构建四个平台架构安装包；正式 `v*` 标签自动从本文件提取更新说明并发布 GitHub Release。

### 变更

- 应用中文名统一为「钢琴模拟器」：macOS 应用包、Dock、启动台与菜单栏显示中文名；Windows 桌面与开始菜单快捷方式显示中文名，主程序保持 `PianoSimulator.exe`。
- 桌面端通过自定义 `app://bundle` 协议加载页面与采样，保证本地音频与 MP3 编码器正常读取。
- 应用图标中的音符改为倾斜符头与弧尾八分音符造型，替换原直角方块符尾样式，小尺寸下更清晰。

### 修复

- 修复 MIDI 曲谱里 UTF-8 中文轨名显示成乱码的问题，内置《小步舞曲》《欢乐颂》的「右手旋律」「左手伴奏」正常显示中文，同时保留 Latin-1、GBK 等原有非 UTF-8 编码的显示行为。

[Unreleased]: https://github.com/northwang-lucky/piano-simulator/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/northwang-lucky/piano-simulator/releases/tag/v0.1.0
