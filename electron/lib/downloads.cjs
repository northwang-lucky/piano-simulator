// 桌面导出落盘路径工具：仅取文件基名并自动追加序号，防止覆盖已有文件或路径逃逸。
const path = require("node:path");
const fs = require("node:fs");

const DEFAULT_EXPORT_FILE_NAME = "piano-recording.wav";
const MAX_NAME_ATTEMPT = 1000;

/**
 * 在目标目录中生成不冲突的文件绝对路径：存在同名时追加 " (1)"、" (2)"。
 * 只接受 basename，剥离任何目录成分；fileExists 可注入用于测试。
 */
function buildUniqueSavePath(directory, rawFileName, fileExists = defaultExists) {
  const safeBase = path.basename(String(rawFileName || "").trim()) || DEFAULT_EXPORT_FILE_NAME;
  const ext = path.extname(safeBase);
  const stem = ext.length > 0 ? safeBase.slice(0, -ext.length) : safeBase;
  for (let index = 0; index < MAX_NAME_ATTEMPT; index += 1) {
    const candidateName = index === 0 ? safeBase : `${stem} (${index})${ext}`;
    const candidatePath = path.join(directory, candidateName);
    if (!fileExists(candidatePath)) {
      return candidatePath;
    }
  }
  throw new Error(`too many duplicate file names in ${directory}`);
}

function defaultExists(target) {
  return fs.existsSync(target);
}

module.exports = { buildUniqueSavePath, DEFAULT_EXPORT_FILE_NAME };
