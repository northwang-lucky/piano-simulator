# 整体音量实施 PLAN

- 日期：2027-01-01
- 状态：阶段二实现与验收。
- 基线：feat/piano-simulator，HEAD a8805d5cadfe88b29c2a1afff8de805d88cc6506。
- 约束：不修改 .npmrc、lock、AGENTS.md 或依赖；不创建提交，不推送，不打标签。

## 1. 文件所有权

### 开发角色

- src/core/constants.ts：新增音量范围、默认值、MASTER_VOLUME_DEFAULT_GAIN = 1 与 MASTER_VOLUME_SMOOTH_TIME_CONSTANT_SEC = 0.02，引擎统一引用。
- src/core/volume/master-volume.ts：固定为唯一纯映射模块，从 src/core/index.ts 导出百分比规范化与 gain 计算。
- src/audio/engine.ts：masterGain 创建、voice 输出改接、setMasterVolume 与读取方法。
- src/storage/preferences.ts：MASTER_VOLUME_STORAGE_KEY、loadMasterVolumePercent、saveMasterVolumePercent。
- tests/unit：只补高价值规则，包括映射、默认导出增益、平滑/immediate 时序、偏好校验和离线响度不变。

### 前端开发角色（仅 src/ui）

- components/Icon.tsx：正常与静音 SVG。
- components/AssistStatusBar.tsx：可选 volumeControl 插槽和 right:24px 容器，左灯行代码不改。
- components/MasterVolumeControl.tsx：喇叭、role="slider"、百分比、键盘和指针交互。
- hooks/use-piano-audio.ts：音量 state/ref、引擎初始化 immediate 应用和公开控制接口。
- PianoApp.tsx：组装音量组，保证实时状态与引擎一致。
- 样式：木纹轨道、金珠、固定百分比宽度、静音与焦点样式，不引入原生蓝白滑杆。

主会话负责接口冻结、文档、评审、集成和验收协调，不写实现代码。

## 2. 接口契约

### 2.1 纯映射

- normalizeMasterVolumePercent(input): number。非有限数回退 100，四舍五入后钳制到 0–200。
- masterVolumeGain(percent): number。返回 percent / 100 的线性增益。

### 2.2 引擎

- 私有 masterGain: GainNode | null。实时上下文构造时创建并连接 destination，PianoVoice 统一接入该节点。GainNode channelCount = 2、channelCountMode = "explicit"，初始 gain.value 由 MASTER_VOLUME_DEFAULT_GAIN 驱动。
- 通过 context.startRendering 是否为函数识别离线上下文；离线不创建 masterGain，voice 直连原 destination，保持改动前音频图与导出 PCM。判定放在引擎内部，PianoAudioEngineParams 保持原结构。
- setMasterVolume(percent, options?: { immediate?: boolean }): void。实时两分支都在 context.currentTime 取消旧调度；普通分支用 setTargetAtTime 平滑，immediate 分支直接 setValueAtTime。离线旁路时只更新目标百分比。
- getMasterVolumePercent(): number，返回当前目标值而非瞬时 AudioParam 数值；实时与离线初始值均为 100。

### 2.3 usePianoAudio

- masterVolumePercent: number。
- setMasterVolumePercent(percent: number): void。
- toggleMasterMute(): void。
- muted 直接由 masterVolumePercent === 0 派生，避免多源状态。
- ref 保存最新目标值和 lastNonZeroPercentRef，创建引擎的 useEffect 依赖仍为 [loadAttempt]。

### 2.4 存储

- MASTER_VOLUME_STORAGE_KEY = "piano-simulator.master-volume.v1"。
- loadMasterVolumePercent(storage?) 只接受 1–200 整数，其他情况回退 100。
- saveMasterVolumePercent(percent, storage?) 忽略 0 和非法值，异常 console.warn。

## 3. 状态同步时序

1. 挂载时用惰性初始化只调用一次 loadMasterVolumePercent，初始化 state、当前 ref 和 lastNonZeroPercentRef，避免每次渲染读取存储。
2. 加载采样期间，用户修改只更新 state/ref 和已有引擎；引擎尚未创建时不重建上下文。
3. 采样完成后创建 PianoAudioEngine，立即用 immediate: true 应用 ref，再设置 samplesReady = true。
4. 后续修改通过 normalize 计算最终百分比，更新 ref/state，并调用现有引擎 setMasterVolume 平滑应用。
5. 每次提交非零百分比都更新 lastNonZeroPercentRef 并同步保存；0% 只更新界面与引擎，不写存储。拖到 0 前的最后非零值因此保留，点喇叭恢复该值而非旧存储值。
6. 点击静音切到 0；再次点击恢复 lastNonZeroPercentRef。刷新按存储恢复，静音本身不持久化。

## 4. 键盘与视觉实现

- 采用 div role="slider"，四向 Arrow 键只处理 ±1，其他键全部放行。
- 指针拖动按滑杆有效宽度计算比例，再规范化到整数；静音只改变图标和数值，不销毁滑杆。
- 喇叭触控区域至少 32×32px，百分比固定最小宽度容纳 200%。
- 图标容器固定 20×20px，颜色 #F0D9A0。正常与静音共用圆润实心喇叭身，高约 11–12px；正常态两道分离圆弧声波，半径约 4.2/7.0、张开 ±40°、线宽 1.8 圆角线帽；静音态为两条独立直斜线组成的大叉，线宽 1.9 圆角线帽。
- 滑轨使用底层深棕轨道、左侧亮金填充和滑珠三层结构。填充高 8px，从轨道最左到滑珠中心，直接使用 .progress-fill 的 #F3DC9A → #B88E3A 渐变。100% 位于轨道正中、左段 50% 亮、0% 无填充、200% 几乎全亮；滑珠与填充终点比例均为 percent / 200。
- 木纹轨道与金珠复用现有 token 和 progress 风格，静音使用同色系暗态，不增加新色板。真实 CSS 直接复用 .progress-rail、.progress-fill、.progress-bead 的 token 与渐变。
- 音量槽位于灯行之后并设置 zIndex，高度不超过 60px，确保 overflow: hidden 不裁切且按钮可点击。
- 喇叭按钮 tabIndex={-1}，空格继续控制手动踏板，不触发按钮。
- 在 1440×900 与 1024×752 内容尺寸下实测左侧自然宽度、音量组外框和净间距 ≥24px，最终宽度使用第 7 节已回写的定稿值。

## 5. 测试计划

### 5.1 单测

- 百分比规范化、边界和 gain 基准点。
- 实时默认 masterGain = 1、setTargetAtTime 与 immediate 赋值、读取目标值。
- 输出接线与实时统一受控；离线不创建 masterGain、voice 直连 destination，普通与 immediate 调用均不改变离线图。
- 非零偏好往返、非法读取、0 忽略、异常 warn、无 localStorage。
- 静音恢复和拖到 0 后恢复，lastNonZeroPercentRef 异常回退。
- 同一事件在 30%、100%、200% 下离线 PCM 峰值/RMS 一致，并与改动前固定基线 PCM 逐样本一致；同时检查实时 GainNode 的 channelCount 与 channelCountMode，避免三档一致但默认混音仍被改变。

### 5.2 真实浏览器与 Electron

- 1440×900 和 1024×752 底栏边界、两灯与音量净间距、200% 文本不抖。
- 加载中修改音量不突冲，state/ref/engine 同步，音量变化不重建引擎。
- 喇叭静音恢复、拖 0 恢复、刷新非零恢复、非法存储和写异常不阻断。
- 滑杆聚焦后 Z 发声，ArrowRight 只加 1，空格/QE/逗号句号保持原行为。
- 手弹、自动演奏、跟弹、回放与辅助代弹统一受控，录音力度不变。
- 30%、100%、200% 下导出 PCM 与 100% 一致，WAV/MP3 可解码。
- 使用动态端口和独立 profile，不关闭 PID 88635，不覆盖 release，结束后清理自己的进程。
- 证据统一写 /Users/bytedance/.minimax/workspace/piano-verification-evidence/master-volume/。

## 6. 文档与发版同步（阶段二）

- CHANGELOG.md 因本功能随 v0.1.0 首发，在现有 [0.1.0] 的“新增”加入整体音量、200% 范围、静音恢复、非零持久化和实时/导出差异；[Unreleased] 保持空段，避免 Release Notes 漏项。
- README.md 与 README.zh.md 以相同结构补充滑杆、喇叭、200% 上限和破音风险提示。
- 如需补文档指针，阶段二再更新 AGENTS.md 一行，不在阶段一修改。
- 阶段二完成后才创建本地英文 commit，验收后再讨论推送、合并 main 和 v0.1.0 tag。

## 7. 设计结果回写与阶段一停止条件

- UI 定稿已回写：音量组外框宽 252px、高 32px，right = 24px。喇叭按钮 32×32，轨道 152×8，滑珠 16，百分比框宽 46。
- 实测净间距：1024×720 为 357px，1440×900 为 773px。最后灯右缘均为 347，均超过 ≥24px 的要求，不再使用“约 588px”的估算值。

## 8. 阶段一停止条件

- 只新增 docs/master-volume/** 和必要的原地设计稿改动，不修改 src/、tests/ 或 AGENTS.md。
- 计划评审问题全部修订并留结论。
- 交付 1440×900、1024×720 全景和底栏三态对比三张仓库外 PNG。
- 完成后停止，等待用户确认视觉与 PRD/PLAN，不进入实现。
