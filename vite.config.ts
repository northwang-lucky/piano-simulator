import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// 开发与测试共用配置：单测只跑纯逻辑，浏览器流程留给阶段 B 之后的端到端验证。
export default defineConfig({
  // 相对基座让构建产物既可在 Vite 服务器根路径运行，也可由 Electron app://bundle/index.html 直接加载。
  base: "./",
  plugins: [react()],
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
