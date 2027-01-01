// 自托管 LAME MP3 编码内核，随构建产物发布，不请求第三方地址。
export const MP3_WASM_URL = new URL("./mp3.wasm", import.meta.url).href;
