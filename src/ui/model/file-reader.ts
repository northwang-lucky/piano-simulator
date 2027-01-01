import type { ImportSelectionFile } from "./types.ts";

/** 按扩展名选择二进制或文本读取，解析与格式错误统一交给 parseScoreFile 分类。 */
export async function readLocalScoreFile(file: File): Promise<ImportSelectionFile> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".musicxml") || lower.endsWith(".xml")) {
    const text = await file.text();
    return { fileName: file.name, data: text };
  }
  const data = await file.arrayBuffer();
  return { fileName: file.name, data };
}
