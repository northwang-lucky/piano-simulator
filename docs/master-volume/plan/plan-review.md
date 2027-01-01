# 整体音量计划评审记录

- 日期：2027-01-01
- 首轮结论：修改后再过，存在 2 项阻断。
- 评审角色：钢琴计划评审。
- 任务：task_f84ed05615d8。

## 阻断与修订

### B1 静音恢复值不一致

原问题：文档只在点击喇叭时记录 lastNonZeroPercentRef，拖到 0 的路径无法保证恢复最近一次非零值。

处理：PRD 4.1 与 PLAN 状态步骤改为每次提交非零百分比都更新该 ref，包括拖到 0 前的最后一次。初值统一通过惰性初始化调用一次 loadMasterVolumePercent。

### B2 导出“零影响”缺少有效基线

原问题：只比较 30%、100%、200% 三档，无法发现默认增益或混音被改错。

处理：增加改动前固定基线 PCM 逐样本比对，检查 channelCount = 2 与 channelCountMode = "explicit"。默认 gain.value 由 MASTER_VOLUME_DEFAULT_GAIN 驱动，离线引擎继续使用默认 1。

## 重要问题与修订

- 音量槽与灯行覆盖：明确插槽位于灯行之后并设置 zIndex，高度不超过 60px，避免 overflow: hidden 裁切。
- 1024 净间距：按最后一盏灯右缘到音量组外框左缘量取，设计外框宽度与实测间距回写 PRD/PLAN。当前估算上限约 588px，不作为最终定稿。
- 纯映射归属：固定 src/core/volume/master-volume.ts，并从 src/core/index.ts 导出。
- 喇叭空格键：tabIndex = -1，不进入 Tab 顺序，空格继续控制手动踏板。
- CHANGELOG：明确随 v0.1.0 首发写入现有 [0.1.0] 新增，[Unreleased] 保持空段。

## 一般建议落实

- 20ms 与默认增益统一放 core 常量。
- 静音按目标值 0 与 20ms 衰减验收，不校验 AudioParam 瞬时值。
- 偏好读取使用惰性初始化，避免每次渲染读取 localStorage。
- setMasterVolume 两分支都取消旧调度，分别平滑应用和 immediate 赋值。

## 复审

复审任务：task_51857e76b3d4。结论：**通过，无阻断项**。

复审确认 B1/B2 与五条重要问题均已闭环。设计稿的外框宽度、right 值和实测净间距仍需在 UI 交付后回写 PRD/PLAN。

## 阶段二实现评审补充

初次实现把离线 voice 也接入新增的 masterGain。固定基线对比发现，额外的立体声混音与浮点舍入会改变导出样本，不能满足 B2 的逐样本一致要求。

修订为引擎内部自动识别 OfflineAudioContext：实时 voice 统一经过 masterGain；离线 voice 直连原 destination，不创建 masterGain。该机制不读取 UI 偏好，也不给 PianoAudioEngineParams 增加参数。单测同时覆盖实时接线、离线旁路及离线 setMasterVolume 不改音频图。
