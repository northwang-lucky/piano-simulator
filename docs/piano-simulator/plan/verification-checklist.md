# 钢琴模拟器完整验收清单

- 版本：v2，基于已确认 PRD、PLAN 与 r20 设计。
- 清单日期：2026-12-31。
- 检查角色：钢琴检查。
- 结果报告：`docs/piano-simulator/verification/case-result.md`。
- 当前状态：最终验收通过。逐项结果、未执行项与缺陷证据见 `docs/piano-simulator/verification/case-result.md`；未执行的视觉复核没有写成通过。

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

## 5. 执行顺序与通过条件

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
