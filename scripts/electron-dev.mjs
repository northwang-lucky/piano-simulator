// 桌面开发模式：自动拉起临时 Vite 开发服务器（随机空闲端口），就绪后启动 Electron 并注入开发地址。
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import electronBinaryPath from "electron";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VITE_ENTRY = path.join(PROJECT_ROOT, "node_modules", "vite", "bin", "vite.js");
const LOOPBACK_HOST = "127.0.0.1";
const SERVER_READY_TIMEOUT_MS = 30000;
const POLL_INTERVAL_MS = 200;
const DEV_URL_ENV_KEY = "PIANO_ELECTRON_DEV_URL";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 向操作系统申请一个空闲回环端口，降低开发端口冲突概率。 */
async function findFreePort() {
  return await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, LOOPBACK_HOST, () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => (port > 0 ? resolve(port) : reject(new Error("failed to allocate free port"))));
    });
  });
}

/** 轮询开发服务器根地址直到返回 200。 */
async function waitForServer(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // 服务器尚未监听，继续短轮询
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`Vite dev server did not become ready within ${timeoutMs}ms: ${url}`);
}

let viteChild = null;
let electronChild = null;
let shuttingDown = false;

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (electronChild && electronChild.exitCode === null) electronChild.kill("SIGTERM");
  if (viteChild && viteChild.exitCode === null) viteChild.kill("SIGTERM");
  setTimeout(() => process.exit(exitCode), 300).unref();
}

async function main() {
  const port = await findFreePort();
  const devUrl = `http://${LOOPBACK_HOST}:${port}/`;
  viteChild = spawn(process.execPath, [VITE_ENTRY, "--host", LOOPBACK_HOST, "--port", String(port), "--strictPort"], {
    cwd: PROJECT_ROOT,
    stdio: ["ignore", "inherit", "inherit"],
  });

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));

  await waitForServer(devUrl, SERVER_READY_TIMEOUT_MS);
  electronChild = spawn(electronBinaryPath, [PROJECT_ROOT], {
    cwd: PROJECT_ROOT,
    stdio: "inherit",
    env: { ...process.env, [DEV_URL_ENV_KEY]: devUrl },
  });
  electronChild.on("exit", (code) => shutdown(code ?? 0));
  viteChild.on("exit", (code) => {
    if (!shuttingDown) shutdown(code ?? 1);
  });
}

main().catch((error) => {
  console.error(error);
  shutdown(1);
});
