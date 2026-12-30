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
