# 整体音量 PRD

- 日期：2027-01-01
- 状态：阶段二实现与验收。
- 范围：整体音量控件、实时增益、静音恢复、非零音量持久化与导出边界。

## 1. 产品目标

在底部状态栏右端提供整体音量控制。用户可以调整实时试听的响度、快速静音和恢复，并在刷新后恢复上次非零音量。控件融入现有木质乐器界面，不改变曲谱区、琴键、底栏高度和左侧两盏状态灯。

本功能随 v0.1.0 首发。阶段一只确认需求、计划和视觉，阶段二验收后才讨论推送、合并和打标签。

## 2. 布局与视觉

### 2.1 位置

- 音量组放在 AssistStatusBar 木梁右端，绝对定位 right:24px，垂直居中。
- 底栏高度保持 60px，statusY 与舞台高度不变。
- AssistStatusBar 增加可选 volumeControl 插槽，PianoApp 传入独立 MasterVolumeControl。插槽位于灯行之后并设置 zIndex，避免被灯行覆盖而无法点击。
- 左侧 assist-status-row 的 left、span、flex-start、LED_ITEM_GAP 和字号/hint 自适应逻辑不改，不压缩两盏灯给音量腾位。
- 音量槽高度不超过 60px，匹配木梁 overflow: hidden，不能被裁切。
- 在 1440×900 和最小内容尺寸 1024×752（舞台内高 1024×720）下，左灯与音量组净间距至少 24px，按最后一盏灯右缘到音量组外框左缘量取。
- 设计定稿：音量组外框宽 252px、高 32px，right = 24px。喇叭按钮 32×32，滑杆轨道 152×8，滑珠 16，百分比框宽 46。
- 实测净间距：1024×720 为 357px，1440×900 为 773px。最后灯右缘均为 347，全部元素完整在底栏内。

### 2.2 控件构成

从左到右为喇叭按钮、滑杆和百分比文本：

- 喇叭使用 Icon.tsx 新增矢量图标，分正常与静音两种，不用 emoji 或 Unicode 喇叭字符。按钮触控区域至少 32×32px，aria-label 随状态为“静音”或“取消静音”。
- 图标容器为 20×20px，颜色为 #F0D9A0。正常与静音共用圆润实心喇叭身，整体高约 11–12px，避免细小尖角多边形。
- 正常态使用两道分离的圆弧声波：圆心约 (10.5,10)，半径约 4.2 与 7.0，张开约 ±40°，线宽 1.8、圆角线帽。声波与喇叭口、两道声波之间都有明显空隙。
- 静音态保留同一喇叭身，右侧换成两条独立直斜线组成的大叉，线宽 1.9、圆角线帽，不与声波叠加。
- 滑杆采用“底层深棕轨道 + 左侧已滑过亮金填充 + 金色滑珠”三层结构。填充高 8px，从轨道最左端到滑珠中心，使用 linear-gradient(180deg, var(--brass-hairline), var(--brass-mid))（#F3DC9A → #B88E3A）。
- 100% 时左段 50% 为亮金，右段 50% 保持深棕，滑珠位于轨道正中；0% 时填充宽 0、全暗轨且滑珠最左；200% 时几乎整条填满亮金。滑珠与填充终点比例均为 percent / 200。滑珠位于填充层之上，明暗分界清晰。
- 阶段二真实 CSS 直接复用 .progress-rail、.progress-fill、.progress-bead 的 token 与渐变，禁止无填充或暗色填充的轨道。
- 百分比使用 silk-text 和 mono-text，固定最小宽度容纳 200%，位数变化时文本左缘不抖动。
- 控件在 0%、50%、80%、100%、150%、200% 下均有明确状态，静音切换不改变滑杆轨道结构。

## 3. 音量规则

### 3.1 范围与曲线

- 百分比为整数，范围 0%–200%，默认 100%。
- 共享常量：MASTER_VOLUME_MIN_PERCENT = 0、MASTER_VOLUME_MAX_PERCENT = 200、MASTER_VOLUME_DEFAULT_PERCENT = 100。
- 共享时间常量：MASTER_VOLUME_SMOOTH_TIME_CONSTANT_SEC = 0.02；默认增益常量 MASTER_VOLUME_DEFAULT_GAIN = 1，与 100% 使用同一默认来源。
- 非有限数回退 100，先四舍五入并钳制到合法范围。
- 增益公式为 gain = percent / 100：0→0、50%→0.5、100%→1、150%→1.5、200%→2。
- 超过 100% 仅放大，不增加压缩器或软削波。重和弦齐奏时可能出现削波破音，用户需要自行降低音量。

### 3.2 引擎

- 实时 PianoAudioEngine 新增 masterGain，初始 gain.value = MASTER_VOLUME_DEFAULT_GAIN，并连接最终 destination。GainNode 的 channelCount = 2、channelCountMode = "explicit"，保持原立体声混音。
- 所有实时 PianoVoice 的输出统一接入 masterGain，手弹、自动演奏、跟弹、回放和辅助代弹共用同一控制。
- 离线上下文通过 startRendering 方法自动识别，PianoVoice 直接连接最终 destination，不插入 masterGain。这样保持改动前的离线音频图，避免额外混音与浮点舍入改变导出样本；PianoAudioEngineParams 不增加参数。
- setMasterVolume 默认用 setTargetAtTime，timeConstant 为 0.02 秒，避免拖动产生杂音。离线旁路时只更新目标百分比，不改变音频图。
- immediate: true 时取消未完成调度并立即设为目标值，供实时引擎初始化使用。
- 提供当前目标百分比的只读方法，便于界面和测试核对。
- 音量变化不重建 AudioContext 或 PianoAudioEngine，不中断正在播放的音符和踏板。

### 3.3 延迟加载时序

- usePianoAudio 用 ref 保存最新目标百分比，初值通过惰性初始化调用一次 loadMasterVolumePercent，避免每次渲染读取 localStorage。
- 采样加载完成并创建引擎后，先以 immediate: true 应用 ref 值，再设置 samplesReady = true。
- 用户在加载期间修改的音量直接生效，不能先按 100% 响一声再切换。
- 创建引擎的 useEffect 依赖保持 [loadAttempt]，音量 state 变化只更新 ref、界面状态和现有引擎。

## 4. 静音与持久化

### 4.1 静音恢复

- 每次提交非零百分比时都更新 lastNonZeroPercentRef，包括拖动到 0 之前的最后一次非零值；初值同样来自 loadMasterVolumePercent。
- 当前 percent > 0 时，点击喇叭先把 lastNonZeroPercentRef 记为当前值，再设为 0。
- 当前 percent = 0 时，点击喇叭恢复 lastNonZeroPercentRef。
- 直接把滑杆拖到 0% 也显示静音图标与 0%，点击喇叭仍恢复最近非零值。
- 恢复值必须在 1–200 内，异常时回退 100。
- 静音状态不跨启动保存，重开应用恢复持久化的非零音量。

### 4.2 非零音量存储

- 新 key：MASTER_VOLUME_STORAGE_KEY = "piano-simulator.master-volume.v1"，与 mapping.v1、assist.v1 独立。
- 只保存 1–200 的整数音量；0% 不写入，也不覆盖已有非零值。
- 无 localStorage、键不存在、坏 JSON、非整数或越界时读回 100。
- getItem/setItem 异常捕获并 console.warn，不阻塞界面和演奏。
- 非零修改立即保存，恢复默认映射和辅助设置互不影响。

## 5. 键盘与可访问性

- 使用 div role="slider" tabIndex={0}，aria-label="整体音量"，aria-valuemin=0，aria-valuemax=200，aria-valuenow 为当前百分比。
- 左右/上下方向键分别减少或增加 1，处理后 stopPropagation 并 preventDefault，避免页面滚动和其他快捷键。
- 字母、数字、空格、Q/E、逗号和句号全部放行给琴键和其他控制，不在滑杆上拦截。
- 点击滑杆后焦点可以留在控件上，但按 Z 仍必须发声，按 ArrowRight 只增加音量而不触发音符。
- 不使用会留焦点的裸 input[type=range]，避免 KeyboardInputController 将 HTMLInputElement 当作编辑框而屏蔽琴键。
- 喇叭按钮 tabIndex={-1}，不进入 Tab 顺序。空格不会触发喇叭按钮，仍按既有规则控制手动踏板；音量调整通过滑杆的方向键完成。

## 6. 录音、回放与导出

- 录音保存原始音符力度和踏板事件，不保存整体音量，力度值不变。
- 实时回放按当前音量通过实时引擎播放。
- 离线导出新建引擎的目标百分比默认 100%，并自动旁路 masterGain；不读取音量偏好，不接收实时音量参数。
- 同一组事件在 UI 音量 30%、100%、200% 下导出的 PCM 峰值和 RMS 与 100% 基准一致，并与改动前固定基线 PCM 逐样本一致；同时核对实时 masterGain 的 channelCount 和 channelCountMode，以及离线 voice 直连 destination，防止默认混音变化。
- 超过 100% 的纯放大只影响实时试听，不改变导出文件的原始响度。

## 7. 异常与边界

- 非有限百分比回退 100；负数钳制到 0，超过 200 钳制到 200。
- 非法持久化内容只影响当前音量读取，不抛错、不阻断应用。
- AudioContext 不支持或加载失败沿用既有错误页，不伪造可用音量控件状态。
- 当前静音只影响本次会话，不写入存储；异常恢复值回退 100。
- 桌面预览应用和 release 现有包不得被关闭或覆盖，阶段二使用独立测试目录和 profile。

## 8. 验收标准

1. 两种窗口下音量组与两盏灯不重叠、不越界，净间距至少 24px，底栏仍为 60px。
2. 0%、50%、100%、150%、200% 的增益分别为 0、0.5、1、1.5、2；其他输入按整数规则处理。
3. 加载期间调整音量不会先满音量发声，音量变化不重建引擎。
4. 喇叭静音和恢复正常，拖到 0 后也能恢复最近非零值，刷新恢复非零音量。
5. 非法存储安全回退，写入异常只警告，不影响演奏。
6. 滑杆聚焦后按 Z 正常发声，ArrowRight 只增加 1，空格和 Q/E 等仍走既有控制。
7. 实时手弹、自动演奏、跟弹、回放和辅助代弹统一受控，录音力度不变。
8. 30%、100%、200% 下导出的 PCM 与 100% 基准及改动前固定基线逐样本一致，WAV 和 MP3 可解码。静音按目标值 0 与 20ms 衰减量取，不要求 AudioParam 瞬时值立即等于 0。
9. typecheck、全部单测和 build 通过，真实 Chromium/Electron 检查完成，证据只写仓库外。
