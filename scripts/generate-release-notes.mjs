// 正式 Release 正文生成工具：从 CHANGELOG.md 抽取当前 tag 对应版本段，拼上固定下载说明与首次打开放行说明。
// 发版前强校验：tag 必须与 package.json 的 version 严格一致，且 CHANGELOG 对应版本段非空。
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { APP_DISPLAY_NAME, MAC_APP_NAME, expectedArtifactFileName } from "./verify-desktop-artifact.mjs";

export const DEFAULT_REPO_SLUG = "northwang-lucky/piano-simulator";
const CHANGELOG_FILE_NAME = "CHANGELOG.md";
const PACKAGE_JSON_FILE_NAME = "package.json";
const HEADING_PREFIX = "## [";
const LEVEL_TWO_HEADING_PREFIX = "## ";
const LINK_DEFINITION_PATTERN = /^\s*\[[^\]]+\]:\s+\S/;

/** 安装包清单与下载表说明共用同一份定义，文件名统一由 expectedArtifactFileName 生成。 */
export const PACKAGE_DOWNLOAD_SPECS = Object.freeze([
  Object.freeze({ platform: "win", arch: "x64", ext: "exe", label: "Windows 64 位（绝大多数电脑）" }),
  Object.freeze({ platform: "win", arch: "ia32", ext: "exe", label: "Windows 32 位（老设备）" }),
  Object.freeze({ platform: "mac", arch: "arm64", ext: "dmg", label: "Mac Apple 芯片（M1 / M2 / M3 / M4 等）" }),
  Object.freeze({ platform: "mac", arch: "x64", ext: "dmg", label: "Mac Intel 芯片" }),
]);

/** 从整行二级标题 `## [x.y.z] - 日期` 中取出方括号内的名字，非该格式返回 null。 */
function readBracketHeadingName(line) {
  if (!line.startsWith(HEADING_PREFIX)) return null;
  const closeIndex = line.indexOf("]");
  if (closeIndex < HEADING_PREFIX.length) return null;
  return line.slice(HEADING_PREFIX.length, closeIndex);
}

/**
 * 抽取 CHANGELOG 中指定版本的正文。
 * 边界规则：从 `## [<version>]` 行之后开始，到下一个二级标题（`## `）或文件末尾结束。
 * 底部的引用链接定义（如 `[0.1.0]: https://...`）不计入正文；缺段、重段或只有标题的空段直接报错。
 */
export function extractChangelogSection(changelogText, version) {
  const lines = String(changelogText).replace(/\r\n/g, "\n").split("\n");
  const matches = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (readBracketHeadingName(lines[i]) === version) matches.push(i);
  }
  if (matches.length === 0) {
    throw new Error(`CHANGELOG.md 中缺少版本 ${version} 的段落（## [${version}]），请先补充更新日志再发版`);
  }
  if (matches.length > 1) {
    throw new Error(`CHANGELOG.md 中版本 ${version} 的段落重复出现 ${matches.length} 次，请合并后再发版`);
  }

  const start = matches[0] + 1;
  let end = lines.length;
  for (let i = start; i < lines.length; i += 1) {
    if (lines[i].startsWith(LEVEL_TWO_HEADING_PREFIX)) {
      end = i;
      break;
    }
  }

  const body = lines
    .slice(start, end)
    .filter((line) => !LINK_DEFINITION_PATTERN.test(line))
    .join("\n")
    .trim();
  const meaningfulLines = body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
  if (meaningfulLines.length === 0) {
    throw new Error(`CHANGELOG.md 中版本 ${version} 的段落没有实际更新内容，不能只有标题或空段`);
  }
  return body;
}

/** 校验 CI 汇总目录中包含当前版本全部 4 个非空安装包，避免把缺包的版本发到 Release。 */
export function verifyReleasePackages(packagesDir, version) {
  const expectedFiles = PACKAGE_DOWNLOAD_SPECS.map((spec) =>
    expectedArtifactFileName(version, spec.platform, spec.arch, spec.ext));
  const problems = [];
  for (const fileName of expectedFiles) {
    const filePath = path.join(packagesDir, fileName);
    if (!fs.existsSync(filePath)) {
      problems.push(`missing ${fileName}`);
      continue;
    }
    if (fs.statSync(filePath).size === 0) problems.push(`empty ${fileName}`);
  }
  if (problems.length > 0) {
    throw new Error(`安装包附件不完整（目录 ${packagesDir}）：${problems.join(", ")}`);
  }
  return expectedFiles;
}

/** 拼装 Release Markdown 正文：版本更新内容 + 固定下载表 + 首次打开放行说明。 */
export function composeReleaseNotesBody({ version, tag, sectionBody, repoSlug = DEFAULT_REPO_SLUG }) {
  const downloadRows = PACKAGE_DOWNLOAD_SPECS.map((spec) => {
    const fileName = expectedArtifactFileName(version, spec.platform, spec.arch, spec.ext);
    return `| ${spec.label} | \`${fileName}\` |`;
  }).join("\n");

  return [
    `${APP_DISPLAY_NAME} ${tag} 桌面安装包。`,
    "",
    "## 本次更新",
    "",
    sectionBody,
    "",
    "---",
    "",
    "## 下载哪个安装包",
    "",
    "| 你的电脑 | 下载文件 |",
    "| --- | --- |",
    downloadRows,
    "",
    "不确定 Mac 芯片型号：点左上角苹果菜单 →「关于本机」，看「芯片」一栏。",
    "",
    "## 首次打开说明",
    "",
    "安装包未做商业代码签名与 Apple 公证，首次打开按下面方式放行即可：",
    "",
    "- Windows：若出现 SmartScreen 蓝色提示，点「更多信息」→「仍要运行」，然后正常安装。",
    "- macOS：若提示无法验证开发者，打开「系统设置 → 隐私与安全性」，下滑点「仍要打开」。也可以把 App 拖进「应用程序」后在终端执行一次：",
    `  \`xattr -dr com.apple.quarantine /Applications/${MAC_APP_NAME}.app\``,
    "",
    `[查看完整更新日志](https://github.com/${repoSlug}/blob/${tag}/${CHANGELOG_FILE_NAME})`,
    "",
  ].join("\n");
}

/**
 * 生成一次正式发版所需的标题与正文。
 * 入参：{ tag, repoRoot?, packagesDir?, repoSlug? }；packagesDir 传入时额外核对 4 个安装包齐全。
 */
export function buildReleaseNotes(options) {
  const { tag, repoRoot = process.cwd(), packagesDir = null, repoSlug = DEFAULT_REPO_SLUG } = options;
  if (typeof tag !== "string" || !tag.startsWith("v") || tag.length <= 1) {
    throw new Error(`非法发布标签：${tag}（正式 Release 标签须形如 v0.1.0）`);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, PACKAGE_JSON_FILE_NAME), "utf8"));
  const expectedTag = `v${pkg.version}`;
  if (tag !== expectedTag) {
    throw new Error(`标签 ${tag} 与 package.json 的 version（${pkg.version}）不一致，期望标签为 ${expectedTag}`);
  }

  const changelogText = fs.readFileSync(path.join(repoRoot, CHANGELOG_FILE_NAME), "utf8");
  const sectionBody = extractChangelogSection(changelogText, pkg.version);
  if (packagesDir) verifyReleasePackages(packagesDir, pkg.version);

  const title = `${APP_DISPLAY_NAME} ${tag}`;
  const body = composeReleaseNotesBody({ version: pkg.version, tag, sectionBody, repoSlug });
  return { tag, version: pkg.version, title, body };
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

function main() {
  const args = parseArgs(process.argv.slice(2));
  const tag = args.tag ?? process.env.GITHUB_REF_NAME;
  const repoSlug = args.repo ?? process.env.GITHUB_REPOSITORY ?? DEFAULT_REPO_SLUG;
  const result = buildReleaseNotes({
    tag,
    packagesDir: args["packages-dir"] ?? null,
    repoSlug,
  });
  const outputFile = path.resolve(args["output-file"] ?? "release/release-notes.md");
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, result.body, "utf8");

  const summary = { ok: true, tag: result.tag, version: result.version, title: result.title, notesFile: outputFile };
  console.log(JSON.stringify(summary));
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Release notes generated\n\n- Tag: \`${result.tag}\`\n- Title: ${result.title}\n\n`);
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `title=${result.title}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
