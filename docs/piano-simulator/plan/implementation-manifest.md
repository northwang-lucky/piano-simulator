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
