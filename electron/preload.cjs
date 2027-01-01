// 沙箱 preload：仅向渲染层暴露只读平台标识，不开任何 Node、文件或 IPC 能力。
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("pianoDesktop", Object.freeze({
  platform: process.platform,
}));
