export const MIN_INSTALLER_BYTES: number;
export const APP_DISPLAY_NAME: string;
export const MAC_APP_NAME: string;
export function readPlistStringValue(plistXml: string, key: string): string | null;
export function expectedArtifactFileName(version: string, platform: string, arch: string, ext: string): string;
export interface VerifyDesktopArtifactOptions {
  releaseDir: string;
  version: string;
  platform: string;
  arch: string;
  ext: string;
  minBytes?: number;
  runCommand?: (cmd: string, args: string[], options?: { encoding?: string; stdio?: string | string[] }) => string | Buffer;
}
export interface VerifyDesktopArtifactResult {
  file: string;
  artifactPath: string;
  sizeBytes: number;
  archCheck: { checked: boolean; detail?: string };
}
export function verifyDesktopArtifact(options: VerifyDesktopArtifactOptions): VerifyDesktopArtifactResult;
