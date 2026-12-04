/* global React, VocabGrid, VocabModal, FillInTheBlanks, GlossTerm, VOCAB */
const { useState } = React;

const LESSON = window.__LESSON_DATA__ || {};
const LESSON_LOCALE = String(LESSON.locale || "en").toLowerCase();
const LESSON_SHORT_TITLE = LESSON.shortTitle || LESSON.title || "";
const LESSON_UI_TEXT = {
  overview: { en: "Lesson Overview", es: "Resumen de la lección" },
  inThisLesson: { en: "In this lesson", es: "En esta lección" },
  lesson: { en: "Lesson", es: "Lección" },
  lessonReview: { en: "Lesson Review", es: "Revisión de la lección" },
  lessonSummary: { en: "Lesson Summary", es: "Resumen de la lección" },
  reviewingConcepts: { en: "Reviewing Concepts and Vocabulary", es: "Revisión de conceptos y vocabulario" },
  fillInTheBlanksInstruction: { en: "Fill in each blank, then press", es: "Completa cada espacio en blanco y luego presiona" },
  thinkingCritically: { en: "Thinking Critically", es: "Pensamiento crítico" },
  takeItHome: { en: "Take It Home", es: "En casa" },
  bigPicture: { en: "The Big Picture", es: "Concepto general" },
  skillBuildingChallenge: { en: "Skill-Building Challenge", es: "Estímulo para el desarrollo de la habilidad" },
  skillBuildingWorksheet: { en: "Download this lesson’s Skill-Building Challenge worksheet.", es: "Descarga la ficha del estímulo para el desarrollo de la habilidad de esta lección." },
  healthyLivingSkills: { en: "Healthy Living Skills", es: "Habilidades para una vida saludable" },
  learningTargets: { en: "Learning Targets", es: "Objetivos de aprendizaje" },
  termsToLearn: { en: "Terms to Learn", es: "Términos a aprender" },
  tapToOpen: { en: "Tap a card to open", es: "Toca una tarjeta para abrirla" },
  selConnection: { en: "SEL Connection", es: "Conexión con el ASE" },
  writeAboutIt: { en: "Write About It", es: "Escribe sobre el tema" },
  noteTakingGuide: { en: "Note-Taking Guide", es: "Guía de toma de notas" },
  noteTakingGuideBody: { en: "Use this chapter’s note-taking guide to help you organize and remember the material in this lesson.", es: "Usa la guía de toma de notas de este capítulo para ayudarte a organizar y recordar el material de esta lección." },
  endOfLesson: { en: "End of lesson", es: "Fin de la lección" },
  checkAnswers: { en: "Check answers", es: "Comprobar respuestas" },
};
const HLS_ICON_MAP = {
  "Accessing Information": "icons/outline/search.svg",
  "Accessing Valid and Reliable Resources": "icons/outline/search.svg",
  "ACCEDER A RECURSOS VÁLIDOS Y CONFIABLES": "icons/outline/search.svg",
  "Analyzing Influences": "icons/outline/brain.svg",
  "ANALIZAR INFLUENCIAS": "icons/outline/brain.svg",
  Communication: "icons/outline/messages.svg",
  "Interpersonal Communication": "icons/outline/messages.svg",
  "COMUNICACIÓN INTERPERSONAL": "icons/outline/messages.svg",
  "Decision-Making": "icons/outline/scale.svg",
  "Decision Making": "icons/outline/scale.svg",
  "TOMAR DECISIONES": "icons/outline/scale.svg",
  "Goal Setting": "icons/outline/target-arrow.svg",
  "Self-Management": "icons/outline/adjustments.svg",
  "Demonstrating Practices and Behaviors": "icons/outline/adjustments.svg",
  "DEMOSTRAR PRÁCTICAS Y CONDUCTAS": "icons/outline/adjustments.svg",
  "Stress Management": "icons/outline/leaf.svg",
  "Refusal Skills": "icons/outline/hand-stop.svg",
  Advocacy: "icons/outline/message-circle.svg",
  "APOYO Y PROMOCIÓN": "icons/outline/message-circle.svg",
  "Conflict Resolution": "icons/outline/heart-handshake.svg",
};

function resolvePrototypeAssetPath(path = "") {
  if (window.__ASSET_MODE__ === "package") return path;
  if (path.startsWith("images/")) return `../assets/${path}`;
  if (path.startsWith("audio/")) return `../assets/${path}`;
  if (path.startsWith("documents/")) return `../assets/${path}`;
  return path;
}

function getStandaloneSkill(title) {
  return LESSON.sections?.find((section) => section.type === "standalone-block" && section.block?.title === title)?.block || null;
}

function getBlock(blocks, type, index = 0) {
  return (blocks || []).filter((block) => block.type === type)[index] || null;
}

function localizedLabel(enLabel, esLabel) {
  return LESSON_LOCALE === "es" ? esLabel : enLabel;
}

function lessonUiText(key) {
  const entry = LESSON_UI_TEXT[key];
  if (!entry) return "";
  return localizedLabel(entry.en, entry.es);
}

function stripInlineMarkdown(text = "") {
  return text.replace(/\*\*/g, "").replace(/\*/g, "");
}

function findVocabTerm(word = "") {
  return window.findGlossaryVocabTerm?.(word) || null;
}

function renderInlineText(text, onOpen, keyPrefix = "rt") {
  const source = (text || "").replace(/\\_/g, "_");
  const tokens = source.split(/(\[[^\]\n]+\]\(glossary:[a-z0-9_]+\)|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g).filter(Boolean);

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    const glossaryLink = token.match(/^\[([^\]]+)\]\(glossary:([a-z0-9_]+)\)$/);
    if (glossaryLink) {
      const [, label, slug] = glossaryLink;
      const term = onOpen ? findVocabTerm(slug.replace(/_/g, " ")) || findVocabTerm(label) : null;
      return term
        ? <GlossTerm key={key} word={term.word} onOpen={onOpen} bold={false}>{label}</GlossTerm>
        : <React.Fragment key={key}>{label}</React.Fragment>;
    }
    if (/^\*\*[^*]+\*\*$/.test(token)) {
      const content = token.slice(2, -2);
      const term = onOpen ? findVocabTerm(content) : null;
      return term
        ? <GlossTerm key={key} word={content} onOpen={onOpen}>{content}</GlossTerm>
        : <strong key={key}>{renderTextWithBlanks(content, key)}</strong>;
    }
    if (/^\*[^*]+\*$/.test(token) || /^_[^_]+_$/.test(token)) {
      const content = token.slice(1, -1);
      return <em key={key}>{renderTextWithBlanks(content, key)}</em>;
    }
    return renderTextWithBlanks(token, key);
  });
}

function renderTextWithBlanks(text, keyPrefix) {
  return text.split(/(_{3,})/g).filter(Boolean).map((part, index) => {
    const key = `${keyPrefix}-blank-${index}`;
    if (/^_{3,}$/.test(part)) {
      return (
        <span
          key={key}
          className="blank-line"
          aria-hidden="true"
          role="presentation"
          style={{
            borderBottom: "2px solid currentColor",
            display: "inline-block",
            margin: "0 0.15em",
            minWidth: `${Math.min(Math.max(part.length, 6), 18)}ch`,
            transform: "translateY(0.16em)",
          }}
        />
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function renderDropcapText(text, onOpen, keyPrefix = "dropcap") {
  const source = text || "";
  const paragraphs = source.split(/\n\s*\n/).filter(Boolean);
  if (paragraphs.length > 1) {
    return paragraphs.map((paragraph, index) => index === 0
      ? <React.Fragment key={`${keyPrefix}-${index}`}>{renderDropcapText(paragraph, onOpen, `${keyPrefix}-${index}`)}</React.Fragment>
      : renderRichParagraph(paragraph, onOpen, { key: `${keyPrefix}-${index}`, keyPrefix: `${keyPrefix}-${index}` })
    );
  }
  const tokens = source.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g).filter(Boolean);

  let firstLetter = "";
  const remainderTokens = [...tokens];

  for (let index = 0; index < remainderTokens.length; index += 1) {
    const token = remainderTokens[index];

    if (/^\*\*[^*]+\*\*$/.test(token)) {
      const content = token.slice(2, -2);
      firstLetter = content.charAt(0);
      const rest = content.slice(1);
      remainderTokens[index] = rest ? `**${rest}**` : "";
      break;
    }

    if (/^\*[^*]+\*$/.test(token) || /^_[^_]+_$/.test(token)) {
      const marker = token.charAt(0);
      const content = token.slice(1, -1);
      firstLetter = content.charAt(0);
      const rest = content.slice(1);
      remainderTokens[index] = rest ? `${marker}${rest}${marker}` : "";
      break;
    }

    if (token.length > 0) {
      firstLetter = token.charAt(0);
      remainderTokens[index] = token.slice(1);
      break;
    }
  }

  const remainder = remainderTokens.join("");
  return (
    <p className="dropcap">
      <span className="dropcap__letter">{firstLetter}</span>
      {renderInlineText(remainder, onOpen, `${keyPrefix}-content`)}
    </p>
  );
}

function renderRichParagraph(text, onOpen, props = {}) {
  const { keyPrefix = "paragraph", ...rest } = props;
  return <p {...rest}>{renderInlineText(text, onOpen, keyPrefix)}</p>;
}

function renderRichListItem(item, onOpen, keyPrefix) {
  const text = typeof item === "string" ? item : item?.text || "";
  const children = typeof item === "string" ? [] : Array.isArray(item?.blocks) ? item.blocks : [];

  return (
    <li key={keyPrefix}>
      {renderInlineText(text, onOpen, keyPrefix)}
      {children.length > 0 && renderListChildren(children, onOpen, `${keyPrefix}-children`)}
    </li>
  );
}

function renderListChildren(blocks, onOpen, keyPrefix) {
  return blocks.map((block, index) => renderFlowBlock(block, onOpen, `${keyPrefix}-${index}`));
}

function renderListBlock(block, onOpen, key) {
  const ListTag = block.ordered ? "ol" : "ul";
  const listProps = block.ordered && block.listStyle === "alpha" ? { type: "a" } : undefined;

  return (
    <ListTag key={key} {...listProps}>
      {(block.items || []).map((item, index) => renderRichListItem(item, onOpen, `${key}-${index}`))}
    </ListTag>
  );
}

function figureSrc(figure, fallback) {
  return resolvePrototypeAssetPath(figure?.imagePath || fallback || "");
}

function figureLabel(caption = "") {
  const match = caption.match(/^(Figure\s+\d+\.\d+)\s*(.*)$/);
  if (match) return { label: match[1], text: match[2].trim() };
  return { label: "", text: caption };
}

function slugifyId(value = "") {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function noteGuideHref() {
  if (LESSON.overview?.noteTakingGuide?.href) return resolvePrototypeAssetPath(LESSON.overview.noteTakingGuide.href);
  const lessonId = (LESSON.lesson || "").replace(/\./g, "_");
  return resolvePrototypeAssetPath(lessonId ? `documents/NTG_Lesson_${lessonId}.docx` : "documents/NTG_Lesson_1_1.docx");
}

function skillBuildingWorksheetHref() {
  if (LESSON.skillBuildingWorksheetHref) return resolvePrototypeAssetPath(LESSON.skillBuildingWorksheetHref);
  const lessonId = (LESSON.lesson || "").replace(/\./g, "_");
  return resolvePrototypeAssetPath(lessonId ? `documents/SBW_Lesson_${lessonId}.docx` : "documents/SBW_Lesson_1_1.docx");
}

function actionPlanWorksheetHref() {
  return resolvePrototypeAssetPath(LESSON.actionPlanWorksheetHref || "documents/MyActionPlan.docx");
}

function projectBasedLearningWorksheetHref() {
  const chapterMatch = String(LESSON.chapter || "").match(/\d+/);
  const chapterNumber = chapterMatch ? Number.parseInt(chapterMatch[0], 10) : 1;
  const chapterPadded = String(Number.isNaN(chapterNumber) ? 1 : chapterNumber).padStart(2, "0");
  return resolvePrototypeAssetPath(`documents/PBL_Chapter_${chapterPadded}.docx`);
}

function DocumentDownloadLink({ href, children }) {
  return (
    <a href={href} className="dirA-link">
      <img
        src={resolveFeatureAssetPath("icons/outline/file-download.svg")}
        alt=""
        aria-hidden="true"
        className="dirA-link__icon"
      />
      {children}
    </a>
  );
}

function ActivityTag() {
  return (
    <div className="dirA-activity-tag">
      <span className="dirA-activity-dot" aria-hidden="true" />
      <span className="caps">{localizedLabel("Activity", "Actividad")}</span>
    </div>
  );
}

function renderChapterReviewDownload(sectionTitle = "") {
  if (/^(?:Action Plan|Plan de acción):/i.test(sectionTitle)) {
    return (
      <p>
        <DocumentDownloadLink href={actionPlanWorksheetHref()}>
          {localizedLabel("Download the My Action Plan worksheet.", "Descarga la ficha Mi plan de acción.")}
        </DocumentDownloadLink>
      </p>
    );
  }
  if (/^Project-Based Learning:/i.test(sectionTitle)) {
    return (
      <p>
        <DocumentDownloadLink href={projectBasedLearningWorksheetHref()}>Download this chapter&rsquo;s Project-Based Learning worksheet.</DocumentDownloadLink>
      </p>
    );
  }
  return null;
}

function LessonFigure({ figure, fallback, wide, style }) {
  if (!figure) return null;
  const { label, text } = figureLabel(figure.caption || "");
  const isPhotoPlaceholder = /^pg/i.test(figure.asset || "");
  const [imageFailed, setImageFailed] = useState(false);
  const src = figureSrc(figure, fallback);
  const showPlaceholder = isPhotoPlaceholder && imageFailed;
  const decorative = Boolean(figure.decorative);

  return (
    <figure className={`dirA-figure${wide ? " dirA-figure--wide" : ""}`} style={style}>
      {showPlaceholder ? (
        <div className="placeholder-fig placeholder-fig--portrait">
          <span className="placeholder-fig__tag">
            [ {figure.asset} &nbsp;&middot;&nbsp; {stripInlineMarkdown(figure.alt || "")} ]
          </span>
        </div>
      ) : (
        <img
          src={src}
          alt={figure.alt || ""}
          aria-hidden={decorative ? "true" : undefined}
          onError={() => setImageFailed(true)}
        />
      )}
      {(label || text) && (
        <figcaption>
          {label && <><span className="caps">{label}</span>{text ? " \u00a0" : ""}</>}
          {renderInlineText(text, null, `${figure.asset || "figure"}-caption`)}
        </figcaption>
      )}
    </figure>
  );
}

function ImageGroupBlock({ block, blockKey }) {
  const figureItems = Array.isArray(block?.figures) ? block.figures : [];
  const columnsRaw = Number.parseInt(String(block?.columns || ""), 10);
  const columns = Number.isInteger(columnsRaw) && columnsRaw > 0 ? columnsRaw : 3;

  if (!figureItems.length) return null;

  return (
    <div
      className="dirA-image-group"
      style={{ "--dirA-image-group-columns": String(columns) }}
      key={blockKey}
    >
      {figureItems.map((figure, index) => {
        const normalizedFigure = {
          ...figure,
          imagePath: figure?.imagePath || figure?.src || "",
        };
        return (
          <LessonFigure
            key={`${blockKey}-figure-${index}`}
            figure={normalizedFigure}
            fallback={normalizedFigure.imagePath}
          />
        );
      })}
    </div>
  );
}

function renderTipBlock(tip, onOpen, icon = "💡") {
  if (!tip) return null;
  const title = DEFAULT_LOCALE.startsWith("es") ? "CONSEJO SALUDABLE" : tip.title;
  return (
    <div className="dirA-tip">
      <div className="dirA-tip__icon" aria-hidden="true">{icon}</div>
      <div>
        <span className="caps">{title}</span>
        {(tip.blocks || []).map((block, index) => renderFlowBlock(block, onOpen, `tip-${title}-${index}`))}
      </div>
    </div>
  );
}

function resolveFeatureAssetPath(path = "") {
  if (!path) return "";
  return `assets/${path}`;
}

function featureIconPath(variant) {
  if (variant === "healthy-living-tip") return "icons/outline/heart.svg";
  if (variant === "callout") return "icons/outline/info-circle.svg";
  if (variant === "stem") return "icons/outline/atom.svg";
  if (variant === "career-connection") return "icons/outline/briefcase.svg";
  if (variant === "case-study") return "icons/outline/book-2.svg";
  if (variant === "diversity-matters") return "icons/outline/world.svg";
  return "icons/outline/info-square.svg";
}

function FeatureBlock({ block, onOpen, blockKey }) {
  if (!block) return null;
  const variant = block.variant || "generic";
  const supported = variant === "healthy-living-tip"
    || variant === "callout"
    || variant === "stem"
    || variant === "career-connection"
    || variant === "case-study"
    || variant === "diversity-matters";
  const isCareerConnection = variant === "career-connection";
  const isStem = variant === "stem";
  const isCaseStudy = variant === "case-study";
  const isDiversityMatters = variant === "diversity-matters";
  const isHeaderCard = isCareerConnection || isCaseStudy || isDiversityMatters;
  const sentenceCaseLabel = DEFAULT_LOCALE.startsWith("es")
    && (isCareerConnection || isStem || isDiversityMatters);
  const classes = `dirA-feature dirA-feature--${variant}${supported ? "" : " dirA-feature--generic"}`;
  const labelText = variant === "healthy-living-tip" && DEFAULT_LOCALE.startsWith("es")
    ? "Consejo saludable"
    : (block.label || "");
  const titleText = block.title || "";
  const titleForDisplay = isCareerConnection
    ? titleText.replace(/^(?:career\s*connection|orientación vocacional)\s*[:\-–—]?\s*/i, "").trim()
    : (isStem
      ? titleText.replace(/^(?:stem\s*in\s*health|ctim en salud)\s*[:\-–—]?\s*/i, "").trim()
      : (isDiversityMatters
        ? titleText.replace(/^(?:diversity\s*matters|la diversidad importa)\s*[:\-–—]?\s*/i, "").trim()
        : titleText));
  const showLabel = variant !== "callout" && Boolean(labelText);
  const showTitle = variant === "callout"
    ? Boolean(titleText)
    : Boolean(titleForDisplay && titleForDisplay.toLowerCase() !== labelText.toLowerCase());
  const allBlocks = block.blocks || [];
  const textBlocks = allBlocks.filter((nested) => nested?.type !== "figure");
  const figureBlocks = allBlocks.filter((nested) => nested?.type === "figure");
  const hasSingleFigure = figureBlocks.length === 1;

  function renderNestedFeatureBlock(nested, nestedKey) {
    const rendered = renderFlowBlock(nested, onOpen, nestedKey);
    if (isCaseStudy && nested?.type === "subsection") {
      return (
        <div className="dirA-feature__prompt" key={`${nestedKey}-prompt`}>
          {rendered}
        </div>
      );
    }
    return rendered;
  }

  const contentBlocks = allBlocks.map((nested, index) => {
    const nestedKey = `${blockKey}-feature-${index}`;
    return renderNestedFeatureBlock(nested, nestedKey);
  });
  const textContentBlocks = textBlocks.map((nested, index) => {
    const nestedKey = `${blockKey}-feature-text-${index}`;
    return renderNestedFeatureBlock(nested, nestedKey);
  });
  const mediaContent = hasSingleFigure
    ? renderFlowBlock(figureBlocks[0], onOpen, `${blockKey}-feature-media-0`)
    : null;
  const bodyContent = hasSingleFigure
    ? (
      <div className="dirA-feature__layout dirA-feature__layout--with-figure">
        <div className="dirA-feature__text">
          {textContentBlocks}
        </div>
        <div className="dirA-feature__media">
          {mediaContent}
        </div>
      </div>
    )
    : contentBlocks;

  return (
    <div className={classes} key={blockKey}>
      <div className="dirA-feature__icon" aria-hidden="true">
        <img
          src={resolveFeatureAssetPath(featureIconPath(variant))}
          alt=""
          className="dirA-feature__icon-svg"
          aria-hidden="true"
        />
      </div>
      <div className="dirA-feature__content">
        {isHeaderCard ? (
          <>
            <div className="dirA-feature__header">
              {showLabel && <p className={`dirA-feature__label caps${sentenceCaseLabel ? " dirA-feature__label--sentence-case" : ""}`}>{labelText}</p>}
              {showTitle && <p className="dirA-feature__title">{titleForDisplay}</p>}
            </div>
            <div className="dirA-feature__body">
              {bodyContent}
            </div>
          </>
        ) : (
          <>
            {showLabel && <p className={`dirA-feature__label caps${sentenceCaseLabel ? " dirA-feature__label--sentence-case" : ""}`}>{labelText}</p>}
            {showTitle && <p className="dirA-feature__title">{titleForDisplay}</p>}
            {bodyContent}
          </>
        )}
      </div>
    </div>
  );
}

function renderFlowBlock(block, onOpen, key) {
  if (!block) return null;
  if (block.type === "paragraph") {
    const caption = (block.text || "").replace(/^\*([^*]+)\*$/, "$1");
    if (/^(?:Figura|Figure)\s+\d+\.\d+\s/.test(caption)) {
      return renderRichParagraph(caption, onOpen, { key, keyPrefix: key, className: "dirA-figure-caption" });
    }
    return renderRichParagraph(block.text, onOpen, { key, keyPrefix: key });
  }
  if (block.type === "list") {
    return renderListBlock(block, onOpen, key);
  }
  if (block.type === "task-list") {
    return (
      <ul key={key} className="dirA-task-list">
        {(block.items || []).map((item, index) => (
          <li key={`${key}-task-${index}`} className="dirA-task-list__item">
            <span className={`dirA-task-list__box${item.checked ? " is-checked" : ""}`} aria-hidden="true">
              {item.checked ? "✓" : ""}
            </span>
            <span className="dirA-sr-only">{item.checked ? "Completed: " : "Not completed: "}</span>
            <span>{renderInlineText(item.text || "", onOpen, `${key}-task-text-${index}`)}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === "media-layout") {
    const align = block.align === "left" ? "left" : "right";
    const flowBlocks = block.blocks || [];
    const mediaBlocks = flowBlocks.filter((inner) => inner?.type === "figure");
    const contentBlocks = flowBlocks.filter((inner) => inner?.type !== "figure");

    if (!mediaBlocks.length) {
      return (
        <div key={key}>
          {contentBlocks.map((inner, index) => renderFlowBlock(inner, onOpen, `${key}-flow-${index}`))}
        </div>
      );
    }

    const contentColumn = (
      <div className="dirA-media-layout__content">
        {contentBlocks.map((inner, index) => renderFlowBlock(inner, onOpen, `${key}-content-${index}`))}
      </div>
    );
    const mediaColumn = (
      <div className="dirA-media-layout__media">
        {mediaBlocks.map((inner, index) => renderFlowBlock(inner, onOpen, `${key}-media-${index}`))}
      </div>
    );

    return (
      <div key={key} className={`dirA-media-layout dirA-media-layout--${align}`}>
        {align === "left" ? (
          <>
            {mediaColumn}
            {contentColumn}
          </>
        ) : (
          <>
            {contentColumn}
            {mediaColumn}
          </>
        )}
      </div>
    );
  }
  if (block.type === "figure") {
    return <LessonFigure key={key} figure={block} fallback={block.imagePath} wide />;
  }
  if (block.type === "image-group") {
    return <ImageGroupBlock block={block} blockKey={key} />;
  }
  if (block.type === "tip") {
    return <div key={key}>{renderTipBlock(block, onOpen)}</div>;
  }
  if (block.type === "feature-block") {
    return <FeatureBlock key={key} block={block} onOpen={onOpen} blockKey={key} />;
  }
  if (block.type === "table") {
    const headers = block.headers || [];
    const rows = block.rows || [];

    return (
      <div key={key} className="dirA-table-wrap">
        <table className="dirA-table">
          {headers.length > 0 && (
            <thead>
              <tr>
                {headers.map((header, index) => (
                  <th key={`${key}-h-${index}`} scope="col">
                    {renderInlineText(header, onOpen, `${key}-h-${index}`)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={`${key}-r-${rowIndex}`}>
                {(row || []).map((cell, cellIndex) => (
                  <td key={`${key}-r-${rowIndex}-c-${cellIndex}`}>
                    {renderTableCellContent(cell, onOpen, `${key}-r-${rowIndex}-c-${cellIndex}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (block.type === "subsection") {
    return (
      <div key={key} style={{ marginTop: "2rem" }}>
        <h3 className="dirA-subhead">{renderInlineText(block.title, onOpen, `${key}-subhead`)}</h3>
        {(block.blocks || []).map((nested, index) => renderFlowBlock(nested, onOpen, `${key}-${index}`))}
      </div>
    );
  }
  if (block.type === "label") {
    return <span key={key} className="caps">{block.text}</span>;
  }
  return null;
}

function renderTableCellContent(cell, onOpen, keyPrefix) {
  if (cell && typeof cell === "object" && cell.type === "blocks") {
    return cell.blocks.map((block, index) => block.type === "image"
      ? <React.Fragment key={`${keyPrefix}-${index}`}>{renderTableCellContent(block, onOpen, `${keyPrefix}-${index}`)}</React.Fragment>
      : renderFlowBlock(block, onOpen, `${keyPrefix}-${index}`)
    );
  }
  if (cell && typeof cell === "object" && cell.type === "list") {
    return renderListBlock(cell, onOpen, keyPrefix);
  }
  if (cell && typeof cell === "object" && cell.type === "image") {
    return (
      <img
        src={resolvePrototypeAssetPath(cell.imagePath || "")}
        alt={cell.alt || ""}
        className="dirA-table__image"
        loading="lazy"
      />
    );
  }

  const text = String(cell || "");
  const imageMatch = text.trim().match(/^!\[IMAGE:\s*([^|\]]+)\s*\|\s*Alt:\s*([^\]]*)\]\(\)\s*$/);

  if (imageMatch) {
    const asset = imageMatch[1].trim();
    const alt = imageMatch[2].trim();

    return (
      <img
        src={resolvePrototypeAssetPath(`images/${asset}`)}
        alt={alt}
        className="dirA-table__image"
        loading="lazy"
      />
    );
  }

  return renderInlineText(text, onOpen, keyPrefix);
}

function renderSkillSubsectionCards(blocks, onOpen) {
  return (
    <div className="dirA-hls-grid">
      {blocks.filter((block) => block.type === "subsection").map((block, index) => {
        const normalizedTitle = String(block.title || "").trim().replace(/\s+/g, " ");
        const iconPath = HLS_ICON_MAP[normalizedTitle] || "icons/outline/puzzle.svg";

        return (
        <div className="dirA-hls" key={index}>
          <h4 className="caps dirA-hls__title">
            <span className="dirA-hls__icon" aria-hidden="true">
              <img
                src={resolveFeatureAssetPath(iconPath)}
                alt=""
                className="dirA-hls__icon-svg"
                aria-hidden="true"
              />
            </span>
            {block.title}
          </h4>
          {(block.blocks || []).map((nested, nestedIndex) => renderFlowBlock(nested, onOpen, `skill-sub-${index}-${nestedIndex}`))}
        </div>
        );
      })}
    </div>
  );
}

function renderChapterIntroBlock(block, key) {
  if (!block) return null;
  if (block.type === "assessment") {
    return <AssessmentBlock key={key} assessment={block} />;
  }
  if (block.type === "subsection") {
    return (
      <div key={key} style={{ marginTop: "2rem" }}>
        <h3 className="dirA-subhead">{renderInlineText(block.title, null, `${key}-subhead`)}</h3>
        {(block.blocks || []).map((nested, index) => renderChapterIntroBlock(nested, `${key}-${index}`))}
      </div>
    );
  }
  return renderFlowBlock(block, null, key);
}

function AssessmentBlock({ assessment }) {
  const headers = assessment.table?.headers || [];
  const rows = assessment.table?.rows || [];
  const valueHeaders = headers.slice(1);

  return (
    <div className="dirA-wellness-list" style={{ marginTop: "2.5rem" }}>
      {assessment.title && <h3 className="dirA-subhead">{assessment.title}</h3>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse", fontFamily: "var(--serif)" }}>
          <thead>
            <tr>
              {headers.map((header, index) => (
                <th
                  key={`${assessment.title}-head-${index}`}
                  scope="col"
                  style={{
                    padding: "0.75rem 0.9rem",
                    borderBottom: "2px solid var(--ink)",
                    color: index === 0 ? "var(--ink)" : "var(--accent)",
                    fontFamily: "var(--sans)",
                    fontSize: "0.78rem",
                    letterSpacing: "0.08em",
                    textAlign: index === 0 ? "left" : "center",
                    textTransform: "uppercase",
                  }}
                >
                  {header || "Statement"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => {
              if (row.type === "category") {
                return (
                  <tr key={`${assessment.title}-row-${rowIndex}`}>
                    <th
                      className="caps"
                      colSpan={headers.length || 1}
                      scope="rowgroup"
                      style={{
                        padding: "1rem 0.9rem 0.55rem",
                        borderBottom: "1px solid var(--rule)",
                        color: "var(--accent)",
                        textAlign: "left",
                      }}
                    >
                      {row.label}
                    </th>
                  </tr>
                );
              }

              return (
                <tr key={`${assessment.title}-row-${rowIndex}`}>
                  <th
                    scope="row"
                    style={{
                      padding: "0.72rem 0.9rem",
                      borderBottom: "1px solid var(--rule)",
                      fontWeight: 500,
                      textAlign: "left",
                    }}
                  >
                    {renderInlineText(row.prompt, null, `assessment-${rowIndex}-prompt`)}
                  </th>
                  {valueHeaders.map((header) => (
                    <td
                      key={`${assessment.title}-row-${rowIndex}-${header}`}
                      style={{
                        padding: "0.72rem 0.9rem",
                        borderBottom: "1px solid var(--rule)",
                        textAlign: "center",
                      }}
                    >
                      {row.values?.[header] || ""}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {(assessment.scorePrompt || "").split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => (
        <p key={`assessment-score-${index}`} className="dirA-lead" style={{ marginTop: "1.6rem" }}>
          {renderInlineText(paragraph, null, `assessment-score-${index}`)}
        </p>
      ))}
    </div>
  );
}

function ChapterIntroVideo({ video }) {
  if (!video?.embedUrl) return null;

  return (
    <section className="dirA-section" aria-label="Chapter video">
      <div className="container">
        <div style={{ position: "relative", width: "100%", paddingTop: "56.25%" }}>
          <iframe
            src={video.embedUrl}
            title={`Chapter video: ${video.title}`}
            loading="lazy"
            allowFullScreen
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              border: 0,
            }}
          />
        </div>
      </div>
    </section>
  );
}

function renderChapterReviewBlock(block, key) {
  if (!block) return null;
  if (block.type === "action-plan-assessment") {
    return <ActionPlanAssessmentBlock key={key} assessment={block} />;
  }
  if (block.type === "multiple-choice-review") {
    return <MultipleChoiceReviewBlock key={key} review={block} />;
  }
  return renderFlowBlock(block, null, key);
}

function ActionPlanAssessmentBlock({ assessment }) {
  return (
    <div className="dirA-wellness-list" style={{ marginTop: "2.5rem" }}>
      {assessment.title && <h3 className="dirA-subhead">{assessment.title}</h3>}
      <div className="dirA-hls-grid">
        {(assessment.steps || []).map((step, index) => (
          <div className="dirA-hls" key={`${assessment.title}-step-${index}`}>
            <span className="caps">{step.label}</span>
            {step.prompt && renderRichParagraph(step.prompt, null, { keyPrefix: `action-step-${index}` })}
            {(step.blocks || []).map((block, blockIndex) => renderActionPlanBlock(block, `action-step-${index}-${blockIndex}`))}
          </div>
        ))}
      </div>
    </div>
  );
}

function renderActionPlanBlock(block, key) {
  if (block.type === "sample-response") {
    return (
      <p key={key} style={{ fontStyle: "italic" }}>
        {renderInlineText(block.text, null, key)}
      </p>
    );
  }
  if (block.type === "tracking") {
    return <TrackingBlock key={key} tracking={block} />;
  }
  return renderRichParagraph(block.text || "", null, { key, keyPrefix: key });
}

function TrackingBlock({ tracking }) {
  return (
    <div style={{ margin: "1rem 0" }}>
      <span className="caps" style={{ color: "var(--accent)" }}>{tracking.label}</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", marginTop: "0.45rem" }}>
        {(tracking.options || []).map((option, index) => (
          <span
            key={`${tracking.label}-${index}`}
            role="text"
            aria-label={`${option.label}: ${option.checked ? localizedLabel("checked", "marcada") : localizedLabel("not checked", "no marcada")}`}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
          >
            <span aria-hidden="true">{option.checked ? "[x]" : "[ ]"}</span>
            <span aria-hidden="true">{renderInlineText(option.label, null, `${tracking.label}-${index}-label`)}</span>
          </span>
        ))}
        {tracking.date && (
          <span className="mono" style={{ color: "var(--ink-soft)", fontSize: "0.78rem" }}>
            {localizedLabel("Date", "Fecha")}: {renderInlineText(tracking.date, null, `${tracking.label}-date`)}
          </span>
        )}
      </div>
    </div>
  );
}

function MultipleChoiceReviewBlock({ review }) {
  const questions = review.questions || [];
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const selectAnswer = (questionNumber, choiceKey) => {
    setSelectedAnswers((current) => ({
      ...current,
      [questionNumber]: choiceKey,
    }));
  };

  const checkAnswers = () => {
    setChecked(true);
    setRevealed(false);
  };

  const revealAnswers = () => {
    setRevealed(true);
  };

  const reset = () => {
    setSelectedAnswers({});
    setChecked(false);
    setRevealed(false);
  };

  const correctCount = questions.filter((question) => {
    const selected = selectedAnswers[question.number];
    return selected && question.correctAnswer && selected === question.correctAnswer;
  }).length;
  const gradableCount = questions.filter((question) => Boolean(question.correctAnswer)).length;
  const answeredGradableCount = questions.filter((question) => (
    Boolean(question.correctAnswer) && Boolean(selectedAnswers[question.number])
  )).length;
  const answeredCount = questions.filter((question) => selectedAnswers[question.number]).length;
  const totalCount = questions.length;
  const statusText = checked
    ? (
      gradableCount > 0
        ? localizedLabel(
          `Score: ${correctCount} of ${gradableCount} graded questions correct. ${answeredGradableCount} of ${gradableCount} graded questions answered.`,
          `${correctCount} de ${gradableCount} correctas. ${answeredCount} de ${totalCount} preguntas respondidas.`
        )
        : localizedLabel(`This activity is not auto-graded. ${answeredCount} of ${totalCount} answered.`, `Esta actividad no se califica automáticamente. ${answeredCount} de ${totalCount} preguntas respondidas.`)
    )
    : revealed
      ? localizedLabel("Correct answers are shown.", "Se muestran las respuestas correctas.")
      : "";

  const questionLabel = (question) => (
    `${localizedLabel("Question", "Pregunta")} ${question.number}: ${stripInlineMarkdown(question.prompt || "")
      .replace(/\\_/g, "_")
      .replace(/_{3,}/g, localizedLabel("blank", "espacio en blanco"))}`
  );

  const choiceText = (question, choiceKey) => (
    question.choices?.find((choice) => choice.key === choiceKey)?.text || ""
  );

  const feedbackForQuestion = (question) => {
    const selected = selectedAnswers[question.number];

    if (revealed && question.correctAnswer) {
      return `${localizedLabel("Correct answer", "RESPUESTA CORRECTA")}: ${question.correctAnswer}. ${choiceText(question, question.correctAnswer)}`;
    }
    if (revealed) return localizedLabel("Not auto-graded.", "No se califica automáticamente.");

    if (!checked) return "";
    if (!selected) return localizedLabel("Not answered yet.", "No has ingresado una respuesta");
    if (!question.correctAnswer) return localizedLabel("Not auto-graded.", "No se califica automáticamente.");
    return selected === question.correctAnswer
      ? localizedLabel("Correct.", "CORRECTO.")
      : localizedLabel("Incorrect.", "INCORRECTO.");
  };

  return (
    <div>
      {review.instructions && (
        <p className="dirA-lead">{renderInlineText(review.instructions, null, "mc-instructions")}</p>
      )}
      <ol style={{ listStyle: "none", padding: 0, margin: "2rem 0 0" }}>
        {questions.map((question) => {
          const selected = selectedAnswers[question.number] || "";
          const feedback = feedbackForQuestion(question);
          const promptId = `mc-question-${question.number}`;
          const feedbackId = `mc-feedback-${question.number}`;

          return (
          <li key={question.number} style={{ borderTop: "1px solid var(--rule)", padding: "1.25rem 0" }}>
            <fieldset
              aria-describedby={feedback ? feedbackId : undefined}
              style={{ border: 0, margin: 0, padding: 0 }}
            >
              <legend
                style={{
                  clip: "rect(0 0 0 0)",
                  clipPath: "inset(50%)",
                  height: "1px",
                  overflow: "hidden",
                  position: "absolute",
                  whiteSpace: "nowrap",
                  width: "1px",
                }}
              >
                {questionLabel(question)}
              </legend>
              <div id={promptId} style={{ display: "flex", gap: "0.75rem", alignItems: "baseline" }}>
                <span className="mono" style={{ color: "var(--accent)", fontSize: "0.78rem" }}>
                  {String(question.number).padStart(2, "0")}
                </span>
                <p style={{ margin: 0, fontFamily: "var(--serif)", fontSize: "1.1rem", lineHeight: 1.55 }}>
                  {renderInlineText(question.prompt, null, `mc-question-${question.number}`)}
                </p>
              </div>
              <div role="radiogroup" aria-labelledby={promptId} style={{ margin: "0.85rem 0 0 2.25rem" }}>
                {(question.choices || []).map((choice) => {
                  const inputId = `mc-${question.number}-${choice.key}`;
                  return (
                    <label
                      key={`${question.number}-${choice.key}`}
                      htmlFor={inputId}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "0.55rem",
                        margin: "0.45rem 0",
                        fontFamily: "var(--serif)",
                        lineHeight: 1.55,
                      }}
                    >
                      <input
                        id={inputId}
                        type="radio"
                        name={`mc-${question.number}`}
                        value={choice.key}
                        checked={selected === choice.key}
                        onChange={() => selectAnswer(question.number, choice.key)}
                        style={{ marginTop: "0.35rem" }}
                      />
                      <span>
                        <span className="mono" style={{ color: "var(--accent)", fontSize: "0.78rem" }}>
                          {choice.key}.
                        </span>{" "}
                        {renderInlineText(choice.text, null, `mc-choice-${question.number}-${choice.key}`)}
                      </span>
                    </label>
                  );
                })}
              </div>
              {feedback && (
                <p
                  id={feedbackId}
                  role="status"
                  aria-live="polite"
                  className="caps"
                  style={{
                    color: selected === question.correctAnswer || revealed ? "var(--accent)" : "var(--ink-soft)",
                    margin: "0.75rem 0 0 2.25rem",
                    textTransform: LESSON_LOCALE === "es" ? "none" : undefined,
                  }}
                >
                  {feedback}
                </p>
              )}
            </fieldset>
          </li>
          );
        })}
      </ol>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", marginTop: "1.5rem" }}>
        <button className="primary" onClick={checkAnswers}>{localizedLabel("Check Answers", "Comprobar respuestas")}</button>
        <button onClick={revealAnswers}>{localizedLabel("Reveal Answers", "Mostrar todo")}</button>
        <button className="ghost" onClick={reset}>{localizedLabel("Reset", "Restablecer")}</button>
        <span role="status" aria-live="polite" className="caps fitb-score" style={{ marginLeft: "0.5rem" }}>
          {statusText}
        </span>
      </div>
    </div>
  );
}

function DirectionA() {
  const [modalTerm, setModalTerm] = useState(null);
  const [inlineModal, setInlineModal] = useState(false);
  const openTerm = (t) => { setModalTerm(t); setInlineModal(false); };
  const openInline = (t) => { setModalTerm(t); setInlineModal(true); };
  const closeTerm = () => setModalTerm(null);
  const prev = () => {
    if (!modalTerm) return;
    const i = VOCAB.findIndex((v) => v.word === modalTerm.word);
    setModalTerm(VOCAB[(i - 1 + VOCAB.length) % VOCAB.length]);
  };
  const next = () => {
    if (!modalTerm) return;
    const i = VOCAB.findIndex((v) => v.word === modalTerm.word);
    setModalTerm(VOCAB[(i + 1) % VOCAB.length]);
  };

  if (LESSON.type === "chapter-intro") return <DirectionAChapterIntro />;
  if (LESSON.type === "chapter-review") return <DirectionAChapterReview />;

  const props = { modalTerm, inlineModal, openTerm, openInline, closeTerm, prev, next };
  return <DirectionALesson12 {...props} />;
}

function DirectionAChapterIntro() {
  const sections = LESSON.sections?.filter((section) => section.type === "section") || [];
  const unitMeta = LESSON.meta?.unit || null;
  const chapterMeta = LESSON.meta?.chapter || null;
  const unitEyebrow = unitMeta?.number && unitMeta?.title
    ? `${localizedLabel("Unit", "Unidad")} ${unitMeta.roman || unitMeta.number} · ${unitMeta.title}`
    : `${localizedLabel("Unit", "Unidad")} I · ${localizedLabel("Foundations of Living Well", "Las bases del vivir bien")}`;
  const chapterEyebrow = chapterMeta?.number && chapterMeta?.title
    ? `${localizedLabel("Chapter", "Capítulo")} ${chapterMeta.number} · ${chapterMeta.title}`
    : `${localizedLabel("Chapter", "Capítulo")} ${LESSON.chapter || ""}${LESSON.title ? ` · ${LESSON.title}` : ""}`.trim();

  return (
    <main>
      <a href="#main-content" className="skip-nav">Skip to main content</a>
      <article className="dirA" id="main-content">
        <header className="dirA-hero">
          <div className="container">
            <div className="dirA-hero__meta">
              <span className="caps">{unitEyebrow}</span>
              <span className="caps dirA-hero__sep" aria-hidden="true">→</span>
              <span className="caps">{chapterEyebrow}</span>
            </div>
            <h1 className="dirA-hero__title">{LESSON.documentTitle || LESSON.title}</h1>
          </div>
        </header>

        {(LESSON.blocks || []).length > 0 && (
          <section className="dirA-section" aria-label="Chapter introduction">
            <div className="container">
              {(LESSON.blocks || []).map((block, index) => renderChapterIntroBlock(block, `chapter-top-${index}`))}
            </div>
          </section>
        )}

        {LESSON.type === "chapter-intro" && LESSON.video && (
          <ChapterIntroVideo video={LESSON.video} />
        )}

        {sections.map((section, index) => {
          const sectionId = `a-${slugifyId(section.title)}`;
          const blocks = section.blocks || [];
          const figureBlocks = blocks.filter((block) => block?.type === "figure");
          const nonFigureBlocks = blocks.filter((block) => block?.type !== "figure");
          const isAssessmentHeavy = nonFigureBlocks.some(
            (block) => block?.type === "assessment" || block?.type === "action-plan-assessment"
          );
          const hasFlowContent = nonFigureBlocks.some(
            (block) => block?.type && block?.type !== "assessment" && block?.type !== "action-plan-assessment"
          );
          const useChapterMediaLayout = figureBlocks.length === 1 && hasFlowContent && !isAssessmentHeavy;

          return (
            <section key={section.title} id={sectionId} className="dirA-section" aria-labelledby={`head-${slugifyId(section.title)}`}>
              <div className="container">
                <SectionHead num={String(index + 1).padStart(2, "0")} title={section.title} id={`head-${slugifyId(section.title)}`} />
                {useChapterMediaLayout ? (
                  <div className="dirA-chapter-media">
                    <div className="dirA-chapter-media__figure">
                      {renderChapterIntroBlock(figureBlocks[0], `${sectionId}-media-figure`)}
                    </div>
                    <div className="dirA-chapter-media__content">
                      {nonFigureBlocks.map((block, blockIndex) => renderChapterIntroBlock(block, `${sectionId}-media-content-${blockIndex}`))}
                    </div>
                  </div>
                ) : (
                  blocks.map((block, blockIndex) => renderChapterIntroBlock(block, `${sectionId}-${blockIndex}`))
                )}
              </div>
            </section>
          );
        })}
      </article>
    </main>
  );
}

function DirectionAChapterReview() {
  const sections = LESSON.sections?.filter((section) => section.type === "section") || [];

  return (
    <main>
      <a href="#main-content" className="skip-nav">Skip to main content</a>
      <article className="dirA" id="main-content">
        <header className="dirA-hero">
          <div className="container">
            <div className="dirA-hero__meta">
              <span className="caps">Chapter {LESSON.chapter}</span>
            </div>
            <h1 className="dirA-hero__title">{LESSON.documentTitle || LESSON.title}</h1>
          </div>
        </header>

        {sections.map((section, index) => {
          const sectionId = `a-${slugifyId(section.title)}`;
          return (
            <section key={section.title} id={sectionId} className="dirA-section" aria-labelledby={`head-${slugifyId(section.title)}`}>
              <div className="container">
                <SectionHead num={String(index + 1).padStart(2, "0")} title={section.title} id={`head-${slugifyId(section.title)}`} />
                {(section.blocks || []).map((block, blockIndex) => renderChapterReviewBlock(block, `${sectionId}-${blockIndex}`))}
                {renderChapterReviewDownload(section.title)}
              </div>
            </section>
          );
        })}
      </article>
    </main>
  );
}

function DirectionALesson12({ modalTerm, inlineModal, openTerm, openInline, closeTerm, prev, next }) {
  const overview = LESSON.overview || {};
  const openingImage = LESSON.openingImage?.src ? LESSON.openingImage : null;
  const lessonSections = LESSON.sections?.filter((section) => section.type === "section") || [];
  const unitMeta = LESSON.meta?.unit || null;
  const chapterMeta = LESSON.meta?.chapter || null;
  const startSectionTitle = localizedLabel("Getting Started", "Primeros pasos");
  const skillChallengeBlock = LESSON.sections?.find(
    (section) => section.type === "standalone-block" && section.block?.type === "skill-building"
  )?.block || null;
  const unitEyebrow = unitMeta?.number && unitMeta?.title
    ? `${localizedLabel("Unit", "Unidad")} ${unitMeta.roman || unitMeta.number} · ${unitMeta.title}`
    : `${localizedLabel("Unit", "Unidad")} I · ${localizedLabel("Foundations of Living Well", "Las bases del vivir bien")}`;
  const chapterEyebrow = chapterMeta?.number && chapterMeta?.title
    ? `${localizedLabel("Chapter", "Capítulo")} ${chapterMeta.number} · ${chapterMeta.title}`
    : `${localizedLabel("Chapter", "Capítulo")} 1 · ${localizedLabel("Understanding My Health", "Entender mi salud")}`;
  const skillChallenge = skillChallengeBlock;
  const skillChallengeTopic = String(skillChallenge?.title || "")
    .replace(/^[^:]+:\s*/, "")
    .trim() || localizedLabel("Accessing Valid and Reliable Resources", "Acceder a recursos válidos y confiables");
  const healthyLivingSkills = getStandaloneSkill(lessonUiText("healthyLivingSkills")) || getStandaloneSkill("Healthy Living Skills");

  const toc = [
    { id: "a-overview", label: lessonUiText("overview") },
    { id: "a-start", label: startSectionTitle },
    ...lessonSections.filter((section) => section.title !== startSectionTitle).map((section) => ({
      id: `a-${slugifyId(section.title)}`,
      label: section.title,
    })),
    { id: "a-skill", label: lessonUiText("skillBuildingChallenge") },
    { id: "a-hls", label: lessonUiText("healthyLivingSkills") },
    { id: "a-review", label: lessonUiText("lessonReview") },
  ];

  return (
    <main>
      <a href="#main-content" className="skip-nav">Skip to main content</a>
      <article className="dirA" id="main-content">
        <header className="dirA-hero">
          <div className="container">
            <div className="dirA-hero__meta">
              <span className="caps">{unitEyebrow}</span>
              <span className="caps dirA-hero__sep">→</span>
              <span className="caps">{chapterEyebrow}</span>
              <span className="caps dirA-hero__sep">→</span>
              <span className="caps">{localizedLabel("Lesson", "Lección")} {LESSON.lesson} · {LESSON_SHORT_TITLE}</span>
            </div>
            <h1 className="dirA-hero__title">{LESSON_SHORT_TITLE}</h1>
            <div className="dirA-hero__foot">
              <div>
                <span className="eyebrow">{lessonUiText("inThisLesson")}</span>
                <ol className="dirA-hero__toc">
                  {toc.map((item, index) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`}>
                        {String(index + 1).padStart(2, "0")} &nbsp; {renderInlineText(item.label, null, `toc-${item.id}`)}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="dirA-hero__folio">
                <div className="dirA-folio-num">{LESSON.lesson}</div>
                <div className="eyebrow">{lessonUiText("lesson")}</div>
              </div>
            </div>
          </div>
        </header>

        <section id="a-overview" className="dirA-section" aria-labelledby="head-overview">
          <div className="container">
            <SectionHead num="01" title={lessonUiText("overview")} id="head-overview" />
            <div className="dirA-overview-stack">
              <div className="dirA-ov-block">
                <div className="dirA-ov-block__label"><span className="caps">{lessonUiText("bigPicture")}</span></div>
                <div className="dirA-ov-block__body">
                  {openingImage ? (
                    <div className="dirA-overview-media">
                      <div className="dirA-overview-media__text">
                        {renderDropcapText(overview.bigPicture || "", openInline, "l12-big-picture")}
                      </div>
                      <div className="dirA-overview-media__visual">
                        <img
                          className="dirA-overview-opening-image"
                          src={resolvePrototypeAssetPath(openingImage.src)}
                          alt={openingImage.alt || ""}
                        />
                      </div>
                    </div>
                  ) : (
                    renderDropcapText(overview.bigPicture || "", openInline, "l12-big-picture")
                  )}
                </div>
              </div>
              <div className="dirA-ov-block">
                <div className="dirA-ov-block__label"><span className="caps">{lessonUiText("learningTargets")}</span></div>
                <div className="dirA-ov-block__body"><ul className="dirA-targets">{(overview.learningTargets || []).map((target, index) => <li key={index}>{renderInlineText(target, openInline, `overview-target-${index}`)}</li>)}</ul></div>
              </div>
              <div className="dirA-ov-block">
                <div className="dirA-ov-block__label"><span className="caps">{lessonUiText("termsToLearn")}</span><span className="dirA-ov-block__hint mono">{lessonUiText("tapToOpen")}</span></div>
                <div className="dirA-ov-block__body"><VocabGrid onOpen={openTerm} /></div>
              </div>
              {overview.selConnection && <div className="dirA-ov-block"><div className="dirA-ov-block__label"><span className="caps">{lessonUiText("selConnection")}</span></div><div className="dirA-ov-block__body"><p>{renderInlineText(overview.selConnection, openInline, "overview-sel-connection")}</p></div></div>}
              <div className="dirA-ov-block"><div className="dirA-ov-block__label"><span className="caps">{lessonUiText("writeAboutIt")}</span></div><div className="dirA-ov-block__body"><p>{renderInlineText(overview.writeAboutIt || "", openInline, "overview-write-about-it")}</p></div></div>
              <div className="dirA-ov-block"><div className="dirA-ov-block__label"><span className="caps">{lessonUiText("noteTakingGuide")}</span></div><div className="dirA-ov-block__body"><p>{lessonUiText("noteTakingGuideBody")} <DocumentDownloadLink href={noteGuideHref()}>{lessonUiText("noteTakingGuide")}</DocumentDownloadLink>.</p></div></div>
            </div>
          </div>
        </section>

        {lessonSections.map((section, index) => {
          const sectionId = section.title === startSectionTitle ? "a-start" : `a-${slugifyId(section.title)}`;
          const number = String(index + 2).padStart(2, "0");
          const scenario = getBlock(section.blocks, "scenario");
          const otherBlocks = (section.blocks || []).filter((block) => block.type !== "scenario");
          const scenarioBlocks = Array.isArray(scenario?.blocks) && scenario.blocks.length > 0
            ? scenario.blocks
            : (scenario?.paragraphs || []).map((paragraph) => ({ type: "paragraph", text: paragraph }));
          const scenarioFigureBlocks = scenarioBlocks.filter((block) => block?.type === "figure");
          const hasSingleScenarioFigure = scenarioFigureBlocks.length === 1;
          const scenarioTextBlocks = scenarioBlocks.filter((block) => block?.type !== "figure");
          const tinted = section.title === "Health Skill 7: Demonstrating Practices and Behaviors";

          return (
            <section key={section.title} id={sectionId} className={`dirA-section${tinted ? " dirA-section--tinted" : ""}`} aria-labelledby={`head-${slugifyId(section.title)}`}>
              <div className="container">
                <SectionHead num={number} title={section.title} id={`head-${slugifyId(section.title)}`} />
                {scenario ? (
                  hasSingleScenarioFigure ? (
                    <div className="dirA-scenario-grid">
                      <div className="dirA-scenario-body">
                        {scenarioTextBlocks.map((block, blockIndex) => renderFlowBlock(block, openInline, `${sectionId}-scenario-text-${blockIndex}`))}
                      </div>
                      <div className="dirA-scenario-media">
                        {renderFlowBlock(scenarioFigureBlocks[0], openInline, `${sectionId}-scenario-figure`)}
                      </div>
                    </div>
                  ) : (
                    <div className="dirA-scenario-body" style={{ maxWidth: "780px" }}>
                      {scenarioBlocks.map((block, blockIndex) => renderFlowBlock(block, openInline, `${sectionId}-scenario-${blockIndex}`))}
                    </div>
                  )
                ) : (
                  <div>
                    {otherBlocks.map((block, blockIndex) => renderFlowBlock(block, openInline, `${sectionId}-${blockIndex}`))}
                  </div>
                )}
              </div>
            </section>
          );
        })}

        <section id="a-skill" className="dirA-section dirA-activity-frame dirA-sbc-activity" aria-labelledby="head-skill">
          <div className="container">
            <ActivityTag />
            <SectionHead num={String(lessonSections.length + 2).padStart(2, "0")} title={lessonUiText("skillBuildingChallenge")} subtitle={skillChallengeTopic} id="head-skill" />
            {(skillChallenge?.blocks || []).map((block, index) => renderFlowBlock(block, openInline, `skill-challenge-${index}`))}
            {skillChallenge && (
              <p>
                <DocumentDownloadLink href={skillBuildingWorksheetHref()}>{lessonUiText("skillBuildingWorksheet")}</DocumentDownloadLink>
              </p>
            )}
          </div>
        </section>

        <section id="a-hls" className="dirA-section dirA-activity-frame dirA-hls-activity" aria-labelledby="head-hls">
          <div className="container">
            <ActivityTag />
            <SectionHead num={String(lessonSections.length + 3).padStart(2, "0")} title={lessonUiText("healthyLivingSkills")} id="head-hls" />
            <p className="dirA-lead">{renderInlineText(getBlock(healthyLivingSkills?.blocks, "paragraph")?.text || "", openInline, "l12-hls-lead")}</p>
            {renderSkillSubsectionCards(healthyLivingSkills?.blocks || [], openInline)}
          </div>
        </section>

        <ReviewSection number={String(lessonSections.length + 4).padStart(2, "0")} onOpen={openInline} />
        <Footer />
        <VocabModal term={modalTerm} onClose={closeTerm} onPrev={prev} onNext={next} inline={inlineModal} />
      </article>
    </main>
  );
}

function ReviewSection({ number = "09", onOpen }) {
  return (
    <section id="a-review" className="dirA-section dirA-section--dark" aria-labelledby="head-review">
      <div className="container">
        <SectionHead num={number} title={lessonUiText("lessonReview")} subtitle={LESSON_SHORT_TITLE || "Exploring Health and Wellness"} dark id="head-review" />
        <h3 className="dirA-subhead dirA-subhead--dark">{lessonUiText("lessonSummary")}</h3>
        <ul className="dirA-summary">
          {(LESSON.review?.lessonSummary || []).map((item, index) => <li key={index}>{renderInlineText(item, onOpen, `summary-${index}`)}</li>)}
        </ul>
        <h3 className="dirA-subhead dirA-subhead--dark" style={{ marginTop: "3rem" }}>{lessonUiText("reviewingConcepts")}</h3>
        <p className="dirA-lead" style={{ color: "#E6E1D7" }}>{lessonUiText("fillInTheBlanksInstruction")} <em>{lessonUiText("checkAnswers")}</em>.</p>
        <FillInTheBlanks renderText={(text, key) => renderInlineText(text, null, key)} />
        <hr className="rule" style={{ margin: "3rem 0 2rem", borderTop: "1px solid rgba(255,255,255,0.15)", background: "transparent" }} />
        <div className="dirA-two-col">
          <div>
            <h3 className="dirA-subhead dirA-subhead--dark">{lessonUiText("thinkingCritically")}</h3>
            <p>{renderInlineText(LESSON.review?.thinkingCritically, onOpen, "thinking-critically")}</p>
          </div>
          <div>
            <h3 className="dirA-subhead dirA-subhead--dark">{lessonUiText("takeItHome")}</h3>
            <p>{LESSON.review?.takeItHome}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="dirA-colophon">
      <div className="container" style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "1rem" }}>
        <span className="caps">{lessonUiText("lesson")} {LESSON.lesson || "1.1"} &nbsp;&middot;&nbsp; {LESSON_SHORT_TITLE || "Exploring Health and Wellness"}</span>
        <span className="caps" style={{ color: "var(--ink-soft)" }}>{lessonUiText("endOfLesson")}</span>
      </div>
    </footer>
  );
}

function SectionHead({ num, title, subtitle, dark, id }) {
  return (
    <div className="dirA-head" data-dark={dark ? "true" : undefined}>
      <div className="dirA-head__num">{num}</div>
      <div>
        <h2 id={id} className="dirA-head__title">
          {renderInlineText(title, null, `${id || "head"}-title`)}
        </h2>
        {subtitle && <div className="dirA-head__sub">{subtitle}</div>}
      </div>
    </div>
  );
}

window.DirectionA = DirectionA;
