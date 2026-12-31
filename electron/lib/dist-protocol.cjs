// app:// 静态资源路径解析：纯函数、零外部依赖，专门防目录穿越并区分页面回退与缺失资源 404。
const path = require("node:path");
const fs = require("node:fs");
const {
  APP_SCHEME,
  APP_HOST,
  INDEX_FILE_NAME,
  DEFAULT_CONTENT_TYPE,
  MIME_TYPES,
} = require("../constants.cjs");

/** 按扩展名返回响应 Content-Type（如 application/wasm 供流式实例化）。 */
function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] ?? DEFAULT_CONTENT_TYPE;
}

/**
 * 将 app://bundle/<相对路径> 安全映射到 distDir 内的绝对路径。
 * 非法 URL、非本协议/主机名、解析后越界路径一律返回 null，绝不泄露 dist 外文件。
 */
function resolveSafeAssetPath(distDir, requestUrl) {
  let parsed;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== `${APP_SCHEME}:` || parsed.hostname !== APP_HOST) {
    return null;
  }
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  // 显式拒绝任何 .. 路径段（兼容正反斜杠），再叠加 resolve 包含关系检查做双保险。
  if (decodedPath.split(/[\/]/u).includes("..")) {
    return null;
  }
  const rootDir = path.resolve(distDir);
  const candidate = path.resolve(rootDir, `.${path.posix.normalize(`/${decodedPath.replace(/^\/+/u, "")}`)}`);
  if (candidate !== rootDir && !candidate.startsWith(`${rootDir}${path.sep}`)) {
    return null;
  }
  return candidate;
}

/**
 * 在文件系统中定位实际响应文件：
 * - 真实存在的文件直接返回；
 * - 无扩展名路径回退 index.html（前端页面路由）；
 * - 带扩展名但不存在的资源返回 null，由调用方回 404（避免把 HTML 当 JS/WASM 解码）。
 * fileExists 可注入以便单元测试。
 */
function resolveExistingAssetFile(distDir, requestUrl, fileExists = defaultIsFile) {
  const candidate = resolveSafeAssetPath(distDir, requestUrl);
  if (candidate === null) {
    return null;
  }
  if (fileExists(candidate)) {
    return candidate;
  }
  if (path.extname(candidate) === "") {
    const indexPath = path.join(path.resolve(distDir), INDEX_FILE_NAME);
    return fileExists(indexPath) ? indexPath : null;
  }
  return null;
}

/** 默认文件存在判断：仅普通文件可读取。 */
function defaultIsFile(targetPath) {
  try {
    return fs.statSync(targetPath).isFile();
  } catch {
    return false;
  }
}

module.exports = { getContentType, resolveSafeAssetPath, resolveExistingAssetFile };
