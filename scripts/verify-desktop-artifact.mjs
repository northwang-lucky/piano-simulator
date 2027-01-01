// 跨平台桌面安装包核验工具：检查精确产物名、最小体积、格式头，并在 macOS 上核对 .app 二进制 CPU 架构与签名。
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const MIN_INSTALLER_BYTES = 10 * 1024 * 1024;
export const APP_DISPLAY_NAME = "钢琴模拟器";
export const MAC_APP_NAME = APP_DISPLAY_NAME;
const PLIST_XML_ENTITIES = Object.freeze({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" });

/** 从 XML 格式的 Info.plist 读取字符串键值，无需引入额外 plist 解析依赖。 */
export function readPlistStringValue(plistXml, key) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`<key>${escapedKey}</key>\\s*<string>([\\s\\S]*?)</string>`).exec(plistXml);
  if (!match) return null;
  return match[1].replace(/&(amp|lt|gt|quot|apos);/g, (entity) => PLIST_XML_ENTITIES[entity] ?? entity);
}
const PE_MZ_MAGIC_0 = 0x4d;
const PE_MZ_MAGIC_1 = 0x5a;
const EXPECTED_ARCH_PATTERN = Object.freeze({
  x64: /\bx86_64\b/u,
  arm64: /\barm64\b/u,
});

/** 与 electron-builder.yml 的 artifactName 模板严格一致。 */
export function expectedArtifactFileName(version, platform, arch, ext) {
  return `piano-simulator-${version}-${platform}-${arch}.${ext}`;
}

/** 解析 `--key=value` 形式的命令行参数。 */
function parseArgs(argv) {
  const result = {};
  for (const arg of argv) {
    if (!arg.startsWith("--") || !arg.includes("=")) continue;
    const eq = arg.indexOf("=");
    result[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return result;
}

export function verifyDesktopArtifact(options) {
  const { releaseDir, version, platform, arch, ext, runCommand = execFileSync, minBytes = MIN_INSTALLER_BYTES } = options;
  const fileName = expectedArtifactFileName(version, platform, arch, ext);
  const artifactPath = path.resolve(releaseDir, fileName);
  if (!fs.existsSync(artifactPath)) {
    throw new Error(`expected artifact missing: ${artifactPath}`);
  }
  const sizeBytes = fs.statSync(artifactPath).size;
  if (sizeBytes < minBytes) {
    throw new Error(`artifact too small (${sizeBytes} bytes < ${minBytes}): ${artifactPath}`);
  }

  if (ext === "exe") {
    const fd = fs.openSync(artifactPath, "r");
    const head = Buffer.alloc(2);
    fs.readSync(fd, head, 0, 2, 0);
    fs.closeSync(fd);
    if (head[0] !== PE_MZ_MAGIC_0 || head[1] !== PE_MZ_MAGIC_1) {
      throw new Error(`Windows installer lacks MZ header: ${artifactPath}`);
    }
  }

  const archCheck = { checked: false };
  if (platform === "mac") {
    const archPattern = EXPECTED_ARCH_PATTERN[arch];
    if (!archPattern) throw new Error(`unsupported mac arch: ${arch}`);
    // electron-builder 生成 dmg 时会在 release/ 下保留未打包的 .app 目录（mac 或 mac-arm64）。
    const candidates = fs.readdirSync(releaseDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.startsWith("mac"))
      .map((entry) => path.join(releaseDir, entry.name));
    let checkedApp = null;
    for (const dir of candidates) {
      const appDir = path.join(dir, `${MAC_APP_NAME}.app`);
      if (!fs.existsSync(appDir)) continue;
      const plistPath = path.join(appDir, "Contents", "Info.plist");
      if (!fs.existsSync(plistPath)) continue;
      const plistXml = fs.readFileSync(plistPath, "utf8");
      const executableName = readPlistStringValue(plistXml, "CFBundleExecutable");
      // 同时核对包内名称与显示名，防止只改目录名而系统界面仍显示英文。
      if (readPlistStringValue(plistXml, "CFBundleName") !== MAC_APP_NAME) continue;
      if (readPlistStringValue(plistXml, "CFBundleDisplayName") !== MAC_APP_NAME) continue;
      if (!executableName) continue;
      const binaryPath = path.join(appDir, "Contents", "MacOS", executableName);
      if (!fs.existsSync(binaryPath)) continue;
      const fileOut = String(runCommand("file", [binaryPath], { encoding: "utf8" }));
      if (archPattern.test(fileOut)) {
        checkedApp = { appDir, fileOut: fileOut.trim() };
        break;
      }
    }
    if (checkedApp === null) {
      throw new Error(`no unpacked .app named ${MAC_APP_NAME} with matching arch ${arch} in ${releaseDir}`);
    }
    if (process.platform === "darwin") {
      runCommand("codesign", ["--verify", "--deep", "--strict", checkedApp.appDir], { stdio: "pipe" });
    }
    archCheck.checked = true;
    archCheck.detail = checkedApp.fileOut;
  }

  return { file: fileName, artifactPath, sizeBytes, archCheck };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const platform = args.platform;
  const arch = args.arch;
  const ext = args.ext;
  const releaseDir = args["release-dir"] ?? "release";
  if (!platform || !arch || !ext) throw new Error("--platform, --arch, --ext are required");
  const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8"));
  const result = verifyDesktopArtifact({ releaseDir, version: pkg.version, platform, arch, ext });
  const summary = JSON.stringify({ ok: true, ...result });
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Verified desktop package\n\n- File: \`${result.file}\`\n- Size: ${result.sizeBytes} bytes\n- Arch check: ${result.archCheck.detail ?? "PE header ok"}\n\n`);
  }
  if (args["output-file"]) {
    fs.writeFileSync(path.resolve(args["output-file"]), result.artifactPath);
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `artifact=${result.artifactPath}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
