import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";

interface DistProtocolExports {
  getContentType: (filePath: string) => string;
  resolveSafeAssetPath: (distDir: string, requestUrl: string) => string | null;
  resolveExistingAssetFile: (
    distDir: string,
    requestUrl: string,
    fileExists?: (filePath: string) => boolean,
  ) => string | null;
}

const require = createRequire(import.meta.url);
const protocolLib = require("../../electron/lib/dist-protocol.cjs") as DistProtocolExports;

// 保护 Electron app:// 静态资源协议的安全边界：目录穿越拦截、MIME 映射与 404/SPA 回退区分。
describe("electron app:// 静态资源协议", () => {
  const distDir = path.resolve("/virtual/dist");

  it("为 wasm 与 ogg 采样返回正确 Content-Type", () => {
    expect(protocolLib.getContentType("/x/mp3.wasm")).toBe("application/wasm");
    expect(protocolLib.getContentType("/x/A0v3.ogg")).toBe("audio/ogg");
    expect(protocolLib.getContentType("/x/index.js")).toContain("text/javascript");
    expect(protocolLib.getContentType("/x/unknown.bin")).toBe("application/octet-stream");
  });

  it("合法 app://bundle 资源映射到 dist 目录内", () => {
    expect(protocolLib.resolveSafeAssetPath(distDir, "app://bundle/index.html")).toBe(path.join(distDir, "index.html"));
    expect(protocolLib.resolveSafeAssetPath(distDir, "app://bundle/assets/a.ogg?x=1")).toBe(path.join(distDir, "assets/a.ogg"));
  });

  it("拦截编码斜杠目录穿越、错误主机名与非本协议请求", () => {
    expect(protocolLib.resolveSafeAssetPath(distDir, "app://bundle/%2e%2e%2fpackage.json")).toBeNull();
    expect(protocolLib.resolveSafeAssetPath(distDir, "app://bundle/assets/%2e%2e%2f%2e%2e%2foutside")).toBeNull();
    expect(protocolLib.resolveSafeAssetPath(distDir, "app://other-host/index.html")).toBeNull();
    expect(protocolLib.resolveSafeAssetPath(distDir, "https://bundle/index.html")).toBeNull();
    expect(protocolLib.resolveSafeAssetPath(distDir, "app://bundle/%E0%A4%A")).toBeNull();
  });

  it("页面路由回退 index.html，但缺失的二进制或脚本资源返回 null 走 404", () => {
    const existing = new Set([path.join(distDir, "index.html"), path.join(distDir, "assets/real.wasm")]);
    const fileExists = (p: string) => existing.has(p);
    expect(protocolLib.resolveExistingAssetFile(distDir, "app://bundle/assets/real.wasm", fileExists)).toBe(path.join(distDir, "assets/real.wasm"));
    expect(protocolLib.resolveExistingAssetFile(distDir, "app://bundle/library/page", fileExists)).toBe(path.join(distDir, "index.html"));
    expect(protocolLib.resolveExistingAssetFile(distDir, "app://bundle/assets/missing.wasm", fileExists)).toBeNull();
    expect(protocolLib.resolveExistingAssetFile(distDir, "app://bundle/assets/missing.js", fileExists)).toBeNull();
  });
});
