import path from "node:path";

export function detectLessonLocale(lessonPath, root = process.cwd()) {
  const relativePath = path.relative(root, path.resolve(root, lessonPath)).replace(/\\/g, "/");
  const parts = relativePath.split("/");

  if (parts[0] !== "content") return "en";
  if (parts[1] === "lessons") return "en";
  if (parts[2] === "lessons" && parts[1]) return parts[1];

  return "en";
}

export function localizedPath(baseDir, locale, leafName) {
  return locale === "en" ? path.join(baseDir, leafName) : path.join(baseDir, locale, leafName);
}

export function spanishLessonDocuments(lessonId) {
  const match = String(lessonId || "").match(/^(\d+)\.(\d+)$/);
  if (!match) throw new Error(`Invalid Spanish lesson number: ${lessonId}`);
  const chapter = match[1].padStart(2, "0");
  const lesson = match[2].padStart(2, "0");
  return {
    noteTakingGuide: `documents/es/FoundationsHS2E_NTG_Chapter${chapter}_ES.docx`,
    skillBuildingWorksheet: `documents/es/FoundationsHS2E_SBW_${chapter}_${lesson}_ES.docx`,
  };
}

export function sourceAssetPath(root, relativeAssetPath) {
  if (relativeAssetPath === "documents/es/Mi_plan_de_accion.docx") {
    return path.join(root, "assets/documents/Spanish documents/Mi plan de accion.docx");
  }
  const ntg = String(relativeAssetPath).match(/^documents\/es\/(FoundationsHS2E_NTG_Chapter\d{2}_ES\.docx)$/);
  if (ntg) return path.join(root, "assets/documents/Spanish documents/Foundations/NTGs", ntg[1]);
  const sbw = String(relativeAssetPath).match(/^documents\/es\/(FoundationsHS2E_SBW_\d{2}_\d{2}_ES\.docx)$/);
  if (sbw) return path.join(root, "assets/documents/Spanish documents/Foundations/SBW worksheets", sbw[1]);
  return path.join(root, "assets", relativeAssetPath);
}
