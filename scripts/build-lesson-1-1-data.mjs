import { unzipText } from "./zip-utils.mjs";
import fs from "node:fs";
import path from "node:path";
import { detectLessonLocale, localizedPath, spanishLessonDocuments } from "./locale-utils.mjs";

const ROOT = process.cwd();
const lessonArg = process.argv[2] || "content/es/lessons/lesson-1-1.md";
const LESSON_PATH = path.resolve(ROOT, lessonArg);
const LESSON_LOCALE = detectLessonLocale(LESSON_PATH, ROOT);
if (LESSON_LOCALE !== "es") throw new Error("This project builds canonical Spanish sources only.");
const GLOSSARY_PATH = path.join(ROOT, "content/data/health_glossary_bilingual.xlsx");
const GLOSSARY_ALIASES_PATH = path.join(ROOT, "content/glossary-aliases.json");
const VOCAB_CARD_LABELS_PATH = path.join(ROOT, "content/es/vocab-card-labels.json");
const CHAPTER_VIDEOS_PATH = path.join(ROOT, "content/data/chapter_videos.csv");
const CHAPTER_VIDEOS_JSON_PATH = path.join(ROOT, "content/data/chapter_videos.json");
const TOC_PATH = resolveLocalizedFilePath("content", LESSON_LOCALE, "toc.json");
const REVIEW_ANSWERS_DIR = resolveLocalizedDirectoryPath("content/review-answers", LESSON_LOCALE);
const OUTPUT_PATH = path.join(
  ROOT,
  localizedPath("build/data", LESSON_LOCALE, `${path.basename(LESSON_PATH, path.extname(LESSON_PATH))}.data.json`)
);
const AUDIO_DIR = path.join(ROOT, "assets/audio");
const IMAGES_DIR = path.join(ROOT, "assets/images");
const FEATURE_BLOCK_TYPES = new Set([
  "healthy-living-tip",
  "callout",
  "career-connection",
  "case-study",
  "stem",
  "diversity-matters",
]);
const FEATURE_BLOCK_LABELS = {
  "healthy-living-tip": "Healthy Living Tip",
  callout: "Callout",
  "career-connection": "Career Connection",
  "case-study": "Case Study",
  stem: "STEM in Health",
  "diversity-matters": "Diversity Matters",
};
const FEATURE_BLOCK_LABELS_ES = {
  stem: "CTIM en salud",
  "career-connection": "Orientación vocacional",
  "diversity-matters": "La diversidad importa",
};

function main() {
  const markdown = fs.readFileSync(LESSON_PATH, "utf8").replace(/\r\n/g, "\n");
  const { frontmatter, body } = parseFrontmatter(markdown);
  const locale = detectLessonLocale(LESSON_PATH, ROOT);
  const tocIndex = loadTocSourceIndex(TOC_PATH);
  const sourceKey = normalizeRepoPath(path.relative(ROOT, LESSON_PATH));
  const tocEntry = tocIndex.get(sourceKey) || null;
  const output = buildOutput(body, frontmatter, tocEntry, locale);

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Wrote ${relativeFromRoot(OUTPUT_PATH)}`);
}

function buildOutput(body, frontmatter, tocEntry, locale) {
  if (frontmatter.type === "chapter-intro") return buildChapterIntroOutput(body, frontmatter, tocEntry, locale);
  if (frontmatter.type === "chapter-review") return buildChapterReviewOutput(body, frontmatter, tocEntry, locale);
  return buildLessonOutput(body, frontmatter, tocEntry, locale);
}

function buildLessonOutput(body, frontmatter, tocEntry, locale) {
  const lesson = parseLesson(body, frontmatter);
  const spanishDocuments = locale === "es" ? spanishLessonDocuments(frontmatter.lesson) : null;
  const glossaryRows = readGlossaryRows(GLOSSARY_PATH);
  const glossaryLookup = buildGlossaryLookup(glossaryRows);
  const glossaryAliases = loadGlossaryAliases(GLOSSARY_ALIASES_PATH, glossaryLookup);
  const resolvedVocab = applyVocabCardLabels(resolveTerms(lesson.overview.termsToLearn, glossaryLookup, glossaryAliases, locale), frontmatter.lesson, locale);
  const inlineGlossaryTerms = resolveInlineGlossaryTerms(body, glossaryLookup, glossaryAliases, locale);
  const openingImage = resolveLessonOpeningImage(locale);
  const reviewAnswerKey = readReviewAnswerKey();
  const review = mergeReviewAnswerKey(lesson.review, reviewAnswerKey);
  const meta = buildMetaFromTocEntry(tocEntry);
  const title = locale === "es" ? tocEntry?.lesson?.title || frontmatter.title : frontmatter.title;
  const shortTitle = deriveShortTitle(lesson.documentTitle, title);

  return {
    locale,
    lesson: frontmatter.lesson,
    title,
    shortTitle,
    sourcePdf: frontmatter.source_pdf,
    source: {
      lessonMarkdown: relativeFromRoot(LESSON_PATH),
      glossarySpreadsheet: relativeFromRoot(GLOSSARY_PATH),
      locale,
    },
    overview: {
      ...lesson.overview,
      ...(spanishDocuments ? { noteTakingGuide: { ...lesson.overview.noteTakingGuide, href: spanishDocuments.noteTakingGuide } } : {}),
      resolvedTerms: resolvedVocab,
    },
    ...(spanishDocuments ? { skillBuildingWorksheetHref: spanishDocuments.skillBuildingWorksheet } : {}),
    inlineGlossaryTerms,
    sections: lesson.sections,
    review,
    ...(meta ? { meta } : {}),
    ...(openingImage ? { openingImage } : {}),
  };
}

function applyVocabCardLabels(terms, lessonNumber, locale) {
  if (locale !== "es" || !fs.existsSync(VOCAB_CARD_LABELS_PATH)) return terms;
  const labels = JSON.parse(fs.readFileSync(VOCAB_CARD_LABELS_PATH, "utf8"))[String(lessonNumber)] || {};
  return terms.map((term) => labels[term.word] ? { ...term, word_es: labels[term.word] } : term);
}

function resolveLessonOpeningImage(locale = "en") {
  const lessonBasename = path.basename(LESSON_PATH, path.extname(LESSON_PATH));
  const lessonMatch = lessonBasename.match(/^lesson-(\d+)-(\d+)$/);
  if (!lessonMatch) return null;

  const [, unitNumber, lessonNumber] = lessonMatch;
  const fileName = `Lesson-${unitNumber}-${lessonNumber}-LO.png`;
  const sourcePath = resolveLocalizedImageSourcePath(fileName, locale);
  if (!fs.existsSync(sourcePath)) return null;

  return {
    src: relativeImagePath(sourcePath),
    alt: "",
  };
}

function resolveLocalizedImageSourcePath(assetName, locale = "en") {
  const normalizedAsset = String(assetName || "").trim();
  if (!normalizedAsset) return "";

  if (locale && locale !== "en") {
    const localizedSourcePath = path.join(IMAGES_DIR, locale, normalizedAsset);
    if (fs.existsSync(localizedSourcePath)) return localizedSourcePath;
    if (/^SkillCue-.*\.jpg$/i.test(normalizedAsset)) {
      const localizedPngPath = path.join(IMAGES_DIR, locale, normalizedAsset.replace(/\.jpg$/i, ".png"));
      if (fs.existsSync(localizedPngPath)) return localizedPngPath;
    }
  }

  return path.join(IMAGES_DIR, normalizedAsset);
}

function relativeImagePath(sourcePath) {
  const normalized = path.relative(IMAGES_DIR, sourcePath).replace(/\\/g, "/");
  return `images/${normalized}`;
}

function buildChapterIntroOutput(body, frontmatter, tocEntry, locale) {
  const chapterIntro = parseChapterIntro(body, frontmatter, locale);
  const video = resolveChapterVideo(frontmatter.chapter, locale);
  const meta = buildMetaFromTocEntry(tocEntry);
  const title = locale === "es" ? tocEntry?.chapter?.title || frontmatter.title : frontmatter.title;
  const shortTitle = deriveShortTitle(chapterIntro.documentTitle, title);

  return {
    locale,
    chapter: frontmatter.chapter,
    type: frontmatter.type,
    title,
    shortTitle,
    sourcePdf: frontmatter.source_pdf,
    video,
    source: {
      lessonMarkdown: relativeFromRoot(LESSON_PATH),
      locale,
    },
    documentTitle: chapterIntro.documentTitle,
    blocks: chapterIntro.blocks,
    sections: chapterIntro.sections,
    ...(meta ? { meta } : {}),
  };
}

function buildChapterReviewOutput(body, frontmatter, tocEntry, locale) {
  const chapterReview = parseChapterReview(body, frontmatter, locale);
  const chapterReviewAnswerKey = readChapterReviewAnswerKey(frontmatter);
  const chapterReviewWithAnswers = mergeChapterReviewAnswerKey(chapterReview, chapterReviewAnswerKey);
  const meta = buildMetaFromTocEntry(tocEntry);
  const title = locale === "es" ? tocEntry?.toc?.title || frontmatter.title : frontmatter.title;
  const shortTitle = deriveShortTitle(chapterReview.documentTitle, title);

  return {
    locale,
    chapter: frontmatter.chapter,
    type: frontmatter.type,
    title,
    shortTitle,
    sourcePdf: frontmatter.source_pdf,
    source: {
      lessonMarkdown: relativeFromRoot(LESSON_PATH),
      locale,
    },
    documentTitle: chapterReview.documentTitle,
    ...(locale === "es" ? { actionPlanWorksheetHref: "documents/es/Mi_plan_de_accion.docx" } : {}),
    sections: chapterReviewWithAnswers.sections,
    ...(meta ? { meta } : {}),
  };
}

function loadTocSourceIndex(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`TOC file not found: ${relativeFromRoot(filePath)}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`Invalid TOC JSON: ${relativeFromRoot(filePath)} (${error.message})`);
  }

  const units = Array.isArray(parsed?.units) ? parsed.units : [];
  const sourceIndex = new Map();

  const setEntry = (entrySource, meta) => {
    const source = normalizeRepoPath(entrySource || "");
    if (!source) return;
    if (sourceIndex.has(source)) return;
    sourceIndex.set(source, meta);
  };

  for (const unit of units) {
    const unitMeta = {
      number: Number(unit?.number),
      roman: String(unit?.roman || "").trim(),
      title: String(unit?.title || "").trim(),
    };
    const chapters = Array.isArray(unit?.chapters) ? unit.chapters : [];

    for (const chapter of chapters) {
      const chapterMeta = {
        number: Number(chapter?.number),
        title: String(chapter?.title || "").trim(),
      };

      if (chapter?.intro && typeof chapter.intro === "object") {
        setEntry(chapter.intro.source, {
          entryType: "chapter-intro",
          unit: unitMeta,
          chapter: chapterMeta,
          toc: chapter.intro,
        });
      }

      const lessons = Array.isArray(chapter?.lessons) ? chapter.lessons : [];
      for (const lesson of lessons) {
        setEntry(lesson?.source, {
          entryType: "lesson",
          unit: unitMeta,
          chapter: chapterMeta,
          lesson: {
            id: String(lesson?.id || "").trim(),
            number: String(lesson?.number || "").trim(),
            title: String(lesson?.title || "").trim(),
          },
          toc: lesson,
        });
      }

      if (chapter?.review && typeof chapter.review === "object") {
        setEntry(chapter.review.source, {
          entryType: "chapter-review",
          unit: unitMeta,
          chapter: chapterMeta,
          toc: chapter.review,
        });
      }
    }
  }

  return sourceIndex;
}

function resolveLocalizedFilePath(baseRelativeDir, locale, leafName) {
  const localized = locale === "en"
    ? path.join(ROOT, baseRelativeDir, leafName)
    : path.join(ROOT, baseRelativeDir, locale, leafName);
  if (!fs.existsSync(localized)) throw new Error(`Missing canonical source: ${localized}`);
  return localized;
}

function resolveLocalizedDirectoryPath(baseRelativeDir, locale) {
  const parts = String(baseRelativeDir || "").split("/").filter(Boolean);
  const localized = locale === "en"
    ? path.join(ROOT, ...parts)
    : path.join(ROOT, parts[0], locale, ...parts.slice(1));
  if (!fs.existsSync(localized)) throw new Error(`Missing canonical directory: ${localized}`);
  return localized;
}

function buildMetaFromTocEntry(tocEntry) {
  if (!tocEntry) return null;

  const meta = {
    unit: {
      number: Number(tocEntry.unit?.number),
      roman: String(tocEntry.unit?.roman || "").trim(),
      title: String(tocEntry.unit?.title || "").trim(),
    },
    chapter: {
      number: Number(tocEntry.chapter?.number),
      title: String(tocEntry.chapter?.title || "").trim(),
    },
    entryType: tocEntry.entryType,
  };

  if (tocEntry.entryType === "lesson" && tocEntry.lesson) {
    meta.lesson = {
      id: String(tocEntry.lesson.id || "").trim(),
      number: String(tocEntry.lesson.number || "").trim(),
      title: String(tocEntry.lesson.title || "").trim(),
    };
  }

  return meta;
}

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/);
  if (!match) {
    throw new Error("Missing frontmatter in lesson markdown.");
  }

  const frontmatter = {};
  for (const line of match[1].split("\n")) {
    const parts = line.match(/^([A-Za-z0-9_]+):\s*"(.*)"$/);
    if (parts) frontmatter[parts[1]] = parts[2];
  }

  return { frontmatter, body: match[2] };
}

function parseLesson(body, frontmatter) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const state = { lines, index: 0, locale: detectLessonLocale(LESSON_PATH, ROOT) };

  skipBlankLines(state);

  const h1 = readHeading(state, 1);
  const sections = [];
  let overview = null;
  let review = null;

  while (state.index < lines.length) {
    skipBlankLines(state);
    if (state.index >= lines.length) break;

    if (isClosingFence(peekLine(state))) {
      consumeLine(state);
      continue;
    }

    if (isSpecialBlockOpeningLine(peekLine(state))) {
      const block = parseSpecialBlock(state);
      if (block.type === "lesson-overview") {
        overview = block;
      } else if (block.type === "review") {
        review = block;
      } else {
        sections.push({
          type: "standalone-block",
          block,
        });
      }
      continue;
    }

    const sectionHeading = readHeading(state, 2);
    const section = {
      type: "section",
      title: sectionHeading,
      blocks: parseFlow(state, 2),
    };
    sections.push(section);
  }

  if (!overview) throw new Error("Lesson overview block not found.");
  if (!review) throw new Error("Review block not found.");

  return {
    lesson: frontmatter.lesson,
    title: frontmatter.title,
    documentTitle: h1,
    overview,
    sections,
    review,
  };
}

function isClosingFence(line) {
  return String(line || "").trim() === ":::";
}

function isSpecialBlockOpeningLine(line) {
  return /^:::\s+[a-z0-9-]+/i.test(String(line || "").trimStart());
}

function parseChapterIntro(body, frontmatter, locale = "en") {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const state = { lines, index: 0, locale };

  skipBlankLines(state);

  const h1 = readHeading(state, 1);
  const blocks = [];
  const sections = [];

  while (state.index < lines.length) {
    skipBlankLines(state);
    if (state.index >= lines.length) break;

    if (isChapterLessonListLine(peekLine(state), locale)) {
      consumeLine(state);
      continue;
    }

    if (isClosingFence(peekLine(state))) {
      consumeLine(state);
      continue;
    }

    if (isSpecialBlockOpeningLine(peekLine(state))) {
      blocks.push(parseSpecialBlock(state));
      continue;
    }

    const sectionHeading = readHeading(state, 2);
    sections.push({
      type: "section",
      title: sectionHeading,
      blocks: parseFlow(state, 2),
    });
  }

  return {
    chapter: frontmatter.chapter,
    title: frontmatter.title,
    documentTitle: h1,
    blocks,
    sections,
  };
}

function parseChapterReview(body, frontmatter, locale = "en") {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const state = { lines, index: 0, locale };

  skipBlankLines(state);

  const h1 = readHeading(state, 1);
  const sections = [];

  while (state.index < lines.length) {
    skipBlankLines(state);
    if (state.index >= lines.length) break;

    const sectionHeading = readHeading(state, 2);
    const blocks = isTestYourKnowledgeHeading(sectionHeading, locale)
      ? [parseMultipleChoiceReviewBlock(state, 2)]
      : parseFlow(state, 2);

    sections.push({
      type: "section",
      title: sectionHeading,
      blocks,
    });
  }

  return {
    chapter: frontmatter.chapter,
    title: frontmatter.title,
    documentTitle: h1,
    sections,
  };
}

function parseFlow(state, stopLevel) {
  const blocks = [];

  while (state.index < state.lines.length) {
    skipBlankLines(state);
    if (state.index >= state.lines.length) break;

    const line = peekLine(state);
    const specialType = getSpecialBlockType(line);

    if (
      (stopLevel === 2 && (specialType === "skill-building" || specialType === "review" || specialType === "lesson-overview")) ||
      (stopLevel > 2 && (specialType === "skill-building" || specialType === "review"))
    ) {
      break;
    }

    const heading = line.match(/^(#{2,4})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      if (level <= stopLevel) break;

      state.index += 1;
      blocks.push({
        type: "subsection",
        level,
        title: heading[2].trim(),
        blocks: parseFlow(state, level),
      });
      continue;
    }

    if (hasValidMarkdownTableStart(state)) {
      blocks.push(parseFlowTableBlock(state));
      continue;
    }

    if (parseListMarker(line)) {
      blocks.push(parseListBlock(state));
      continue;
    }

    if (line.endsWith(":") && lookAheadIsBulletList(state)) {
      blocks.push({
        type: "label",
        text: consumeLine(state).slice(0, -1).trim(),
      });
      continue;
    }

    if (isClosingFence(line)) {
      consumeLine(state);
      continue;
    }

    if (isSpecialBlockOpeningLine(line)) {
      blocks.push(parseSpecialBlock(state));
      continue;
    }

    blocks.push({
      type: "paragraph",
      text: parseParagraph(state),
    });
  }

  return blocks;
}

function hasValidMarkdownTableStart(state) {
  const firstLine = peekLine(state);
  const secondLine = state.lines[state.index + 1] || "";
  return (
    isMarkdownTableLine(firstLine)
    && isMarkdownTableLine(secondLine)
    && isMarkdownTableSeparator(secondLine)
  );
}

function parseFlowTableBlock(state) {
  const lines = [];

  while (state.index < state.lines.length) {
    const line = peekLine(state);
    if (!isMarkdownTableLine(line)) break;
    lines.push(consumeLine(state));
  }

  const table = parseMarkdownTable(lines, { mode: "flow", locale: state.locale || "en" });
  return {
    type: "table",
    headers: table.headers,
    rows: table.rows,
  };
}

function parseSpecialBlock(state) {
  const opening = consumeLine(state);
  const blockOpening = parseSpecialBlockOpening(opening);
  const blockType = blockOpening?.type || opening.replace("::: ", "").trim();
  const blockAttributes = blockOpening?.attributes || {};
  const locale = state.locale || "en";
  const contentLines = [];
  const allowNestedFigure = FEATURE_BLOCK_TYPES.has(blockType)
    || blockType === "scenario"
    || blockType === "skill-building"
    || blockType === "healthy-living-skills"
    || blockType === "media-right"
    || blockType === "media-left"
    || blockType === "image-right"
    || blockType === "image-left"
    || blockType === "image-group";
  let nestedBlockDepth = 0;

  while (state.index < state.lines.length) {
    const line = consumeLine(state);

    if (allowNestedFigure && (/^:::\s+figure\s*$/.test(line)
      || (FEATURE_BLOCK_TYPES.has(blockType) && /^:::\s+(?:image|media)-(?:left|right)\s*$/.test(line)))) {
      nestedBlockDepth += 1;
      contentLines.push(line);
      continue;
    }

    if (isClosingFence(line)) {
      if (allowNestedFigure && nestedBlockDepth > 0) {
        nestedBlockDepth -= 1;
        contentLines.push(line);
        continue;
      }
      break;
    }

    contentLines.push(line);
  }

  if (blockType === "lesson-overview") return parseLessonOverviewBlock(contentLines, locale);
  if (blockType === "scenario") return parseScenarioBlock(contentLines, locale);
  if (blockType === "tip") return parseTipBlock(contentLines, locale);
  if (blockType === "figure") return parseFigureBlock(contentLines, locale);
  if (blockType === "media-right") return parseMediaLayoutBlock(contentLines, "right", locale);
  if (blockType === "media-left") return parseMediaLayoutBlock(contentLines, "left", locale);
  if (blockType === "image-right") return parseMediaLayoutBlock(contentLines, "right", locale);
  if (blockType === "image-left") return parseMediaLayoutBlock(contentLines, "left", locale);
  if (blockType === "image-group") return parseImageGroupBlock(contentLines, blockAttributes, locale);
  if (blockType === "skill-building" || blockType === "healthy-living-skills") return parseSkillBuildingBlock(contentLines, locale);
  if (blockType === "review") return parseReviewBlock(contentLines, locale);
  if (blockType === "assessment") return parseAssessmentBlock(contentLines, locale);
  if (FEATURE_BLOCK_TYPES.has(blockType)) return parseFeatureBlock(blockType, contentLines, locale);

  return {
    type: blockType,
    raw: contentLines.join("\n").trim(),
  };
}

function parseFeatureBlock(blockType, contentLines, locale = "en") {
  const lines = trimEdgeBlankLines(contentLines);
  let title = "";
  let bodyLines = lines;

  const titleMatch = lines[0]?.match(/^###\s+(.+)$/);
  if (titleMatch) {
    title = titleMatch[1].trim();
    bodyLines = lines.slice(1);
  }

  return {
    type: "feature-block",
    variant: blockType,
    title,
    label: (locale === "es" && blockType === "case-study")
      ? "ESTUDIO DE CASO"
      : (locale === "es" && FEATURE_BLOCK_LABELS_ES[blockType])
        || FEATURE_BLOCK_LABELS[blockType] || title || "",
    blocks: (blockType === "case-study" && bodyLines.some((line) => /^:::\s+(?:image|media)-(?:left|right)\s*$/.test(line)))
      ? parseLinesAsFlow(bodyLines, 2, locale)
      : parseFeatureFlow(bodyLines, title, locale),
    media: null,
    prompt: null,
  };
}

function parseFeatureFlow(lines, featureTitle = "", locale = "en") {
  const blocks = [];
  const flowBuffer = [];
  const flushFlowBuffer = () => {
    if (!flowBuffer.length) return;
    blocks.push(...parseLinesAsFlow(flowBuffer, 2, locale));
    flowBuffer.length = 0;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!/^:::\s+figure\s*$/.test(line)) {
      flowBuffer.push(line);
      continue;
    }

    flushFlowBuffer();
    index += 1;

    const figureContentLines = [];
    let foundClosingFence = false;
    while (index < lines.length) {
      const current = lines[index];
      if (isClosingFence(current)) {
        foundClosingFence = true;
        break;
      }
      figureContentLines.push(current);
      index += 1;
    }

    if (!foundClosingFence) {
      throw new Error(
        `Malformed nested ::: figure block in feature block "${featureTitle || "[untitled]"}": missing closing ::: fence.`
      );
    }

    const figure = parseFigureBlock(figureContentLines, locale);
    if (!figure.asset) {
      throw new Error(
        `Malformed nested ::: figure block in feature block "${featureTitle || "[untitled]"}": missing IMAGE asset reference.`
      );
    }

    blocks.push(figure);
  }

  flushFlowBuffer();
  return blocks;
}

function getSpecialBlockType(line) {
  const opening = parseSpecialBlockOpening(line);
  return opening?.type || "";
}

function parseSpecialBlockOpening(line) {
  const match = line.match(/^:::\s+([a-z0-9-]+)(?:\s+(.*))?$/i);
  if (!match) return null;
  return {
    type: match[1].toLowerCase(),
    attributes: parseBlockAttributes(match[2] || ""),
  };
}

function parseBlockAttributes(attributesText = "") {
  const attributes = {};
  const pattern = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;
  let match = pattern.exec(attributesText);
  while (match) {
    attributes[match[1]] = match[2];
    match = pattern.exec(attributesText);
  }
  return attributes;
}

function parseLessonOverviewBlock(lines, locale = "en") {
  const sections = splitByHeading(lines, 3);
  const map = buildHeadingSectionMap(sections);

  return {
    type: "lesson-overview",
    title: sections[0]?.title || (locale === "es" ? "Resumen de la lección" : "Lesson Overview"),
    termsToLearn: parseMarkdownList(findHeadingSection(map, ["Terms to Learn", "Términos a aprender"])),
    bigPicture: joinParagraphs(findHeadingSection(map, ["The Big Picture", "Concepto general"])),
    learningTargets: parseMarkdownList(findHeadingSection(map, ["Learning Targets", "Objetivos de aprendizaje"])),
    selConnection: joinParagraphs(findHeadingSection(map, ["SEL Connection", "Conexión con el ASE"])),
    writeAboutIt: joinParagraphs(findHeadingSection(map, ["Write About It", "Escribe sobre el tema"])),
    noteTakingGuide: extractMarkdownLink(joinParagraphs(findHeadingSection(map, ["Note-Taking Guide", "Guía de toma de notas"]))),
  };
}

function parseScenarioBlock(lines, locale = "en") {
  const blocks = parseScenarioFlow(lines, locale);
  return {
    type: "scenario",
    paragraphs: blocks.filter((block) => block.type === "paragraph").map((block) => block.text),
    blocks,
  };
}

function parseScenarioFlow(lines, locale = "en") {
  const blocks = [];
  const paragraphBuffer = [];

  const flushParagraphBuffer = () => {
    if (!paragraphBuffer.length) return;
    const paragraphs = splitParagraphs(paragraphBuffer);
    for (const paragraph of paragraphs) {
      blocks.push({
        type: "paragraph",
        text: paragraph,
      });
    }
    paragraphBuffer.length = 0;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!/^:::\s+figure\s*$/.test(line)) {
      paragraphBuffer.push(line);
      continue;
    }

    flushParagraphBuffer();
    index += 1;

    const figureContentLines = [];
    let foundClosingFence = false;
    while (index < lines.length) {
      const current = lines[index];
      if (isClosingFence(current)) {
        foundClosingFence = true;
        break;
      }
      figureContentLines.push(current);
      index += 1;
    }

    if (!foundClosingFence) {
      throw new Error("Malformed nested ::: figure block in scenario: missing closing ::: fence.");
    }

    const figure = parseFigureBlock(figureContentLines, locale);
    if (!figure.asset) {
      throw new Error("Malformed nested ::: figure block in scenario: missing IMAGE asset reference.");
    }

    blocks.push(figure);
  }

  flushParagraphBuffer();
  return blocks;
}

function parseTipBlock(lines, locale = "en") {
  const sections = splitByHeading(lines, 3);
  const first = sections[0];
  return {
    type: "tip",
    title: first?.title || "",
    blocks: first ? parseLinesAsFlow(first.lines, 3, locale) : [],
  };
}

function parseFigureBlock(lines, locale = "en") {
  const text = lines.join("\n").trim();
  const imageMatch = text.match(/!\[IMAGE:\s*([^|\]]+)\s*\|\s*Alt:\s*([^\]]*)\]\(\)/);
  const caption = extractFigureCaption(lines);
  const credit = lines.map((line) => line.trim()).find((line) => /^(?:Reimpreso del |© )/i.test(line)) || "";
  if (!imageMatch) {
    throw new Error("Malformed figure block. Expected image syntax: ![IMAGE: filename.jpg | Alt: ...]()");
  }

  const assetName = imageMatch[1].trim();
  const rawAlt = imageMatch[2].trim();
  const isDecorative = rawAlt.toLowerCase() === "decorative";
  if (!assetName) {
    throw new Error("Malformed figure block. IMAGE filename is required.");
  }
  if (!rawAlt) {
    throw new Error("Malformed figure block. Alt text is required unless explicitly marked as decorative.");
  }

  return {
    type: "figure",
    asset: assetName,
    imagePath: resolveLocalizedImagePath(assetName, locale),
    alt: isDecorative ? "" : rawAlt,
    decorative: isDecorative,
    caption,
    ...(credit ? { credit } : {}),
  };
}

function resolveLocalizedImagePath(assetName, locale = "en") {
  const sourcePath = resolveLocalizedImageSourcePath(assetName, locale);
  return sourcePath ? relativeImagePath(sourcePath) : "";
}

function extractFigureCaption(lines) {
  for (const line of lines) {
    const trimmed = line.trim();
    if (
      trimmed.startsWith("*") &&
      !trimmed.startsWith("**") &&
      trimmed.endsWith("*") &&
      !trimmed.endsWith("**")
    ) {
      return trimmed.slice(1, -1).trim();
    }
  }

  return "";
}

function parseMediaLayoutBlock(lines, align, locale = "en") {
  const normalizedAlign = align === "left" ? "left" : "right";
  const blocks = [];
  const flowBuffer = [];
  const figureLinePattern = /^\!\[IMAGE:\s*[^|\]]+\s*\|\s*Alt:\s*[^\]]*\]\(\)\s*$/;
  const captionLinePattern = /^\*[^*].*\*\s*$/;

  const flushFlowBuffer = () => {
    if (!flowBuffer.length) return;
    blocks.push(...parseLinesAsFlow(flowBuffer, 10, locale));
    flowBuffer.length = 0;
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    if (/^:::\s+/.test(trimmed)) {
      if (!/^:::\s+figure\s*$/.test(trimmed)) {
        throw new Error(
          `Malformed nested block inside ::: media-${normalizedAlign}. Only ::: figure blocks are supported.`
        );
      }

      flushFlowBuffer();
      index += 1;

      const figureContentLines = [];
      let foundClosingFence = false;
      while (index < lines.length) {
        const current = lines[index];
        if (isClosingFence(current)) {
          foundClosingFence = true;
          break;
        }
        figureContentLines.push(current);
        index += 1;
      }

      if (!foundClosingFence) {
        throw new Error(
          `Malformed nested ::: figure block in ::: media-${normalizedAlign}: missing closing ::: fence.`
        );
      }

      const figure = parseFigureBlock(figureContentLines, locale);
      if (!figure.asset) {
        throw new Error(
          `Malformed nested ::: figure block in ::: media-${normalizedAlign}: missing IMAGE asset reference.`
        );
      }

      blocks.push(figure);
      continue;
    }

    if (trimmed.includes("![IMAGE:") && !figureLinePattern.test(trimmed)) {
      throw new Error(
        `Malformed IMAGE marker inside ::: media-${normalizedAlign}. Expected: ![IMAGE: filename.jpg | Alt: ...]().`
      );
    }

    if (!figureLinePattern.test(trimmed)) {
      flowBuffer.push(line);
      continue;
    }

    flushFlowBuffer();

    const figureLines = [trimmed];
    const nextLine = lines[index + 1];
    if (typeof nextLine === "string" && captionLinePattern.test(nextLine.trim())) {
      figureLines.push(nextLine.trim());
      index += 1;
    }

    blocks.push(parseFigureBlock(figureLines, locale));
  }

  flushFlowBuffer();

  return {
    type: "media-layout",
    align: normalizedAlign,
    blocks,
  };
}

function parseImageGroupBlock(lines, attributes = {}, locale = "en") {
  const figures = [];
  const trimmedLines = trimEdgeBlankLines(lines);
  const columnsRaw = Number.parseInt(String(attributes.columns || ""), 10);
  const columns = Number.isInteger(columnsRaw) && columnsRaw > 0 ? columnsRaw : 3;

  for (let index = 0; index < trimmedLines.length; index += 1) {
    const line = trimmedLines[index];
    if (!line.trim()) continue;

    if (!/^:::\s+figure\s*$/.test(line.trim())) {
      throw new Error("Malformed ::: image-group block. Only nested ::: figure blocks are supported.");
    }

    index += 1;
    const figureContentLines = [];
    let foundClosingFence = false;

    while (index < trimmedLines.length) {
      const current = trimmedLines[index];
      if (current.trim() === ":::") {
        foundClosingFence = true;
        break;
      }
      figureContentLines.push(current);
      index += 1;
    }

    if (!foundClosingFence) {
      throw new Error("Malformed nested ::: figure block in ::: image-group: missing closing ::: fence.");
    }

    const parsedFigure = parseFigureBlock(figureContentLines, locale);
    if (!parsedFigure.asset) {
      throw new Error("Malformed nested ::: figure block in ::: image-group: missing IMAGE asset reference.");
    }

    figures.push({
      src: parsedFigure.imagePath,
      alt: parsedFigure.alt,
      caption: parsedFigure.caption,
      decorative: parsedFigure.decorative,
      asset: parsedFigure.asset,
      imagePath: parsedFigure.imagePath,
    });
  }

  return {
    type: "image-group",
    columns,
    figures,
  };
}

function parseSkillBuildingBlock(lines, locale = "en") {
  const sections = splitByHeading(lines, 3);
  const primary = sections[0];

  return {
    type: "skill-building",
    title: primary?.title || "",
    blocks: primary ? parseLinesAsFlow(primary.lines, 3, locale) : [],
  };
}

function parseReviewBlock(lines, locale = "en") {
  const titleLine = lines.find((line) => line.startsWith("## "));
  const sections = splitByHeading(lines.filter((line) => !line.startsWith("## ")), 3);
  const map = buildHeadingSectionMap(sections);

  return {
    type: "review",
    title: titleLine ? titleLine.replace(/^##\s+/, "").trim() : "",
    lessonSummary: parseMarkdownList(findHeadingSection(map, ["Lesson Summary", "Resumen de la lección"])),
    reviewingConcepts: parseMarkdownNumberedList(findHeadingSection(map, ["Reviewing Concepts and Vocabulary", "Revisión de conceptos y vocabulario"])),
    thinkingCritically: joinParagraphs(findHeadingSection(map, ["Thinking Critically", "Pensamiento crítico"])),
    takeItHome: joinParagraphs(findHeadingSection(map, ["Take It Home", "En casa"])),
  };
}

function mergeReviewAnswerKey(review, reviewAnswerKey) {
  if (!reviewAnswerKey) return review;
  return {
    ...review,
    reviewingConceptAnswers: reviewAnswerKey.reviewingConcepts,
    reviewingConceptAnswersSource: reviewAnswerKey.source,
  };
}

function readReviewAnswerKey() {
  const lessonStem = path.basename(LESSON_PATH, path.extname(LESSON_PATH));
  const answerKeyPath = path.join(REVIEW_ANSWERS_DIR, `${lessonStem}.json`);
  if (!fs.existsSync(answerKeyPath)) throw new Error(`Missing Spanish answer key: ${answerKeyPath}`);

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(answerKeyPath, "utf8"));
  } catch (error) {
    throw new Error(`Invalid review answer key JSON: ${relativeFromRoot(answerKeyPath)} (${error.message})`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Review answer key must be an object: ${relativeFromRoot(answerKeyPath)}`);
  }

  const lessonNumber = parsed.lesson;
  if (typeof lessonNumber !== "string" || !lessonNumber.trim()) {
    throw new Error(`Review answer key "lesson" must be a non-empty string: ${relativeFromRoot(answerKeyPath)}`);
  }

  const reviewingConcepts = parsed.reviewingConcepts;
  if (!Array.isArray(reviewingConcepts)) {
    throw new Error(`Review answer key "reviewingConcepts" must be an array: ${relativeFromRoot(answerKeyPath)}`);
  }

  const normalizedEntries = reviewingConcepts.map((entry, index) => normalizeReviewAnswerEntry(entry, index, answerKeyPath));
  return {
    lesson: lessonNumber.trim(),
    reviewingConcepts: normalizedEntries,
    source: relativeFromRoot(answerKeyPath),
  };
}

function normalizeReviewAnswerEntry(entry, index, answerKeyPath) {
  const prefix = `Review answer key entry ${index + 1} in ${relativeFromRoot(answerKeyPath)}`;
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new Error(`${prefix} must be an object.`);
  }

  if (!Array.isArray(entry.answers) || entry.answers.length === 0) {
    throw new Error(`${prefix} must include a non-empty "answers" array.`);
  }

  const answers = entry.answers.map((value, answerIndex) => {
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`${prefix} answers[${answerIndex}] must be a non-empty string.`);
    }
    return value;
  });

  if (entry.accepts == null) {
    return { answers };
  }

  if (!Array.isArray(entry.accepts)) {
    throw new Error(`${prefix} "accepts" must be an array when provided.`);
  }

  if (entry.accepts.length === 0) {
    return { answers };
  }

  if (answers.length === 1) {
    const accepts = entry.accepts.map((value, acceptsIndex) => {
      if (typeof value !== "string" || !value.trim()) {
        throw new Error(`${prefix} accepts[${acceptsIndex}] must be a non-empty string for single-blank prompts.`);
      }
      return value;
    });
    return { answers, accepts };
  }

  const accepts = entry.accepts.map((acceptSet, blankIndex) => {
    if (acceptSet == null) return [];
    if (!Array.isArray(acceptSet)) {
      throw new Error(`${prefix} accepts[${blankIndex}] must be an array for multi-blank prompts.`);
    }
    return acceptSet.map((value, acceptsIndex) => {
      if (typeof value !== "string" || !value.trim()) {
        throw new Error(`${prefix} accepts[${blankIndex}][${acceptsIndex}] must be a non-empty string.`);
      }
      return value;
    });
  });

  return { answers, accepts };
}

function readChapterReviewAnswerKey(frontmatter) {
  const chapterValue = String(frontmatter?.chapter || "").trim();
  if (!chapterValue) return null;

  const answerKeyPath = path.join(REVIEW_ANSWERS_DIR, `chapter-${chapterValue}-review.json`);
  if (!fs.existsSync(answerKeyPath)) throw new Error(`Missing Spanish answer key: ${answerKeyPath}`);

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(answerKeyPath, "utf8"));
  } catch (error) {
    throw new Error(`Invalid chapter review answer key JSON: ${relativeFromRoot(answerKeyPath)} (${error.message})`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Chapter review answer key must be an object: ${relativeFromRoot(answerKeyPath)}`);
  }

  const chapter = String(parsed.chapter || "").trim();
  if (!chapter) {
    throw new Error(`Chapter review answer key "chapter" must be a non-empty string: ${relativeFromRoot(answerKeyPath)}`);
  }
  if (chapter !== chapterValue) {
    throw new Error(`Chapter review answer key chapter mismatch in ${relativeFromRoot(answerKeyPath)}: expected "${chapterValue}", got "${chapter}".`);
  }

  const testYourKnowledge = parsed.testYourKnowledge;
  if (!Array.isArray(testYourKnowledge)) {
    throw new Error(`Chapter review answer key "testYourKnowledge" must be an array: ${relativeFromRoot(answerKeyPath)}`);
  }

  const normalizedEntries = testYourKnowledge.map((entry, index) => normalizeChapterReviewAnswerEntry(entry, index, answerKeyPath));
  return {
    chapter,
    testYourKnowledge: normalizedEntries,
    source: relativeFromRoot(answerKeyPath),
  };
}

function normalizeChapterReviewAnswerEntry(entry, index, answerKeyPath) {
  const prefix = `Chapter review answer key entry ${index + 1} in ${relativeFromRoot(answerKeyPath)}`;
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new Error(`${prefix} must be an object.`);
  }

  const answer = String(entry.answer || "").trim().toLowerCase();
  if (!answer) {
    throw new Error(`${prefix} must include a non-empty "answer" value.`);
  }
  if (!/^[a-z]$/.test(answer)) {
    throw new Error(`${prefix} answer must be a single letter from a to z.`);
  }

  return { answer };
}

function mergeChapterReviewAnswerKey(chapterReview, chapterReviewAnswerKey) {
  if (!chapterReviewAnswerKey) return chapterReview;

  let mergedReviewBlock = false;
  const sections = chapterReview.sections.map((section) => ({
    ...section,
    blocks: (section.blocks || []).map((block) => {
      if (mergedReviewBlock || block?.type !== "multiple-choice-review") return block;

      mergedReviewBlock = true;
      const entries = chapterReviewAnswerKey.testYourKnowledge;
      const questions = (block.questions || []).map((question, index) => {
        const entry = entries[index];
        if (!entry) return question;
        return {
          ...question,
          correctAnswer: entry.answer,
        };
      });

      return {
        ...block,
        questions,
        answerKeySource: chapterReviewAnswerKey.source,
        answerKeyEntryCount: entries.length,
      };
    }),
  }));

  return {
    ...chapterReview,
    sections,
  };
}

function parseAssessmentBlock(lines, locale = "en") {
  const trimmedLines = trimEdgeBlankLines(lines);
  const titleLine = trimmedLines.find((line) => line.startsWith("### "));
  const title = titleLine ? titleLine.replace(/^###\s+/, "").trim() : "";
  const bodyLines = titleLine
    ? trimmedLines.filter((line) => line !== titleLine)
    : trimmedLines;
  const table = parseMarkdownTable(bodyLines, { locale });

  if (!table.headers.length) {
    return parseActionPlanAssessmentBlock(title, bodyLines);
  }

  const scorePrompt = bodyLines
    .filter((line) => line.trim() && !isMarkdownTableLine(line))
    .join("\n\n")
    .trim();

  return {
    type: "assessment",
    title,
    table,
    scorePrompt,
  };
}

function parseActionPlanAssessmentBlock(title, lines) {
  const steps = [];
  let currentStep = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;

    const stepMatch = line.match(/^\*\*((?:STEP|PASO)\s+\d+):\s*(.+)\*\*$/i);
    if (stepMatch) {
      currentStep = {
        label: stepMatch[1],
        prompt: stepMatch[2].trim(),
        blocks: [],
      };
      steps.push(currentStep);
      continue;
    }

    if (!currentStep) continue;

    const nextLine = lines[index + 1]?.trim() || "";
    if (nextLine.startsWith("- [")) {
      currentStep.blocks.push(parseTrackingLine(line, nextLine));
      index += 1;
      continue;
    }

    const sampleMatch = line.match(/^\*([^*]+)\*$/);
    if (sampleMatch) {
      currentStep.blocks.push({
        type: "sample-response",
        text: sampleMatch[1].trim(),
      });
      continue;
    }

    currentStep.blocks.push({
      type: "prompt",
      text: stripSimpleMarkdown(line),
    });
  }

  return {
    type: "action-plan-assessment",
    title,
    steps,
  };
}

function parseTrackingLine(label, taskLine) {
  const content = taskLine.replace(/^-\s*/, "").trim();
  const [optionsText, dateText = ""] = content.split(/\s+(?:[—-]\s*)?(?:Date|Fecha):\s*/i);
  const options = [];
  const optionRegex = /\[([ xX])\]\s*([^\[]+?)(?=\s+\[[ xX]\]|$)/g;
  let match;

  while ((match = optionRegex.exec(optionsText))) {
    options.push({
      label: match[2].trim(),
      checked: match[1].toLowerCase() === "x",
    });
  }

  return {
    type: "tracking",
    label: stripSimpleMarkdown(label),
    options,
    date: dateText.trim(),
  };
}

function parseMultipleChoiceReviewBlock(state, stopLevel) {
  const lines = collectReviewSectionLines(state, stopLevel);
  const { contentLines, answers } = extractAnswerKeyBlock(lines);
  const trimmedLines = trimEdgeBlankLines(contentLines);
  const instructionLines = [];
  const questions = [];
  let index = 0;

  while (index < trimmedLines.length && !/^\d+\.\s+/.test(trimmedLines[index].trim())) {
    instructionLines.push(trimmedLines[index]);
    index += 1;
  }

  while (index < trimmedLines.length) {
    const questionMatch = trimmedLines[index].trim().match(/^(\d+)\.\s+(.+)$/);
    if (!questionMatch) {
      index += 1;
      continue;
    }

    const question = {
      number: Number(questionMatch[1]),
      prompt: questionMatch[2].trim(),
      choices: [],
    };
    index += 1;

    while (index < trimmedLines.length) {
      const line = trimmedLines[index].trim();
      if (!line) {
        index += 1;
        continue;
      }
      if (/^\d+\.\s+/.test(line)) break;

      const choiceMatch = line.match(/^-\s+([a-z])\.\s+(.+)$/i);
      if (choiceMatch) {
        question.choices.push({
          key: choiceMatch[1].toLowerCase(),
          text: choiceMatch[2].trim(),
        });
      } else if (!question.choices.length) {
        question.prompt = `${question.prompt} ${line}`.trim();
      } else {
        const lastChoice = question.choices[question.choices.length - 1];
        lastChoice.text = `${lastChoice.text} ${line}`.trim();
      }

      index += 1;
    }

    const correctAnswer = answers.get(question.number);
    if (correctAnswer) question.correctAnswer = correctAnswer;

    questions.push(question);
  }

  return {
    type: "multiple-choice-review",
    instructions: joinParagraphs(instructionLines),
    questions,
  };
}

function extractAnswerKeyBlock(lines) {
  const contentLines = [];
  const answerKeyLines = [];
  let inAnswerKey = false;

  for (const line of lines) {
    if (line.trim() === "::: answer-key") {
      inAnswerKey = true;
      continue;
    }

    if (inAnswerKey) {
      if (line.trim() === ":::") {
        inAnswerKey = false;
        continue;
      }

      answerKeyLines.push(line);
      continue;
    }

    contentLines.push(line);
  }

  return {
    contentLines,
    answers: parseAnswerKeyLines(answerKeyLines),
  };
}

function parseAnswerKeyLines(lines) {
  const answers = new Map();

  for (const line of lines) {
    const match = line.trim().match(/^(\d+)\.\s*([a-z])\b/i);
    if (match) answers.set(Number(match[1]), match[2].toLowerCase());
  }

  return answers;
}

function collectReviewSectionLines(state, stopLevel) {
  const lines = [];
  let inSpecialBlock = false;

  while (state.index < state.lines.length) {
    const line = peekLine(state);
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (!inSpecialBlock && heading && heading[1].length <= stopLevel) break;

    lines.push(consumeLine(state));

    if (inSpecialBlock && line.trim() === ":::") {
      inSpecialBlock = false;
      continue;
    }

    if (!inSpecialBlock && isSpecialBlockOpeningLine(line)) {
      inSpecialBlock = true;
    }
  }

  return lines;
}

function parseMarkdownTable(lines, options = {}) {
  const mode = options.mode || "assessment";
  const locale = options.locale || "en";
  const tableLines = trimEdgeBlankLines(lines).filter(isMarkdownTableLine);
  if (tableLines.length < 2) {
    return {
      headers: [],
      rows: [],
    };
  }

  const headers = splitTableRow(tableLines[0]);
  const rowLines = tableLines
    .slice(1)
    .filter((line) => !isMarkdownTableSeparator(line));

  const rows = mode === "flow"
    ? rowLines.map((line) => splitTableRow(line).map((cell) => normalizeFlowTableCell(cell, locale)))
    : rowLines.map((line) => normalizeAssessmentTableRow(splitTableRow(line), headers));

  return {
    headers,
    rows,
  };
}

function normalizeAssessmentTableRow(cells, headers) {
  const firstCell = cells[0] || "";
  const isCategory = cells.slice(1).every((cell) => !cell.trim());

  if (isCategory) {
    return {
      type: "category",
      label: stripSimpleMarkdown(firstCell),
    };
  }

  const values = {};
  headers.slice(1).forEach((header, index) => {
    values[header] = cells[index + 1] || "";
  });

  return {
    type: "item",
    prompt: stripSimpleMarkdown(firstCell),
    values,
  };
}

function normalizeFlowTableCell(cell, locale = "en") {
  const text = String(cell || "").trim();
  const parts = text.split(/<br\s*\/?>/i).map((part) => part.trim()).filter(Boolean);
  if (parts.length > 1) {
    if (parts.every((part) => part.startsWith("- "))) {
      return { type: "list", ordered: false, items: parts.map((part) => part.slice(2)) };
    }
    return {
      type: "blocks",
      blocks: parts.map((part) => {
        const normalized = normalizeFlowTableCell(part, locale);
        return typeof normalized === "string" ? { type: "paragraph", text: normalized } : normalized;
      }),
    };
  }
  const imageMatch = text.match(/^!\[IMAGE:\s*([^|\]]+)\s*\|\s*Alt:\s*([^\]]*)\]\(\)\s*$/);
  if (!imageMatch) return text;

  const asset = imageMatch[1].trim();
  const alt = imageMatch[2].trim();

  return {
    type: "image",
    asset,
    imagePath: resolveLocalizedImagePath(asset, locale),
    alt,
    decorative: alt.toLowerCase() === "decorative",
  };
}

function splitTableRow(line) {
  const source = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells = [];
  let buffer = "";
  let inImageSyntax = false;
  let index = 0;

  while (index < source.length) {
    if (!inImageSyntax && source.startsWith("![IMAGE:", index)) {
      inImageSyntax = true;
      buffer += "![IMAGE:";
      index += "![IMAGE:".length;
      continue;
    }

    if (inImageSyntax && source.startsWith("]()", index)) {
      inImageSyntax = false;
      buffer += "]()";
      index += "]()".length;
      continue;
    }

    const char = source[index];
    if (char === "|" && !inImageSyntax) {
      cells.push(buffer.trim());
      buffer = "";
      index += 1;
      continue;
    }

    buffer += char;
    index += 1;
  }

  cells.push(buffer.trim());
  return cells;
}

function isMarkdownTableLine(line) {
  return /^\s*\|.*\|\s*$/.test(line);
}

function isMarkdownTableSeparator(line) {
  return splitTableRow(line).every((cell) => /^:?-{3,}:?$/.test(cell));
}

function stripSimpleMarkdown(value) {
  return value
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .trim();
}

function parseLinesAsFlow(lines, stopLevel = 10, locale = "en") {
  const nestedState = { lines: trimEdgeBlankLines(lines), index: 0, locale };
  return parseFlow(nestedState, stopLevel);
}

function splitByHeading(lines, level) {
  const sections = [];
  let current = null;
  const marker = "#".repeat(level);

  for (const line of trimEdgeBlankLines(lines)) {
    const match = line.match(new RegExp(`^${marker}\\s+(.+)$`));
    if (match) {
      current = { title: match[1].trim(), lines: [] };
      sections.push(current);
      continue;
    }

    if (current) current.lines.push(line);
  }

  return sections;
}

function buildHeadingSectionMap(sections) {
  const map = new Map();
  for (const section of sections) {
    map.set(normalizeHeadingText(section.title), section.lines);
  }
  return map;
}

function findHeadingSection(map, titles) {
  for (const title of titles) {
    const lines = map.get(normalizeHeadingText(title));
    if (lines) return lines;
  }
  return [];
}

function parseListBlock(state) {
  const firstLine = peekLine(state);
  const firstMarker = parseListMarker(firstLine);
  if (!firstMarker) return null;

  const list = {
    type: "list",
    ordered: firstMarker.ordered,
    listStyle: firstMarker.listStyle,
    items: [],
  };
  const baseIndent = firstMarker.indent;

  while (state.index < state.lines.length) {
    const line = peekLine(state);
    if (!line.trim()) {
      const nextMarker = parseListMarker(state.lines[state.index + 1] || "");
      if (!nextMarker || nextMarker.indent < baseIndent) break;
      consumeLine(state);
      continue;
    }

    const marker = parseListMarker(line);
    if (!marker || marker.indent !== baseIndent || marker.listStyle !== firstMarker.listStyle) break;

    const item = {
      text: marker.text.trim(),
      blocks: [],
    };
    consumeLine(state);

    while (state.index < state.lines.length) {
      const nextLine = peekLine(state);
      if (!nextLine.trim()) {
        const nextMarker = parseListMarker(state.lines[state.index + 1] || "");
        if (nextMarker && nextMarker.indent > baseIndent) {
          consumeLine(state);
          continue;
        }
        break;
      }

      const nextMarker = parseListMarker(nextLine);
      if (nextMarker) {
        if (nextMarker.indent > baseIndent) {
          item.blocks.push(parseListBlock(state));
          continue;
        }
        break;
      }

      const indent = nextLine.length - nextLine.trimStart().length;
      if (indent > baseIndent) {
        item.blocks.push(parseIndentedParagraph(state, baseIndent));
        continue;
      }

      break;
    }

    list.items.push(item);
  }

  const parsedTaskItems = list.items.map((item) => parseTaskListItem(item.text));
  const isTaskList = parsedTaskItems.length > 0 && parsedTaskItems.every(Boolean) && list.listStyle === "bullet";

  if (isTaskList) {
    return {
      type: "task-list",
      items: parsedTaskItems.map((item) => ({
        checked: item.checked,
        text: item.text,
      })),
    };
  }

  return list;
}

function parseIndentedParagraph(state, baseIndent) {
  const lines = [];

  while (state.index < state.lines.length) {
    const line = peekLine(state);
    if (!line.trim()) break;

    const indent = line.length - line.trimStart().length;
    if (indent <= baseIndent) break;
    if (parseListMarker(line) && indent === baseIndent) break;

    lines.push(consumeLine(state).trim());
  }

  return {
    type: "paragraph",
    text: lines.join(" ").trim(),
  };
}

function parseTaskListItem(itemText) {
  const match = String(itemText || "").match(/^\[([ xX])\]\s+(.+)$/);
  if (!match) return null;

  return {
    checked: match[1].toLowerCase() === "x",
    text: match[2].trim(),
  };
}

function parseParagraph(state) {
  const lines = [];

  while (state.index < state.lines.length) {
    const line = peekLine(state);
    if (!line.trim()) break;
    if (line.startsWith(":::")) break;
    if (/^#{2,4}\s+/.test(line)) break;
    if (parseListMarker(line)) break;
    if (line.endsWith(":") && lookAheadIsBulletList(state)) break;

    lines.push(consumeLine(state).trim());
  }

  return lines.join(" ").trim();
}

function splitParagraphs(lines) {
  const chunks = [];
  let buffer = [];

  for (const rawLine of trimEdgeBlankLines(lines)) {
    const line = rawLine.trim();
    if (!line) {
      if (buffer.length) {
        chunks.push(buffer.join(" ").trim());
        buffer = [];
      }
      continue;
    }

    buffer.push(line);
  }

  if (buffer.length) chunks.push(buffer.join(" ").trim());
  return chunks;
}

function joinParagraphs(lines) {
  return splitParagraphs(lines).join("\n\n");
}

function parseMarkdownList(lines) {
  return trimEdgeBlankLines(lines)
    .filter((line) => line.startsWith("- "))
    .map((line) => line.replace(/^- /, "").trim());
}

function parseMarkdownNumberedList(lines) {
  return trimEdgeBlankLines(lines)
    .filter((line) => /^\d+\.\s/.test(line))
    .map((line) => line.replace(/^\d+\.\s/, "").trim());
}

function extractMarkdownLink(text) {
  const match = text.match(/\[([^\]]+)\]\(([^)]+)\)/);
  if (!match) {
    return {
      label: text,
      href: "",
    };
  }

  return {
    label: match[1],
    href: match[2],
  };
}

function readGlossaryRows(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Glossary file not found: ${relativeFromRoot(filePath)}`);
  }

  const workbookXml = unzipText(filePath, "xl/workbook.xml");
  const workbookRelsXml = unzipText(filePath, "xl/_rels/workbook.xml.rels");
  const sharedStringsXml = unzipText(filePath, "xl/sharedStrings.xml");
  const sharedStrings = parseSharedStrings(sharedStringsXml);
  const glossarySheetName = "Glossary";
  const glossaryRid = findSheetRid(workbookXml, glossarySheetName);
  const glossaryTarget = findRelationshipTarget(workbookRelsXml, glossaryRid);
  const sheetXml = unzipText(filePath, `xl/${glossaryTarget.replace(/^\/+/, "")}`);

  return parseSheetRows(sheetXml, sharedStrings);
}

function resolveChapterVideo(chapterValue, locale = "en") {
  const targetChapter = normalizeChapterNumber(chapterValue);
  if (!targetChapter) return null;

  const catalog = readChapterVideoCatalog();
  const localizedVideo = catalog.get(targetChapter) || null;
  const selectedVideo = pickLocalizedChapterVideo(localizedVideo, locale);
  if (selectedVideo) return selectedVideo;

  const chapterRows = readChapterVideoRows(CHAPTER_VIDEOS_PATH);
  if (!chapterRows.length) return null;

  const matchingRow = chapterRows.find((row) => normalizeChapterNumber(row.chapter) === targetChapter);
  if (!matchingRow) return null;

  return normalizeChapterVideoRecord(matchingRow);
}

function pickLocalizedChapterVideo(chapterEntry, locale = "en") {
  if (!chapterEntry || typeof chapterEntry !== "object") return null;

  const normalizedLocale = normalizeLocale(locale);
  if (normalizeLocale(locale) === "es") {
    const spanish = normalizeChapterVideoRecord(chapterEntry.es);
    if (!spanish?.embedUrl) throw new Error("Missing Spanish chapter video");
    return spanish;
  }
  const base = normalizeChapterVideoRecord(chapterEntry.en || null);
  const selected = normalizeChapterVideoRecord(chapterEntry[normalizedLocale] || null);
  if (!base && !selected) return null;
  return mergeChapterVideoRecords(base, selected);
}

function readChapterVideoRows(filePath) {
  if (!fs.existsSync(filePath)) return [];

  let csvText = "";
  try {
    csvText = fs.readFileSync(filePath, "utf8");
  } catch {
    return [];
  }

  const records = parseCsvRecords(csvText);
  if (!records.length) return [];

  const headers = records[0].map((header) => header.trim().toLowerCase());
  const rows = [];

  for (const record of records.slice(1)) {
    const row = {};
    let hasValue = false;

    headers.forEach((header, index) => {
      const value = (record[index] || "").trim();
      row[header] = value;
      if (value) hasValue = true;
    });

    if (hasValue) rows.push(row);
  }

  return rows;
}

function readChapterVideoCatalog() {
  const catalog = new Map();
  const rows = readChapterVideoRows(CHAPTER_VIDEOS_PATH);
  for (const row of rows) {
    const chapter = normalizeChapterNumber(row.chapter);
    if (!chapter) continue;
    catalog.set(chapter, {
      en: normalizeChapterVideoRecord(row),
      es: normalizeChapterVideoRecord(row),
    });
  }

  if (fs.existsSync(CHAPTER_VIDEOS_JSON_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CHAPTER_VIDEOS_JSON_PATH, "utf8"));
      const overrides = normalizeChapterVideoCatalog(parsed);
      for (const [chapter, entry] of overrides.entries()) {
        const existing = catalog.get(chapter) || null;
        catalog.set(chapter, mergeChapterVideoCatalogEntries(existing, entry));
      }
    } catch (error) {
      throw new Error(
        `Invalid chapter video catalog: ${relativeFromRoot(CHAPTER_VIDEOS_JSON_PATH)} (${error.message})`
      );
    }
  }

  return catalog;
}

function normalizeChapterVideoCatalog(parsed) {
  const catalog = new Map();
  const entries = Array.isArray(parsed?.chapters)
    ? parsed.chapters
    : Array.isArray(parsed)
      ? parsed
      : Object.entries(parsed || {}).map(([chapter, value]) => ({ chapter, ...value }));

  for (const entry of entries) {
    const chapter = normalizeChapterNumber(entry?.chapter);
    if (!chapter) continue;

    const en = normalizeChapterVideoRecord(entry?.en || entry?.english || entry?.default || null);
    const es = normalizeChapterVideoRecord(entry?.es || entry?.spanish || null);
    if (!en && !es) continue;
    catalog.set(chapter, { en, es });
  }

  return catalog;
}

function mergeChapterVideoCatalogEntries(baseEntry, overrideEntry) {
  if (!baseEntry) return overrideEntry;
  if (!overrideEntry) return baseEntry;
  return {
    en: mergeChapterVideoRecords(baseEntry.en, overrideEntry.en),
    es: mergeChapterVideoRecords(baseEntry.es, overrideEntry.es),
  };
}

function normalizeChapterVideoRecord(record) {
  if (!record || typeof record !== "object") return null;

  const normalized = {
    title: String(record.title || "").trim(),
    embedUrl: String(record.embedUrl || record.embed_url || "").trim(),
    provider: String(record.provider || "").trim(),
    transcriptUrl: String(record.transcriptUrl || record.transcript_url || "").trim(),
    captionUrl: String(record.captionUrl || record.caption_url || "").trim(),
    status: String(record.status || "").trim(),
    notes: String(record.notes || "").trim(),
  };

  if (
    !normalized.title &&
    !normalized.embedUrl &&
    !normalized.provider &&
    !normalized.transcriptUrl &&
    !normalized.captionUrl &&
    !normalized.status &&
    !normalized.notes
  ) {
    return null;
  }

  return normalized;
}

function mergeChapterVideoRecords(base, selected) {
  const fallback = base || null;
  const overlay = selected || null;
  if (!fallback && !overlay) return null;
  if (!fallback) return overlay;
  if (!overlay) return fallback;

  return {
    title: overlay.title || fallback.title,
    embedUrl: overlay.embedUrl || fallback.embedUrl,
    provider: overlay.provider || fallback.provider,
    transcriptUrl: overlay.transcriptUrl || fallback.transcriptUrl,
    captionUrl: overlay.captionUrl || fallback.captionUrl,
    status: overlay.status || fallback.status,
    notes: overlay.notes || fallback.notes,
  };
}

function normalizeLocale(value) {
  return String(value || "en").trim().toLowerCase() === "es" ? "es" : "en";
}

function parseCsvRecords(csvText) {
  const text = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const records = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (char === '"') {
      const nextChar = text[index + 1];
      if (inQuotes && nextChar === '"') {
        field += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if (char === "\n" && !inQuotes) {
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  if (field.length || row.length) {
    row.push(field);
    records.push(row);
  }

  return records;
}

function buildGlossaryLookup(glossaryRows) {
  const lookup = {
    en: new Map(),
    es: new Map(),
  };

  for (const row of glossaryRows) {
    const glossaryEntry = normalizeGlossaryEntry(row);
    addGlossaryLookupEntry(lookup.en, glossaryEntry.term_en, glossaryEntry);
    addGlossaryLookupEntry(lookup.es, glossaryEntry.term_es, glossaryEntry);
  }

  return lookup;
}

function loadGlossaryAliases(filePath, glossaryLookup) {
  if (!fs.existsSync(filePath)) return new Map();

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`Invalid glossary aliases JSON at ${relativeFromRoot(filePath)}: ${error.message}`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Invalid glossary aliases file at ${relativeFromRoot(filePath)}: expected a JSON object.`);
  }

  const aliases = parsed.aliases;
  if (!aliases || typeof aliases !== "object" || Array.isArray(aliases)) {
    throw new Error(`Invalid glossary aliases file at ${relativeFromRoot(filePath)}: expected an \"aliases\" object.`);
  }

  const aliasLookup = new Map();
  for (const [aliasKey, targetValue] of Object.entries(aliases)) {
    if (typeof targetValue !== "string") {
      throw new Error(`Invalid glossary alias target for \"${aliasKey}\": expected a string.`);
    }

    const normalizedAlias = normalizeLookup(String(aliasKey));
    const normalizedTarget = normalizeLookup(targetValue);

    if (!normalizedAlias) {
      throw new Error(`Invalid glossary alias key \"${aliasKey}\": normalized alias is empty.`);
    }
    if (!normalizedTarget) {
      throw new Error(`Invalid glossary alias target for \"${aliasKey}\": normalized target is empty.`);
    }
    if (!glossaryLookup.en.has(normalizedTarget)) {
      throw new Error(
        `Invalid glossary alias target \"${targetValue}\" for alias \"${aliasKey}\": term not found in official glossary.`
      );
    }

    aliasLookup.set(normalizedAlias, normalizedTarget);
  }

  return aliasLookup;
}

function normalizeGlossaryEntry(row) {
  const term_en = row.term_en || row["english term"];
  const definition_en = row.definition_en || row["english def"];
  const term_es = row.term_es || row["spanish term"];
  const definition_es = row.definition_es || row["spanish def"];
  const slug = row.slug || slugify(term_en);
  const audio_en_filename = row.audio_en_filename || `${slug}_en.mp3`;
  const audio_es_filename = row.audio_es_filename || `${slug}_es.mp3`;

  if (!term_en || !definition_en || !term_es || !definition_es || !slug || !audio_en_filename || !audio_es_filename) {
    throw new Error(`Glossary row is missing required fields for term: ${term_en || "[unknown]"}`);
  }

  return {
    term_en,
    definition_en,
    term_es,
    definition_es,
    slug,
    audio_en_filename,
    audio_es_filename,
  };
}

function resolveTerms(termsToLearn, glossaryLookup, glossaryAliases, locale) {
  const resolvedTerms = [];
  const missingByNormalized = new Map();
  const primaryLookup = locale === "es" ? glossaryLookup.es : glossaryLookup.en;
  const fallbackLookup = locale === "es" ? glossaryLookup.en : glossaryLookup.es;

  for (const term of termsToLearn) {
    const normalizedTerm = normalizeLookup(term);
    const aliasTarget = glossaryAliases.get(normalizedTerm);
    // Explicit aliases disambiguate Spanish labels shared by distinct English keys.
    const row = (aliasTarget ? glossaryLookup.en.get(aliasTarget) : null)
      || primaryLookup.get(normalizedTerm)
      || fallbackLookup.get(normalizedTerm);
    if (!row) {
      if (!missingByNormalized.has(normalizedTerm)) {
        missingByNormalized.set(normalizedTerm, term);
      }
      continue;
    }

    const enFile = row.audio_en_filename;
    const esFile = row.audio_es_filename;
    const enSource = path.join(AUDIO_DIR, enFile);
    const esSource = path.join(AUDIO_DIR, esFile);

    resolvedTerms.push({
      word: row.term_en,
      def: row.definition_en,
      word_es: row.term_es,
      def_es: row.definition_es,
      slug: row.slug,
      audio: {
        en: {
          path: `audio/${enFile}`,
          sourcePath: relativeFromRoot(enSource),
          exists: fs.existsSync(enSource),
        },
        es: {
          path: `audio/${esFile}`,
          sourcePath: relativeFromRoot(esSource),
          exists: fs.existsSync(esSource),
        },
      },
    });
  }

  if (missingByNormalized.size > 0) {
    const missingTerms = [...missingByNormalized.values()]
      .map((term) => String(term).trim())
      .filter(Boolean);
    throw new Error(`Missing glossary row(s):\n- ${missingTerms.join("\n- ")}`);
  }

  return resolvedTerms;
}

function resolveInlineGlossaryTerms(markdownBody, glossaryLookup, glossaryAliases, locale) {
  const primaryLookup = locale === "es" ? glossaryLookup.es : glossaryLookup.en;
  const fallbackLookup = locale === "es" ? glossaryLookup.en : glossaryLookup.es;
  const surfaces = new Map();

  for (const match of markdownBody.matchAll(/\*\*([^*]+)\*\*/g)) {
    const surface = match[1];
    const key = normalizeLookup(surface);
    if (!key || surfaces.has(key)) continue;

    const aliasTarget = glossaryAliases.get(key);
    const row = (aliasTarget ? glossaryLookup.en.get(aliasTarget) : null)
      || primaryLookup.get(key)
      || fallbackLookup.get(key);
    if (row) surfaces.set(key, surface);
  }

  const matchedSurfaces = [...surfaces.values()];
  return resolveTerms(matchedSurfaces, glossaryLookup, glossaryAliases, locale)
    .map((term, index) => ({ ...term, surface: matchedSurfaces[index] }));
}

function addGlossaryLookupEntry(map, term, entry) {
  const key = normalizeLookup(term);
  if (!key) return;

  const existing = map.get(key);
  if (existing) {
    if (existing.slug !== entry.slug) {
      return;
    }
    return;
  }

  map.set(key, entry);
}

function deriveShortTitle(documentTitle, fallbackTitle) {
  const title = String(documentTitle || "").trim();
  if (!title) return String(fallbackTitle || "").trim();

  const parts = title.split(":");
  if (parts.length > 1) {
    const shortTitle = parts.slice(1).join(":").trim();
    if (shortTitle) return shortTitle;
  }

  return title;
}


function findSheetRid(workbookXml, sheetName) {
  const regex = /<sheet\b[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"[^>]*\/>/g;
  let match;
  while ((match = regex.exec(workbookXml))) {
    if (match[1] === sheetName) return match[2];
  }
  throw new Error(`Sheet not found: ${sheetName}`);
}

function findRelationshipTarget(relsXml, relationshipId) {
  const regex = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/>/g;
  let match;
  while ((match = regex.exec(relsXml))) {
    if (match[1] === relationshipId) return match[2];
  }
  throw new Error(`Relationship target not found: ${relationshipId}`);
}

function parseSharedStrings(xml) {
  const entries = [];
  const regex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match;

  while ((match = regex.exec(xml))) {
    const textRuns = [...match[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)];
    entries.push(
      decodeXml(textRuns.map((run) => run[1]).join(""))
    );
  }

  return entries;
}

function parseSheetRows(sheetXml, sharedStrings) {
  const rows = [];
  const rowMatches = [...sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)];
  if (!rowMatches.length) return rows;

  const grid = rowMatches.map((rowMatch) => {
    const row = {};
    const cellMatches = [...rowMatch[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)];

    for (const [, attrs, cellXml] of cellMatches) {
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/);
      if (!refMatch) continue;

      const colIndex = lettersToIndex(refMatch[1]);
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const type = typeMatch?.[1] || "";
      const value = extractCellValue(cellXml, type, sharedStrings);
      row[colIndex] = value;
    }

    return row;
  });

  const headerRow = grid[0];
  const headers = Object.keys(headerRow)
    .map(Number)
    .sort((a, b) => a - b)
    .map((index) => headerRow[index]?.trim().toLowerCase());

  for (const row of grid.slice(1)) {
    const record = {};
    let hasValue = false;

    headers.forEach((header, index) => {
      const value = (row[index] || "").trim();
      record[header] = value;
      if (value) hasValue = true;
    });

    if (hasValue) rows.push(record);
  }

  return rows;
}

function extractCellValue(cellXml, type, sharedStrings) {
  if (type === "inlineStr") {
    const match = cellXml.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
    return decodeXml(match?.[1] || "");
  }

  const valueMatch = cellXml.match(/<v>([\s\S]*?)<\/v>/);
  const rawValue = valueMatch?.[1] || "";

  if (type === "s") {
    return sharedStrings[Number(rawValue)] || "";
  }

  return decodeXml(rawValue);
}

function decodeXml(value) {
  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeLookup(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[‐‑‒–—―]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ");
}

function normalizeChapterNumber(value) {
  const text = String(value || "").trim();
  if (!text) return "";

  const match = text.match(/\d+/);
  if (!match) return "";

  return String(Number(match[0]));
}

function lettersToIndex(letters) {
  let index = 0;
  for (const char of letters) {
    index = (index * 26) + (char.charCodeAt(0) - 64);
  }
  return index - 1;
}

function readHeading(state, level) {
  const line = consumeLine(state);
  const expected = `${"#".repeat(level)} `;
  if (!line.startsWith(expected)) {
    throw new Error(`Expected heading level ${level}, received: ${line}`);
  }
  return line.slice(expected.length).trim();
}

function lookAheadIsBulletList(state) {
  return /^\s*- /.test(state.lines[state.index + 1] || "");
}

function parseListMarker(line) {
  const match = String(line || "").match(/^(\s*)(-|\d+\.|[a-zA-Z]\.)\s+(.+)$/);
  if (!match) return null;

  const marker = match[2];
  const ordered = marker !== "-";
  const listStyle = marker === "-" ? "bullet" : /^\d+\.$/.test(marker) ? "number" : "alpha";
  const indent = match[1].length;

  if (listStyle === "alpha" && indent === 0) return null;

  return {
    indent,
    ordered,
    listStyle,
    text: match[3],
  };
}

function isChapterLessonListLine(line, locale = "en") {
  if (locale === "es") {
    return /^\*\*LECCI[ÓO]N\s+\d+(?:\.\d+)*\*\*\s+/.test(line);
  }
  return /^\*\*LESSON\s+\d+(?:\.\d+)*\*\*\s+/.test(line);
}

function isTestYourKnowledgeHeading(value, locale = "en") {
  const normalized = normalizeHeadingText(value);
  if (locale === "es") {
    return normalized === "evalua tus conocimientos";
  }
  return normalized === "test your knowledge";
}

function normalizeHeadingText(value) {
  return String(value || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function trimEdgeBlankLines(lines) {
  const copy = [...lines];
  while (copy.length && !copy[0].trim()) copy.shift();
  while (copy.length && !copy[copy.length - 1].trim()) copy.pop();
  return copy;
}

function skipBlankLines(state) {
  while (state.index < state.lines.length && !state.lines[state.index].trim()) {
    state.index += 1;
  }
}

function peekLine(state) {
  return state.lines[state.index] || "";
}

function consumeLine(state) {
  const line = state.lines[state.index] || "";
  state.index += 1;
  return line;
}

function relativeFromRoot(filePath) {
  return path.relative(ROOT, filePath).replace(/\\/g, "/") || ".";
}

function normalizeRepoPath(filePath) {
  return String(filePath || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "");
}

main();
