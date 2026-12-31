// electron-builder afterSign 钩子：无 Apple 开发者证书时给 macOS .app 做 ad-hoc 签名，避免 Apple Silicon 拒绝启动。
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const DARWIN_PLATFORM = "darwin";
const CODESIGN_BIN = "codesign";

/**
 * electron-builder 完成签名阶段后调用。
 * 配置了正式签名身份（CSC_NAME 或未关闭自动查找）时不覆盖正式签名；仅未签名构建执行 ad-hoc 重签。
 */
module.exports = async function adHocSignMacApp(context) {
  if (context.electronPlatformName !== DARWIN_PLATFORM) {
    return;
  }
  const skipAutoDiscovery = process.env.CSC_IDENTITY_AUTO_DISCOVERY === "false";
  const hasExplicitIdentity = Boolean(process.env.CSC_NAME);
  if (!skipAutoDiscovery && hasExplicitIdentity) {
    return;
  }
  const appName = `${context.packager.appInfo.productFilename}.app`;
  const appBundlePath = path.join(context.appOutDir, appName);
  execFileSync(CODESIGN_BIN, ["--force", "--deep", "--sign", "-", appBundlePath], { stdio: "inherit" });
};
