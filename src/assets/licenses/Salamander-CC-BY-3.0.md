# Salamander Grand Piano V3 采样署名与许可

- 作品名称：Salamander Grand Piano V3
- 作者：Alexander Holm
- 来源：https://archive.org/details/SalamanderGrandPianoV3
- 许可：Creative Commons Attribution 3.0 Unported（CC BY 3.0）
- 许可全文：本目录 `CC-BY-3.0.txt`，链接 https://creativecommons.org/licenses/by/3.0/

## 署名文本

Salamander Grand Piano V3 by Alexander Holm, licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Source: https://archive.org/details/SalamanderGrandPianoV3. Modified: subset selection only (30 root notes, 2 velocity layers out of 16), no audio transcoding or waveform editing.

## 本项目的实际修改说明

- 从原始 Ogg Vorbis 压缩包 `SalamanderGrandPianoV3_OggVorbis.tar.bz2` 中选取 30 个根音（A0、C1、D#1、F#1 依此类推，间隔 3 个半音至 C8）× 2 个力度层（v3、v9），共 60 个文件，存放于 `src/assets/samples/`。
- 仅做子集挑选与文件复制，未裁剪波形、未转码、未修改采样内容。
- 音高覆盖依靠 `AudioBufferSourceNode.playbackRate = 2^((pitch - rootMidi) / 12)` 移调实现；力度层按velocity 阈值选择。

## CC BY 3.0 义务

1. 保留上述署名与许可链接。
2. 标明本项目的修改为子集挑选。
3. 不得暗示原作者为本项目背书。
