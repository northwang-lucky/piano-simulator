# 钢琴模拟器实现清单（阶段 A）

- 分支：`feat/piano-simulator`
- 角色：钢琴开发（非 UI 逻辑与功能文件）
- 日期：2026-12-30
- 阶段范围：工程配置、核心模型、状态机与解析小样；未创建 `src/ui`，未执行 Git 暂存、提交或推送。

## 1. 工具链与锁定的确切版本

- 包管理器：npm 11.20.0（选择本机稳定可用版本）
- Node.js：v26.13.1
- 锁文件：`package-lock.json`（lockfileVersion 3），所有直接依赖在 `package.json` 中写死确切版本，不使用浮动 latest。

| 依赖 | 确切版本 | 许可 | 用途 |
| --- | --- | --- | --- |
| vite | 8.4.6 | MIT | 构建与开发服务器 |
| typescript | 7.1.2 | Apache-2.0 | 严格类型检查 |
| react | 19.3.1 | MIT | 阶段 B 起的 UI 层（前端开发使用） |
| react-dom | 19.3.1 | MIT | 阶段 B 起的 UI 层 |
| @vitejs/plugin-react | 6.4.0 | MIT | React 构建插件 |
| @tonejs/midi | 2.0.28 | MIT | MIDI 解析 |
| vitest | 5.1.2 | MIT | 核心逻辑单测 |
| fake-indexeddb | 6.2.9 | Apache-2.0 | 阶段 C 存储单测的内存实现 |
| jsdom | 31.3.0 | MIT | 单测提供 DOMParser 以解析 MusicXML |
| @types/react | 19.3.4 | MIT | React 类型 |
| @types/react-dom | 19.3.0 | MIT | ReactDOM 类型 |
| @types/node | 26.6.12 | MIT | Node 类型 |
| @types/jsdom | 30.0.0 | MIT | jsdom 类型 |

## 2. 阶段 A 未安装、后续按条件引入的依赖

| 依赖 | 计划版本 | 许可口径 | 当前状态 |
| --- | --- | --- | --- |
| wasm-media-encoders | 0.7.0 | 包级 MIT；内嵌 `wasm/mp3.wasm` 来自 LAME 3.100，按 LGPL-2.0 履行义务 | **未安装**，按主会话要求等许可证复核通过后再接入；核验文件见 `docs/piano-simulator/research/license-compliance.md` |
| @swc/helpers | 0.5.24 | Apache-2.0 | 随上述包引入时记录 |
| Salamander Grand Piano V3 采样子集 | — | CC BY 3.0，作者 Alexander Holm | 阶段 B 接入，署名与许可文本随仓库保留 |
| playwright | 1.66.1 | Apache-2.0 | 阶段 B/C 浏览器验证时安装 |

许可记录要求：`wasm-media-encoders` 不能把整个 npm 包写成 LGPL，也不能因包级 MIT 忽略内嵌 LAME 的 LGPL 义务；接入时使用 `createEncoder("audio/mpeg", 本地 wasm)` 自托管，禁止 UMD 默认从 unpkg 拉取 WASM。

## 3. 阶段 A 交付范围

- 工程配置：`package.json`、`package-lock.json`、`tsconfig.json`、`vite.config.ts`、`.gitignore`。
- `src/core/`：音高与 C2–C6 白键分割点、分手规则、双手有效映射、超范围补位与兜底分配、事件模型与序列化、`reconstructAt`、延音一拍判断。
  - 有效映射分两层：`SavedMapping.customBindings` 保存绝对自定义映射（合法 `KeyboardEvent.code` 到 MIDI 21–108 任意钢琴键，保留键与非法键码拒绝），默认 12 键窗口负责未覆盖的按键；解析时先识别自定义映射，再走基础映射 + 手动音区偏移 + 运行时自动对齐。
  - 自动升降调只计算内存中的对齐偏移，不改写自定义映射；`restoreDefaultMapping` 清空自定义项并恢复默认键位。
- `src/app/`：纯 TypeScript 应用状态机与空闲判定、动作可用性规则。
- `src/audio/`、`src/parsers/`、`src/storage/`、`src/input/`：阶段 A 基础层。其中 `parsers` 已实现真实 MIDI 与 MusicXML 解析及统一曲谱模型，以满足阶段 A 退出条件。
- `tests/unit/`：7 个单测文件，共 41 条用例。
- `tests/fixtures/`：单轨、多轨、同音重叠、损坏 MIDI；多 voice、跨小节 tie、速度变化 MusicXML；10 分钟量级事件序列与损坏记录样本。

## 4. 阶段 A 验证结果

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `npm install --no-audit --no-fund` | 0 | 生成 lockfile，安装 48 个包 |
| `npm run typecheck`（`tsc --noEmit`） | 0 | TypeScript 7.1.2 严格检查无报错 |
| `npm test`（`vitest run`） | 0 | 7 个测试文件、37 条用例全部通过 |
| 真实 MIDI 小样解析 | 0 | 单轨、多轨、同音重叠、损坏分类均通过 |
| 真实 MusicXML 小样解析 | 0 | tie、和弦、多 voice、backup、速度变化、装饰音跳过均通过 |

## 5. 阶段 A 尚未覆盖（留待阶段 B–D）

- `src/ui` 未创建，未搭建应用入口 `index.html` / `src/main.tsx`，交由前端开发角色处理。
- 采样引擎、实时发声、`OfflineAudioContext` 分片渲染、WAV/MP3 编码与 Worker 尚未实现。
- IndexedDB 实际读写事务、`versionchange` 与多标签页并发尚未实现（仅完成纯函数容量与命名规则）。
- 键盘与鼠标事件监听、映射捕获界面尚未实现（仅完成保留键与默认键位口径）。
- 自动升降调、自动黑键、曲谱延音、补位与代弹的运行时调度器尚未接入音频时钟；核心分配与边界规则已有纯函数与单测。
- 浏览器端到端验证与许可文本落地文件（`THIRD_PARTY_NOTICES.md`、`src/assets/licenses/`）尚未创建。

## 6. 阶段 B 实现补充（非 UI 逻辑）

- 音频引擎：`src/audio/sample-set.ts`、`src/audio/voice.ts`、`src/audio/engine.ts`。基于 `BaseAudioContext`，实时与后续离线共用采样集与 voice 包络。覆盖 88 键、30 根音 × 2 力度层移调、同音重击交叉淡出（30 ms）、松开释放尾音（1.5 s）、踏板延音保持与释放、最大同时发声数 96（优先释放最早的已松开 voice）、样本内偏移重建。
- 自托管采样：`src/assets/samples/` 共 60 个 Ogg Vorbis 文件（9.5 MB），来自 Salamander Grand Piano V3 的 30 根音（A0 起间隔 3 半音至 C8）× 2 力度层（v3、v9）；仅做子集挑选与复制，未转码或编辑波形。`src/assets/sample-manifest.ts` 用静态 `new URL` 引用，构建产物随站点发布。
- 许可落地：`THIRD_PARTY_NOTICES.md`，`src/assets/licenses/` 下 `LAME-COPYING.txt`（LGPL-2.0 全文）、`LAME-LICENSE.txt`、`wasm-media-encoders-LICENSE.txt`（MIT）、`CC-BY-3.0.txt`、`Salamander-CC-BY-3.0.md`（署名与实际修改说明）。`wasm-media-encoders` 仍未安装，留待阶段 C 按许可流程接入。
- 输入与持久化：`src/input/keyboard.ts`、`src/input/pointer.ts` 使用物理键码与指针编号，忽略长按重复并处理失焦释放；`src/storage/preferences.ts` 将自定义映射与手动音区偏移保存到 localStorage，损坏数据回退默认。
- 应用状态扩展：`src/app/state/state.ts` 增加移除曲谱二次确认与跟弹模式；`src/app/score/score-session.ts` 提供和弦分组、自由跟弹时钟推进、等待模式按键判定、按错不推进、开始/暂停/继续/停止/重新开始。全部为纯 TypeScript，不依赖 React 或 DOM。

### 阶段 B 验证结果

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `npm run typecheck`（`tsc --noEmit`） | 0 | TypeScript 7.1.2 严格检查无报错 |
| `npm test`（`vitest run`） | 0 | 11 个测试文件、55 条用例全部通过 |

阶段 B 未实现 WAV/MP3 导出、IndexedDB 事务与完整录音回放，按 PLAN 留给阶段 C；辅助模式完整逻辑留给阶段 D。

## 7. 采样 URL 锚点问题修复

- 原因：28 个含升号的采样文件名带有 `#`，`new URL` 将其当作锚点，浏览器实际请求在 `#` 处截断并返回 HTML 兜底页，导致采样解码失败与无声。
- 修复：`src/assets/samples/` 中 `D#` 改为 `D-sharp-`、`F#` 改为 `F-sharp-`，28 个文件重命名；`src/assets/sample-manifest.ts` 同步重建 60 条引用，并新增 `validateSampleManifest` 自检，在模块加载与 `loadSampleSet` 前拒绝锚点、查询串、重复键位与力度层缺失。
- 测试：`tests/unit/sample-manifest.test.ts` 核对 60 个 URL 无 `#`、磁盘文件逐一存在、30 根音 × 2 力度层齐全，以及自检拒绝错误清单。
- 真实 Chromium 验证（CDP，真实鼠标手势恢复 AudioContext）：
  - 60/60 采样请求返回 `audio/ogg`，`decodeAudioData` 全部成功，`AudioContext.state = running`，HTML 兜底 0、404 0、坏样本 0。
  - 采样总字节 9,820,933，解码时长 2.80–25.37 秒；证据 `/tmp/piano-samples-verify-report.json`。
  - 生产构建预览 `vite preview` 下 60/60 个 `.ogg` 资源返回 `200:audio/ogg`。
- 命令与退出码：`npm run typecheck` = 0；`npm test` = 0（12 个文件、58 条用例）；`npm run build` = 0（无警告，产出 60 个 Ogg 资源）；`node /tmp/piano-samples-verify.mjs` = 0。

## 8. 阶段 C 实现补充（非 UI 逻辑）

- MP3 依赖已按许可核验接入：`wasm-media-encoders@0.7.0`（包级 MIT，内嵌 `wasm/mp3.wasm` 为 LAME 3.100 / LGPL-2.0），传递依赖 `@swc/helpers@0.5.24`（Apache-2.0）。`package-lock.json` 已更新；`src/assets/mp3.wasm`（132,999 字节）与 `src/assets/mp3-wasm.ts` 自托管，使用 `createEncoder("audio/mpeg", wasmBytes)`，不使用内嵌 base64 的 `createMp3Encoder()` 或 UMD 默认外链。
- 录制：`src/audio/recorder.ts` 按实际音频时钟记录音符与踏板事件，停止时加 1.5 秒尾音，识别空白录制；`src/app/recording/recording-session.ts` 生成默认命名与紧凑事件序列化。
- 存储：`src/storage/database.ts` 实现 IndexedDB `records`、`events` 双对象存储，同一读写事务内重校验 50 条与 50 MB，覆盖已用空间估算、损坏记录识别、重命名、删除、`versionchange` 关闭旧连接、多标签页并发与持久化请求。
- 回放：`src/app/replay/replay-clock.ts` 用锚点与音频时钟计算位置；`src/audio/replay-scheduler.ts` 统一用 `reconstructAt` 恢复按住音、延音音、样本内偏移与踏板状态，只读已保存事件，不重算辅助功能。
- 导出：`src/export/` 提供 WAV 16 位立体声封装、20–60 秒分片计划（100 ms 分析前导）、主线程 `OfflineAudioContext` 分片渲染、Worker 增量编码（WAV 与 MP3 共享同一 PCM）、取消与资源清理。

### 阶段 C 验证结果

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `npm run typecheck`（`tsc --noEmit`） | 0 | 无报错 |
| `npm test`（`vitest run`） | 0 | 16 个测试文件、71 条用例全部通过 |
| `npm run build`（`vite build`） | 0 | 无警告，60 个 Ogg 资源正常产出 |
| `node /tmp/piano-mp3-verify.mjs`（真实 Chromium CDP） | 0 | 自托管 `mp3.wasm` HTTP 200、132,999 字节；`createEncoder("audio/mpeg", wasmBytes)` 成功编码 23,616 字节 MP3（帧头 FF FB）；外部请求 0 |
| 标准应用构建探针 `/tmp/vite-export-probe2.config.mjs` | 0 | 产出 `encoder-worker-*.js` 与 `mp3-*.wasm`，均为自托管 |

阶段 C 未执行 Git 暂存、提交或推送。前端接入时可直接从 `src/export/index.ts` 引入 `exportRecording`，Vite 会自动打包 Worker 与自托管 WASM。

## 9. 编码 Worker 消息竞态修复

- 根因：`src/export/encoder-worker.ts` 的每个 `onmessage` 各自启动异步任务，`createEncoder` 等待期间后续 Chunk 已进入 `encodeMp3Chunk`，触发「MP3 编码器尚未初始化」。
- 修复：Init、Chunk、Finish 统一进入严格串行 Promise 队列，上一条处理完成后才处理下一条；失败时上报 Error、清空编码器并忽略后续消息。
- 回归测试：`tests/unit/encoder-worker-race.test.ts` 人为延迟 `createEncoder`，立即连续发送 Init、两个 Chunk 与 Finish，验证顺序为 `createEncoder → configure → encode → encode → finalize`，且 Init 失败时错误上报并清理。
- 验证结果：
  - `npm run typecheck` = 0；`npm test` = 0（17 个文件、73 条用例）；`npm run build` = 0（无警告）。
  - `node /tmp/piano-stagec-verify.mjs`（真实 Chromium CDP，38 项）= 0，38/38 通过；MP3 真实落盘 63,936 字节且帧头有效，外部网络请求 0，未捕获异常与 console.error 均为 0。报告见 `/tmp/piano-stagec-verify-report.json`。

## 10. 阶段 D 实现补充（非 UI 逻辑）

- `src/app/assist/assist-runtime.ts`：`AssistConfig`、`DEFAULT_ASSIST_CONFIG`、`planAssistedTargets`、`computeAssistAlignment`、`scheduleAutoNotes`、`resolveEffectiveSustain`、`getAssistIndicators`。自动黑键优先认领黑键，剩余超范围音再补位或代弹；同一目标编号只出现一次；自由跟弹用曲谱时钟换算音频时间，等待模式用实际音频时钟按谱面时值释放；全部自动完成时在最后释放点推进。自动升降调、曲谱延音与补位/代弹在未加载曲谱或录音回放时不重算，手动偏移不关闭辅助。
- `src/audio/assist-scheduler.ts`：`AssistAudioScheduler` 直接调用内部引擎与录制器，按绝对音频时钟排程自动音符与踏板，并按同一时钟写入录制事件；自动音符编号加 `AUTO_NOTE_ID_OFFSET` 避免与手动音符冲突。
- `src/audio/recorder.ts` 扩展 `recordNoteOnAt`、`recordNoteOffAt`、`recordPedalAt`，支持精确时钟事件写入。
- 测试：`tests/unit/assist-runtime.test.ts` 覆盖组合规则、去重、双模式时钟、全部超出推进、自动升降调边界、曲谱延音与手动叠加、六个指示灯、自动事件录制写入。

### 阶段 D 非 UI 验证结果

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `npm run typecheck`（`tsc --noEmit`） | 0 | 无报错 |
| `npm test`（`vitest run`） | 0 | 18 个测试文件、81 条用例全部通过 |
| `npm run build`（`vite build`） | 0 | 无警告 |

## 11. BUG-001 修复：分片边界释放尾音被截断

- 根因：`src/core/events/reconstruct.ts` 在 `PedalUp` 时立即清空延音 voice；`src/export/offline-render.ts` 的 OfflineAudioContext 只渲染到 `chunk.end`，未给释放尾音留时间。
- 通用修复：
  - `reconstructAt` 新增 `released` 阶段与 `releasedNotes` 输出，保留已松开但仍在 `releaseTailSeconds` 内的 voice（含 `noteOn`、`noteOff`、`sampleOffset`、`releaseElapsed`），按剩余尾音释放。
  - `restoreReplayState` / `startReconstructedVoice` 支持 `sustained` 与 `released` 两种衰减重建。
  - `renderExportChunk` 额外渲染 `releaseTailSeconds`，事件窗口仍只到 `chunk.end`，输出按 `[start, end)` 精确裁切，避免重复纳入下一片音符或截断尾音。
- 回归测试：`tests/unit/tail-boundary.test.ts` 覆盖踏板释放与 `noteOff` 恰好落在片首、跨分片尾音、拼接帧数、暂停续播不回退。
- 验证结果：
  - `npm run typecheck` = 0；`npm test` = 0（19 个文件、86 条用例）；`npm run build` = 0。
  - `node /tmp/piano-verification/tail-export.mjs` = 0；30.0–30.9 秒 RMS 从 0.01198 平滑衰减到 0.00039（修复前全为 0），证据 `/tmp/piano-tail-rms-fixed.json`。
  - `node /tmp/piano-verification/long-export.mjs` = 0（600 秒 WAV/MP3 各 20 分片）；`node /tmp/piano-stagec-verify.mjs` = 0（38/38）；`node /tmp/piano-staged-verify.mjs` = 0（27/27）。

## 12. BUG-002 修复：导出成功路径清理 Worker

- 根因：`exportRecording` 只在失败或取消路径终止 Worker，成功路径遗留 Worker 未清理。
- 修复：`finally` 统一调用 `cleanup()`，成功、失败与取消路径都终止 Worker 并清空中间数组；`waitForDone` 在结束时移除消息、错误与取消监听。Blob 由 `new Blob(parts)` 持有独立副本，不受 Worker 终止影响。
- 测试：`tests/unit/export.test.ts` 补充成功路径 Worker 终止与 Blob 内容可读取断言，以及 Worker 报错路径终止断言。
- 验证：`npm run typecheck` = 0；`npm test` = 0（19 个文件、87 条用例）；`npm run build` = 0；`node /tmp/piano-stagec-verify.mjs` = 0（38/38）。

### BUG-002 补充修复：渲染失败路径监听器残留

- 根因：`renderChunk` 抛错时 `await done.promise` 未执行，`waitForDone` 注册的 `AbortSignal` 取消监听器未移除。
- 修复：`waitForDone` 返回 `{ promise, dispose }` 句柄，`exportRecording` 在 `finally` 统一调用 `dispose()` 与 `cleanup()`，覆盖成功、失败、取消与渲染异常路径。
- 测试：`tests/unit/export.test.ts` 新增渲染失败路径断言，确认 AbortSignal 监听增减各 1、Worker 监听剩余 0、Worker 已终止。
- 验证：`npm run typecheck` = 0；`npm test` = 0（19 个文件、88 条用例）；`npm run build` = 0；检查角色临时回归 `bug002-listener-leak.test.ts` = 0（残留监听器 0）；`node /tmp/piano-stagec-verify.mjs` = 0（38/38）；`node /tmp/piano-verification/tail-export.mjs` = 0。

## 13. r21 自动演奏、区间练习与倒计时

- 用户已确认 PRD 第 8 节、PLAN 第 10 节和 r21 设计，包括 A-67 收敛提示、Escape 取消和自动演奏原音高/原力度/逐音时值。
- 核心实现：`FollowMode.Auto/Range`、共享等待/曲谱时钟判断、倒计时请求与失效、真实拍号小节时间线、区间循环、自动目标去重和按会话取消自动 voice。
- UI 实现：第二排八按钮与分割线、区间设置面板、中央倒计时、精确目标行与轮数提示、Escape 和回放互斥。
- 本地提交：
  - `911a2a75aa24d1e68a1c890b776119e6ec482b91`：r21 设计、PRD 与 PLAN。
  - `4162d2177f3cec941e6dec002c214e79ffbb3963`：非 UI 核心与单测。
  - `3b8dfb6e142768b11323b24fc8b18bf6af2fd911`：完整 UI 集成。
  - `fe67dfbd76d5da3f74aced292feebfd560839d71`：自动演奏现场录制与录制中曲谱时钟修复。
- R21-DEF-001：先播放再录制时，自动事件原先进空闲记录器。现录制器建立后取消旧自动会话并重排到活动记录器；录制状态中曲谱时钟继续推进。
- 最终验证：`npm run typecheck`、`npm test`、`npm run build`、`git diff --check` 均退出 0。单测 24 个文件、119 条用例通过。
- 独立验收：r21 最终 64 项通过，0 失败，0 未覆盖。真实 Chromium 未使用 autoplay 绕过参数，未占用 5199。
- 录音复审：首条自动 NoteOn 14、手动 2；第二条自动 8。WAV/MP3 均可解码，自动声部从 0 秒开始。
- 结果：`docs/piano-simulator/verification/case-result.md` 第 14 章；复审证据：`docs/piano-simulator/verification/r21/review/`。
- 遗留边界：UI 增量覆盖率偏低；未执行 Safari、Firefox、手机和平板验收。

## 14. r22 力度体系与画面精简

- 实现：自动演奏力度下限 80、键盘三档 60/80/115、鼠标落点 50–115、自动按键力度三级取音与 80 兜底。
- 画面：辅助面板第 5 行、三种模式 Playing 与 Range Stopped 无模式提示卡、倒计时删除“即将开始”、底部只保留手动踏板与延音保持两项。
- 本地提交：
  - `4412d4a9a84b009fcb7722888428c6a807010e02`：设计、PRD 与 PLAN。
  - `9a9c081ab5d6a760b64278ec18333e4ad2275ddd`：力度核心与输入接口。
  - `400918fa3112c1a97ad02f90c798b9ed3bdf40a2`：力度 UI 与画面精简。
  - `29119fb0afcb7056ca7fffd3cf4505586993e07a`：r22 验收清单。
  - `6dd7640a604454601f51c37ab89c24a3ea696d0d`：指针捕获与倒计时失效修复。
- 产品缺陷修复：setPointerCapture 异常不再阻断发声；倒计时失效可安全清理，旧请求不能取消新请求。
- 测试：28 个文件、137 条用例通过。新增指针异常、倒计时 hook、底部状态项与提示卡测试。
- 最终独立验收：47 项通过、0 失败、0 未覆盖。B-07 三场景补验均通过。
- 证据目录：`/Users/bytedance/.minimax/workspace/piano-verification-evidence/final-merged/`。结果：`case-result.md`，补验：`rerun/`，真实截图：`visual/`。
- 验收产物只保存在仓库外，仓库内未重建 `docs/piano-simulator/verification/`。
- 未执行 Safari、Firefox、手机和平板验收；本批未实现下一批功能。

## 15. r23 自动延音、底栏间距、辅助持久化与方案 B

- Auto 内建曲谱延音：辅助关闭时也按方案 B 踩松，暂停/停止/倒计时/切模式/回放立即松开，手动空格可叠加，回放只按录音事件。
- 方案 B：真实拍点最低起音，空拍/变化/满 2 拍换段，提前量 min(0.15 秒、拍间隔×0.5)，所有段 up > down。Croatian 输出 297 段，曲谱延音与 Auto 均采到周期性 false。
- 底栏两项改 flex-start，固定 LED_ITEM_GAP = 32px，60px 与 statusY 不变，1440/1024 实测间距精确 32px。
- 辅助五项使用 piano-simulator.assist.v1 持久化，逐字段回退，真实 reload 保留，恢复默认映射不清辅助。
- 本地提交：
  - `7bc7d8f28c32efd4a8c15520042cd41803ba0af8`：需求与计划。
  - `07fe9fc`：方案 B、存储与核心单测。
  - `0b249c9bbf2345f8d1974ca80bf7714affdb0d66`：Auto 延音、底栏和设置接线。
- 验证：28 个文件、148 条用例通过；typecheck/test/build/diff check 均退出 0；最终独立验收 42/42。
- 证据：`/Users/bytedance/.minimax/workspace/piano-verification-evidence/next-sustain-gap/`。总报告 `case-result.md`，真实截图在 `browser/`，音频分析在 `audio/`。
- 键盘脚本问题：虚拟键码在 Chromium/macOS 产生额外原生事件，改用仅 code/key 的 rawKeyDown 后通过，不是产品缺陷。
- 验收产物全部在仓库外，仓库内未创建 `docs/piano-simulator/verification/`。未执行 Safari、Firefox、手机和平板验收。
