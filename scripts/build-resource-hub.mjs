import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TOC_PATH = path.join(ROOT, "content", "es", "toc.json");
const CHAPTER_VIDEOS_JSON_PATH = path.join(ROOT, "content", "data", "chapter_videos.json");
const CSS_SOURCE_PATH = path.join(ROOT, "site", "resource-hub.css");
const JS_SOURCE_PATH = path.join(ROOT, "site", "resource-hub.js");
const DIST_DIR = path.join(ROOT, "dist");
const ASSET_DIR = path.join(DIST_DIR, "assets");
const FONT_DIR = path.join(ASSET_DIR, "fonts");
const AUDIO_DIR = path.join(ASSET_DIR, "audio");

const FONT_SOURCES = [
  {
    source: path.join(ROOT, "prototype", "assets", "fonts", "dm_sans", "DMSans-VariableFont_opsz,wght.ttf"),
    target: path.join(FONT_DIR, "DMSans-VariableFont_opsz,wght.ttf"),
  },
  {
    source: path.join(ROOT, "prototype", "assets", "fonts", "source_serif_4", "SourceSerif4-VariableFont_opsz,wght.ttf"),
    target: path.join(FONT_DIR, "SourceSerif4-VariableFont_opsz,wght.ttf"),
  },
];

main();

function main() {
  const toc = readJson(TOC_PATH);
  const chapterVideos = readChapterVideos();
  const model = buildModel(toc, chapterVideos);

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(FONT_DIR, { recursive: true });
  fs.mkdirSync(AUDIO_DIR, { recursive: true });

  copyFonts();
  copyUsedAudio(model);
  copyFile(CSS_SOURCE_PATH, path.join(DIST_DIR, "resource-hub.css"));
  copyFile(JS_SOURCE_PATH, path.join(DIST_DIR, "resource-hub.js"));

  fs.writeFileSync(path.join(DIST_DIR, "resource-hub-data.json"), `${JSON.stringify(model, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderInicioPage(model), "utf8");

  for (const chapter of model.chapters) {
    const chapterFile = path.join(DIST_DIR, `${chapter.id}.html`);
    fs.writeFileSync(chapterFile, renderChapterPage(model, chapter), "utf8");
  }

  console.log(`Resource hub written to ${relativeFromRoot(DIST_DIR)}`);
  console.log(`- ${relativeFromRoot(path.join(DIST_DIR, "index.html"))}`);
  console.log(`- ${relativeFromRoot(path.join(DIST_DIR, "resource-hub.css"))}`);
  console.log(`- ${relativeFromRoot(path.join(DIST_DIR, "resource-hub.js"))}`);
  console.log(`- ${relativeFromRoot(path.join(DIST_DIR, "resource-hub-data.json"))}`);
}

function buildModel(toc, chapterVideos) {
  const units = Array.isArray(toc?.units) ? toc.units : [];
  const chapterModels = [];
  const audioSources = new Map();
  let lessonCount = 0;
  let chapterReviewCount = 0;
  let introVideoCount = 0;

  for (const unit of units) {
    for (const chapter of Array.isArray(unit?.chapters) ? unit.chapters : []) {
      const chapterModel = buildChapterModel(unit, chapter, chapterVideos);
      chapterModels.push(chapterModel);
      lessonCount += chapterModel.lessons.length;
      chapterReviewCount += chapterModel.review.questions.length > 0 ? 1 : 0;
      introVideoCount += chapterModel.intro.video.embedUrl ? 1 : 0;

      for (const lesson of chapterModel.lessons) {
        for (const term of lesson.terms) {
          if (term.audio?.en?.exists && term.audio.en.sourcePath) audioSources.set(term.audio.en.sourcePath, term.audio.en.sourcePath);
          if (term.audio?.es?.exists && term.audio.es.sourcePath) audioSources.set(term.audio.es.sourcePath, term.audio.es.sourcePath);
        }
      }
    }
  }

  return {
    siteTitle: "Vive bien: Fundamentos de la salud en la escuela preparatoria 2E — Recurso web en español",
    generatedAt: new Date().toISOString(),
    counts: {
      chapters: chapterModels.length,
      lessons: lessonCount,
      chapterIntroVideos: introVideoCount,
      chapterReviews: chapterReviewCount,
    },
    chapters: chapterModels,
    units: units.map((unit) => ({
      id: normalizeText(unit?.id),
      number: normalizeText(unit?.number),
      roman: normalizeText(unit?.roman),
      title: normalizeText(unit?.title),
      chapters: chapterModels.filter((chapter) => chapter.unit.id === normalizeText(unit?.id)),
    })),
    audioSources: Array.from(audioSources.values()).sort(),
  };
}

function buildChapterModel(unit, chapter, chapterVideos) {
  const chapterId = normalizeText(chapter?.id);
  const chapterNumber = normalizeText(chapter?.number);
  const lessonEntries = Array.isArray(chapter?.lessons) ? chapter.lessons : [];
  const introData = readMaybeJson(path.join(ROOT, "build", "data", "es", `${chapterId}-introduction.data.json`));
  const reviewData = readMaybeJson(path.join(ROOT, "build", "data", "es", `${chapterId}-review.data.json`));
  const introLocale = "es";
  const introVideo = buildChapterVideo(chapterNumber, chapterVideos, introData?.video, introLocale);

  const lessons = lessonEntries
    .map((lesson) => buildLessonModel(lesson))
    .filter(Boolean);

  return {
    id: chapterId,
    number: chapterNumber,
    title: normalizeText(chapter?.title),
    unit: {
      id: normalizeText(unit?.id),
      number: normalizeText(unit?.number),
      roman: normalizeText(unit?.roman),
      title: normalizeText(unit?.title),
    },
    intro: {
      id: normalizeText(chapter?.intro?.id || `${chapterId}-introduction`),
      title: normalizeText(introData?.title || chapter?.intro?.title || chapter?.title),
      sourcePdf: normalizeText(chapter?.intro?.sourcePdf),
      video: introVideo,
    },
    lessons,
    review: buildChapterReview(reviewData, chapter),
  };
}

function buildLessonModel(lesson) {
  const lessonId = normalizeText(lesson?.id);
  if (!lessonId) return null;

  const lessonData = readMaybeJson(path.join(ROOT, "build", "data", "es", `${lessonId}.data.json`));
  if (!lessonData || lessonData.locale !== "es") throw new Error(`Missing Spanish lesson data: ${lessonId}`);

  const terms = Array.isArray(lessonData?.overview?.resolvedTerms)
    ? lessonData.overview.resolvedTerms.map(normalizeTerm).filter(Boolean)
    : [];

  return {
    id: lessonId,
    number: normalizeText(lesson?.number),
    title: normalizeText(lesson?.title || lessonData?.title),
    sourcePdf: normalizeText(lesson?.sourcePdf),
    terms,
    review: buildLessonReview(lessonData?.review),
  };
}

function normalizeTerm(term) {
  if (!term) return null;
  const audio = term.audio || {};
  return {
    word: normalizeText(term.word),
    def: normalizeText(term.def),
    word_es: normalizeText(term.word_es),
    def_es: normalizeText(term.def_es),
    audio: {
      en: {
        path: normalizeText(audio.en?.path),
        sourcePath: normalizeText(audio.en?.sourcePath),
        exists: Boolean(audio.en?.exists),
      },
      es: {
        path: normalizeText(audio.es?.path),
        sourcePath: normalizeText(audio.es?.sourcePath),
        exists: Boolean(audio.es?.exists),
      },
    },
  };
}

function buildLessonReview(reviewData) {
  const prompts = Array.isArray(reviewData?.reviewingConcepts) ? reviewData.reviewingConcepts : [];
  const answers = Array.isArray(reviewData?.reviewingConceptAnswers) ? reviewData.reviewingConceptAnswers : [];

  return {
    title: normalizeText(reviewData?.title),
    prompts: prompts.map((prompt, index) => ({
      prompt: normalizeText(prompt),
      answers: Array.isArray(answers[index]?.answers) ? answers[index].answers.map(normalizeText).filter(Boolean) : [],
      accepts: answers[index]?.accepts || [],
    })),
    thinkingCritically: normalizeText(reviewData?.thinkingCritically),
    takeItInicio: normalizeText(reviewData?.takeItInicio),
  };
}

function buildChapterReview(reviewData, chapter) {
  if (!reviewData) {
    return {
      title: `${normalizeText(chapter?.title)} — Revisión del capítulo`,
      instructions: "",
      questions: [],
    };
  }

  const reviewBlocks = Array.isArray(reviewData.sections)
    ? reviewData.sections.flatMap((section) => (Array.isArray(section?.blocks) ? section.blocks : []))
    : [];
  const reviewBlock = reviewBlocks.find((block) => block?.type === "multiple-choice-review") || null;
  const questions = Array.isArray(reviewBlock?.questions)
    ? reviewBlock.questions.map((question) => ({
        number: question?.number,
        prompt: normalizeText(question?.prompt),
        choices: Array.isArray(question?.choices)
          ? question.choices.map((choice) => ({
              key: normalizeText(choice?.key),
              text: normalizeText(choice?.text),
            }))
          : [],
        correctAnswer: normalizeText(question?.correctAnswer).toLowerCase(),
      }))
    : [];

  return {
    title: normalizeText(reviewData?.title || `${normalizeText(chapter?.title)} — Revisión del capítulo`),
    instructions: normalizeText(reviewBlock?.instructions || reviewData?.instructions),
    questions,
  };
}

function buildChapterVideo(chapterNumber, chapterVideos, fallbackVideo, locale = "en") {
  const chapterVideo = chapterVideos.get(normalizeText(chapterNumber)) || null;
  const selected = normalizeVideoRecord(chapterVideo?.es);
  if (!selected?.embedUrl) throw new Error(`Missing Spanish chapter video: ${chapterNumber}`);
  return {
    title: normalizeText(selected.title),
    embedUrl: normalizeText(selected.embedUrl),
    provider: normalizeText(selected.provider),
    transcriptUrl: normalizeText(selected.transcriptUrl),
    captionUrl: normalizeText(selected.captionUrl),
    status: normalizeText(selected.status),
    notes: normalizeText(selected.notes),
  };
}

function renderInicioPage(model) {
  return renderPageShell({
    pageTitle: model.siteTitle,
    bodyClass: "page page--home",
    navActiveId: null,
    sidebar: renderSidebar(model, null),
    main: `
      <section class="hero" aria-labelledby="hero-title">
        <p class="hero__eyebrow">Vive bien: Fundamentos de la salud en la escuela preparatoria 2E — Recurso web en español</p>
        <h2 id="hero-title">Recursos de estudio por capítulo en un solo lugar accesible.</h2>
        <p>Elige un capítulo para ver el video introductorio, el vocabulario de las lecciones y las actividades de repaso de las lecciones y del capítulo.</p>
      </section>

      <section class="resource-collections" id="what-is-inside" aria-labelledby="what-is-inside-title">
        <h3 id="what-is-inside-title" class="sr-only">Contenido</h3>
        <article class="resource-collection">
          <p class="resource-collection__eyebrow">Videos introductorios de capítulo</p>
          <h3>${model.counts.chapterIntroVideos} videos</h3>
          <p>Cada página de capítulo incluye su video introductorio, listo para reproducir.</p>
        </article>
        <article class="resource-collection">
          <p class="resource-collection__eyebrow">Vocabulario de las lecciones</p>
          <h3>${model.counts.lessons} conjuntos de vocabulario</h3>
          <p>Las tarjetas de vocabulario muestran definiciones y permiten cambiar de idioma y reproducir el audio.</p>
        </article>
        <article class="resource-collection">
          <p class="resource-collection__eyebrow">Revisiones de la lección</p>
          <h3>${model.counts.lessons} revisiones de lección</h3>
          <p>Completa los espacios en blanco y comprueba tus respuestas, muéstralas o vuelve a empezar.</p>
        </article>
        <article class="resource-collection">
          <p class="resource-collection__eyebrow">Revisiones de capítulo</p>
          <h3>${model.counts.chapterReviews} revisiones de capítulo</h3>
          <p>Las preguntas de opción múltiple del repaso del capítulo incluyen comentarios y un puntaje.</p>
        </article>
      </section>

      <section class="chapter-chooser" id="chapter-list" aria-labelledby="chapter-list-title">
        <div class="section-heading">
          <p class="section-heading__eyebrow">Selecciona un capítulo</p>
          <h3 id="chapter-list-title" class="sr-only">Abrir la página de un capítulo</h3>
        </div>
        <div class="chapter-cards">
          ${model.chapters.map((chapter) => renderChapterCard(chapter)).join("")}
        </div>
      </section>
    `,
  });
}

function renderChapterCard(chapter) {
  const lessonCount = chapter.lessons.length;
  const href = `${chapter.id}.html`;
  return `
    <article class="chapter-card">
      <p class="chapter-card__eyebrow">${escapeHtml(chapter.unit.roman ? `Unidad ${chapter.unit.roman}` : `Unidad ${chapter.unit.number}`)} · Capítulo ${escapeHtml(chapter.number)}</p>
      <h4>${escapeHtml(chapter.title)}</h4>
      <p>${lessonCount} lecciones</p>
      <a class="chapter-card__link" href="${escapeHtml(href)}">Ver capítulo</a>
    </article>`;
}

function renderChapterPage(model, chapter) {
  const chapterNav = renderSidebar(model, chapter.id);
  const lessonSections = chapter.lessons.map((lesson) => renderLessonSection(lesson)).join("");

  return renderPageShell({
    pageTitle: `${chapter.title} · ${model.siteTitle}`,
    bodyClass: "page page--chapter",
    navActiveId: chapter.id,
    sidebar: chapterNav,
    main: `
      <section class="hero hero--chapter" aria-labelledby="chapter-title">
        <p class="hero__eyebrow">${escapeHtml(chapter.unit.roman ? `Unidad ${chapter.unit.roman}` : `Unidad ${chapter.unit.number}`)} · Capítulo ${escapeHtml(chapter.number)}</p>
        <h2 id="chapter-title">${escapeHtml(chapter.title)}</h2>
        <p>Esta página reúne el video introductorio, las tarjetas de vocabulario y los repasos de las lecciones y del capítulo.</p>
      </section>

      <section class="resource-card resource-card--video" id="chapter-intro" aria-labelledby="chapter-intro-title">
        <div class="resource-card__header">
          <p class="resource-card__eyebrow">Video introductorio del capítulo</p>
          <h3 id="chapter-intro-title">${escapeHtml(chapter.intro.title || chapter.title)}</h3>
        </div>
        ${renderVideoBlock(chapter.intro.video)}
      </section>

      <section class="chapter-lessons" id="lessons" aria-label="Recursos de las lecciones">
        ${lessonSections}
      </section>

      <section class="resource-card resource-card--review" id="chapter-review" aria-labelledby="chapter-review-title">
        <div class="resource-card__header">
          <p class="resource-card__eyebrow">Revisión del capítulo</p>
          <h3 id="chapter-review-title">${escapeHtml(chapter.review.title || `${chapter.title} — Revisión del capítulo`)}</h3>
        </div>
        ${renderChapterReview(chapter.review)}
      </section>
    `,
  });
}

function renderLessonSection(lesson) {
  const termCards = lesson.terms.length
    ? lesson.terms
        .map((term, index) => renderVocabCard(term, `${lesson.id}-term-${index}`))
        .join("")
    : `<p class="empty-state">No se encontraron términos para esta lección.</p>`;

  const review = renderLessonQuiz(lesson.id, lesson.review);

  return `
    <details class="lesson-block" open id="${escapeHtml(lesson.id)}" aria-labelledby="${escapeHtml(`${lesson.id}-title`)}">
      <summary class="lesson-block__summary">
        <span class="lesson-block__eyebrow">Lección ${escapeHtml(lesson.number)}</span>
        <span class="lesson-block__title" role="heading" aria-level="3" id="${escapeHtml(`${lesson.id}-title`)}">${escapeHtml(lesson.title)}</span>
        <span class="lesson-block__count">${lesson.terms.length} términos de vocabulario</span>
      </summary>
      <div class="lesson-block__body">
        <section class="resource-card resource-card--lesson" aria-labelledby="${escapeHtml(`${lesson.id}-terms-title`)}">
          <div class="resource-card__header">
            <p class="resource-card__eyebrow">Términos a aprender</p>
            <h4 id="${escapeHtml(`${lesson.id}-terms-title`)}">Términos a aprender</h4>
            <p>Toca una tarjeta para abrirla</p>
          </div>
          <div class="vocab-grid">
            ${termCards}
          </div>
        </section>

        <section class="resource-card resource-card--quiz" aria-labelledby="${escapeHtml(`${lesson.id}-review-title`)}">
          <div class="resource-card__header">
            <p class="resource-card__eyebrow">Revisión de conceptos y vocabulario</p>
            <h4 id="${escapeHtml(`${lesson.id}-review-title`)}">${renderInline(lesson.review.title)}</h4>
          </div>
          ${review}
        </section>
      </div>
    </details>`;
}

function renderVocabCard(term, id) {
  return `
    <button
      type="button"
      class="vocab-card"
      data-vocab-term
      data-lesson-id="${escapeHtml(id.split("-term-")[0])}"
      data-word="${escapeHtml(term.word)}"
      data-word-es="${escapeHtml(term.word_es)}"
      data-def="${escapeHtml(term.def)}"
      data-def-es="${escapeHtml(term.def_es)}"
      data-audio-en="${escapeHtml(term.audio.en.exists ? (term.audio.en.sourcePath || term.audio.en.path || "") : "")}"
      data-audio-es="${escapeHtml(term.audio.es.exists ? (term.audio.es.sourcePath || term.audio.es.path || "") : "")}"
      data-audio-en-exists="${term.audio.en.exists ? "true" : "false"}"
      data-audio-es-exists="${term.audio.es.exists ? "true" : "false"}"
      aria-label="Abrir tarjeta de vocabulario: ${escapeHtml(term.word_es)}" aria-haspopup="dialog"
      id="${escapeHtml(id)}"
    >
      <span class="vocab-card__eyebrow">Término · toca para abrir</span>
      <span class="vocab-card__word" lang="es">${escapeHtml(term.word_es)}</span>
    </button>`;
}

function renderLessonQuiz(lessonId, review) {
  if (!review?.prompts?.length) {
    return `<p class="empty-state">No se encontraron preguntas de repaso para esta lección.</p>`;
  }

  return `
    <p class="chapter-review__instructions">Completa cada espacio en blanco y luego presiona <em>Comprobar respuestas</em>.</p>
    <ol class="fib-list" data-fib-quiz>
      ${review.prompts
        .map((item, index) => renderFibQuestion(lessonId, item, index))
        .join("")}
    </ol>
    <div class="quiz-actions">
      <button type="button" class="btn btn--primary" data-quiz-action="check">Comprobar respuestas</button>
      <button type="button" class="btn" data-quiz-action="reveal">Mostrar todo</button>
      <button type="button" class="btn btn--ghost" data-quiz-action="reset">Restablecer</button>
      <span class="quiz-status" role="status" aria-live="polite"></span>
    </div>`;
}

function renderFibQuestion(lessonId, item, index) {
  const promptParts = splitBlankPrompt(item.prompt);
  const blankAnswers = Array.isArray(item.answers) ? item.answers : [];
  const blanks = promptParts.length - 1;

  return `
    <li class="fib-question" data-question-index="${index}" data-answers="${escapeHtml(JSON.stringify(blankAnswers))}" data-accepts="${escapeHtml(JSON.stringify(item.accepts || []))}">
      <p class="fib-question__prompt">
        <span class="fib-question__number">${String(index + 1).padStart(2, "0")}</span>
        ${promptParts
          .map((part, partIndex) => {
            // Leave room for long Spanish answers and the field's padding.
            const answer = blankAnswers[partIndex];
            const answerText = Array.isArray(answer) ? answer[0] : answer;
            const fieldSize = Math.max(20, Array.from(String(answerText || "")).length + 6);
            const nextBlank = partIndex < blanks
              ? `<input type="text" class="fib-input" size="${fieldSize}" data-blank-index="${partIndex}" aria-label="Espacio ${partIndex + 1} de la pregunta ${index + 1}" />`
              : "";
            return `${renderInline(part)}${nextBlank}`;
          })
          .join("")}
      </p>
      <p class="fib-question__feedback" aria-live="polite"></p>
    </li>`;
}

function renderChapterReview(review) {
  if (!review?.questions?.length) {
    return `<p class="empty-state">No se encontraron preguntas de repaso para este capítulo.</p>`;
  }

  return `
    <p class="chapter-review__instructions">${renderInline(review.instructions || "Selecciona la mejor respuesta para cada pregunta.")}</p>
    <ol class="mcq-list" data-mcq-quiz>
      ${review.questions.map((question) => renderMcqQuestion(question)).join("")}
    </ol>
    <div class="quiz-actions">
      <button type="button" class="btn btn--primary" data-quiz-action="check">Comprobar respuestas</button>
      <button type="button" class="btn" data-quiz-action="reveal">Mostrar todo</button>
      <button type="button" class="btn btn--ghost" data-quiz-action="reset">Restablecer</button>
      <span class="quiz-status" role="status" aria-live="polite"></span>
    </div>`;
}

function renderMcqQuestion(question) {
  const promptHtml = renderPromptWithBlanks(question.prompt);
  return `
    <li class="mcq-question" data-question-number="${escapeHtml(question.number)}" data-correct-answer="${escapeHtml(question.correctAnswer)}">
      <fieldset>
        <legend class="mcq-question__prompt">
          <span class="mcq-question__number">${String(question.number).padStart(2, "0")}</span>
          ${promptHtml}
        </legend>
        <div class="mcq-question__choices" role="radiogroup" aria-label="Pregunta ${escapeHtml(question.number)}">
          ${question.choices
            .map(
              (choice) => `
                <label class="mcq-choice">
                  <input type="radio" name="mcq-${escapeHtml(question.number)}" value="${escapeHtml(choice.key)}" />
                  <span class="mcq-choice__key">${escapeHtml(choice.key)}.</span>
                  <span class="mcq-choice__text">${renderInline(choice.text)}</span>
                </label>`
            )
            .join("")}
        </div>
        <p class="mcq-question__feedback" aria-live="polite"></p>
      </fieldset>
    </li>`;
}

function renderSidebar(model, activeChapterId) {
  const chapterLinks = model.chapters
    .map((chapter) => {
      const isActive = chapter.id === activeChapterId;
      return `
        <li class="nav-chapter">
          <a href="${escapeHtml(activeChapterId === chapter.id ? `${chapter.id}.html` : `${chapter.id}.html`)}" ${isActive ? 'aria-current="page"' : ""}>
            Capítulo ${escapeHtml(chapter.number)} ${escapeHtml(chapter.title)}
          </a>
        </li>`;
    })
    .join("");

  return `
    <div class="hub-brand">
      <h1>${escapeHtml(model.siteTitle)}</h1>
    </div>
    <section class="hub-stats" aria-label="Cantidad de recursos">
      <div class="hub-stat"><strong>${model.counts.chapters}</strong><span>capítulos</span></div>
      <div class="hub-stat"><strong>${model.counts.lessons}</strong><span>lecciones</span></div>
    </section>
    <nav aria-label="Navegación por capítulos">
      <ol class="nav-units">
        <li class="nav-unit">
          <div class="nav-unit__label">Inicio</div>
          <ol class="nav-chapters">
            <li class="nav-chapter"><a href="index.html"${activeChapterId === null ? ' aria-current="page"' : ""}>Descripción general</a></li>
          </ol>
        </li>
        ${model.units
          .map((unit) => `
            <li class="nav-unit">
              <div class="nav-unit__label">${escapeHtml(unit.roman ? `Unidad ${unit.roman}` : `Unidad ${unit.number}`)}${unit.title ? ` <span aria-hidden="true">·</span> ${escapeHtml(unit.title)}` : ""}</div>
              <ol class="nav-chapters">
                ${unit.chapters
                  .map(
                    (chapter) => `
                      <li class="nav-chapter">
                        <a href="${escapeHtml(`${chapter.id}.html`)}"${chapter.id === activeChapterId ? ' aria-current="page"' : ""}>Capítulo ${escapeHtml(chapter.number)} ${escapeHtml(chapter.title)}</a>
                      </li>`
                  )
                  .join("")}
              </ol>
            </li>`)
          .join("")}
      </ol>
    </nav>`;
}

function renderPageShell({ pageTitle, bodyClass, sidebar, main }) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light only" />
  <title>${escapeHtml(pageTitle)}</title>
  <link rel="stylesheet" href="./resource-hub.css" />
  <script defer src="./resource-hub.js"></script>
</head>
<body class="${escapeHtml(bodyClass)}">
  <a class="skip-link" href="#main-content">Saltar al contenido principal</a>
  <div class="hub-shell">
    <aside class="hub-nav" aria-label="Navegación del sitio">
      ${sidebar}
    </aside>
    <main id="main-content" class="hub-main">
      ${main}
    </main>
  </div>
</body>
</html>`;
}

function renderVideoBlock(video) {
  if (!video?.embedUrl) {
    return `<p class="empty-state">No hay un video introductorio disponible para este capítulo.</p>`;
  }

  const links = [];
  if (video.transcriptUrl) links.push(`<a href="${escapeHtml(video.transcriptUrl)}">Transcripción</a>`);
  if (video.captionUrl) links.push(`<a href="${escapeHtml(video.captionUrl)}">Subtítulos</a>`);

  return `
    <div class="video-card">
      <div class="video-card__frame">
        <iframe
          src="${escapeHtml(video.embedUrl)}"
          title="${escapeHtml(video.title || "Video introductorio del capítulo")}"
          allow="autoplay; fullscreen; picture-in-picture"
          loading="lazy"
          referrerpolicy="no-referrer"
          allowfullscreen
        ></iframe>
      </div>
      <div class="video-card__meta">
        <p>${escapeHtml(video.title || "")}</p>
        ${links.length ? `<p class="video-card__links">${links.join(" <span aria-hidden=\"true\">·</span> ")}</p>` : ""}
      </div>
    </div>`;
}

function splitBlankPrompt(prompt) {
  const source = String(prompt || "").replace(/\\_/g, "_");
  return source.split(/_{3,}/g);
}

function renderPromptWithBlanks(prompt) {
  const parts = splitBlankPrompt(prompt);
  const blankCount = Math.max(0, parts.length - 1);

  return parts
    .map((part, index) => {
      const blank = index < blankCount
        ? '<span class="mcq-blank" aria-hidden="true"></span>'
        : "";
      return `${renderInline(part)}${blank}`;
    })
    .join("");
}

function copyFonts() {
  for (const font of FONT_SOURCES) {
    if (!fs.existsSync(font.source)) continue;
    fs.copyFileSync(font.source, font.target);
  }
}

function copyUsedAudio(model) {
  for (const sourcePath of model.audioSources) {
    const resolvedSource = path.join(ROOT, sourcePath);
    if (!fs.existsSync(resolvedSource)) continue;
    const target = path.join(DIST_DIR, sourcePath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(resolvedSource, target);
  }
}

function copyFile(source, destination) {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function readChapterVideos() { return readChapterVideoJson(); }

function readChapterVideoJson() {
  if (!fs.existsSync(CHAPTER_VIDEOS_JSON_PATH)) return new Map();

  try {
    const parsed = readJson(CHAPTER_VIDEOS_JSON_PATH);
    const entries = new Map();
    const catalogEntries = Array.isArray(parsed?.chapters)
      ? parsed.chapters
      : Array.isArray(parsed)
        ? parsed
        : Object.entries(parsed || {}).map(([chapter, value]) => ({ chapter, ...value }));

    for (const entry of catalogEntries) {
      const chapterNumber = normalizeText(entry?.chapter);
      if (!chapterNumber) continue;
      const en = normalizeVideoRecord(entry?.en || entry?.english || entry?.default);
      const es = normalizeVideoRecord(entry?.es || entry?.spanish);
      if (!en && !es) continue;
      entries.set(chapterNumber, { en, es });
    }

    return entries;
  } catch (error) {
    throw new Error(
      `Invalid chapter video catalog: ${relativeFromRoot(CHAPTER_VIDEOS_JSON_PATH)} (${error.message})`
    );
  }
}

function normalizeVideoRecord(record) {
  if (!record || typeof record !== "object") return null;
  const normalized = {
    title: normalizeText(record.title),
    embedUrl: normalizeText(record.embedUrl || record.embed_url),
    provider: normalizeText(record.provider),
    transcriptUrl: normalizeText(record.transcriptUrl || record.transcript_url),
    captionUrl: normalizeText(record.captionUrl || record.caption_url),
    status: normalizeText(record.status),
    notes: normalizeText(record.notes),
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

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readMaybeJson(filePath) {
  return fs.existsSync(filePath) ? readJson(filePath) : null;
}

function normalizeText(value) {
  return String(value ?? "");
}

function renderInline(value) {
  return escapeHtml(String(value ?? "").replace(/\\_/g, "_"))
    .replace(/\[([^\]]+)\]\(glossary:[a-z0-9_]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/(?<!_)_([^_]+)_(?!_)/g, "<em>$1</em>");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function relativeFromRoot(targetPath) {
  return path.relative(ROOT, targetPath).replace(/\\/g, "/");
}
