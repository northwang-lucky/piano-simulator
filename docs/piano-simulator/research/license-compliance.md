# 钢琴模拟器许可证核验：MP3 编码器与钢琴采样

- 阶段：阶段 A 前置核验（PLAN 第 2 节「许可证核验」）
- 日期：2026-12-30
- 角色：钢琴技术调研
- 范围：只做许可证核验与合规要求整理，不安装依赖、不写工程代码、不执行 Git 操作
- 证据方式：直接读取 npm registry 元数据、下载 npm 包到 `/tmp` 检查包内容、读取 GitHub 仓库与子模块信息、读取 archive.org 元数据。所有命令均为只读，不改动仓库

## 0. 核验结论

| 对象 | 许可 | 结论 |
| --- | --- | --- |
| `wasm-media-encoders@0.7.0` 包本身（JS 包装、类型声明、构建脚本） | MIT | 允许使用，保留版权与许可声明 |
| 包内嵌的 MP3 编码内核 `wasm/mp3.wasm`（由 LAME 3.100 编译） | LGPL-2.0（GNU Library General Public License Version 2） | 允许使用，需按第 4 节履行 LGPL 义务 |
| `@swc/helpers@0.5.24`（wasm-media-encoders 的运行时依赖） | Apache-2.0 | 允许使用，随依赖树保留许可声明 |
| `Salamander Grand Piano V3`（钢琴采样，Alexander Holm） | CC-BY 3.0 | 允许使用，按第 8 节署名并标明修改 |
| `@breezystack/lamejs@1.2.7`（备选，未采用） | LGPL-3.0 | 同为 LGPL，备选不优于现方案 |

**是否允许进入依赖安装：允许**，前提是同时接受第 4 节与第 8 节的合规要求。安装 `wasm-media-encoders@0.7.0` 时，不能把整个包记成 LGPL，也不能因为包元数据写着 MIT 就忽略内嵌 LAME 的 LGPL 义务。本文件把「包级许可」与「内嵌编码器许可」分开记录，见第 2、3 节。

**允许安装必须满足的条件**：

1. 许可证文本、署名与来源链接随仓库保留，并加入第三方声明文件（第 9 节）。
2. MP3 编码器采用自托管 WASM，不请求第三方地址；编码器支持传入自定义 WASM（第 5 节）。
3. 保留 LAME 源码获取方式与重建步骤的公开说明（第 6 节）。
4. 不修改 LAME 源码；如未来修改，修改部分必须以 LGPL-2.0 公开。
5. 采样许可文件与署名随采样资源保留（第 8 节）。

**未解决项**：见第 10 节。当前没有阻断安装的未解决项。

## 1. 核验方法与已收集证据

| 证据 | 获取方式 | 结果 |
| --- | --- | --- |
| npm 元数据 | 读取 `https://registry.npmjs.org/wasm-media-encoders/0.7.0` | `license: MIT`，仓库地址为 GitHub，tarball 可下载 |
| 包内文件清单 | 下载 `wasm-media-encoders-0.7.0.tgz` 到 `/tmp` 并列出 | 含 `LICENSE`、`README.md`、`package.json`、`dist/*`、`wasm/mp3.wasm`、`wasm/ogg.wasm`；不含 LAME 源码 |
| 包内 LICENSE | 读取 tarball 内 `package/LICENSE` 与仓库 `LICENSE` | MIT License，Copyright (c) 2020-2024 arseneyr |
| 子模块信息 | 读取仓库 `.gitmodules`，并用 `git ls-tree` 查看 tag `v0.7.0` 提交 | `.gitmodules` 指向 `https://github.com/arseneyr/lame.git`；v0.7.0 的 `src/wasm/lame/lame-src` 固定提交 `98db548e8e851defbba3184125ce10725355c332` |
| 构建方式 | 读取仓库 `Makefile` 与 README | 用 Emscripten 编译 LAME 为 `libmp3lame.a` 后生成 `mp3.wasm`；README 写明 Emscripten 2.0.8、Node 20、`make` |
| LAME 许可证 | 读取 fork 的 `COPYING` 与 `LICENSE` | `COPYING` 为 GNU Library General Public License Version 2（1991 年 6 月）；`LICENSE` 要求注明使用 LAME、提供项目链接、修改须以 LGPL 公开 |
| WASM 内容 | 对 `wasm/mp3.wasm` 运行 `strings` | 出现 `3.100`、`http://lame.sf.net`、`LAME` 字样；文件大小 132,999 字节 |
| 运行时依赖 | 读取包内 `package.json` 并查 registry | `dependencies: @swc/helpers ^0.5.10`，最新 0.5.24，Apache-2.0 |
| 采样许可 | 读取 archive.org 元数据 `SalamanderGrandPianoV3` | creator：Alexander Holm；`licenseurl: http://creativecommons.org/licenses/by/3.0/`；日期 2011-08-12 |
| CC BY 3.0 条款 | 读取 creativecommons.org/licenses/by/3.0/ | 署名、提供许可链接、标明是否修改、不得暗示背书 |

## 2. `wasm-media-encoders` 的包级许可（MIT）

**适用范围**：该 npm 包的 JS 包装代码、类型声明、构建脚本与文档；即 `dist/` 下的 JS、`index.d.mts`、`package.json`、`LICENSE`、`README.md`、`CHANGELOG.md` 以及仓库中的源码与 Makefile。npm registry 的 `license` 字段、仓库根 `LICENSE` 与包内 `LICENSE` 三处一致，都是 MIT，版权人为 `arseneyr`。

**MIT 的主要义务**：

- 在副本或实质部分中保留版权声明与许可声明。
- 不得使用作者名义为衍生作品背书。
- 软件按现状提供，不附带担保。

**MIT 的覆盖边界**：包内 `wasm/mp3.wasm` 不是作者从零编写的代码，而是由 LGPL-2.0 的 LAME 源码编译而来。MIT 是包作者对自身代码的授权声明，不能改变内嵌 LAME 代码的许可性质。因此，本项目把 `wasm-media-encoders` 记为「MIT（包）+ LGPL-2.0（内嵌 MP3 编码内核）」，而不是给整个依赖只贴一个标签。**不能把它写成「整个依赖是 LGPL」，也不能写成「整个依赖只有 MIT」。**

**传递依赖**：`@swc/helpers` 的 npm 许可为 Apache-2.0，需随锁定版本在第三方声明中保留其版权与许可。该依赖不在 MP3 核验的阻断项内，但需要列入 `implementation-manifest.md` 的依赖许可清单。

## 3. 内嵌的 LAME 编码内核（LGPL-2.0）

**证据链**：

1. 仓库 `.gitmodules` 声明子模块 `src/wasm/lame/lame-src` 指向 `https://github.com/arseneyr/lame.git`。
2. 通过 `git ls-tree` 读取 tag `v0.7.0`（提交 `4a45333baadbab312d1cc0911151dfad23157c51`）的树对象，该子模块固定为提交 `98db548e8e851defbba3184125ce10725355c332`。该提交与 fork 当前的 HEAD 相同。
3. `Makefile` 通过 `emconfigure ../configure` 编译出 `libmp3lame.a`，再链接生成 `mp3.wasm`；说明 `wasm/mp3.wasm` 是 LAME 的编译产物。
4. 对 `wasm/mp3.wasm` 执行 `strings`，出现 `3.100` 与 `http://lame.sf.net`，与 LAME 3.100 对应。
5. fork 的 `COPYING` 是 `GNU LIBRARY GENERAL PUBLIC LICENSE Version 2, June 1991`；fork 的 `LICENSE` 写明可按 LGPL 在商业程序中使用，要求链接 LAME、注明使用并给出项目链接，修改 LAME 须以 LGPL 公开修改。
6. LAME 在 SourceForge 的项目页把许可列为 GNU GPL v2 与 GNU LGPL v2。本项目只使用其中的 LGPL 选项。

**需要特别说明的差异**：npm 元数据只写了 `MIT`，包内 `LICENSE` 也只有 MIT 文本，没有附 LAME 的 `COPYING`。也就是说，包的元数据没有体现内嵌 LAME 的许可。这不代表 LAME 的许可不适用，只说明需要由使用方自行补齐义务。本项目的处理方式是按更严格的一方执行：包级 MIT 照常履行，`mp3.wasm` 按 LGPL-2.0 履行。

**本项目是否修改 LAME**：不改。若实现阶段因缺陷需要修改 LAME 源码或重新编译，必须把修改后的源码以 LGPL-2.0 公开，并同步更新本文档与第三方声明。

## 4. LGPL-2.0 合规义务清单与本项目落地方式

| 义务 | 本项目落地方式 | 负责阶段 / 位置 |
| --- | --- | --- |
| 随附 LGPL 许可证文本与版权声明 | 把 LAME 的 `COPYING`（LGPL-2.0 全文）和 `LICENSE`（LAME 的署名说明）原样放入仓库的许可目录，并在第三方声明文件中引用 | 实现阶段 A，`src/assets/licenses/` 与 `THIRD_PARTY_NOTICES.md` |
| 署名并注明使用了 LAME | 在第三方声明中写明使用 LAME 3.100、上游项目页面链接、fork 与提交号 | 实现阶段 A |
| 提供对应源码 | 在文档中记录：LAME fork `arseneyr/lame` 提交 `98db548…`、`wasm-media-encoders` tag `v0.7.0` 提交 `4a45333…`、构建步骤（Emscripten 2.0.8、Node 20、`make`）。发布时保证这些链接可达；如需离线分发，附上对应源码压缩包 | 实现阶段 A 记录；发布前复核 |
| 允许替换或重新链接库 | 应用不直接调用内嵌 base64 的 `createMp3Encoder()`；改为调用包导出的 `createEncoder("audio/mpeg", wasm)`，传入自托管 `mp3.wasm` 的 URL 或字节。用户按公开步骤重新编译 LAME 并替换该文件即可替换编码内核，无需改动应用代码或整个 JS 包 | 阶段 C 实现导出前落定；PLAN 验收 |
| 不禁止为调试修改而进行的反向工程 | 项目不在许可或使用条款中加入禁止此类行为的条款 | 保持现状 |
| 修改 LAME 须公开修改 | 当前不修改；若修改，按 LGPL-2.0 公开 | 持续约束 |
| 自托管，不依赖第三方地址 | 详见第 5 节 | 阶段 A / 阶段 C |

**说明**：以上为许可证文本要求的工程落地清单，不构成法律意见；如发布方式发生重大变化（例如对外分发桌面安装包），建议再做一次法务确认。

## 5. 自托管要求与 WASM 替换机制

### 5.1 包内 WASM 的默认加载方式（已核实）

- **ESM 构建（`dist/es/index.mjs`）**：`createMp3Encoder()` 把 `mp3.wasm` 以 `data:application/wasm;base64,...` 直接内嵌在 JS 中，运行时不发网络请求，但整个 JS 文件约 783 KB，替换编码内核需要替换整份 JS。
- **UMD 构建（`dist/umd/WasmMediaEncoder.min.js`）**：默认从 `https://unpkg.com/wasm-media-encoders@0.7.0/wasm/mp3.wasm` 拉取 WASM，**不符合本项目「运行时不请求第三方地址」的要求，禁止使用该默认形式**。
- **通用入口**：类型声明中公开了 `WasmMediaEncoder.create(mimeType, wasm: string | ArrayBuffer | Uint8Array | WebAssembly.Module, moduleCallback?)`，并导出 `createEncoder`。`wasm` 参数可以是 URL、字节数组或已编译模块。这是满足「替换或重新链接」要求的关键入口。

### 5.2 本项目建议的落地方式

1. 把依赖包里的 `wasm/mp3.wasm`（132,999 字节）复制为应用静态资源，随构建产物同一站点分发。
2. 在导出模块调用 `createEncoder("audio/mpeg", wasmUrlOrBytes)` 创建编码器，不使用内嵌 base64 的 `createMp3Encoder()`，也不使用 UMD 默认地址。
3. 在构建配置中确认 WASM 作为静态资源被发布，不被替换成外部 CDN 地址。
4. 在实现阶段验证：构建后断网或拦截第三方请求，MP3 导出仍可用。

**包导出路径的已知问题**：`package.json` 的 `exports` 中 `./wasm/mp3` 指向 `./wasm/mp3.wasm`（可用），而 `./wasm/mp3.wasm` 指向不存在的 `./wasm.mp3.wasm`（不可用）。实现时用 `wasm-media-encoders/wasm/mp3` 或直接从包目录复制文件，不依赖有问题的子路径。

## 6. 源码获取方式与重建步骤

- **编码器仓库**：`https://github.com/arseneyr/wasm-media-encoders`，tag `v0.7.0` 对应提交 `4a45333baadbab312d1cc0911151dfad23157c51`。
- **LAME 源码**：`https://github.com/arseneyr/lame`，子模块固定提交 `98db548e8e851defbba3184125ce10725355c332`，该提交即 fork 当前的 HEAD；许可证文本位于该仓库的 `COPYING` 与 `LICENSE`。
- **上游项目页**：`https://sourceforge.net/projects/lame/`（LAME 官方项目页，许可标注 GPLv2 / LGPLv2）。
- **重建步骤（来自仓库 README 与 Makefile，未在本次执行）**：
  1. 安装 Emscripten SDK 2.0.8 与 Node 20。
  2. 克隆 `wasm-media-encoders` 并检出 `v0.7.0`，拉取 `src/wasm/lame/lame-src` 子模块（即上面的 LAME 提交）。
  3. 在仓库根目录执行 `make`（或 `make prod`）；Makefile 会以 `emconfigure` 运行 LAME 的 configure，编译 `libmp3lame.a`，再生成 `wasm/mp3.wasm` 与 `wasm/ogg.wasm`。
  4. 若只想替换 MP3 编码内核，用重新编译出的 `mp3.wasm` 替换应用静态资源中的同名文件即可；本项目的接入方式见 5.2。
- **源码提供要求**：发布时需保证上述源码链接可达，并在第三方声明或文档中给出这两个链接与提交号；如果未来改为离线分发，应附上 LAME 与封装层对应版本的源码压缩包。

## 7. 备选方案 `@breezystack/lamejs`

- npm `@breezystack/lamejs@1.2.7`，registry 元数据标注 `LGPL-3.0`，是 lamejs 1.2.7 的维护分支，纯 JavaScript 实现，包大小约 471 KB。
- 与首选方案相比：同样属于 LGPL，义务类型相同（许可文本、署名、源码、替换机制）；纯 JS 在高频批量编码时性能通常弱于 WASM，且没有独立的 `wasm` 替换机制。
- 结论：它不能作为「绕开 LGPL」的替代；仅当 `wasm-media-encoders` 方案因许可或其他原因被否决时再启用，并需要单独出一份同等深度的核验。
- 如果用户拒绝 LGPL 路径，需要暂停 `wasm-media-encoders` 接入并按需求变更重新讨论 MP3 方案，不能擅自删除 MP3 功能。

## 8. 钢琴采样来源：Salamander Grand Piano（CC-BY 3.0）

### 8.1 已核实信息

- archive.org 条目：`https://archive.org/details/SalamanderGrandPianoV3`。
- 元数据：标题 `Salamander Grand Piano V3`，作者 `Alexander Holm`，`licenseurl` 为 `http://creativecommons.org/licenses/by/3.0/`，日期 2011-08-12。
- 描述要点：Yamaha C5，48 kHz / 24 bit，16 个力度层，按小三度间隔采样；另有锤击噪声与释音采样。这些是原始完整采样集的信息，本项目只取其中一部分子集（第 2.2 节与 PLAN）。
- CC BY 3.0 要求的条款（来源：creativecommons.org/licenses/by/3.0/ 的 Legal Code 与 Deed）：
  1. 给予适当署名，提供许可链接。
  2. 标明是否做了修改。
  3. 不得暗示原作者为本项目背书。

### 8.2 本项目落地方式

- **署名文本**（建议放入第三方声明与采样资源说明）：

  > Salamander Grand Piano V3 by Alexander Holm, licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Source: https://archive.org/details/SalamanderGrandPianoV3. Modified: subset selection, trimming and audio format conversion for this project.

  如果实际处理包括降采样、压缩编码或裁剪，要在「Modified」中按实际动作写清。
- **许可文件**：把 CC BY 3.0 说明或许可链接与署名文本随采样资源一起放入仓库的许可目录；采样文件本身可从仓库内的许可目录检索到来源。
- **仅限该采样集**：如果后续改用其他采样（例如 smplr 或 @tonejs/piano 自带的取样），必须重新核对那一套取样的许可，不能套用本文结论。注意 @tonejs/piano 与 smplr 的代码是 MIT，但其引用的音频取样另有许可。
- **界面展示**：至少保证仓库内许可与第三方声明文件齐全；如产品有「关于」信息，建议一并列出来源（非阻断项）。

## 9. 交付物要求（给实现阶段，当前未创建）

本阶段只记录要求，不创建文件。实现阶段进入后至少应包含：

| 文件（建议路径） | 内容 | 来源 / 依据 |
| --- | --- | --- |
| `THIRD_PARTY_NOTICES.md`（仓库根或许可目录） | wasm-media-encoders（MIT）、LAME 3.100（LGPL-2.0）、@swc/helpers（Apache-2.0）、Salamander Grand Piano（CC BY 3.0）的署名与来源 | 第 2、3、8 节 |
| `src/assets/licenses/LAME-COPYING.txt` | LAME fork 的 `COPYING`（LGPL-2.0 全文） | `https://github.com/arseneyr/lame/blob/98db548e8e851defbba3184125ce10725355c332/COPYING` |
| `src/assets/licenses/LAME-LICENSE.txt` | LAME fork 的 `LICENSE`（署名与链接要求） | 同仓库 `LICENSE` |
| `src/assets/licenses/wasm-media-encoders-LICENSE.txt` | MIT 许可全文与版权声明 | 包内 `LICENSE` |
| `src/assets/licenses/CC-BY-3.0.txt`（或链接与说明） | CC BY 3.0 许可说明与采样署名 | creativecommons.org/licenses/by/3.0/ |
| `docs/piano-simulator/plan/implementation-manifest.md` | 锁定版本、tarball 完整性值与许可条目 | 由开发角色在阶段 A 写入 |

**验收判据**：

- 构建产物包含上述许可文本与第三方声明；仓库中能查到 LAME 与 wasm-media-encoders 的版本、提交号和来源链接。
- 运行应用时，MP3 编码不请求 unpkg 或任何第三方 WASM 地址。
- 编码器通过 `createEncoder("audio/mpeg", 本地 wasm 地址或字节)` 创建，替换本地 `mp3.wasm` 后可正常编码。
- 如果实现阶段修改了 LAME 源码或编译参数，必须先按 LGPL-2.0 公开修改，再更新本文件。

## 10. 未解决项与待后续确认

| 编号 | 事项 | 当前状态 | 处理建议 |
| --- | --- | --- | --- |
| U1 | 未逐行比较 fork 版 LAME 与上游 LAME 3.100 的源码差异 | 未比对；仅确认 wasm 内出现 3.100 标识 | 若发布前需要更严格证明，可对照 fork 提交与上游版本；不阻断安装 |
| U2 | 发布时源码链接可达性 | 链接当前可访问；发布形式未定 | 发布前复核链接；离线分发时附源码包 |
| U3 | 法律意见 | 本文为工程侧核验，不是法律意见 | 分发形式发生重大变化（例如打包桌面应用）时再做法务确认 |
| U4 | `@swc/helpers` 的 Apache-2.0 声明 | registry 元数据确认为 Apache-2.0 | 列入依赖清单与第三方声明，不阻断 |
| U5 | 采样子集的具体修改内容 | 尚未开始采样处理 | 实现阶段确定裁剪、转码、子集范围后，在署名说明中补「Modified」描述 |

## 11. 复现证据的命令（只读）

以下命令均在本次核验执行过，未安装依赖、未改动仓库：

- 读取 npm 元数据：`curl -sL https://registry.npmjs.org/wasm-media-encoders/0.7.0`
- 下载并查看包内容：`curl -sL -o /tmp/wme-0.7.0.tgz https://registry.npmjs.org/wasm-media-encoders/-/wasm-media-encoders-0.7.0.tgz`，再 `tar tzf` 列出文件
- 读取许可证文本：`curl -sL https://raw.githubusercontent.com/arseneyr/wasm-media-encoders/master/LICENSE`（MIT），`curl -sL https://raw.githubusercontent.com/arseneyr/lame/master/LICENSE` 与 `COPYING`（LGPL-2.0）
- 读取子模块固定提交：`git clone --depth 1 --branch v0.7.0 --filter=blob:none --no-checkout https://github.com/arseneyr/wasm-media-encoders.git /tmp/wme-src` 后执行 `git ls-tree HEAD src/wasm/lame/lame-src`，结果为 `98db548e8e851defbba3184125ce10725355c332`
- 检查 WASM 内容与加载方式：对包内 `wasm/mp3.wasm` 执行 `strings`（可见 `3.100`、`http://lame.sf.net`），并查看 `dist/es/index.mjs`、`dist/umd/WasmMediaEncoder.min.js` 与 `dist/es/index.d.mts`（`createEncoder` 的 `wasm` 参数支持字符串、ArrayBuffer、Uint8Array 与 WebAssembly.Module）
- 读取采样许可：`curl -sL https://archive.org/metadata/SalamanderGrandPianoV3`（返回 `creator: Alexander Holm`、`licenseurl: http://creativecommons.org/licenses/by/3.0/`）

## 12. 参考来源

- npm，wasm-media-encoders 0.7.0 元数据：https://registry.npmjs.org/wasm-media-encoders/0.7.0
- GitHub，wasm-media-encoders 仓库与 v0.7.0：https://github.com/arseneyr/wasm-media-encoders/tree/v0.7.0
- GitHub，wasm-media-encoders 的 MIT LICENSE：https://github.com/arseneyr/wasm-media-encoders/blob/master/LICENSE
- GitHub，wasm-media-encoders 的 .gitmodules（LAME 子模块地址与路径）：https://github.com/arseneyr/wasm-media-encoders/blob/master/.gitmodules
- GitHub，wasm-media-encoders 的 Makefile（LAME 编译与 WASM 链接步骤）：https://github.com/arseneyr/wasm-media-encoders/blob/master/Makefile
- GitHub，LAME fork 提交 98db548（COPYING 与 LICENSE）：https://github.com/arseneyr/lame/tree/98db548e8e851defbba3184125ce10725355c332
- LAME 官方项目页（SourceForge，许可 GPLv2 / LGPLv2）：https://sourceforge.net/projects/lame/
- npm，@breezystack/lamejs 1.2.7（LGPL-3.0）：https://registry.npmjs.org/@breezystack/lamejs/latest
- npm，@swc/helpers 最新版（Apache-2.0）：https://registry.npmjs.org/@swc/helpers/latest
- Internet Archive，Salamander Grand Piano V3：https://archive.org/details/SalamanderGrandPianoV3
- Internet Archive 元数据（creator、licenseurl）：https://archive.org/metadata/SalamanderGrandPianoV3
- Creative Commons，Attribution 3.0 Unported：https://creativecommons.org/licenses/by/3.0/
