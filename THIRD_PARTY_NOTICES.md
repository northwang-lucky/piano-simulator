# 第三方许可声明（THIRD PARTY NOTICES）

本文件记录钢琴模拟器使用的第三方代码、编码器与音频采样。工程侧核验依据见 `docs/piano-simulator/research/license-compliance.md`。本文件不构成法律意见。

## 1. 钢琴采样：Salamander Grand Piano V3

- 许可：CC BY 3.0
- 作者：Alexander Holm
- 来源：https://archive.org/details/SalamanderGrandPianoV3
- 许可全文：`src/assets/licenses/CC-BY-3.0.txt`
- 详细署名与实际修改：`src/assets/licenses/Salamander-CC-BY-3.0.md`
- 实际修改：仅从 642 个 Ogg 文件中挑选 30 个根音 × 2 个力度层共 60 个文件，未转码或编辑波形；自托管在 `src/assets/samples/`。

## 2. MP3 编码器：wasm-media-encoders（包级 MIT）

- 版本：0.7.0（计划版本，阶段 C 通过许可复核后安装，阶段 B 尚未安装）
- 包级许可：MIT，Copyright (c) 2020-2024 arseneyr
- 许可全文：`src/assets/licenses/wasm-media-encoders-LICENSE.txt`
- 来源：https://github.com/arseneyr/wasm-media-encoders/tree/v0.7.0
- 说明：MIT 仅覆盖该 npm 包的 JS 包装、类型与构建脚本；不能把整个依赖标成 LGPL，也不能因包级 MIT 忽略内嵌编码内核的 LGPL 义务。

## 3. 内嵌 MP3 编码内核：LAME 3.100（LGPL-2.0）

- 对应文件：`wasm/mp3.wasm`（132,999 字节，由 LAME 3.100 编译）
- 许可：GNU Library General Public License Version 2（LGPL-2.0）
- 许可全文：`src/assets/licenses/LAME-COPYING.txt`
- LAME 署名与链接要求：`src/assets/licenses/LAME-LICENSE.txt`
- 源码：https://github.com/arseneyr/lame，子模块固定提交 `98db548e8e851defbba3184125ce10725355c332`
- 封装层：https://github.com/arseneyr/wasm-media-encoders，tag `v0.7.0` 对应提交 `4a45333baadbab312d1cc0911151dfad23157c51`
- 上游项目页：https://sourceforge.net/projects/lame/
- 重建步骤：安装 Emscripten SDK 2.0.8 与 Node 20，克隆封装层并检出 `v0.7.0` 与 LAME 子模块，执行 `make` 生成 `mp3.wasm`。
- 替换机制：应用使用 `createEncoder("audio/mpeg", 本地 wasm 地址或字节)`，不使用内嵌 base64 的 `createMp3Encoder()`，也不使用默认从 unpkg 拉取 WASM 的 UMD 构建。用户替换本地 `mp3.wasm` 即可重新链接编码内核，无需改动应用代码。
- 当前状态：本项目不修改 LAME 源码；若未来修改，修改部分必须以 LGPL-2.0 公开。

## 4. 其他运行时依赖

- `@swc/helpers@0.5.24`：Apache-2.0，随 `wasm-media-encoders` 安装时保留版权与许可声明。
- 直接依赖与其许可的确切版本见 `docs/piano-simulator/plan/implementation-manifest.md` 与 `package-lock.json`。
