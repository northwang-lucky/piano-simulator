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

import { expectedArtifactFileName, verifyDesktopArtifact } from "../../scripts/verify-desktop-artifact.mjs";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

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
    const appBin = path.join(dir, "mac-arm64", "PianoSimulator.app", "Contents", "MacOS");
    fs.mkdirSync(appBin, { recursive: true });
    fs.writeFileSync(path.join(appBin, "PianoSimulator"), Buffer.from("fake"));

    const ok = verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16,
      runCommand: () => "/fake/PianoSimulator: Mach-O 64-bit executable arm64",
    });
    expect(ok.archCheck.checked).toBe(true);

    expect(() => verifyDesktopArtifact({
      releaseDir: dir, version: "0.1.0", platform: "mac", arch: "arm64", ext: "dmg", minBytes: 16,
      runCommand: () => "/fake/PianoSimulator: Mach-O 64-bit executable x86_64",
    })).toThrow(/arch/);
  });
});
