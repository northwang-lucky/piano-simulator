import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// 开发与测试共用配置：单测只跑纯逻辑，浏览器流程留给阶段 B 之后的端到端验证。
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
