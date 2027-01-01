import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { buildUniqueSavePath } = require("../../electron/lib/downloads.cjs") as {
  buildUniqueSavePath: (dir: string, name: string, exists?: (p: string) => boolean) => string;
};

describe("桌面导出唯一保存路径", () => {
  it("剥离目录成分并在同名时自动追加序号", () => {
    const used = new Set(["/dl/test.wav", "/dl/test (1).wav"]);
    expect(buildUniqueSavePath("/dl", "../test.wav", (p) => used.has(p))).toBe(path.join("/dl", "test (2).wav"));
    expect(buildUniqueSavePath("/dl", "a/b/song.mp3", () => false)).toBe(path.join("/dl", "song.mp3"));
  });
});

import { MAC_APP_NAME, expectedArtifactFileName, readPlistStringValue, verifyDesktopArtifact } from "../../scripts/verify-desktop-artifact.mjs";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** 生成带 Info.plist 的伪 macOS .app 目录，默认使用正式中文名，便于模拟名称回退场景。 */
function writeFakeMacApp(
  releaseDir: string,
  overrides: { bundleDirName?: string; bundleName?: string; displayName?: string } = {},
) {
  const bundleDirName = overrides.bundleDirName ?? `${MAC_APP_NAME}.app`;
  const bundleName = overrides.bundleName ?? MAC_APP_NAME;
  const displayName = overrides.displayName ?? MAC_APP_NAME;
  const appDir = path.join(releaseDir, "mac-arm64", bundleDirName);
  const macOsDir = path.join(appDir, "Contents", "MacOS");
  fs.mkdirSync(macOsDir, { recursive: true });
  fs.writeFileSync(
    path.join(appDir, "Contents", "Info.plist"),
    [
      "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
      "<plist version=\"1.0\"><dict>",
      `<key>CFBundleExecutable</key><string>${MAC_APP_NAME}</string>`,
      `<key>CFBundleName</key><string>${bundleName}</string>`,
      `<key>CFBundleDisplayName</key><string>${displayName}</string>`,
      "</dict></plist>",
    ].join("\n"),
  );
  fs.writeFileSync(path.join(macOsDir, MAC_APP_NAME), Buffer.from("fake"));
  return appDir;
}

describe("CI 桌面产物核验逻辑", () => {
  it("产物命名与 electron-builder 模板一致", () => {
    expect(expectedArtifactFileName("0.1.0", "win", "ia32", "exe")).toBe("piano-simulator-0.1.0-win-ia32.exe");
    expect(expectedArtifactFileName("0.1.0", "mac", "arm64", "dmg")).toBe("piano-simulator-0.1.0-mac-arm64.dmg");
  });

  it("拦截非 MZ 的 Windows 伪安装包并放行合法安装包", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verify-win-"));
    tempDirs.push(dir);
    const file = path.join(dir, "piano-simulator-0.1.0-win-x64.exe");
    fs.writeFileSync(file, Buffer.concat([Buffer.from([0x4d, 0x5a]), Buffer.alloc(64)]));
    const ok = verifyDesktopArtifact({ releaseDir: dir, version: "0.1.0", platform: "win", arch: "x64", ext: "exe", minBytes: 16 });
    expect(ok.file).toBe("piano-simulator-0.1.0-win-x64.exe");

    fs.writeFileSync(file, Buffer.concat([Buffer.from([0x00, 0x00]), Buffer.alloc(64)]));
    expect(() => verifyDesktopArtifact({ releaseDir: dir, version: "0.1.0", platform: "win", arch: "x64", ext: "exe", minBytes: 16 })).toThrow(/MZ/);
  });

  it("拦截架构不匹配的 macOS 包，防止 Intel/Apple 包串货", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verify-mac-"));
    tempDirs.push(dir);
    fs.writeFileSync(path.join(dir, "piano-simulator-0.1.0-mac-arm64.dmg"), Buffer.alloc(128));
    writeFakeMacApp(dir);

    const ok = verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16,
      runCommand: () => `/fake/${MAC_APP_NAME}: Mach-O 64-bit executable arm64`,
    });
    expect(ok.archCheck.checked).toBe(true);

    expect(() => verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16,
      runCommand: () => `/fake/${MAC_APP_NAME}: Mach-O 64-bit executable x86_64`,
    })).toThrow(/arch/);
  });

  it("拦截仍为英文的 .app 目录名或 CFBundleDisplayName，防止 Mac 显示名回退", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verify-mac-name-"));
    tempDirs.push(dir);
    fs.writeFileSync(path.join(dir, "piano-simulator-0.1.0-mac-arm64.dmg"), Buffer.alloc(128));
    const archOk = () => "Mach-O 64-bit executable arm64";

    writeFakeMacApp(dir, { bundleDirName: "PianoSimulator.app", bundleName: "PianoSimulator", displayName: "PianoSimulator" });
    expect(() => verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16, runCommand: archOk,
    })).toThrow(/钢琴模拟器/);

    writeFakeMacApp(dir, { displayName: "PianoSimulator" });
    expect(() => verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16, runCommand: archOk,
    })).toThrow(/钢琴模拟器/);

    writeFakeMacApp(dir, { bundleName: "PianoSimulator" });
    expect(() => verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16, runCommand: archOk,
    })).toThrow(/钢琴模拟器/);
  });

  it("readPlistStringValue 读取字符串值并处理 XML 转义与缺失键", () => {
    const xml = "<dict><key>CFBundleName</key>\n  <string>A &amp; B</string></dict>";
    expect(readPlistStringValue(xml, "CFBundleName")).toBe("A & B");
    expect(readPlistStringValue(xml, "CFBundleDisplayName")).toBeNull();
  });
});

import {
  DESKTOP_TITLE_BAR_HEIGHT,
  getDesktopTitleBarPadding,
  resolveStageInnerHeight,
  shouldSimulateWindowsCaption,
} from "../../src/ui/model/desktop-title-bar.ts";

describe("桌面 32px 木纹标题条布局避让", () => {
  it("Mac 左内边距避让原生红绿灯，Windows 右内边距避让原生三钮", () => {
    const macPad = getDesktopTitleBarPadding("darwin");
    expect(macPad.left).toBeGreaterThanOrEqual(72);
    expect(macPad.right).toBeGreaterThanOrEqual(16);
    const winPad = getDesktopTitleBarPadding("win32");
    expect(winPad.right).toBeGreaterThanOrEqual(138);
    expect(winPad.left).toBeGreaterThanOrEqual(12);
  });

  it("舞台高度从页面内高扣除标题条后与原设计高度一致", () => {
    expect(DESKTOP_TITLE_BAR_HEIGHT).toBe(32);
    expect(resolveStageInnerHeight(900 + DESKTOP_TITLE_BAR_HEIGHT, DESKTOP_TITLE_BAR_HEIGHT)).toBe(900);
    expect(resolveStageInnerHeight(720 + DESKTOP_TITLE_BAR_HEIGHT, DESKTOP_TITLE_BAR_HEIGHT)).toBe(720);
    expect(resolveStageInnerHeight(900, 0)).toBe(900);
    expect(resolveStageInnerHeight(10, DESKTOP_TITLE_BAR_HEIGHT)).toBe(0);
  });

  it("Windows 预览查询参数只在显式开启时生效", () => {
    expect(shouldSimulateWindowsCaption("?winPreview=1")).toBe(true);
    expect(shouldSimulateWindowsCaption("?winPreview=0")).toBe(false);
    expect(shouldSimulateWindowsCaption("")).toBe(false);
    expect(getDesktopTitleBarPadding("win32").right).toBeGreaterThan(3 * 46);
  });
});
