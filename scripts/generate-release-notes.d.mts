export const DEFAULT_REPO_SLUG: string;
export interface PackageDownloadSpec {
  readonly platform: string;
  readonly arch: string;
  readonly ext: string;
  readonly label: string;
}
export const PACKAGE_DOWNLOAD_SPECS: readonly PackageDownloadSpec[];

export function extractChangelogSection(changelogText: string, version: string): string;
export function verifyReleasePackages(packagesDir: string, version: string): string[];
export interface ComposeReleaseNotesBodyParams {
  version: string;
  tag: string;
  sectionBody: string;
  repoSlug?: string;
}
export function composeReleaseNotesBody(params: ComposeReleaseNotesBodyParams): string;

export interface BuildReleaseNotesOptions {
  tag: string;
  repoRoot?: string;
  packagesDir?: string | null;
  repoSlug?: string;
}
export interface BuildReleaseNotesResult {
  tag: string;
  version: string;
  title: string;
  body: string;
}
export function buildReleaseNotes(options: BuildReleaseNotesOptions): BuildReleaseNotesResult;
