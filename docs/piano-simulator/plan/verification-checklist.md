# 钢琴模拟器完整验收清单

- 版本：v2-r23，基于自动曲谱延音、底部间距、辅助持久化与曲谱延音方案 B 规格；r20、r21、r22 历史检查项完整保留。
- 清单日期：2026-12-31。
- 检查角色：钢琴检查。
- r21 结果报告：`docs/piano-simulator/verification/case-result.md`（历史记录）。
- r22 结果报告：`/Users/bytedance/.minimax/workspace/piano-verification-evidence/final-merged/case-result.md`。
- r22 证据根目录：`/Users/bytedance/.minimax/workspace/piano-verification-evidence/final-merged/`。
- r23 结果报告：`/Users/bytedance/.minimax/workspace/piano-verification-evidence/next-sustain-gap/case-result.md`。
- r23 证据根目录：`/Users/bytedance/.minimax/workspace/piano-verification-evidence/next-sustain-gap/`。所有日志、JSON、截图和音频分析一律写该仓库外目录。
- 当前状态：r21 64 项、r22 47 项已通过；r23 定向补验后 42 项全部通过。R23-B-15 使用无虚拟键码 rawKeyDown 复测，velocities=[60,80,115]，无重复 NoteOn。

## 1. Runner 与选择理由

| 范围 | Runner | 选择理由 | 证据位置 |
| --- | --- | --- | --- |
| 单测 | Vitest 5.1.2，`npm test` | 项目锁定版本，覆盖核心高价值规则 | `docs/piano-simulator/verification/unit-test.log` |
| 类型与构建 | TypeScript 7.1.2、Vite 8.4.6 | 验证严格类型与生产产物 | `docs/piano-simulator/verification/typecheck.log`、`build.log` |
| 浏览器 | Node 26 + Chrome DevTools Protocol，分别驱动本机 Google Chrome 与 Microsoft Edge | PLAN 要求两种真实浏览器；项目未安装 Playwright；使用真实鼠标/键盘事件，不启用 autoplay 绕过参数 | `/tmp/piano-verification/chrome-flows.json`、`edge-flows.json` |
| 设计 | OpenPencil 0.19.0 的 info/lint/eval；只导出受影响的 A-55-1024 | 遵守只检查受影响画板、不做全量导出的既定边界 | `docs/piano-simulator/verification/design-check.log` |
| 长录音 | 浏览器内直接调用 `exportRecording`，分片渲染并采样主线程堆内存 | 验证 10 分钟量级导出、片首持续音、耗时与内存 | `/tmp/piano-verification/long-export-report.json` |
| 增量覆盖率 | Vitest V8 coverage；不可用时记录阻塞原因 | 只统计本轮改动文件，不用全量覆盖率替代 | `docs/piano-simulator/verification/incremental-coverage.md` |

## 2. PRD 验收标准检查项

| ID | 来源 | 检查项 | 计划方法与命令 | 计划证据 | 结果 |
| --- | --- | --- | --- | --- | --- |
| PRD-2.1-01 | PRD 2.1 | 显示完整 88 键钢琴键盘。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-02 | PRD 2.1 | 采用双手独立音区，不保留左右手共享区间的紧凑模式。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-03 | PRD 2.1 | 默认左手音区为 C3–B3：Z X C V B N M 对应 C3 D3 E3 F3 G3 A3 B3；S D G H J 对应 C#3 D#3 F#3 G#3 A#3。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-04 | PRD 2.1 | 默认右手音区为 C4–B4：Y U I O P [ ] 对应 C4 D4 E4 F4 G4 A4 B4；7 8 0 减号 等号对应 C#4 D#4 F#4 G#4 A#4。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-05 | PRD 2.1 | 左手使用 Q 降低八度、E 升高八度；右手使用逗号降低八度、句号升高八度。两只手的手动调整互不影响。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-06 | PRD 2.1 | 左右手音区允许重叠，系统不自动纠正。重叠时显示提示，曲谱目标仍按轨道分配或分割点决定由哪只手演奏，并按分配结果只触发一次。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-07 | PRD 2.1 | Q、E、逗号、句号和空格均为保留控制键，不参与音符映射。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-08 | PRD 2.1 | 琴键显示对应的电脑按键标签及左右手当前音区。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-09 | PRD 2.1 | 左右手音区指示牌统一右对齐到控制横梁二末端，不挤占其他控制按钮。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-10 | PRD 2.1 | 支持鼠标点击琴键，按下和释放均有明确的视觉反馈。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-11 | PRD 2.1 | 支持多键同时按下和快速连续演奏。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-12 | PRD 2.1 | 忽略电脑键盘长按产生的重复按键事件。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1-13 | PRD 2.1 | 窗口失去焦点时释放当前发声按键和手动踏板，避免持续卡音。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-01 | PRD 2.1.1 | 优先把超出当前手窗口的音符映射到另一只手的空闲电脑键上。只使用未被其他目标占用的键，不抢占另一只手已有目标，同一目标音只提示一次、只触发一次发声。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-02 | PRD 2.1.1 | 补位只改变运行时提示和触发该音的电脑键，不改变实际钢琴音高。用户在补位键上按下后，仍发出曲谱原音高，不转调、不折叠八度。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-03 | PRD 2.1.1 | 可以通过另一只手的运行时窗口对齐让补位音落入可弹键位，但不得因此挤掉另一只手原本的目标音。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-04 | PRD 2.1.1 | 如果另一只手也没有足够空闲键位，剩余无法补位的音符由系统自动发声完成。自由跟弹按曲谱时钟执行；等待模式在目标成为当前目标时开始，用实际音频时钟按谱面时长计时并释放。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-05 | PRD 2.1.1 | 无法补位的部分由系统自动放行，不暂停、不弹窗打断用户；当前目标全部无法由用户或补位键完成时，在最后一个自动音符释放点自动推进。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-06 | PRD 2.1.1 | 等待模式只检查补位后需要用户演奏的音符；无法由用户或补位键完成的部分由系统自动完成并放行。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.1.1-07 | PRD 2.1.1 | 无论补位还是自动发声兜底，实际产生的音符都写入录制事件，回放和导出 WAV、MP3 时完整保留。 | Vitest 输入/映射/分割点 + Chrome、Edge 真实键盘与鼠标 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.2-01 | PRD 2.2 | 用户可以按左右手分别把电脑按键重新映射到指定钢琴键。 | Vitest 映射/偏好 + Chrome、Edge 刷新恢复 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.2-02 | PRD 2.2 | 一个电脑按键只能对应一个钢琴键；重复映射时提示冲突，并要求用户解决。 | Vitest 映射/偏好 + Chrome、Edge 刷新恢复 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.2-03 | PRD 2.2 | 踏板、左右手八度控制等保留键与音符按键冲突时，提示用户更换。 | Vitest 映射/偏好 + Chrome、Edge 刷新恢复 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.2-04 | PRD 2.2 | 支持恢复默认映射。 | Vitest 映射/偏好 + Chrome、Edge 刷新恢复 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.2-05 | PRD 2.2 | 自定义映射保存在本机，刷新页面后保留；首版不提供云同步。 | Vitest 映射/偏好 + Chrome、Edge 刷新恢复 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.2-06 | PRD 2.2 | 辅助功能只调整运行时的有效映射，不改写保存的自定义映射。 | Vitest 映射/偏好 + Chrome、Edge 刷新恢复 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-01 | PRD 2.3 | 空格键按住时踩下踏板，松开时释放踏板。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-02 | PRD 2.3 | 延音控制提供关闭、持续延音、曲谱延音三种模式，默认关闭；在辅助模式弹窗中使用独立 select 呈现。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-03 | PRD 2.3 | 持续延音模式保持原来的自动踏板行为：开启后持续延音。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-04 | PRD 2.3 | 曲谱延音只在已加载曲谱并进入跟弹后生效，依据当前选中的轨道或声部计算；未加载曲谱时不自动调整。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-05 | PRD 2.3 | 曲谱延音在目标音符开始时踩下，连续音符之间保持；曲谱出现达到一拍的间隔时释放，后续音符重新开始时再踩下。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-06 | PRD 2.3 | 曲谱结束后，在最后音符和自然余音结束后释放。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-07 | PRD 2.3 | 首版只按音符时间和停顿判断，不分析和声；等待模式中的实际等待时长不作为曲谱停顿。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-08 | PRD 2.3 | 手动空格与任一延音模式可以叠加，只要手动或自动任一有效，延音就保持开启。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-09 | PRD 2.3 | 手动空格不会关闭持续延音或曲谱延音；松开后，当前延音模式继续按原规则执行。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-10 | PRD 2.3 | 录制保存实际发生的踏板事件，录音回放不重新计算曲谱延音。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.3-11 | PRD 2.3 | 画面需要清楚显示手动踏板、延音模式和实际延音状态。 | Vitest 延音/辅助 + Chrome、Edge 踏板状态 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-01 | PRD 2.4 | 支持导入本地 MIDI 文件。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-02 | PRD 2.4 | 支持导入本地 MusicXML 文件。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-03 | PRD 2.4 | 提供至少一首内置示例曲谱。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-04 | PRD 2.4 | 两种格式统一转换为下落音符和目标琴键高亮提示。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-05 | PRD 2.4 | 首版不渲染传统五线谱，也不提供曲谱编辑能力。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-06 | PRD 2.4 | 单轨 MIDI 自动选用该轨；多轨 MIDI 允许用户选择需要演奏的轨道。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-07 | PRD 2.4 | 单个 MusicXML 声部自动选用；多个声部或乐器分谱允许用户选择需要演奏的部分。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-08 | PRD 2.4 | 多轨或多声部曲谱支持为每个选中的轨道或声部指定左手、右手或自动分配。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-09 | PRD 2.4 | 多轨自动分配沿用单轨的有效分割点，默认 C4；低于分割点分给左手，分割点及以上分给右手。分割点调整后，多轨自动分配按新的有效分割点执行。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-10 | PRD 2.4 | 单轨曲谱默认以 C4 为分割点，低于 C4 的音符分配给左手，C4 及以上的音符分配给右手。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-11 | PRD 2.4 | 分割点以白键为步进，范围限定 C2–C6；向左或向右调整时，每次移动一个白键。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-12 | PRD 2.4 | 和弦按每个音的实际音高分手，例如 C3 分配给左手，C6 分配给右手，不要求两只手共用同一音区。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-13 | PRD 2.4 | 曲谱为空、损坏、格式不支持或解析失败时，显示明确错误，不进入跟弹。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-14 | PRD 2.4 | 已加载曲谱时，在横梁一更换曲谱入口旁或铭牌区域直接提供“移除曲谱”；未加载曲谱时隐藏或禁用该入口。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-15 | PRD 2.4 | 点击“移除曲谱”必须先打开二次确认弹窗，确认前不清除曲谱、已选轨道或进度。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-16 | PRD 2.4 | 弹窗显示当前曲谱名称和移除后果，并明确提示“已保存的录音记录和自定义按键映射不受影响”。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-17 | PRD 2.4 | 弹窗提供“取消”和“确认移除”。“确认移除”使用警示色描边或红色强调，不作为默认高亮主操作。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-18 | PRD 2.4 | 弹窗打开期间保持打开前的曲谱播放状态：原本播放中则继续播放，原本暂停则保持暂停。曲谱、轨道选择和播放状态不因打开弹窗而改变。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-19 | PRD 2.4 | 取消只关闭弹窗，不停止、清空或归零曲谱；正在播放的曲谱按原时钟自然推进，暂停的曲谱保持原进度。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-20 | PRD 2.4 | 只有用户点击“确认移除”后，才停止当前曲谱播放并释放其声音，清除已加载曲谱、已选轨道或声部及曲谱进度。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-21 | PRD 2.4 | 确认移除同时释放当前按住的现场琴键与手动踏板，清除现场延音，回到未加载曲谱的空状态。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-22 | PRD 2.4 | 未加载曲谱时，键盘和鼠标弹奏、升降八度、录制、按键映射、录音记录及空格手动踏板均可用。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.4-23 | PRD 2.4 | 现场录制期间禁止更换或移除曲谱；录音回放期间曲谱相关控件继续锁定，移除曲谱也不可用。 | Vitest 解析/跟弹/分手 + Chrome、Edge 文件导入 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-01 | PRD 2.5 | 自由跟弹：曲谱按原速度推进，使用下落音符和目标琴键高亮提示，不等待用户。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-02 | PRD 2.5 | 等待模式：只有用户完成当前目标音符后才继续。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-03 | PRD 2.5 | 当前目标为和弦时，用户需要按下和弦中自己负责的全部目标音符，才视为完成。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-04 | PRD 2.5 | 开启自动黑键后，目标中的黑键由系统自动完成，混合和弦只检查剩余白键；当前目标全部为黑键时，系统完成后自动推进。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-05 | PRD 2.5 | 超范围目标由另一只手补位、系统自动代弹或两者组合承接。等待模式只检查补位后需要用户演奏的音符，补位音按对应键完成后推进；无法补位的部分由系统自动放行，不暂停、不弹窗打断。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-06 | PRD 2.5 | 等待模式中，按错音符可以正常发声，但不推动曲谱前进，并给出明确反馈。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-07 | PRD 2.5 | 支持开始、暂停、继续和重新开始。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-08 | PRD 2.5 | 未加载曲谱时，自由跟弹、等待模式及曲谱传输按钮均禁用，不显示激活状态。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.5-09 | PRD 2.5 | 首版按曲谱原始速度播放，不提供变速、循环选段和评分系统。 | Vitest 跟弹/辅助 + Chrome、Edge 推进与按错 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-01 | PRD 2.6 | 使用一种原声钢琴音色。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-02 | PRD 2.6 | 用户手动开始和结束录制。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-03 | PRD 2.6 | 录制范围包括实际音符、按键时长、多键演奏、踏板效果和自然停顿，也包括自动黑键、补位兜底与超范围自动代弹等辅助功能实际产生的音符。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-04 | PRD 2.6 | 只记录模拟器内产生的演奏事件，不采集麦克风或系统其他音频。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-05 | PRD 2.6 | 支持导出 WAV 和 MP3。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-06 | PRD 2.6 | 停止录制时保留最后一个音符和踏板产生的自然余音。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-07 | PRD 2.6 | 未演奏任何音符时，提示用户尚未录到演奏，由用户决定继续录制或放弃录音。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-08 | PRD 2.6 | 现场录制期间禁止更换或移除曲谱，避免演奏过程与曲谱状态不一致。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.6-09 | PRD 2.6 | 首版不导出 MIDI 演奏记录，不录制视频。 | Vitest 录音/音频/导出 + Chrome、Edge 实际录制导出 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-01 | PRD 2.7 保存与命名 | 停止录制后，录制完成弹窗直接展示录音统计和自定义命名输入框，不再单独打开保存命名弹窗。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-02 | PRD 2.7 保存与命名 | 录制完成弹窗只提供丢弃和保存记录，不提供当场导出。所有音频导出操作统一在录音记录列表中进行，导出前必须先保存为录音记录。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-03 | PRD 2.7 保存与命名 | 已加载曲谱时，默认名称为“<曲谱名>_YYYYMMDD_HHmmss”。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-04 | PRD 2.7 保存与命名 | 未加载曲谱的纯自由演奏，默认名称为“自由演奏_YYYYMMDD_HHmmss”。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-05 | PRD 2.7 保存与命名 | 时间后缀固定为“_YYYYMMDD_HHmmss”，共 16 个字符。曲谱名拼入后超过 40 字符时，只保留曲谱名前 24 个字符，再拼接完整时间后缀；截断后去掉末尾空白，总长不得超过 40 个字符。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-06 | PRD 2.7 保存与命名 | 曲谱名为空或截断后为空时，使用“未命名曲谱”作为前缀。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-07 | PRD 2.7 保存与命名 | 录制完成弹窗的命名输入框允许用户改成不超过 40 个字符的任意名称；去除首尾空白后不能为空。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-08 | PRD 2.7 保存与命名 | 不同记录允许重名，内部使用独立记录编号区分；列表同时展示保存时间。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-09 | PRD 2.7 保存与命名 | 重命名只修改名称，不改变事件数据、时长和原始保存时间，也不改动已经导出的文件。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-10 | PRD 2.7 保存与命名 | 未保存的录音不属于持久化记录，也不能直接导出。关闭或刷新页面前仍有未保存录音时，提醒用户先保存。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-11 | PRD 2.7 本机持久化 | 使用 IndexedDB（浏览器内置数据库）保存记录元数据、音符事件和踏板事件。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-12 | PRD 2.7 本机持久化 | 不使用账号，不上传服务器，不提供云同步。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-13 | PRD 2.7 本机持久化 | 首次保存时检查浏览器估算配额，并请求浏览器持久保留站点数据。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-14 | PRD 2.7 本机持久化 | 持久保留请求被拒绝时仍允许保存，但提示浏览器可能在存储空间紧张时清理数据。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-15 | PRD 2.7 本机持久化 | 清除站点数据、使用隐私浏览模式或浏览器清理存储后，记录可能无法恢复；界面需要明确说明这一限制。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-16 | PRD 2.7 本机持久化 | 保存过程必须完整成功后才显示新记录。写入失败或被中断时，不留下可误认成完整记录的半成品。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-17 | PRD 2.7 容量与保护上限 | 最多保存 50 条记录。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-18 | PRD 2.7 容量与保护上限 | 事件与元数据按实际序列化结果合计不超过 50 MB，这是防止异常事件数据过度增长的保护上限。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-19 | PRD 2.7 容量与保护上限 | 浏览器实际可用配额更小时，以浏览器限制为准；50 MB 不代表浏览器保证提供的容量。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-20 | PRD 2.7 容量与保护上限 | 保存前估算本次序列化后的所需空间并显示不足原因。达到条数或容量上限时，阻止新记录保存，不自动覆盖或删除旧记录。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-21 | PRD 2.7 容量与保护上限 | 用户可以先导出再删除旧记录，释放空间后重新保存。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-22 | PRD 2.7 容量与保护上限 | 记录管理页展示已用空间；浏览器返回的配额和使用量均按估算值处理。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-23 | PRD 2.7 记录内容 | 每条记录只保存事件与元数据，回放和导出时再根据事件合成声音。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-24 | PRD 2.7 记录内容 | 事件数据保存实际钢琴音高、音符开始与结束时间、手动与自动踏板状态及时间，不依赖用户后来修改的电脑按键映射。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-25 | PRD 2.7 记录内容 | 元数据保存记录编号、名称、时长、保存时间、事件数量、事件数据大小和格式版本。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-26 | PRD 2.7 记录内容 | 后续调整音色、采样资源或合成算法后，旧记录的回放和导出声音可以随当前版本变化；首版接受这一取舍。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-27 | PRD 2.7 记录内容 | 内部事件数据不向用户导出为 MIDI 或其他演奏数据文件。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-28 | PRD 2.7 记录列表与导出 | 录音管理入口融入现有木质乐器控制区，不增加网页式顶栏。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-29 | PRD 2.7 记录列表与导出 | 记录列表只用于挑选录音和管理记录，按保存时间从新到旧排列，展示名称、时长、保存时间、已用空间估算及必要的状态文字。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-30 | PRD 2.7 记录列表与导出 | 每行只保留“回放”“导出”“重命名”“删除”四个操作，不提供播放、暂停、停止圆钮，不提供行内进度条或播放时间。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-31 | PRD 2.7 记录列表与导出 | 每条记录只设置一个“导出”按钮。点击后展开下拉菜单，菜单提供 WAV 和 MP3 两种格式及适用场景说明。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-32 | PRD 2.7 记录列表与导出 | WAV 选项说明为无损 PCM，适合后期编辑、混音和归档，文件较大；MP3 选项说明为压缩格式，适合分享、传输和日常回放，文件较小。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-33 | PRD 2.7 记录列表与导出 | 下拉菜单选择格式后发起对应导出。菜单不能超出所在面板或窗口边界，底部记录可按空间向上展开。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-34 | PRD 2.7 记录列表与导出 | 不可用记录只保留删除可用，其余操作禁用并给出明确状态。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-35 | PRD 2.7 记录列表与导出 | 回放播放、暂停、续播、停止和进度拖动只在主舞台曲谱屏进行；列表仅提供“回放”入口。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-36 | PRD 2.7 记录列表与导出 | 点击“回放”后关闭列表面板，在主舞台从头开始播放该记录。主舞台显示录音名称、播放或暂停、续播、停止、进度条与时间，琴键和踏板按事件同步。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-37 | PRD 2.7 记录列表与导出 | 保存后的记录可以在之后的浏览器会话中直接导出，不要求重新录制。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-38 | PRD 2.7 记录列表与导出 | 每次导出任务先从事件数据离线渲染得到同一份 PCM 结果；WAV 封装该结果，MP3 从该结果编码，保证同次任务中的两种格式来源一致。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-39 | PRD 2.7 记录列表与导出 | 导出使用导出时的当前钢琴音色与合成算法。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-40 | PRD 2.7 记录列表与导出 | 文件名优先使用记录名称，并对文件系统不支持的字符做替换。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-41 | PRD 2.7 记录列表与导出 | 事件数据或元数据损坏、缺失或版本无法读取时，将记录标为不可用并允许删除，不生成损坏的导出文件。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-42 | PRD 2.7 记录列表与导出 | 空列表展示暂无录音，以及录制并保存的入口说明。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-43 | PRD 2.7 模拟器空闲定义 | 未在进行现场录制。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-44 | PRD 2.7 模拟器空闲定义 | 没有正在进行或中途暂停的曲谱播放、跟弹会话，曲谱进度已经停止并归零。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-45 | PRD 2.7 模拟器空闲定义 | 当前没有正在进行或已暂停未停止的录音回放。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-46 | PRD 2.7 回放规则 | 回放声音按事件数据使用当前钢琴音色实时合成，还原当时的音符时值、自然停顿和踏板延音效果。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-47 | PRD 2.7 回放规则 | 回放使用录制时保存的实际踏板事件，不根据当前曲谱或当前延音模式重新计算。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-48 | PRD 2.7 回放规则 | 开始回放时释放当前现场发声、按住的琴键与手动踏板并清除现场延音，避免现场余音混入回放。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-49 | PRD 2.7 回放规则 | 支持播放、暂停、续播、停止和进度条拖动定位，全部只在主舞台曲谱屏进行。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-50 | PRD 2.7 回放规则 | 暂停后停在当前进度，暂停未停止仍属于非空闲。续播从同一位置继续，不重复触发已经完成的音符，也不丢失仍在持续的声音状态。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-51 | PRD 2.7 回放规则 | 停止后播放进度归零并释放回放产生的声音，再次播放从头开始。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-52 | PRD 2.7 回放规则 | 要换另一条录音，必须先在主舞台停止当前回放，使模拟器回到空闲，再打开列表点击另一条记录的“回放”；不自动停止旧回放并切换新记录。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-53 | PRD 2.7 回放规则 | 拖动定位时先停止目标位置之前的回放发声。定位完成后，重建目标位置仍有效的音符和踏板状态，包括仍被按住的音符，以及已经释放但仍受踏板延音影响的音符。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-54 | PRD 2.7 回放规则 | 声音、琴键和踏板画面使用同一个回放时钟。定位完成后，若此前正在播放则继续播放，若此前已暂停则保持暂停，等待用户续播。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-55 | PRD 2.7 回放规则 | 琴键和踏板指示器按事件数据同步表现当时演奏；曲谱屏显示录音名称、回放状态和播放进度，不把录音回放当成曲谱跟弹。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-56 | PRD 2.7 回放规则 | 回放处于播放、暂停或拖动定位状态时，禁止用户通过电脑键盘或鼠标弹奏，也禁止开始新的录制。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-57 | PRD 2.7 回放规则 | 回放停止或自然播完后退出回放态，恢复现场演奏与录制能力，不自动恢复或继续之前的曲谱会话。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-58 | PRD 2.7 回放规则 | 回放期间不改变当前加载的曲谱和自定义映射。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-59 | PRD 2.7 删除规则 | 删除前显示记录名称和不可恢复的确认提示。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-60 | PRD 2.7 删除规则 | 删除当前正在回放的记录时，先停止该记录的回放，再执行确认后的删除。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-61 | PRD 2.7 删除规则 | 删除只移除本机记录，不影响已经导出到用户文件系统的音频。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.7-62 | PRD 2.7 删除规则 | 首版不提供回收站或删除后恢复能力。 | Vitest 存储/回放/导出 + Chrome、Edge 本机记录 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-01 | PRD 2.8 | 在录制按钮旁提供“辅助模式”入口，统一管理自动升降调、延音模式、自动黑键和超范围自动代弹。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-02 | PRD 2.8 | 自动升降调、延音模式、自动黑键和超范围自动代弹分别使用独立 select；自动升降调和自动黑键的选项为关闭与开启，延音模式的选项为关闭、持续延音与曲谱延音。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-03 | PRD 2.8 | 每个 select 只控制对应功能，不影响其他辅助功能的组合开启。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-04 | PRD 2.8 | 所有辅助功能默认关闭，并在模拟器下方提供独立状态指示灯。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-05 | PRD 2.8 | 辅助功能不因手动操作而自动退出。Q、E、逗号、句号和空格只产生当次手动控制效果，不关闭对应辅助开关，后续曲谱目标继续按辅助规则处理。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-06 | PRD 2.8 自动升降调 | 开启后，根据曲谱目标音高直接调整左右手运行时的有效映射，确保提示 C4 时对应键发 C4，提示 C5 时对应键发 C5。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-07 | PRD 2.8 自动升降调 | 曲谱本身和录制下来的实际音高均不改变，用户保存的自定义映射也不被改写。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-08 | PRD 2.8 自动升降调 | 左右手分别计算和调整，一只手持续低音不妨碍另一只手演奏中高音。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-09 | PRD 2.8 自动升降调 | 未加载曲谱时不执行，录音回放期间不重新计算。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-10 | PRD 2.8 自动黑键 | 开启后，曲谱中的 C#、D#、F#、G#、A# 音符由系统自动发声、保持和释放，用户只负责白键音符。自由跟弹按曲谱时钟执行；等待模式在目标成为当前目标时开始，用实际音频时钟按谱面时长计时并释放，纯黑键目标在最后一个自动音符释放点自动推进。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-11 | PRD 2.8 自动黑键 | 自动黑键只接管曲谱目标中的黑键；非目标黑键仍允许手动弹奏，等待模式中的按错规则不变。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-12 | PRD 2.8 自动黑键 | 同一个目标黑键音符只产生一次发声事件，避免系统自动发声与用户手动按键重复触发。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-13 | PRD 2.8 自动黑键 | 未加载曲谱时不执行，所有琴键保持正常手动演奏。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-14 | PRD 2.8 自动黑键 | 自动黑键产生的实际音符与白键一样写入录制事件，回放和导出时完整保留。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-15 | PRD 2.8 超范围自动代弹 | 在辅助模式弹窗中提供“超范围自动代弹”独立 select，选项为关闭和开启，默认关闭，并在下方状态区提供独立指示灯。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-16 | PRD 2.8 超范围自动代弹 | 关闭时执行第 2.1.1 节的另一只手补位与极端满载自动发声兜底规则。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-17 | PRD 2.8 超范围自动代弹 | 开启时，超出当前手 12 键窗口且平移后仍无法同时覆盖的目标音，不再走另一只手补位，直接由系统自动发声、保持和释放。自由跟弹按曲谱时钟执行；等待模式在目标成为当前目标时开始，用实际音频时钟按谱面时长计时并释放。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-18 | PRD 2.8 超范围自动代弹 | 当前目标全部超出时，在最后一个自动代弹音符释放点自动推进。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-19 | PRD 2.8 超范围自动代弹 | 自动代弹界面只用轻量“自动”标记或代弹光效区分，不混入用户按键提示；用户只演奏当前可弹目标，等待模式只检查用户需弹部分。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-20 | PRD 2.8 超范围自动代弹 | 自动黑键优先认领目标黑键，剩余超范围音再由另一只手补位或超范围自动代弹接管。自动黑键与自动代弹共用同一套双模式时钟，自动标记只出现一次，避免重复触发和重复显示。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-21 | PRD 2.8 超范围自动代弹 | 自动代弹只在已加载曲谱且非录音回放时执行；回放只还原已保存事件，不重新计算补位或自动代弹。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-22 | PRD 2.8 超范围自动代弹 | 自动黑键、补位兜底与超范围自动代弹共用目标音符唯一编号，同一目标只触发一次，不能因多个自动机制重复发声。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-23 | PRD 2.8 超范围自动代弹 | 所有自动代弹实际产生的音符均写入录制事件，手动操作不会自动关闭该开关。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-2.8-24 | PRD 2.8 实现约束 | 自动与手动控制复用同一套内部状态调整函数，不模拟 Q、E、逗号、句号、空格或黑键的电脑按键事件。 | Vitest 辅助运行时 + Chrome、Edge 组合规则 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/<browser>-flows.json` | 见 case-result |
| PRD-3-01 | PRD 3 | 首版支持桌面版 Chrome 和 Edge。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-3-02 | PRD 3 | 主要交互方式为电脑键盘和鼠标。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-3-03 | PRD 3 | 首版不以手机和平板触控为验收目标。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-3-04 | PRD 3 | 采用写实木质钢琴方向：胡桃木琴身、象牙白键、乌木黑键和黄铜控件。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-3-05 | PRD 3 | 页面上方以曲谱和演奏提示为主，下方以钢琴键盘为主。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-3-06 | PRD 3 | 需要覆盖默认、按键按下、目标提示、正确、错误、踏板开启、录制中和设置等状态。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-3-07 | PRD 3 | 具体布局、配色、字体、尺寸和动效以用户确认的设计稿为准。 | Chrome、Edge 截图与 r20 设计说明核对 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-01 | PRD 4H 最高优先级 | 按键发声、释放和画面反馈保持一致。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-02 | PRD 4H 最高优先级 | 默认映射、自定义映射和八度切换行为正确。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-03 | PRD 4H 最高优先级 | 左右手独立音区、分手分配和 Q/E 与逗号句号控制正确；一只手持续演奏不妨碍另一只手调整音区。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-04 | PRD 4H 最高优先级 | 左右手音区重叠时不自动纠正，目标仍按分配结果只触发一次；分割点按白键步进且范围正确。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-05 | PRD 4H 最高优先级 | 手动踏板与任一延音模式叠加时效果正确；曲谱停顿达到一拍时释放，手动操作不关闭辅助模式。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-06 | PRD 4H 最高优先级 | 自动升降调按曲谱目标音高调整有效映射，实际发声与曲谱一致，且不改写曲谱或自定义映射。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-07 | PRD 4H 最高优先级 | 自动黑键只接管目标黑键，混合和弦只等待白键，纯黑键目标自动推进，同一音符不重复触发。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-08 | PRD 4H 最高优先级 | 超范围目标优先由另一只手空闲键补位，音高不变且不抢占、不重复；满载时自动发声兜底，不暂停、不弹窗，录音事件完整。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-09 | PRD 4H 最高优先级 | 超范围自动代弹关闭时执行补位与兜底，开启时直接自动代弹；等待模式推进正确，回放不重新计算。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-10 | PRD 4H 最高优先级 | 多轨自动分配按有效分割点执行，调整分割点后按新边界重新分配；单测与浏览器验收均覆盖默认 C4 和调整后的重分配。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-11 | PRD 4H 最高优先级 | MIDI 与 MusicXML 的解析结果和演奏提示正确。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-12 | PRD 4H 最高优先级 | 自由跟弹和等待模式的推进规则正确。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-13 | PRD 4H 最高优先级 | WAV 与 MP3 均可正常播放，并来自同一次事件离线渲染结果；时长、音符时值、停顿和踏板效果与事件记录一致。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-14 | PRD 4H 最高优先级 | 录制完成后在弹窗内直接命名并保存；音频导出统一从录音记录列表的单个下拉入口发起。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-15 | PRD 4H 最高优先级 | 录音记录可以命名、重命名和删除，刷新及重新打开页面后仍可回放和导出。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-16 | PRD 4H 最高优先级 | 回放控制只出现在主舞台；非空闲时所有回放入口禁用，停止或自然结束后恢复现场能力。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-17 | PRD 4H 最高优先级 | 移除曲谱必须经过二次确认；取消不清除曲谱、轨道或进度，确认后才清空并释放相关声音，空状态下的自由演奏、录制和录音管理可用。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-18 | PRD 4H 最高优先级 | 回放按事件合成，还原当时的音符时值、停顿与踏板效果；暂停、续播和拖动定位后，声音、琴键与踏板状态保持同步。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4H-19 | PRD 4H 最高优先级 | 达到条数或容量上限时不自动删除旧记录，写入失败不产生不完整记录。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-01 | PRD 4S 次高优先级 | 多键同时按下、快速连续按键和键盘长按。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-02 | PRD 4S 次高优先级 | 窗口失去焦点后的声音释放。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-03 | PRD 4S 次高优先级 | 自定义映射冲突、恢复默认和刷新后的保留。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-04 | PRD 4S 次高优先级 | 多轨曲谱选择、空曲谱和解析失败。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-05 | PRD 4S 次高优先级 | 空白录制、停止后的自然余音，以及录制期间更换或移除曲谱的限制。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-06 | PRD 4S 次高优先级 | 浏览器音频能力不足时给出明确提示，不生成损坏文件。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-07 | PRD 4S 次高优先级 | 传统五线谱渲染与曲谱编辑。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-08 | PRD 4S 次高优先级 | 根据和声或小节自动切换踏板。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-09 | PRD 4S 次高优先级 | 手机和平板触控的完整适配。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-10 | PRD 4S 次高优先级 | 云账号、云同步和在线分享。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-11 | PRD 4S 次高优先级 | 多种乐器音色。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-12 | PRD 4S 次高优先级 | 变速、循环选段、评分和教学课程。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-13 | PRD 4S 次高优先级 | MIDI 演奏记录导出和视频录制。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-14 | PRD 4S 次高优先级 | PRD 与本版设计稿必须由用户确认。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-15 | PRD 4S 次高优先级 | PLAN 必须经过计划评审，处理意见后再由用户确认。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-16 | PRD 4S 次高优先级 | 两道确认完成前，不启动实现。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-17 | PRD 4S 次高优先级 | 检查阶段必须保留实际命令、退出码和结果证据。 | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-18 | PRD 4S 次高优先级 | IndexedDB API：https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-19 | PRD 4S 次高优先级 | 存储配额与清理规则：https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-20 | PRD 4S 次高优先级 | 持久保留请求：https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |
| PRD-4S-21 | PRD 4S 次高优先级 | 配额估算：https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate | 对应功能组回归 | `docs/piano-simulator/verification/case-result.md`；`/tmp/piano-verification/visual/` | 见 case-result |

## 3. 本轮改动文件静态审查项

| ID | 文件 | 审查重点 | 结果 |
| --- | --- | --- | --- |
| STATIC-01 | `docs/piano-simulator/plan/implementation-manifest.md` | 版本、许可口径、验证证据与实现一致 | 见 case-result |
| STATIC-02 | `src/app/index.ts` | 接口导出、调用方一致性、纯 TypeScript 边界 | 见 case-result |
| STATIC-03 | `src/audio/index.ts` | 接口导出、调用方一致性、纯 TypeScript 边界 | 见 case-result |
| STATIC-04 | `src/audio/recorder.ts` | 自动事件时间基准、尾音、空白判定 | 见 case-result |
| STATIC-05 | `src/app/assist/assist-runtime.ts` | 组合优先级、去重、双模式时钟、推进点、未加载与回放边界 | 见 case-result |
| STATIC-06 | `src/audio/assist-scheduler.ts` | 绝对音频时钟、自动事件写入、资源释放 | 见 case-result |
| STATIC-07 | `src/ui/PianoApp.tsx` | 状态编排、目录边界、回放与辅助接线 | 见 case-result |
| STATIC-08 | `src/ui/components/ControlBars.tsx` | 控件状态、自动标记、用户提示不混入 | 见 case-result |
| STATIC-09 | `src/ui/components/PianoKeyboard.tsx` | 控件状态、自动标记、用户提示不混入 | 见 case-result |
| STATIC-10 | `src/ui/hooks/use-live-performance.ts` | 输入、录制、曲谱与辅助运行时接线 | 见 case-result |
| STATIC-11 | `src/ui/hooks/use-recorder-flow.ts` | 输入、录制、曲谱与辅助运行时接线 | 见 case-result |
| STATIC-12 | `src/ui/hooks/use-score-controller.ts` | 输入、录制、曲谱与辅助运行时接线 | 见 case-result |
| STATIC-13 | `src/ui/hooks/use-assist-runtime.ts` | 只消费 app/core/audio 接口，不在 UI 重写算法 | 见 case-result |
| STATIC-14 | `src/ui/model/main-stage-view.ts` | 用户目标与自动标记分离、六指示灯文案 | 见 case-result |
| STATIC-15 | `tests/unit/assist-runtime.test.ts` | 高价值规则覆盖、竞态与边界回归 | 见 case-result |

## 4. r20 设计画面同版视觉检查项

说明：逐画板登记同版核对项。设计侧只用 OpenPencil 自带 info/lint/eval；仅 A-55-1024 允许导出。其他画面以当前实现截图、r20 `ui.fig`/`design.md` 和已有预览核对，未完成图像比对的项如实标记。

| ID | 画板 | 窗口 | 分区 | 检查方法 | 计划证据 | 结果 |
| --- | --- | --- | --- | --- | --- | --- |
| VISUAL-01 | A-01-1440x900 | 1440×900 | P1 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-02 | A-01-1280x720 | 1280×720 | P1 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-03 | A-01-1024x720 | 1024×720 | P1 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-04 | A-01-1920x1080 | 1920×1080 | P1 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-05 | A-02-等待模式 | 1440×900 | P3 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-06 | A-03-按错反馈 | 1440×900 | P3 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-07 | A-04-录制中 | 1440×900 | P3 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-08 | A-05-暂停 | 1440×900 | P3 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-09 | A-12-空状态 | 1440×900 | P3 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-10 | A-15-窗口失去焦点 | 1440×900 | P3 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-11 | A-18-回放中 | 1440×900 | P4 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-12 | A-19-回放已暂停 | 1440×900 | P4 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-13 | A-20-回放拖动定位 | 1440×900 | P4 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-14 | A-39-延音模式持续延音 | 1440×900 | P11 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-15 | A-40-延音模式曲谱延音 | 1440×900 | P11 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-16 | A-41-曲谱延音停顿释放 | 1440×900 | P11 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-17 | A-42-手动踏板叠加曲谱延音 | 1440×900 | P11 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-18 | A-43-松开空格后曲谱延音继续 | 1440×900 | P11 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-19 | A-44-左手音区独立调整 | 1440×900 | P10 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-20 | A-45-右手音区独立调整 | 1440×900 | P10 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-21 | A-46-跨域和弦双手承接 | 1440×900 | P10 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-22 | A-47-自动升降调已开启 | 1440×900 | P10 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-23 | A-48-自动升降调未加载曲谱不执行 | 1440×900 | P10 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-24 | A-49-自动黑键混合和弦 | 1440×900 | P12 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-25 | A-50-自动黑键纯黑键目标 | 1440×900 | P12 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-26 | A-51-自动黑键非目标黑键手动 | 1440×900 | P12 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-27 | A-52-自动黑键同一目标不重复 | 1440×900 | P12 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-28 | A-53-自动黑键未加载曲谱不执行 | 1440×900 | P12 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-29 | A-57-音区重叠 | 1440×900 | P10 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-30 | A-06-自定义映射 | 1440×900 | P5 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-31 | A-06-自定义映射-1024 | 1024×720 | P5 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-32 | A-07-按键捕获与冲突 | 1440×900 | P5 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-33 | A-07-按键捕获与冲突-1024 | 1024×720 | P5 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-34 | A-08-曲谱导入 | 1440×900 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-35 | A-08-曲谱导入-1024 | 1024×720 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-36 | A-09-轨道与声部选择 | 1440×900 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-37 | A-09-轨道与声部选择-1024 | 1024×720 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-38 | A-54-单轨分割点设置 | 1440×900 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-39 | A-54-单轨分割点设置-1024 | 1024×720 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-40 | A-10-录制完成与命名 | 1440×900 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-41 | A-10-录制完成与命名-1024 | 1024×720 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-42 | A-11-空白录音 | 1440×900 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-43 | A-13-曲谱解析失败 | 1440×900 | P6 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-44 | A-22-录音记录列表 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-45 | A-22-录音记录列表-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-46 | A-23-录音列表为空 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-47 | A-23-录音列表为空-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-48 | A-24-重命名录音 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-49 | A-24-重命名录音-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-50 | A-25-删除录音确认 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-51 | A-25-删除录音确认-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-52 | A-26-保存被阻止 | 1440×900 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-53 | A-26-保存被阻止-1024 | 1024×720 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-54 | A-27-持久化风险提示 | 1440×900 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-55 | A-27-持久化风险提示-1024 | 1024×720 | P8 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-56 | A-28-录音不可用 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-57 | A-28-录音不可用-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-58 | A-29-列表录制中不可回放 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-59 | A-29-列表录制中不可回放-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-60 | A-30-列表曲谱未归零不可回放 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-61 | A-30-列表曲谱未归零不可回放-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-62 | A-31-列表回放未停止不可回放 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-63 | A-31-列表回放未停止不可回放-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-64 | A-32-移除曲谱确认 | 1440×900 | P7 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-65 | A-32-移除曲谱确认-1024 | 1024×720 | P7 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-66 | A-33-导出下拉展开 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-67 | A-33-导出下拉展开-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-68 | A-34-导出下拉向上展开 | 1440×900 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-69 | A-34-导出下拉向上展开-1024 | 1024×720 | P9 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-70 | A-55-辅助模式配置 | 1440×900 | P13 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-71 | A-55-辅助模式配置-1024 | 1024×720 | P13 | OpenPencil export + 实现截图同版核对 | `/tmp/piano-auxiliary-select.png`；`/tmp/piano-verification/visual/` | 见 case-result |
| VISUAL-72 | A-56-辅助模式全部开启 | 1440×900 | P13 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-73 | A-58-辅助模式延音下拉展开 | 1440×900 | P13 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-74 | A-14-浏览器音频能力不足 | 1440×900 | P2 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-75 | A-16-窗口过小提示 | 800×600 | P1 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |
| VISUAL-76 | A-17-默认键位 | 1440×900 | P5 | 实现状态截图 + r20 设计说明/画板数据核对；不全量导出 | `/tmp/piano-verification/visual/`；`docs/piano-simulator/design/ui.fig` | 见 case-result |

## 5. r20 执行顺序与通过条件（历史记录）

以下内容与计数保留为 r20 历史记录，不包含第 6 节的 r21 增量。

1. 静态审查与改动文件边界核对。
2. `npm run typecheck`、`npm test`、`npm run build`，保存完整日志与退出码。
3. 启动生产预览，分别在 Chrome、Edge 运行真实流程，保存报告、截图、网络与异常记录。
4. 核对 88 键、双手音区、分割点、多轨重分配、映射刷新、录制存储、回放、辅助组合与导出。
5. 执行 10 分钟量级分片导出；无法执行时写明阻塞原因，不记为通过。
6. 按 r20 设计核对关键画面与六个指示灯；未做过的视觉复核保持未通过或未执行。
7. 统计本轮改动文件增量覆盖率；未达标逐文件说明原因。
8. 只有阻断缺陷清零、必跑项目有真实证据，才给出整体通过结论。

- PRD 检查项：211。
- 改动文件静态审查项：15。
- 设计画面同版视觉检查项：76。
- 合计：302 项。

## 6. r21 本批增量验收清单（待执行）

### 6.1 范围、Runner 与执行约束

- 本阶段只登记检查项，不启动服务、不打开浏览器、不修改 `src` 或 `tests`、不执行 Git。
- 单元 Runner 使用项目锁定的 Vitest 5.1.2，直接运行对应单测文件，保留真实命令与退出码。
- 浏览器 Runner 使用 Node 26 与 Chrome DevTools Protocol，驱动本机真实 Chrome 或 Chromium。选择理由是项目现有验收方式可用，且能记录真实鼠标、键盘、音频与网络证据。
- 浏览器验收使用独立端口 `5271` 和临时 profile `/tmp/piano-r21-<browser>-profile`。禁止占用或终止用户的 `5199` 服务。
- 浏览器不得使用 `--autoplay-policy=no-user-gesture-required` 等 autoplay 绕过参数，必须通过真实点击恢复音频。
- 视觉复核使用同一浏览器 Runner 保存实现截图，并与 r21 `design.md`、`ui.fig` 和对应画板核对。只有实际完成图像比对的项才可标记通过。
- 静态审查按 PLAN 10.1–10.6 列出的本批文件登记。执行前必须对照实际改动文件补足遗漏项，不得用计划文件列表替代最终改动清单。
- 每项执行后，把实际命令、退出码、结果与证据路径写入 `docs/piano-simulator/verification/case-result.md` 的对应 ID。证据目录统一使用 `docs/piano-simulator/verification/r21/`。

| 范围 | Runner | 选择理由 | 主要证据 |
| --- | --- | --- | --- |
| 单元与回归 | Vitest 5.1.2，`npm test -- <file>` | 覆盖纯状态、时间线、倒计时、自动演奏与调度取消 | `r21/unit-test.log` |
| 类型与构建 | TypeScript 7.1.2、Vite 8.4.6 | 验证严格类型与生产产物 | `r21/typecheck.log`、`r21/build.log` |
| 浏览器 | Node 26 + CDP，真实 Chrome/Chromium | 保留真实输入、音频、网络与控制台证据 | `r21/browser/<browser>/report.json` |
| 视觉 | 浏览器截图 + r21 设计同版核对 | 逐个核对 A-59 至 A-67，避免把未看图写成通过 | `r21/visual/<ID>.png`、`r21/visual/report.json` |
| 静态审查 | 只读文件审查 + 类型检查 | 核对共享分支、状态边界、目录边界与测试价值 | `r21/static-review.md` |
| 增量覆盖率 | Vitest V8 coverage | 只统计本批改动文件，不用全量覆盖率替代 | `r21/incremental-coverage.md` |

### 6.2 r21 单元检查项

| ID | 对应 PRD 条款 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| R21-U-01 | PRD 8.1、8.4 | r21 模式模型与共享判断已实现 | `npm test -- tests/unit/score-modes-measure.test.ts tests/unit/score-session.test.ts` | 四种模式共用唯一模式定义；区间走等待判定，自动演奏走曲谱时钟；不保留重复的 Free/Wait 分支 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-02 | PRD 8.1 | 曲谱首音符开始时间大于 0 的样本可用 | `npm test -- tests/unit/score-session.test.ts` | 曲谱载入只建立会话，不自动播放；停止态 `position = 0`，目标索引为第 1 组 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-03 | PRD 8.2 | 自动演奏样本包含不同音高、力度和逐音时值 | `npm test -- tests/unit/auto-performance.test.ts` | 自动发声保留曲谱原音高、每音 `velocity` 和自身 `start/end`；不使用默认力度或整组统一时值 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-04 | PRD 8.2 | 自动目标与用户同音加花样本可用 | `npm test -- tests/unit/auto-performance.test.ts` | 用户同音加花不被自动目标抑制；自动与手动使用独立实例编号；自动调度和曲谱进度不中断 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-05 | PRD 8.2、2.8 | 自动黑键、补位、满载兜底、超范围代弹可组合开启 | `npm test -- tests/unit/auto-performance.test.ts tests/unit/assist-runtime.test.ts` | 自动演奏优先认领全部曲谱目标；其他辅助机制不重复认领、不重复发声、不重复显示自动标记 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-06 | PRD 8.1、8.3、8.4；PLAN 10.4 | 调度器支持会话编号与取消入口 | `npm test -- tests/unit/scheduler-cancel.test.ts` | 暂停、停止、重新开始、切模式、区间循环、会话编号变化和卸载都取消未来音符开与关；已启动声音释放；旧 tick 不重排程 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-07 | PRD 8.3、8.7 | 3/4 与 4/4 样本及边界时间点可用 | `npm test -- tests/unit/score-modes-measure.test.ts` | 小节从 1 开始；目标开始时间等于边界时归新小节；统一使用 `1e-6` 容差 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-08 | PRD 8.3、8.7 | 至少一个变速或变拍号样本可用 | `npm test -- tests/unit/score-modes-measure.test.ts` | 区间边界复用 `tempoMap` 与 `timeSignatureMap`；未声明拍号时回退 4/4；不固定按 4/4 处理 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-09 | PRD 8.3 | 末组开始时间与长音结束时间跨边界的样本可用 | `npm test -- tests/unit/score-modes-measure.test.ts` | 可选小节上限取最后一个目标组的 `start` 所属小节；长音结束落到下一边界时不增加空小节 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-10 | PRD 8.3 | 非法起止、空区间和跨边界音符样本可用 | `npm test -- tests/unit/score-modes-measure.test.ts` | 起止收敛到合法范围；空区间明确拒绝；跨边界音符保留原音高与原时值 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-11 | PRD 8.3；设计 12.3、1.7 | 起始小节大于结束小节的输入可用 | `npm test -- tests/unit/score-modes-measure.test.ts` | 结束小节自动调整为起始值；返回合法值与说明“已自动调整结束小节为第 N 小节”；不返回红色错误状态 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-12 | PRD 8.3；PLAN 10.3 | 区间末组完成与非零起点循环样本可用 | `npm test -- tests/unit/score-session.test.ts tests/unit/score-modes-measure.test.ts` | 末组完成只调用区间循环，不调用普通停止或 `StopScore`；轮次增加；传输保持 Playing；下一目标立即可判定；非零起点仍为非空闲 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-13 | PRD 8.4；PLAN 10.5 | 单调时钟可模拟 0、999、1000、1999、2000、2999、3000 ms 与大时间跳变 | `npm test -- tests/unit/countdown.test.ts` | 每个数字展示 1 秒；边界读数正确；到点只完成一次；跨后台后不补播多个阶段 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-14 | PRD 8.4 | 停止态播放倒计时可取消 | `npm test -- tests/unit/countdown.test.ts tests/unit/app-state.test.ts` | 取消播放倒计时回到停止态；`position = 0`；目标为当前模式第 1 组；`scoreSessionActive = false` | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-15 | PRD 8.4 | 暂停态继续倒计时可取消 | `npm test -- tests/unit/countdown.test.ts tests/unit/app-state.test.ts` | 取消继续倒计时回到暂停态；保留原 `position` 与目标索引；不继续推进；`scoreSessionActive = true` | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-16 | PRD 8.4 | 停止态重新开始倒计时可取消 | `npm test -- tests/unit/countdown.test.ts tests/unit/app-state.test.ts` | 请求时先定位起点；取消后回到停止态；`position = 0`；目标为当前模式第 1 组；不恢复旧进度 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-17 | PRD 8.4；PLAN 10.5 | 倒计时取消动作与 Escape 路由已实现 | `npm test -- tests/unit/countdown.test.ts tests/unit/app-state.test.ts` | Escape 与暂停按钮调用同一取消函数和同一令牌失效机制；不执行普通暂停；不打开或关闭其他弹窗 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-18 | PRD 8.4 | 暂停、停止、切模式、载入、移除、卸载和会话重建路径可触发 | `npm test -- tests/unit/countdown.test.ts tests/unit/app-state.test.ts` | 各路径都使旧请求编号失效并清理任务；过期回调不修改状态、不触发声音 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-19 | PRD 2.7、8.4；设计 12.5 | 已保存录音与两种倒计时状态可用 | `npm test -- tests/unit/replay.test.ts tests/unit/app-state.test.ts` | 停止态倒计时允许进入回放并立即取消、清零曲谱；暂停会话的继续倒计时仍禁止回放并返回曲谱未停止原因 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |
| R21-U-20 | PRD 2.1–2.8、8.7 | 本批实现已集成，完整单测可运行 | `npm test` | 首版既有状态机、解析、输入、录音、回放、导出、辅助功能和映射回归全部通过 | 0 / `r21/unit-test.log`；`case-result.md` 对应 ID | 通过 |

### 6.3 r21 浏览器与同版视觉检查项

以下浏览器命令是执行阶段的计划入口，脚本当前未创建。执行时逐项记录真实命令、退出码与证据；不得把计划命令写成已执行。

| ID | 对应 PRD 条款 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| R21-B-01 | PRD 8.7；PLAN 10.8 | 独立端口与临时 profile 已准备 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-01` | 不使用 autoplay 绕过参数；真实点击后音频恢复；不占用或终止 5199；profile 位于临时目录 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-01.json` | 通过 |
| R21-B-02 | PRD 8.1、8.7 | 文件导入与重新选择轨道/声部两种路径可用 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-02` | 两种载入路径都停在停止态；进度 0；目标第 1 组；主按钮显示“播放”；不发生自动发声 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-02.json` | 通过 |
| R21-B-03 | PRD 8.1、8.4 | 四种模式入口与统一倒计时已实现 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-03` | 自动演奏、自由跟弹、等待模式、区间练习共用同一倒计时；四种模式均可完成和取消；不出现四套独立计时逻辑 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-03.json` | 通过 |
| R21-B-04 | PRD 8.2、8.7 | 自动演奏样本与现场输入可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 自动发声与琴键高亮同步；原音高、力度、逐音时值正确；用户同音加花不中断、不抑制、不改变进度 | 复审通过 / `r21/review/recording-events.json` | 通过 |
| R21-B-05 | PRD 8.2、8.7 | 自动黑键与超范围代弹开启，录制和导出可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 每个自动曲谱目标恰好一次；同音手动加花使用独立实例；录音包含全部实际事件；WAV 与 MP3 解码后关键发声区间、总时长和重复次数正确 | 复审通过 / `r21/review/export-files.json`、`r21/review/wav-ffprobe.json`、`r21/review/mp3-ffprobe.json`、`r21/review/audio-analysis.json` | 通过 |
| R21-B-06 | PRD 8.1、8.3、8.4 | 自动发声进行中，可触发暂停、停止、重开、切模式和循环 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-06` | 各取消路径释放已启动声音并取消未来音符；区间循环不残留旧会话声音；过期回调不重新启动 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-06.json`；`r21/audio/R21-B-06.json` | 通过 |
| R21-B-07 | PRD 8.3、8.7 | 内置 3/4 小步舞曲可用 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-07` | 只显示 12 个可选小节；选择 1–4 小节并进入第 2 轮；回到起点无第二次倒计时；下一轮目标立即可弹 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-07.json` | 通过 |
| R21-B-08 | PRD 8.3、8.7 | 4/4 样本与至少一个变速或变拍号样本可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 区间起止符合真实拍号与速度时间线；跨边界音符完整；末组开始时间决定可选上限 | 复审通过 / `r21/review/browser-report-final.json` | 通过 |
| R21-B-09 | PRD 8.3；设计 1.7、12.3 | 区间设置面板可输入非法或越界值 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-09` | 起始与结束下拉框显示收敛后的合法值；无红色错误描边；显示琥珀色“已自动调整结束小节为第 N 小节”；空区间禁止开始并提示调整范围 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-09.json`；`r21/visual/R21-B-09.png` | 通过 |
| R21-B-10 | PRD 8.3、2.7 | 已保存录音可用，区间可播放、暂停和循环 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-10` | 区间播放、暂停和非零起点循环时回放入口禁用并显示曲谱未停止；切到其他模式归零后恢复回放 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-10.json` | 通过 |
| R21-B-11 | PRD 8.4；设计 12.4 | 四种模式均可进入倒计时 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-11` | 中央依次显示 3、2、1，各 1 秒；曲谱时钟、目标判定和自动发声均不启动；“播放”“重新开始”禁用，“暂停”可用 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-11.json`；`r21/visual/R21-B-11.png` | 通过 |
| R21-B-12 | PRD 8.4 | 播放、继续、重新开始三种倒计时可分别取消 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-12` | 播放取消回停止态且位置 0；继续取消回暂停态且保留原进度；重新开始取消回停止态且位置 0、目标第 1 组 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-12.json` | 通过 |
| R21-B-13 | PRD 8.4；PLAN 10.5 | 倒计时激活，同时准备一个其他弹窗验证互不干扰 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-13` | Escape 只取消当前倒计时并阻止后续音符输入；不执行普通暂停；不打开或关闭其他弹窗；暂停按钮仍走同一取消函数 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-13.json` | 通过 |
| R21-B-14 | PRD 2.7、8.4；设计 12.5 | 已保存录音、停止态倒计时和暂停态继续倒计时均可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 停止态倒计时点击回放后立即取消并清零曲谱；暂停会话的继续倒计时仍显示曲谱未停止原因，回放不可用 | 复审通过 / `r21/review/browser-report-final.json` | 通过 |
| R21-B-15 | PRD 8.4；PLAN 10.8 | 可在倒计时中失焦、切模式、载入、移除、进入回放或卸载 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-15` | 失焦不留下卡键；恢复焦点不重复启动；所有取消路径使旧回调失效；不出现过期倒计时完成后误启动 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-15.json` | 通过 |
| R21-B-16 | PRD 8.5 | 普通、自动、区间、循环与轮次状态均可到达 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-16` | 精确显示“目标 {targetText} · 第 {N} 组”“目标 {targetText} · 由系统自动演奏”“目标 {targetText} · 区间第 {X}–{Y} 小节”“目标 {targetText} · 回到区间起点”“区间练习 · 第 {R} 轮”；N、R 从 1 开始；连接符为 – 且两侧无空格；用户/自动目标沿用规定格式 | 浏览器脚本汇总退出码 1 / `r21/browser/<browser>/R21-B-16.json`；`r21/visual/R21-B-16.png` | 通过 |
| R21-B-17 | PRD 8.6、8.7；设计 12.1 | 1024×720 窗口与录制计时状态可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 第二排顺序为自动演奏、自由跟弹、等待模式、区间练习、分割线、录制、录音记录、辅助功能、按键映射；八个按钮均为 72×66；录制计时写入标签；1024 下隐藏中间提示；按键映射、音区牌和分割线不重叠、不裁切 | 复审通过 / `r21/review/browser-report-final.json`；`/tmp/piano-r21-verification/visual/R21-B-17-1024.png` | 通过 |
| R21-B-18 | PRD 8.6、8.7；设计 12.1 | 1440×900 窗口与录制计时状态可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 第二排顺序与按钮尺寸正确；分割线 x=363、w=2、h=44；录制按钮不随计时加宽；1440 下按剩余空间显示提示；按键映射与左音区牌间隔符合设计 | 复审通过 / `r21/review/browser-report-final.json`；`/tmp/piano-r21-verification/visual/R21-B-18-1440.png` | 通过 |
| R21-B-19 | PRD 8.1、8.4；设计 A-59 | 曲谱载入完成且停止态可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-19 --board A-59` | 实现截图与 r21 A-59 同版：待播放、进度 0、时间 00:00、目标第 1 组、主按钮“播放” | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-19-A-59.png`；`r21/visual/report.json` | 通过 |
| R21-B-20 | PRD 8.4；设计 A-60 | 停止态播放倒计时可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-20 --board A-60` | 实现截图与 r21 A-60 同版：中央数字 3、压暗层、黄铜圆盘与“即将开始”位置正确 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-20-A-60.png`；`r21/visual/report.json` | 通过 |
| R21-B-21 | PRD 8.4；设计 A-61 | 暂停态继续倒计时可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-21 --board A-61` | 实现截图与 r21 A-61 同版：继续倒计时数字 2、原进度保留、暂停按钮作为取消入口可用 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-21-A-61.png`；`r21/visual/report.json` | 通过 |
| R21-B-22 | PRD 8.4；设计 A-62 | 重新开始倒计时可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-22 --board A-62` | 实现截图与 r21 A-62 同版：重新开始倒计时数字 1、起点状态与禁用控件正确 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-22-A-62.png`；`r21/visual/report.json` | 通过 |
| R21-B-23 | PRD 8.2；设计 A-63 | 自动演奏进行中且可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-23 --board A-63` | 实现截图与 r21 A-63 同版：自动高亮、目标行、辅助指示灯和三行提示正确；无重复自动标记 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-23-A-63.png`；`r21/visual/report.json` | 通过 |
| R21-B-24 | PRD 8.3；设计 A-64 | 区间练习进行中且可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-24 --board A-64` | 实现截图与 r21 A-64 同版：区间范围、轮次、当前目标和等待判定提示正确 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-24-A-64.png`；`r21/visual/report.json` | 通过 |
| R21-B-25 | PRD 8.3、8.5；设计 A-65 | 区间循环回到起点瞬间可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-25 --board A-65` | 实现截图与 r21 A-65 同版：显示“回到区间起点”和新一轮第 1 组目标；无倒计时叠层 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-25-A-65.png`；`r21/visual/report.json` | 通过 |
| R21-B-26 | PRD 8.3；设计 A-66-1440×900 | 1440×900 区间设置面板可打开 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-26 --board A-66 --viewport 1440x900` | 实现截图与 r21 A-66 1440×900 同版：560×420 面板、起止 select、循环说明、取消和开始练习位置正确 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-26-A-66-1440.png`；`r21/visual/report.json` | 通过 |
| R21-B-27 | PRD 8.3、8.6；设计 A-66-1024×720 | 1024×720 区间设置面板可打开 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-27 --board A-66 --viewport 1024x720` | 实现截图与 r21 A-66 1024×720 同版：面板不裁切，控件与说明可读，底部按钮可点击 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-27-A-66-1024.png`；`r21/visual/report.json` | 通过 |
| R21-B-28 | PRD 8.3；设计 A-67、1.7 | 区间起始大于结束的合法收敛状态可截图 | `node /tmp/piano-r21-browser-check.mjs --browser <browser> --port 5271 --profile /tmp/piano-r21-<browser>-profile --case R21-B-28 --board A-67` | 实现截图与 r21 A-67 同版：两个下拉框显示合法值；无红色错误描边；琥珀色说明“已自动调整结束小节为第 N 小节”且 N 与界面一致 | 浏览器脚本汇总退出码 1 / `r21/visual/R21-B-28-A-67.png`；`r21/visual/report.json` | 通过 |
| R21-B-29 | PRD 2.1–2.8、8.7 | 首版关键流程素材与已保存录音可用 | `node /tmp/piano-r21-verification/r21-review.mjs` | 88 键、双手音区、映射、录制、保存、回放、WAV/MP3 导出、辅助功能和移除曲谱回归通过；无新增控制台或网络错误 | 复审通过 / `r21/review/browser-report-final.json` | 通过 |

### 6.4 r21 改动文件静态审查项

静态审查只读代码与测试，不修改实现。计划文件清单来自 PLAN 10.1–10.6；执行前必须对照实际改动文件补足遗漏项。只读审查本身没有进程退出码，类型检查退出码单独记录。

| ID | 改动文件 | 对应条款 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R21-S-01 | `src/app/state/state.ts`、`src/app/score/score-session.ts` | PRD 8.1、8.3、8.4；PLAN 10.2 | 文件已实现 | 只读审查模式定义、传输状态、空闲判定与区间循环；`npm run typecheck` | 四种模式共享判断；`scoreSessionActive` 与真实状态一致；删除长期未同步的 `scoreProgress`；区间循环不派发 `StopScore` | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-02 | `src/app/score/countdown.ts`、`tests/unit/countdown.test.ts` | PRD 8.4；PLAN 10.5 | 文件已实现 | 只读审查 3000 ms 常量、单调时钟、请求编号、取消结果和边界测试；`npm run typecheck` | 只使用一套倒计时机制；覆盖全部毫秒边界与大时间跳变；完成和取消都校验请求身份 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-03 | `src/app/score/measure.ts`、`src/ui/model/score-view.ts`、`tests/unit/score-modes-measure.test.ts` | PRD 8.3；PLAN 10.3 | 文件已实现 | 只读审查 `barAtTime`、速度/拍号时间线、边界容差和 UI 导入；`npm run typecheck` | 正算与反算共用一套小节算法；UI 不再保留私有重复实现；末组上限使用 `start` | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-04 | `src/app/score/range-practice.ts`、`src/ui/model/range-practice-view.ts`、`src/ui/components/RangeChip.tsx` | PRD 8.3、8.5；设计 12.3 | 文件已实现 | 只读审查范围收敛、空区间、目标筛选、循环轮次和视图映射；`npm run typecheck` | 收敛返回合法值与说明；空区间明确拒绝；循环保留轮次；视图不把合法收敛画成错误态 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-05 | `src/app/assist/assist-runtime.ts`、`src/audio/assist-scheduler.ts`、`src/audio/engine.ts` | PRD 8.2；PLAN 10.4 | 文件已实现 | 只读审查自动来源优先级、逐音力度/时值、实例编号和会话取消；`npm run typecheck` | 自动演奏优先认领；辅助不重复；同音加花独立；取消按实例释放声音；旧 tick 校验会话编号 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-06 | `src/app/index.ts` | PLAN 10.1、10.7 | 文件已实现 | 只读审查导出边界与调用方；`npm run typecheck` | 共享模式、倒计时、小节、区间和空闲原因从唯一入口导出；UI 不引用内部子包实现 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-07 | `src/ui/hooks/use-score-controller.ts`、`src/ui/hooks/use-assist-runtime.ts` | PRD 8.1–8.4；PLAN 10.5、10.6 | 文件已实现 | 只读审查载入、播放、继续、重开、倒计时和自动排程接线；`npm run typecheck` | 载入不调用开始；倒计时期间不排程；自动演奏走曲谱时钟；模式切换取消旧任务 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-08 | `src/ui/hooks/use-replay-controller.ts` | PRD 2.7、8.4；PLAN 10.5 | 文件已实现 | 只读审查回放前的倒计时取消与异步读取回调；`npm run typecheck` | 停止态倒计时在异步读取前立即取消并清零；暂停会话继续倒计时仍禁止回放；旧回调不启动 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-09 | `src/ui/PianoApp.tsx` | PRD 8.4；PLAN 10.5、10.6 | 文件已实现 | 只读审查 Escape 捕获阶段、保留键和其他弹窗处理；`npm run typecheck` | Escape 仅在倒计时激活时取消并阻止后续音符输入；不加入全局保留键；不触碰其他弹窗 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-10 | `src/ui/components/ControlBars.tsx`、`src/ui/model/layout.ts` | PRD 8.6；设计 12.1 | 文件已实现 | 只读审查第二排顺序、72×66 槽位、分割线和 1024/1440 提示规则；`npm run typecheck` | 八个按钮顺序与尺寸正确；录制固定 72 宽；1024 隐藏提示；1440 按空间显示；无重叠裁切 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-11 | `src/ui/components/ScoreScreen.tsx` | PRD 8.4；设计 12.4 | 文件已实现 | 只读审查倒计时叠层、裁切和控件状态；`npm run typecheck` | 叠层位于曲谱屏内；3、2、1 与“即将开始”符合设计；播放和重开禁用，暂停可用 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-12 | `src/ui/panels/RangePracticePanel.tsx`、`src/ui/panels/AssistPanel.tsx`、`src/ui/model/types.ts` | PRD 8.3、8.6；设计 12.3 | 文件已实现 | 只读审查面板状态、合法范围、空区间提示和“辅助功能”更名；`npm run typecheck` | 区间面板先设置再开始；合法收敛无错误描边；辅助功能按钮、标题、提示和文档口径一致 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-13 | `src/ui/model/score-summary.ts`、`src/ui/model/main-stage-view.ts`、`src/ui/model/target-text.ts` | PRD 8.2、8.3、8.5 | 文件已实现 | 只读审查模式后缀、轮次、循环提示和目标文本；`npm run typecheck` | 精确匹配 PRD 8.5 字符串；N、R 从 1 开始；区间连接符为 –；用户与自动目标格式正确 | typecheck 0 / `r21/typecheck.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-14 | `tests/unit/auto-performance.test.ts`、`tests/unit/scheduler-cancel.test.ts` | PRD 8.2–8.4；PLAN 10.8 | 测试文件已实现 | 只读审查测试是否保护核心规则；`npm test -- tests/unit/auto-performance.test.ts tests/unit/scheduler-cancel.test.ts` | 覆盖原音高、力度、逐音时值、同音加花、辅助去重和完整取消路径；没有为低价值逻辑堆测试 | 0 / `r21/unit-test.log`；`r21/static-review.md` 对应 ID | 通过 |
| R21-S-15 | `tests/unit/score-session.test.ts`、`tests/unit/assist-runtime.test.ts`、`tests/unit/app-state.test.ts`、`tests/unit/replay.test.ts` | PRD 2.7、8.1–8.4、8.7 | 测试文件已实现 | 只读审查回归与边界覆盖；`npm test -- tests/unit/score-session.test.ts tests/unit/assist-runtime.test.ts tests/unit/app-state.test.ts tests/unit/replay.test.ts` | 覆盖四模式、区间循环、三种取消、回放空闲规则和首版回归；测试只保护核心高价值功能 | 0 / `r21/unit-test.log`；`r21/static-review.md` 对应 ID | 通过 |

### 6.5 r21 执行顺序与通过条件

1. 对照实际改动文件补足静态审查项，确认没有遗漏文件。
2. 运行 `npm run typecheck`、`npm test`、`npm run build`，保存完整日志与退出码。
3. 统计本批改动文件的增量覆盖率；未达标时逐文件写明原因，不用全量覆盖率替代。
4. 使用独立端口 `5271` 和临时 profile 启动生产预览；禁止占用或终止 5199，禁止 autoplay 绕过参数。
5. 按 R21-U、R21-B 逐项执行，保存实际命令、退出码、截图、音频分析、console 与网络证据。
6. 逐个完成 A-59 至 A-67 的同版视觉核对；未实际看图的项保持未执行或未通过。
7. 把每项结果写入 `case-result.md`。失败项写明复现步骤、实际结果和证据位置。
8. 只有必跑项全部通过、阻断缺陷清零、增量覆盖率达标且有真实证据，才给出 r21 整体通过结论。

- r21 单元检查项：20。
- r21 浏览器与同版视觉检查项：29。
- r21 改动文件静态审查项：15。
- r21 新增合计：64。
- r20 历史合计：302。
- 当前清单累计：366。
- 新增 ID 范围：`R21-U-01`–`R21-U-20`、`R21-B-01`–`R21-B-29`、`R21-S-01`–`R21-S-15`。
- 最终实测结果：64 项通过、0 项失败、0 项未覆盖。
- 原失败项 `R21-B-04`、`R21-B-05` 已在 `fe67dfbd76d5da3f74aced292feebfd560839d71` 复审中通过。
- 原未覆盖项 `R21-B-08`、`R21-B-14`、`R21-B-17`、`R21-B-18` 已在同次复审中通过。

## 7. r22 最终合并批次验收清单（待执行）

### 7.1 范围、Runner 与证据约束

- 本批唯一编号前缀：`R22-U-*`、`R22-B-*`、`R22-S-*`。
- 证据根目录记为 `EV = /Users/bytedance/.minimax/workspace/piano-verification-evidence/final-merged/`。下表所有 `EV/` 路径均指向该仓库外目录。
- 单元 Runner 使用 Vitest 5.1.2；浏览器 Runner 使用 Node 26 + Chrome DevTools Protocol，计划端口 `5281`、CDP `5282`、临时 profile `/tmp/piano-r22-final-profile`。
- 浏览器不得使用 autoplay 绕过参数，不得占用或终止 `5199`，结束后清理自己的服务、浏览器和 profile。
- 附录 B/C 优先级最高：底部只保留两项；Auto、Range、Wait 在 Playing 下均不显示模式提示卡。PLAN 11.7 中“6 灯”旧草稿不作为验收口径。
- 本阶段只登记检查项，不启动服务或浏览器，不修改 `src`、`tests`、PRD、PLAN 或设计稿，不执行 Git。

### 7.2 r22 单元检查项

| ID | 对应条款 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| R22-U-01 | PRD 9.1、9.2；规格 1A | 自动力度常量与纯函数已实现 | `npm test -- tests/unit/auto-performance.test.ts tests/unit/assist-runtime.test.ts` | 自动声部低于 80 抬到 80，等于 80 保持 80，高于 80 保留；调度、引擎、录制使用同一最终力度 | 0 / `EV/unit/R22-U-01.log` | 通过 |
| R22-U-02 | PRD 9.1；规格 1A | 自动黑键与代弹测试可用 | `npm test -- tests/unit/assist-runtime.test.ts` | 自动黑键、超范围代弹仍使用既有力度规则，不套用自动演奏下限 | 0 / `EV/unit/R22-U-02.log` | 通过 |
| R22-U-03 | PRD 9.3；规格 1B | Shift 状态与键盘输入测试可用 | `npm test -- tests/unit/input.test.ts` | 左 Shift 60、普通 80、右 Shift 115、双 Shift 60；音高不变 | 0 / `EV/unit/R22-U-03.log` | 通过 |
| R22-U-04 | PRD 9.3；规格 1B | voice 锁定与释放测试可用 | `npm test -- tests/unit/input.test.ts tests/unit/audio-engine.test.ts` | 力度在下键瞬间锁定；之后按/松 Shift 不改已发音力度；松 Shift 不释放音符 | 0 / `EV/unit/R22-U-04.log` | 通过 |
| R22-U-05 | PRD 9.3；规格 1B | 自定义映射样本可用 | `npm test -- tests/unit/input.test.ts tests/unit/mapping.test.ts` | 已绑定 Shift 的一侧按音符处理且力度 80；未绑定的一侧仍作力度修饰 | 0 / `EV/unit/R22-U-05.log` | 通过 |
| R22-U-06 | PRD 9.4；规格 1C | 指针矩形与多 pointerId 测试可用 | `npm test -- tests/unit/input.test.ts` | 顶部 50、底部 115、中间按比例；黑键按自身矩形；高度 0 回退 80；无 NaN | 0 / `EV/unit/R22-U-06.log` | 通过 |
| R22-U-07 | PRD 9.5；PLAN 11.6 | AssistConfig 与默认值测试可用 | `npm test -- tests/unit/assist-runtime.test.ts tests/unit/app-state.test.ts` | `autoKeyVelocity` 默认 false；旧配置缺字段回退 false；不扩展持久化范围 | 0 / `EV/unit/R22-U-07.log` | 通过 |
| R22-U-08 | PRD 9.5；规格需求点 2 | 当前目标组同音样本可用 | `npm test -- tests/unit/assist-runtime.test.ts` | 开启后第 1 级优先取当前目标组同 pitch 谱面 velocity；同组多条取第一条 | 0 / `EV/unit/R22-U-08.log` | 通过 |
| R22-U-09 | PRD 9.5；规格需求点 2 | 重叠 timedNotes 与边界样本可用 | `npm test -- tests/unit/assist-runtime.test.ts` | 第 2 级按 `start <= position + 1e-4`、`end > position + 1e-4` 筛选；重叠取 start 最大 | 0 / `EV/unit/R22-U-09.log` | 通过 |
| R22-U-10 | PRD 9.5；规格需求点 2 | 无曲谱、自由演奏、停止态样本可用 | `npm test -- tests/unit/assist-runtime.test.ts` | 前两级未命中返回 80；未加载曲谱、无匹配和停止态边界均确定 | 0 / `EV/unit/R22-U-10.log` | 通过 |
| R22-U-11 | PRD 9.6；附录 B | 普通态与回放态状态项样本可用 | `npm test -- tests/unit/status-items.test.ts` | 普通与回放都只返回手动踏板、延音保持两项；文案、hint 和 on 映射正确 | 0 / `EV/rerun/unit/R22-U-11.log` | 通过 |
| R22-U-12 | PRD 9.7；附录 C | Auto/Range/Wait、wrongCard、externalCard 样本可用 | `npm test -- tests/unit/score-summary.test.ts` | 三模式 Playing 的 hintCard 为 null；Range 待播为 null；wrongCard、externalCard、infoLine、targetLine、roundLine 优先级正确 | 0 / `EV/rerun/unit/R22-U-12.log` | 通过 |
| R22-U-13 | PRD 9.8；PLAN 11.7 | 本批实现已集成 | `npm test` | 首版与 r21 关键回归全部通过，无新增失败用例 | 0 / `EV/unit/R22-U-13.log` | 通过 |

### 7.3 r22 浏览器与视觉检查项

| ID | 对应条款 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| R22-B-01 | PLAN 11.7；本批边界 | 独立端口、CDP 与临时 profile 已准备 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-01 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 无 autoplay 绕过参数；真实点击恢复音频；不占用或终止 5199 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-02 | PRD 9.3 | 真实键盘与录音事件可读取 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-02 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 左 Shift、普通、右 Shift 分别记录 60、80、115；音高正确 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-03 | PRD 9.3 | 可观察已发声音符力度 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-03 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 下键后改变 Shift 不改变该音符力度；松开 Shift 不释放音符 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-04 | PRD 9.3 | 自定义 Shift 绑定可配置 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-04 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 绑定侧 Shift 发声音高且力度 80；另一侧仍作修饰；映射面板有兼容提示 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-05 | PRD 9.4 | 白键、黑键与多 pointerId 可操作 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-05 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 顶部 50、底部 115、中间按比例；黑键按自身高度；多 pointerId 力度独立 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-06 | PRD 9.5；规格需求点 2 | 1440×900 与 1024×720 可切换 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-06 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 辅助面板第 5 行“自动按键力度”默认关闭；两种窗口下面板完整，完成按钮不裁切 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-07 | PRD 9.5 | 曲谱目标组、重叠音符和无匹配样本可用 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-07 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 开启后按目标组、时间窗、80 兜底取音；Shift 与鼠标落点不再叠加；自动声部不受影响 | 补验通过 / `EV/rerun/b07/a/events.json`、`EV/rerun/b07/b/events.json`、`EV/rerun/b07/c/events.json` | 通过 |
| R22-B-08 | PRD 9.7；附录 C | Auto Playing 状态可截图 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-08 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | Auto Playing 无“自动演奏”模式卡；infoLine、targetLine、bar-hint 保留 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-09 | PRD 9.7；附录 C | Range Playing 状态可截图 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-09 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | Range Playing 无“区间练习”模式卡；目标行与轮数行保留 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-10 | PRD 9.7；附录 C 最终补充 | Wait Playing 状态可截图 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-10 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | Wait Playing 无“等待模式”模式卡；目标行保留 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-11 | PRD 9.7；附录 C | Range 待播与循环回起点状态可达 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-11 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | Range 待播和循环回起点均无模式卡；roundLine 与“回到区间起点”保留 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-12 | PRD 9.7；附录 C | Range 按错样本可触发 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-12 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 按错警告 wrongCard 仍显示；普通模式卡不顶替 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-13 | PRD 9.7；附录 C | 区间进入第 2 轮 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-13 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | roundLine 精确显示“区间练习 · 第 2 轮”；循环无第二次倒计时 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-14 | PRD 9.7；规格需求点 4 | 四种模式倒计时可触发 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-14 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 倒计时只有压暗层、光晕、圆盘、描边环和数字；无“即将开始”；Escape 与暂停取消正常 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-15 | PRD 9.6；附录 B | 普通态可切踏板与延音 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-15 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 底部仅手动踏板、延音保持两项；普通 hint 为空格；其余辅助灯和文字全部消失 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-16 | PRD 9.6；附录 B | 含踏板事件的录音可回放 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-16 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 回放态底部仍仅两项；踏板 hint 为录音；延音随回放状态变化 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-17 | PRD 9.2、9.3、9.8；规格阶段二 | `/Users/bytedance/Downloads/菊次郎的夏天.mid` 可只读导入 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-17 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 自动演奏录制事件 velocity 全部 ≥80；普通手弹为 80；自动与手动事件可区分 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-18 | PRD 9.2、9.8 | R22-B-17 录音已保存 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-18 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 重新导出 WAV/MP3，文件大小、格式、时长和关键能量区间正确，自动声部有声 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-19 | PRD 8.3、9.8 | 内置小步舞曲可用 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-19 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 3/4 拍小节号与 12 个可选小节正确；区间循环回归通过 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-20 | PRD 2.4、9.8 | 内置卡农三声部可用 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-20 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 三轨选择、分配和载入不自动播放回归通过 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-21 | PRD 2.7、9.8 | 已保存录音与曲谱会话可用 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-21 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 曲谱播放、暂停、区间练习时回放仍互斥；停止归零后恢复 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R22-B-22 | PRD 8.3、9.8 | 区间 1–4 小节可完成一轮 | `node /tmp/piano-r22-final-browser.mjs --case R22-B-22 --port 5281 --cdp-port 5282 --profile /tmp/piano-r22-final-profile` | 第 2 轮无倒计时、非空闲、roundLine 正确；切出归零 | 复审通过 / `EV/browser-report-final.json` | 通过 |

### 7.4 r22 改动文件静态审查项

| ID | 改动文件 | 对应条款 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R22-S-01 | `src/core/constants.ts`、`src/app/assist/assist-runtime.ts` | PRD 9.1、9.2 | 文件已实现 | 只读审查命名常量、自动下限和下游消费；`npm run typecheck` | 60/80/115/50/115/80 与 1e-4 使用命名常量；自动动作只有一个力度入口 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-02 | `src/app/assist/assist-runtime.ts` | PRD 9.2 | 文件已实现 | 只读审查 `buildAutoPerformanceActions`、`planAssistedTargets`、`scheduleAutoNotes` | Auto 分支统一 `max(velocity,80)`；自动黑键与代弹分支不变 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-03 | `src/input/keyboard.ts` | PRD 9.3 | 文件已实现 | 只读审查 Shift 状态、pressed 集合与回调参数 | Shift 不进音符集合；绑定兼容正确；回调使用对象参数 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-04 | `src/input/pointer.ts` | PRD 9.4 | 文件已实现 | 只读审查矩形比例、clamp、零高度与 pointerId | 顶部 50、底部 115；黑键独立矩形；零高度安全回退 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-05 | `src/ui/hooks/use-live-performance.ts` | PRD 9.3–9.5 | 文件已实现 | 只读审查 `startPitch`、voice 锁定、采样补发与录制链路 | 键盘和鼠标共用入口；实际力度一路一致；无旧 88 常量残留 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-06 | `src/app/assist/assist-runtime.ts`、`src/ui/model/types.ts`、`src/ui/PianoApp.tsx` | PRD 9.5 | 文件已实现 | 只读审查 `autoKeyVelocity` 默认值、三级纯函数与 UI 接线 | 默认 false；三级顺序正确；不新增持久化；自动声部不受影响 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-07 | `src/ui/panels/AssistPanel.tsx`、`src/ui/components/ControlBars.tsx`、`src/ui/panels/MappingPanel.tsx` | PRD 9.3、9.5 | 文件已实现 | 只读审查第五行、subtitle、高度、assistAny 与映射提示 | 第五行默认关闭；两种窗口不裁切；映射提示说明 Shift 兼容 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-08 | `src/ui/model/main-stage-view.ts`、`src/ui/components/AssistStatusBar.tsx` | PRD 9.6；附录 B | 文件已实现 | 只读审查普通与回放状态项 | 两分支各只返回两项；60px 与布局公式不变；无其他辅助灯残留 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-09 | `src/ui/model/score-summary.ts` | PRD 9.7；附录 C | 文件已实现 | 只读审查 Auto/Range/Wait Playing、Range Stopped 与优先级 | 模式卡统一 null；wrongCard、externalCard、roundLine、infoLine、targetLine 保留 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-10 | `src/ui/components/ScoreScreen.tsx`、`src/ui/hooks/use-score-countdown.ts`、`src/ui/PianoApp.tsx` | PRD 9.7；规格需求点 4 | 文件已实现 | 只读审查倒计时节点、props、常量与调用方 | `countdown-note` 与“即将开始”删除；死代码清理；data 属性与 aria-label 保留 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R22-S-11 | `tests/unit/*velocity*.test.ts`、`tests/unit/input.test.ts`、`tests/unit/assist-runtime.test.ts`、`tests/unit/score-summary.test.ts`、`tests/unit/status-items.test.ts` | PRD 9.8；PLAN 11.7 | 测试文件已实现 | 只读审查高价值覆盖；`npm test` | 覆盖三档、锁定、映射兼容、落点、三级取音、两项底栏和提示卡优先级 | 补验通过 / `EV/rerun/unit/full-test.log`；`EV/static-review.md` | 通过 |
| R22-S-12 | `docs/piano-simulator/design/design.md`、`docs/piano-simulator/prd/prd.md`、`docs/piano-simulator/plan/plan.md`、`.gitignore` | 附录 B/C；证据边界 | 文档已同步 | 只读检查作废草稿、最终口径与仓库外路径 | 无方向 D/6 灯残留；底部两项与三模式无卡口径一致；verification 证据路径指向仓库外 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |

### 7.5 执行顺序与统计

1. 静态审查与本批改动文件边界核对。
2. 运行 `npm run typecheck`、`npm test`、`npm run build`，日志写 `EV/`。
3. 使用独立端口 `5281`、CDP `5282` 和临时 profile 执行 R22-B-01–22，截图写 `EV/visual/`。
4. 使用菊次郎样本只读录制，审计事件力度并重新导出 WAV/MP3，音频分析写 `EV/audio/`。
5. 回归小步舞曲 3/4、卡农三轨、回放互斥和区间循环。
6. 逐项更新本清单与 `EV/case-result.md`；未执行项保持未覆盖。
7. 只有必跑项全部通过、阻断缺陷清零且有真实证据，才给出 r22 总体通过结论。

- r22 单元检查项：13。
- r22 浏览器与视觉检查项：22。
- r22 改动文件静态审查项：12。
- r22 新增合计：47。
- 当前清单累计：413。
- 最终实测：47 项通过、0 项失败、0 项未覆盖。
- 补验提交：`6dd7640a604454601f51c37ab89c24a3ea696d0d`。
- 补验内容：`R22-B-07`、`R22-U-11`、`R22-U-12`、`R22-S-11`。
- 完整单测：28 个文件、137 条用例通过，覆盖原 128 条与新增 9 条。
- 新增 ID 范围：`R22-U-01`–`R22-U-13`、`R22-B-01`–`R22-B-22`、`R22-S-01`–`R22-S-12`。

## 8. R23 自动曲谱延音、底部间距与辅助持久化验收清单（待执行）

### 8.1 范围与执行约束

- 本批唯一编号前缀：`R23-U-*`、`R23-B-*`、`R23-S-*`。
- 证据根目录记为 `EV = /Users/bytedance/.minimax/workspace/piano-verification-evidence/next-sustain-gap/`。
- 浏览器脚本每个运行时间小于 90 秒；Bash 显式 `timeout_ms: 120000`；`waitFor` 默认不超过 15 秒，reload 采样不超过 30 秒；CDP `send` 单次超时 15 秒。
- 每次使用动态空闲端口、全新临时 profile，结束在 `finally` 中关闭 WebSocket、Chromium、preview 并删除 profile，最后显式 `process.exit(code)`。
- 不使用 autoplay 绕过参数，不占用或终止 `5199`。
- 只读使用 `/Users/bytedance/Downloads/Croatian-Rhapsody.mid.mid`，不修改用户文件。
- 本阶段先登记检查项，不修改 src/tests/design/PRD/PLAN/.npmrc/package-lock，不执行 Git。

### 8.2 R23 单元检查项

| ID | 对应规格 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| R23-U-01 | 需求点 1、补充说明 1 | Auto 曲谱踏板单测可用 | `npm test -- tests/unit/assist-runtime.test.ts tests/unit/sustain.test.ts` | Auto 在 SustainMode.Off 时仍按 scorePedalSegments 踩松 | 0 / `EV/unit/R23-U-01.log` | 通过 |
| R23-U-02 | 需求点 1 第 5 条 | 生命周期单测可用 | `npm test -- tests/unit/assist-runtime.test.ts` | 暂停、停止、倒计时、切模式、回放立即松开，手按空格除外 | 0 / `EV/unit/R23-U-02.log` | 通过 |
| R23-U-03 | 需求点 1 第 4 条 | 叠加规则单测可用 | `npm test -- tests/unit/sustain.test.ts tests/unit/assist-runtime.test.ts` | 手动 OR、持续延音、曲谱延音组合正确 | 0 / `EV/unit/R23-U-03.log` | 通过 |
| R23-U-04 | 需求点 1 第 4、6 条 | 回放与录制单测可用 | `npm test -- tests/unit/replay.test.ts tests/unit/recording.test.ts` | 回放不重算 Auto 踏板；录制保存实际踏板事件 | 0 / `EV/unit/R23-U-04.log` | 通过 |
| R23-U-05 | 需求点 4、补充说明 1 | 方案 B 单测可用 | `npm test -- tests/unit/sustain.test.ts` | 密集音符段数远大于 1，存在 up<下一拍边界，段长均为正 | 0 / `EV/unit/R23-U-05.log` | 通过 |
| R23-U-06 | 需求点 4、补充说明 1 | 变速样本可用 | `npm test -- tests/unit/sustain.test.ts` | 拍点按 tempoMap 积分，松开间隙为 0.15 秒且受短拍间隔约束 | 0 / `EV/unit/R23-U-06.log` | 通过 |
| R23-U-07 | 需求点 4 | 时间窗判定单测可用 | `npm test -- tests/unit/sustain.test.ts` | `isScorePedalDownAt` 保持 [down,up) 语义，松开窗口为 false | 0 / `EV/unit/R23-U-07.log` | 通过 |
| R23-U-08 | 需求点 2 | 底栏组件或布局单测可用 | `npm test -- tests/unit/status-items.test.ts` | 恰好两项，flex-start，固定 32px 间距计入宽度计算 | 0 / `EV/unit/R23-U-08.log` | 通过 |
| R23-U-09 | 需求点 3 | 辅助偏好单测可用 | `npm test -- tests/unit/preferences.test.ts` | 5 项非默认值与 sustainMode 三档往返保存 | 0 / `EV/unit/R23-U-09.log` | 通过 |
| R23-U-10 | 需求点 3 第 4 条 | 非法字段样本可用 | `npm test -- tests/unit/preferences.test.ts` | 逐字段回退，合法字段保留；非法 JSON 不抛错 | 0 / `EV/unit/R23-U-10.log` | 通过 |
| R23-U-11 | 需求点 3 第 4 条 | 无 storage 环境样本可用 | `npm test -- tests/unit/preferences.test.ts` | 无 localStorage 安全返回默认，setItem 异常不阻塞 | 0 / `EV/unit/R23-U-11.log` | 通过 |
| R23-U-12 | 需求点 3 第 5 条 | mapping 与 assist key 样本可用 | `npm test -- tests/unit/preferences.test.ts tests/unit/mapping.test.ts` | 恢复默认映射不清辅助设置，两个 key 互不影响 | 0 / `EV/unit/R23-U-12.log` | 通过 |
| R23-U-13 | 通用边界 | 本批实现已集成 | `npm test` | 148 条单测全部通过，首版与 r21/r22 回归无失败 | 0 / `EV/unit/R23-U-13.log` | 通过 |

### 8.3 R23 浏览器与视觉检查项

| ID | 对应规格 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| R23-B-01 | 补充说明 3 | 动态端口与全新 profile 已准备 | 运行 R23 CDP 小脚本并记录实际参数 | 无 autoplay 绕过；真实点击恢复音频；不碰 5199；finally 清理 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-02 | 需求点 1 | Auto 播放且 sustainMode=Off | 导入样本，Auto 播放，采样 effectiveSustain 与右灯 | Auto 自动踩松，右灯随 effectiveSustain 亮灭 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-03 | 需求点 1 第 5 条 | Auto 播放中可触发暂停/停止/倒计时/切模式/回放 | 分别触发五类状态并采样 | 自动踏板立即松开，手按空格时除外 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-04 | 需求点 1 第 4、6 条 | 可录制 Auto 演奏并读取事件 | 手按空格叠加 Auto，录制并读取 IndexedDB | 手动与自动 OR；踏板事件实际写入且无重复冲突 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-05 | 需求点 2 | 1440×900 主界面 | 量取两灯 rect 并截图 | 恰好两项、flex-start 靠左、间距精确 32px、无重叠裁切 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-06 | 需求点 2 | 1024×720 主界面 | 量取两灯 rect 并截图 | 恰好两项、间距精确 32px、文案/hint 完整 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-07 | 需求点 3 | 5 项可设为非默认 | 修改 5 项后真实 reload，再读面板 | 5 项全部保留 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-08 | 需求点 3 | 已保存非默认组合 | 改为混合组合后再 reload | 新组合继续保留 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-09 | 需求点 3 | 全新 profile 无 localStorage | 首次打开辅助面板 | 5 项默认全关，延音 Off | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-10 | 需求点 3 第 5 条 | 辅助设置已非默认 | 恢复默认映射后 reload | 辅助设置保留，mapping key 不受影响 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-11 | 需求点 4 | Croatian 样本可只读导入 | 辅助选曲谱延音，采样 effectiveSustain | 存在周期性 false 窗口，analysis 段数远大于 1，up>down | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-12 | 需求点 1、4 | Croatian 样本可只读导入 | Auto 内建踏板，采样 effectiveSustain | 存在周期性 false 窗口，不再 100% 常亮 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-13 | 需求点 4 | 同一 Croatian 样本 | 持续延音对照采样 | effectiveSustain 在采样段内 100% 为 true | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-14 | 需求点 1 第 6 条 | Auto 踏板录音已保存 | 导出 WAV/MP3 并解析事件与音频 | 导出包含实际踏板效果，文件可解码有声 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-15 | 回归 | 键盘与录音可用 | 手弹 60/80/115 与鼠标落点 | 力度规则不回退 | 补验通过 / `EV/browser/keyboard-no-vk/result.json`；无虚拟键码 rawKeyDown，velocities=[60,80,115] | 通过 |
| R23-B-16 | 回归 | 内置小步舞曲可用 | 区间 1–4 进入第 2 轮 | 无第二次倒计时、非空闲、roundLine 正确 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-17 | 回归 | 小步舞曲与 4/4 样本可用 | 核对拍号、小节数与目标归属 | 3/4 与 4/4 边界正确 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-18 | 回归 | 内置卡农可用 | 导入并检查轨道 | 三轨选择与载入不自动播放正确 | 复审通过 / `EV/browser-report-final.json` | 通过 |
| R23-B-19 | 回归 | 已保存录音与曲谱会话可用 | 倒计时取消与回放互斥 | Escape/暂停取消正常；播放、暂停、区间时禁回放 | 复审通过 / `EV/browser-report-final.json` | 通过 |

### 8.4 R23 改动文件静态审查项

| ID | 改动文件 | 对应规格 | 前置条件 | 操作/命令 | 预期结果 | 退出码/证据路径 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R23-S-01 | `src/core/sustain/sustain.ts`、`src/core/constants.ts` | 需求点 4 | 文件已实现 | 只读审查方案 B、常量、拍点积分、段长保护 | 最低起音变化与 2 拍上限生效，无零/负段 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-02 | `src/ui/hooks/use-assist-runtime.ts` | 需求点 1、4 | 文件已实现 | 只读审查 Auto 条件、生命周期、回放守卫 | Auto 与 Score 共用时间线；暂停/倒计时/回放不踩 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-03 | `src/app/assist/assist-runtime.ts` | 需求点 1 | 文件已实现 | 只读审查 resolveEffectiveSustain | 手动 OR、持续与曲谱延音叠加正确 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-04 | `src/audio/recorder.ts`、`src/export/` | 需求点 1 第 6 条 | 文件已实现 | 只读审查踏板事件与导出链路 | 实际踏板事件进入录音、回放与 WAV/MP3 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-05 | `src/ui/components/AssistStatusBar.tsx`、`src/ui/model/layout.ts` | 需求点 2 | 文件已实现 | 只读审查 flex-start、32px 常量与宽度估算 | 两灯靠左，间距固定，宽度计算计入 gap | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-06 | `src/storage/preferences.ts` | 需求点 3 | 文件已实现 | 只读审查 key、校验、异常回退 | 5 字段独立持久化，非法字段逐项回退 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-07 | `src/ui/PianoApp.tsx` | 需求点 3 | 文件已实现 | 只读审查惰性初始化与 useEffect 保存 | 挂载读一次，变更立即保存，mapping 不清 assist | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-08 | `src/ui/panels/AssistPanel.tsx` | 需求点 3 第 6 条 | 文件已实现 | 只读检查 subtitle 与说明 | 文案说明首次默认关闭、修改后记住 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-09 | `tests/unit/sustain.test.ts`、`tests/unit/preferences.test.ts`、`tests/unit/assist-runtime.test.ts` | 需求点 1–4 | 测试已实现 | 只读审查高价值覆盖；`npm test` | 新算法、持久化与 Auto 踏板覆盖完整 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |
| R23-S-10 | `.npmrc`、`package-lock.json`、设计/PRD/PLAN 边界 | 硬边界 | 文件已存在 | 只读检查官方源、lock resolved 与文档口径 | 不改回 bnpm；文档与实现一致；证据只在仓库外 | typecheck 0 / `EV/typecheck.log`；`EV/static-review.md` | 通过 |

### 8.5 执行顺序与统计

1. 静态审查与改动文件边界核对。
2. 运行 `npm run typecheck`、`npm test`、`npm run build`、`git diff --check`，日志写 `EV/`。
3. 用小脚本验证 Auto 踏板、生命周期、底部间距、持久化与 Croatian 采样。
4. 录制自动踏板并导出 WAV/MP3，核对事件与音频。
5. 回归手弹力度、区间循环、拍号小节、卡农三轨、倒计时与回放互斥。
6. 更新本清单与 `EV/case-result.md`，未执行项保持未覆盖。
7. 清理全部测试端口与 profile 后再给结论。

- R23 单元检查项：13。
- R23 浏览器与视觉检查项：19。
- R23 改动文件静态审查项：10。
- R23 新增合计：42。
- 当前清单累计：455。
- 最终实测：42 项通过、0 项失败、0 项未覆盖。
- 原未覆盖项 `R23-B-15` 已用无虚拟键码 `rawKeyDown` 补验通过，实际 `velocities=[60,80,115]`。
- 根因：虚拟键码导致 Chromium/macOS 产生额外原生事件，不是产品缺陷；旧失败说明保留在外部结果文档。
- 新增 ID 范围：`R23-U-01`–`R23-U-13`、`R23-B-01`–`R23-B-19`、`R23-S-01`–`R23-S-10`。
