import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildReleaseNotes,
  extractChangelogSection,
  verifyReleasePackages,
} from "../../scripts/generate-release-notes.mjs";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "piano-release-notes-"));
  tempDirs.push(dir);
  return dir;
}

/** 构造带 package.json、CHANGELOG.md 的临时仓库目录。 */
function writeFakeRepo(changelog: string, version = "0.1.0"): string {
  const dir = makeTempDir();
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "piano-simulator", version }));
  fs.writeFileSync(path.join(dir, "CHANGELOG.md"), changelog);
  return dir;
}

const SAMPLE_CHANGELOG = [
  "# 更新日志",
  "",
  "## [Unreleased]",
  "",
  "### 新增",
  "- 尚未发布的改动不应出现在旧版本里",
  "",
  "## [0.2.0] - 2027-02-01",
  "",
  "### 新增",
  "- 新版本功能",
  "",
  "## [0.1.0] - 2027-01-01",
  "",
  "### 新增",
  "- 首个正式功能 A",
  "",
  "### 修复",
  "- 修复问题 B",
  "",
  "[Unreleased]: https://github.com/northwang-lucky/piano-simulator/compare/v0.2.0...HEAD",
  "[0.2.0]: https://github.com/northwang-lucky/piano-simulator/compare/v0.1.0...v0.2.0",
  "[0.1.0]: https://github.com/northwang-lucky/piano-simulator/releases/tag/v0.1.0",
  "",
].join("\n");

describe("Release CHANGELOG 段落提取", () => {
  it("只提取目标版本正文，保留三级标题，排除后续版本与底部链接定义，并兼容 CRLF", () => {
    const body = extractChangelogSection(SAMPLE_CHANGELOG.replace(/\n/g, "\r\n"), "0.1.0");
    expect(body).toContain("### 新增\n- 首个正式功能 A");
    expect(body).toContain("### 修复\n- 修复问题 B");
    expect(body).not.toContain("新版本功能");
    expect(body).not.toContain("尚未发布的改动");
    expect(body).not.toContain("https://github.com/northwang-lucky/piano-simulator/releases/tag");
  });

  it("缺段、重复段、只有子标题的空段以及仅有 Unreleased 时都拒绝发版", () => {
    expect(() => extractChangelogSection(SAMPLE_CHANGELOG, "9.9.9")).toThrow(/缺少版本 9\.9\.9/);

    const duplicated = `${SAMPLE_CHANGELOG}\n## [0.1.0] - 2027-01-02\n- 重复段\n`;
    expect(() => extractChangelogSection(duplicated, "0.1.0")).toThrow(/重复出现/);

    const emptySection = "# 更新日志\n\n## [0.1.0] - 2027-01-01\n\n### 新增\n\n";
    expect(() => extractChangelogSection(emptySection, "0.1.0")).toThrow(/没有实际更新内容/);

    const onlyUnreleased = "# 更新日志\n\n## [Unreleased]\n\n- 还没发版的功能\n";
    expect(() => extractChangelogSection(onlyUnreleased, "0.1.0")).toThrow(/缺少版本 0\.1\.0/);
  });
});

describe("Release 标题、正文与附件完整性校验", () => {
  it("tag 与 package.json version 不一致或非 v 开头时拒绝生成", () => {
    const dir = writeFakeRepo(SAMPLE_CHANGELOG, "0.1.0");
    expect(() => buildReleaseNotes({ tag: "v0.2.0", repoRoot: dir })).toThrow(/不一致/);
    expect(() => buildReleaseNotes({ tag: "0.1.0", repoRoot: dir })).toThrow(/非法发布标签/);
  });

  it("生成中文标题、当前版本正文、4 个准确安装包名与中文 .app 放行命令", () => {
    const dir = writeFakeRepo(SAMPLE_CHANGELOG, "0.1.0");
    const result = buildReleaseNotes({ tag: "v0.1.0", repoRoot: dir });
    expect(result.title).toBe("钢琴模拟器 v0.1.0");
    expect(result.body).toContain("## 本次更新\n\n### 新增\n- 首个正式功能 A");
    expect(result.body).toContain("`piano-simulator-0.1.0-win-x64.exe`");
    expect(result.body).toContain("`piano-simulator-0.1.0-win-ia32.exe`");
    expect(result.body).toContain("`piano-simulator-0.1.0-mac-arm64.dmg`");
    expect(result.body).toContain("`piano-simulator-0.1.0-mac-x64.dmg`");
    expect(result.body).toContain("/Applications/钢琴模拟器.app");
    expect(result.body).toContain("/blob/v0.1.0/CHANGELOG.md");
    expect(result.body).not.toContain("新版本功能");
  });

  it("传入 packagesDir 时校验 4 个安装包齐全且非空", () => {
    const packagesDir = makeTempDir();
    const names = [
      "piano-simulator-0.1.0-win-x64.exe",
      "piano-simulator-0.1.0-win-ia32.exe",
      "piano-simulator-0.1.0-mac-arm64.dmg",
      "piano-simulator-0.1.0-mac-x64.dmg",
    ] as const;
    for (const name of names) fs.writeFileSync(path.join(packagesDir, name), Buffer.from("pkg"));
    expect(verifyReleasePackages(packagesDir, "0.1.0")).toEqual([...names]);

    fs.rmSync(path.join(packagesDir, names[3]));
    expect(() => verifyReleasePackages(packagesDir, "0.1.0")).toThrow(/missing/);

    fs.writeFileSync(path.join(packagesDir, names[3]), Buffer.alloc(0));
    expect(() => verifyReleasePackages(packagesDir, "0.1.0")).toThrow(/empty/);
  });

  it("CLI 入口按真实参数写出 notes 文件并写入 GITHUB_OUTPUT 供 workflow 使用", () => {
    const repoDir = writeFakeRepo(SAMPLE_CHANGELOG, "0.1.0");
    const outFile = path.join(repoDir, "release", "release-notes.md");
    const githubOutput = path.join(repoDir, "github-output.txt");
    const scriptPath = path.resolve("scripts/generate-release-notes.mjs");

    const stdout = execFileSync(process.execPath, [
      scriptPath,
      "--tag=v0.1.0",
      `--output-file=${outFile}`,
    ], {
      cwd: repoDir,
      encoding: "utf8",
      env: { ...process.env, GITHUB_OUTPUT: githubOutput, GITHUB_STEP_SUMMARY: "" },
    });

    const summary = JSON.parse(stdout.trim());
    expect(summary.ok).toBe(true);
    expect(summary.title).toBe("钢琴模拟器 v0.1.0");
    expect(fs.readFileSync(outFile, "utf8")).toContain("- 首个正式功能 A");
    expect(fs.readFileSync(githubOutput, "utf8")).toBe("title=钢琴模拟器 v0.1.0\n");
  });
});
