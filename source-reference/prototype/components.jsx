/* global React */
const { useState, useEffect, useRef } = React;

const LESSON_DATA = window.__LESSON_DATA__ || {};
const DEFAULT_LOCALE = String(LESSON_DATA.locale || document.documentElement.lang || "en").toLowerCase();

function localizedText(en, es) {
  return DEFAULT_LOCALE.startsWith("es") ? es : en;
}

const FALLBACK_VOCAB = [
  {
    word: "diagnosis",
    def: "A decision reached by a medical professional when a person has a disease or illness.",
    audio_en: "audio/diagnosis_en.mp3",
    audio_es: "audio/diagnosis_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "diagnóstico",
    def_es: "Una decisión a la que llega un profesional médico cuando una persona padece una enfermedad o dolencia.",
  },
  {
    word: "disease",
    def: "Something that causes the body to not function properly.",
    audio_en: "audio/disease_en.mp3",
    audio_es: "audio/disease_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "enfermedad",
    def_es: "Algo que hace que el cuerpo no funcione correctamente.",
  },
  {
    word: "health",
    def: "The state of being free of illness or disease.",
    audio_en: "audio/health_en.mp3",
    audio_es: "audio/health_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "salud",
    def_es: "El estado de estar libre de enfermedades o dolencias.",
  },
  {
    word: "heredity",
    def: "The passing of characteristics from parent to child.",
    audio_en: "audio/heredity_en.mp3",
    audio_es: "audio/heredity_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "herencia",
    def_es: "El traspaso de características de un padre a su hijo.",
  },
  {
    word: "illness",
    def: "The state of not feeling well or not being fully healthy.",
    audio_en: "audio/illness_en.mp3",
    audio_es: "audio/illness_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "enfermedad",
    def_es: "El estado de no sentirse bien o no estar plenamente sano.",
  },
  {
    word: "quality of life",
    def: "How healthy, happy, and fulfilling your daily life is, regardless of disease or disability status.",
    audio_en: "audio/quality_of_life_en.mp3",
    audio_es: "audio/quality_of_life_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "calidad de vida",
    def_es: "Cuán saludable, feliz y gratificante es tu vida diaria independientemente de su estado de enfermedad o discapacidad.",
  },
  {
    word: "wellness",
    def: "Positive component of health that involves having a good quality of life and a good sense of well-being.",
    audio_en: "audio/wellness_en.mp3",
    audio_es: "audio/wellness_es.mp3",
    audio_en_exists: false,
    audio_es_exists: false,
    word_es: "bienestar",
    def_es: "Componente positivo de la salud que implica tener una buena calidad de vida y sentirse bien.",
  },
];

const FALLBACK_REVIEW = [
  { q: "When someone is free of disease, we say that they are ____.", answers: ["healthy"], accepts: ["health"] },
  { q: "The five components of ____ are physical, emotional, social, spiritual, and intellectual.", answers: ["wellness"] },
  { q: "When someone is not feeling well, we usually say that person has a(n) ____.", answers: ["illness"] },
  { q: "A(n) ____ is the process a medical professional uses to determine the nature of a disease.", answers: ["diagnosis"] },
  { q: "The third stage in the stages of change model is ____.", answers: ["preparation"] },
  { q: "____ is the passing of characteristics from parent to child.", answers: ["heredity"] },
  { q: "When you have a healthy, happy, and fulfilling life, we say that you have a good ____ of life.", answers: ["quality"], accepts: ["quality of life"] },
  { q: "A(n) ____ causes the body to not function correctly.", answers: ["disease"] },
];

function resolvePrototypeAssetPath(path = "") {
  if (window.__ASSET_MODE__ === "package") return path;
  if (path.startsWith("images/")) return `../assets/${path}`;
  if (path.startsWith("audio/")) return `../assets/${path}`;
  if (path.startsWith("documents/")) return `../assets/${path}`;
  return path;
}

function findVocabTerm(word = "") {
  const normalized = normalizeGlossaryKey(word);
  if (!normalized) return null;

  let match = VOCAB_LOOKUP.get(normalized);
  if (match) return match;

  if (normalized.endsWith("ies")) {
    match = VOCAB_LOOKUP.get(`${normalized.slice(0, -3)}y`);
    if (match) return match;
  }

  if (normalized.endsWith("s")) {
    match = VOCAB_LOOKUP.get(normalized.slice(0, -1));
  }

  return match || null;
}

function normalizeGlossaryKey(value = "") {
  return String(value).trim().toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[‐‑‒–—―]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ");
}

function normalizeReviewItem(item) {
  const q = String(item?.q || "");
  const gradable = item?.gradable !== false && Array.isArray(item?.answers) && item.answers.length > 0;
  if (!gradable) {
    return {
      q,
      answers: [],
      accepts: [],
      gradable: false,
    };
  }

  const answers = item.answers
    .map((value) => String(value || "").trim())
    .filter(Boolean);

  if (!answers.length) {
    return {
      q,
      answers: [],
      accepts: [],
      gradable: false,
    };
  }

  return {
    q,
    answers,
    accepts: buildAcceptedSets(answers, item.accepts),
    gradable: true,
  };
}

function deriveVocab(lessonData) {
  const terms = lessonData?.overview?.resolvedTerms;
  if (!Array.isArray(terms) || !terms.length) return FALLBACK_VOCAB;

  return terms.map(normalizeVocabTerm);
}

function normalizeVocabTerm(term) {
  return {
    word: term.word,
    def: term.def,
    surface: term.surface,
    audio: {
      en: {
        path: resolvePrototypeAssetPath(term.audio?.en?.path || ""),
        exists: term.audio?.en?.exists ?? false,
      },
      es: {
        path: resolvePrototypeAssetPath(term.audio?.es?.path || ""),
        exists: term.audio?.es?.exists ?? false,
      },
    },
    audio_en: resolvePrototypeAssetPath(term.audio?.en?.path || ""),
    audio_es: resolvePrototypeAssetPath(term.audio?.es?.path || ""),
    audio_en_exists: term.audio?.en?.exists ?? false,
    audio_es_exists: term.audio?.es?.exists ?? false,
    word_es: term.word_es,
    def_es: term.def_es,
  };
}

function normalizeReviewPrompt(prompt) {
  return prompt.replace(/\\_/g, "_").replace(/_+/g, "____");
}

function deriveReview(lessonData) {
  const prompts = lessonData?.review?.reviewingConcepts;
  if (!Array.isArray(prompts) || !prompts.length) return FALLBACK_REVIEW.map(normalizeReviewItem);
  const answerEntries = Array.isArray(lessonData?.review?.reviewingConceptAnswers)
    ? lessonData.review.reviewingConceptAnswers
    : [];

  return prompts.map((prompt, index) => {
    const entry = answerEntries[index];
    if (!entry || !Array.isArray(entry.answers) || entry.answers.length === 0) {
      return normalizeReviewItem({
        q: normalizeReviewPrompt(prompt),
        gradable: false,
      });
    }
    return normalizeReviewItem({
      q: normalizeReviewPrompt(prompt),
      answers: entry.answers,
      accepts: entry.accepts,
      gradable: true,
    });
  });
}

function buildAcceptedSets(answers, accepts) {
  const sets = answers.map((answer) => [answer]);

  if (!Array.isArray(accepts) || accepts.length === 0) {
    return sets;
  }

  if (answers.length === 1) {
    for (const value of accepts) {
      if (typeof value !== "string") continue;
      const trimmed = value.trim();
      if (!trimmed) continue;
      sets[0].push(trimmed);
    }
    return dedupeAcceptedSets(sets);
  }

  for (let index = 0; index < answers.length; index += 1) {
    const acceptSet = accepts[index];
    if (Array.isArray(acceptSet)) {
      for (const value of acceptSet) {
        if (typeof value !== "string") continue;
        const trimmed = value.trim();
        if (!trimmed) continue;
        sets[index].push(trimmed);
      }
      continue;
    }
    if (typeof acceptSet === "string") {
      const trimmed = acceptSet.trim();
      if (trimmed) sets[index].push(trimmed);
    }
  }

  return dedupeAcceptedSets(sets);
}

function dedupeAcceptedSets(sets) {
  return sets.map((set) => {
    const seen = new Set();
    const deduped = [];
    for (const value of set) {
      const key = String(value).trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      deduped.push(String(value).trim());
    }
    return deduped;
  });
}

function shouldCapitalizeRevealedBlank(parts, blankIndex) {
  const prefix = String(parts?.[blankIndex] || "");
  if (!prefix.trim()) return true;
  return /[.?!](?:["')\]]+)?\s*$/.test(prefix);
}

function capitalizeFirstDisplayLetter(value) {
  const text = String(value || "");
  if (!text) return text;
  if (!/^[a-z]/.test(text)) return text;
  return text[0].toUpperCase() + text.slice(1);
}

const VOCAB = deriveVocab(LESSON_DATA);
const INLINE_VOCAB = Array.isArray(LESSON_DATA.inlineGlossaryTerms)
  ? LESSON_DATA.inlineGlossaryTerms.map(normalizeVocabTerm)
  : [];
const VOCAB_LOOKUP = new Map();
for (const term of [...VOCAB, ...INLINE_VOCAB]) {
  for (const surface of [term.word, term.word_es, term.surface]) {
    const key = normalizeGlossaryKey(surface);
    if (key && !VOCAB_LOOKUP.has(key)) VOCAB_LOOKUP.set(key, term);
  }
}
const REVIEW = deriveReview(LESSON_DATA);

function Flashcard({ word, word_es, def, def_es, onClick }) {
  const [flipped, setFlipped] = useState(false);
  const displayWord = DEFAULT_LOCALE.startsWith("es") ? (word_es || word) : word;
  const displayDef = DEFAULT_LOCALE.startsWith("es") ? (def_es || def) : def;
  const handle = () => { if (onClick) onClick(); else setFlipped((f) => !f); };
  return (
    <div
      className={`flashcard${displayWord.length > 65 ? " flashcard--extra-long" : ""}`}
      data-flipped={flipped}
      role="button"
      tabIndex={0}
      aria-label={flipped ? `${displayWord}: ${displayDef}` : `${localizedText("Flashcard", "Tarjeta")} ${displayWord}. ${localizedText("Tap to reveal definition.", "Toca para ver la definición.")}`}
      onClick={handle}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handle(); } }}
    >
      <div className="flashcard__inner">
        <div className="flashcard__face flashcard__face--front">
          <span className="flashcard__hint">{localizedText("Term · tap to open", "Término · toca para abrir")}</span>
          <span className={`flashcard__word${displayWord.length > 30 ? " flashcard__word--long" : ""}`} lang={DEFAULT_LOCALE.startsWith("es") ? "es" : "en"}>{displayWord}</span>
        </div>
        <div className="flashcard__face flashcard__face--back">
          <span className="flashcard__hint">{localizedText("Definition", "Definición")}</span>
          <span className="flashcard__def" lang={DEFAULT_LOCALE.startsWith("es") ? "es" : "en"}>{displayDef}</span>
        </div>
      </div>
    </div>
  );
}

function VocabGrid({ onOpen }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.9rem" }}>
      {VOCAB.map((v) => <Flashcard key={v.word} {...v} onClick={onOpen ? () => onOpen(v) : null} />)}
    </div>
  );
}

function AudioButton({ src, label, available }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!available || !src) {
      audioRef.current = null;
      setPlaying(false);
      return undefined;
    }

    const audio = new Audio(src);
    audioRef.current = audio;
    const onEnd = () => setPlaying(false);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("ended", onEnd);
      audio.pause();
    };
  }, [available, src]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!available || !audio) return;
    if (playing) {
      audio.pause();
      audio.currentTime = 0;
      setPlaying(false);
    } else {
      audio.play().catch(() => setPlaying(false));
      setPlaying(true);
    }
  };

  return (
    <button
      className={`vocab-audio-btn${playing ? " vocab-audio-btn--playing" : ""}`}
      onClick={toggle}
      aria-label={available ? (playing ? `Stop audio: ${label}` : `Play audio: ${label}`) : `Audio unavailable: ${label}`}
      aria-pressed={available ? playing : false}
      disabled={!available}
    >
      <span className="vocab-audio-btn__icon" aria-hidden="true">
        {available ? (playing ? "■" : "▶") : "×"}
      </span>
      <span>{available ? (playing ? "Stop" : "Play") : "Unavailable"}</span>
    </button>
  );
}

function VocabModal({ term, onClose, onPrev, onNext, inline = false }) {
  const modalRef = useRef(null);
  const [lang, setLang] = useState(DEFAULT_LOCALE.startsWith("es") ? "es" : "en");

  const isES = lang === "es";
  const displayWord = isES ? term?.word_es : term?.word;
  const displayDef = isES ? term?.def_es : term?.def;
  const audioData = isES ? term?.audio?.es : term?.audio?.en;
  const audioSrc = audioData?.path || (isES ? term?.audio_es : term?.audio_en);
  const audioAvailable = audioData?.exists ?? (isES ? term?.audio_es_exists : term?.audio_en_exists);
  const audioLabel = `${displayWord}: ${displayDef}`;

  const prevTermRef = useRef(null);
  useEffect(() => {
    if (term && !prevTermRef.current) setLang(DEFAULT_LOCALE.startsWith("es") ? "es" : "en");
    prevTermRef.current = term;
  }, [term]);

  useEffect(() => {
    if (!term) return undefined;
    const firstFocusable = modalRef.current?.querySelector('button, [tabindex]:not([tabindex="-1"])');
    firstFocusable?.focus();

    const handleKeyDown = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === "ArrowLeft") { onPrev(); return; }
      if (e.key === "ArrowRight") { onNext(); return; }
      if (e.key === "Tab" && modalRef.current) {
        const focusable = Array.from(modalRef.current.querySelectorAll('button, [tabindex]:not([tabindex="-1"])'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [term, onClose, onPrev, onNext]);

  if (!term) return null;
  const idx = VOCAB.findIndex((v) => v.word === term.word);

  return (
    <div className="vocab-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="vocab-modal-word">
      <div className="vocab-modal" ref={modalRef} onClick={(e) => e.stopPropagation()}>
        <div className="vocab-modal__head">
          <span className="mono vocab-modal__count">{String(idx + 1).padStart(2, "0")} / {String(VOCAB.length).padStart(2, "0")}</span>
          <div className="vocab-modal__head-right">
            <div className="vocab-lang-toggle" role="group" aria-label="Language">
              <button
                className={`vocab-lang-toggle__btn${!isES ? " vocab-lang-toggle__btn--active" : ""}`}
                aria-pressed={!isES}
                onClick={() => setLang("en")}
              >EN</button>
              <button
                className={`vocab-lang-toggle__btn${isES ? " vocab-lang-toggle__btn--active" : ""}`}
                aria-pressed={isES}
                onClick={() => setLang("es")}
              >ES</button>
            </div>
            <button className="ghost vocab-modal__close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        <div id="vocab-modal-word" className={`vocab-modal__word${displayWord.length > 65 ? " vocab-modal__word--long" : ""}`} lang={isES ? "es" : "en"}>
          {displayWord}
        </div>

        <div className="vocab-modal__def" lang={isES ? "es" : "en"}>
          {displayDef}
        </div>

        <div className="vocab-modal__audio">
          <AudioButton src={audioSrc} label={audioLabel} available={Boolean(audioAvailable && audioSrc)} />
        </div>

        {!inline && (
          <div className="vocab-modal__nav">
            <button onClick={onPrev} aria-label="Previous term">← Previous</button>
            <span className="mono" style={{ color: "var(--ink-soft)", fontSize: "0.72rem", letterSpacing: "0.15em" }}>ESC to close · ← → to navigate</span>
            <button onClick={onNext} aria-label="Next term">Next →</button>
          </div>
        )}
      </div>
    </div>
  );
}

const STAGES = [
  { name: "Precontemplation", tag: "Stage 1 · no intention",
    desc: "A person refuses to recognize that change is necessary. For example, a person who smokes or uses nicotine may deny the need to stop.",
    quote: "\u201CI have no intention to stop.\u201D" },
  { name: "Contemplation", tag: "Stage 2 · thinking about it",
    desc: "A person has thought about making a change but has not taken steps to implement it.",
    quote: "\u201CI\u2019m thinking about stopping.\u201D" },
  { name: "Preparation", tag: "Stage 3 · planning",
    desc: "A person has not only thought about changing but also taken steps toward making the change — for example, downloading an app that explains steps to quitting and provides supports for their efforts.",
    quote: "\u201CHere\u2019s my plan.\u201D" },
  { name: "Action", tag: "Stage 4 · doing it",
    desc: "The person has made some changes but still needs to make more — they might have cut down the number of cigarettes or cartridges per day, or even stopped smoking or vaping for a few days.",
    quote: "\u201CI\u2019ve started. Some days are harder than others.\u201D" },
  { name: "Maintenance", tag: "Stage 5 · sustaining",
    desc: "The person has made a definitive change and is sticking with it — for example, they might have stopped smoking or vaping for six months or more. The person is adopting the healthy behavior on a regular basis.",
    quote: "\u201CThis is just who I am now.\u201D" },
];

function StagesInteractive() {
  const [active, setActive] = useState(0);
  const s = STAGES[active];
  return (
    <div className="stages">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "1rem" }}>
        <span className="caps" style={{ color: "var(--accent)" }}>Figure 1.3 · Interactive</span>
        <span className="caps" style={{ color: "var(--ink-soft)" }}>Stages of Health Behavior</span>
      </div>
      <div className="stages__track" role="tablist" aria-label="Stages of behavior change">
        {STAGES.map((st, i) => (
          <button key={st.name} className="stages__step" role="tab" aria-selected={active === i} onClick={() => setActive(i)}>
            <span className="num">Stage {i + 1}</span>
            <span className="name">{st.name}</span>
          </button>
        ))}
      </div>
      <div className="stages__body">
        <div>
          <span className="stages__body-tag">{s.tag}</span>
          <h4 className="stages__body-title">{s.name}</h4>
          <p className="stages__body-desc">{s.desc}</p>
        </div>
        <blockquote className="stages__body-quote">{s.quote}</blockquote>
      </div>
    </div>
  );
}

function FillInTheBlanks({ renderText = (text) => text } = {}) {
  const [answers, setAnswers] = useState(REVIEW.map((item) => Array(item.answers.length).fill("")));
  const [states, setStates] = useState(Array(REVIEW.length).fill(""));
  const [revealed, setRevealed] = useState(false);
  const gradableCount = REVIEW.filter((item) => item.gradable !== false).length;
  const norm = (s) => s.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "");

  const check = () => {
    const next = REVIEW.map((r, i) => {
      if (r.gradable === false) return "";
      const userAnswers = answers[i].map(norm);
      if (userAnswers.some((answer) => !answer)) return "";
      const accepts = r.accepts.map((acceptSet) => acceptSet.map(norm));
      return accepts.every((acceptSet, blankIndex) => acceptSet.includes(userAnswers[blankIndex])) ? "correct" : "wrong";
    });
    setStates(next);
  };

  const reveal = () => {
    setAnswers(REVIEW.map((r) => (r.gradable === false ? [] : [...r.answers])));
    setStates(REVIEW.map((r) => (r.gradable === false ? "" : "correct")));
    setRevealed(true);
  };

  const reset = () => {
    setAnswers(REVIEW.map((item) => Array(item.answers.length).fill("")));
    setStates(Array(REVIEW.length).fill(""));
    setRevealed(false);
  };

  const correctCount = states.filter((s) => s === "correct").length;

  const renderQ = (q, i) => {
    const parts = q.split("____");
    const reviewItem = REVIEW[i];
    const isGradable = reviewItem?.gradable !== false;
    return (
      <li key={i} style={{ marginBottom: "0.9rem", fontFamily: "var(--serif)", fontSize: "1.02rem", lineHeight: 1.7 }}>
        <span className="mono fitb-q-num" style={{ fontSize: "0.72rem", marginRight: "0.6rem" }}>
          {String(i + 1).padStart(2, "0")}
        </span>
        {parts.map((part, partIndex) => (
          <React.Fragment key={`${i}-${partIndex}`}>
            {renderText(part, `fitb-${i}-${partIndex}`)}
            {partIndex < parts.length - 1 && (
              isGradable ? (
                (() => {
                  const value = answers[i]?.[partIndex] ?? "";
                  const officialAnswer = reviewItem?.answers?.[partIndex] || "";
                  const revealedBlank = revealed && Boolean(officialAnswer) && value === officialAnswer;
                  const expandForAnswer = revealedBlank || (states[i] === "correct" && Boolean(value));
                  const displayValue = (
                    revealedBlank && shouldCapitalizeRevealedBlank(parts, partIndex)
                      ? capitalizeFirstDisplayLetter(value)
                      : value
                  );
                  const answerCh = `${Math.min(Math.max(String(value).length + 2, 11), 32)}ch`;

                  return (
                    <input
                      className={`fitb-input${expandForAnswer ? " fitb-input--revealed" : ""}`}
                      style={expandForAnswer ? { "--answer-ch": answerCh } : undefined}
                      type="text"
                      value={displayValue}
                      data-state={states[i]}
                      onChange={(e) => {
                        const next = answers.map((row) => [...row]);
                        if (!Array.isArray(next[i])) next[i] = [];
                        next[i][partIndex] = e.target.value;
                        setAnswers(next);
                        if (states[i]) {
                          const nextStates = [...states];
                          nextStates[i] = "";
                          setStates(nextStates);
                        }
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter") check(); }}
                      aria-label={`Blank ${partIndex + 1} for question ${i + 1}: ${q.replace(/____/g, "blank").replace(/\*/g, "")}`}
                    />
                  );
                })()
              ) : (
                <span
                  aria-hidden="true"
                  style={{
                    borderBottom: "2px solid currentColor",
                    display: "inline-block",
                    margin: "0 0.15em",
                    minWidth: "8ch",
                    transform: "translateY(0.12em)",
                  }}
                />
              )
            )}
          </React.Fragment>
        ))}
        {isGradable && states[i] === "correct" && <span className="fitb-indicator fitb-indicator--correct" aria-hidden="true">✓</span>}
        {isGradable && states[i] === "wrong" && <span className="fitb-indicator fitb-indicator--wrong" aria-hidden="true">✗</span>}
        {!isGradable && (
          <span className="caps" style={{ marginLeft: "0.6rem", color: "var(--ink-soft)", fontSize: "0.68rem" }}>
            Not auto-graded
          </span>
        )}
      </li>
    );
  };

  return (
    <div>
      <ol style={{ listStyle: "none", padding: 0, margin: "0 0 1.5rem" }}>{REVIEW.map((r, i) => renderQ(r.q, i))}</ol>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
        <button className="primary" onClick={check}>{localizedText("Check answers", "Comprobar respuestas")}</button>
        <button onClick={reveal}>{localizedText("Reveal all", "Mostrar todo")}</button>
        <button className="ghost" onClick={reset}>{localizedText("Reset", "Restablecer")}</button>
        <span role="status" aria-live="polite" className="caps fitb-score" style={{ marginLeft: "0.5rem" }}>
          {states.some((s) => s) && !revealed && gradableCount > 0
            ? localizedText(`${correctCount} of ${gradableCount} correct`, `${correctCount} de ${gradableCount} correctas.`)
            : ""}
        </span>
      </div>
    </div>
  );
}

const ACCENTS = [
  { name: "Deep Blue", value: "#2E6FA3" },
  { name: "Teal", value: "#6FB7C8" },
  { name: "Light Aqua", value: "#BFE3E8" },
  { name: "Dark Gray", value: "#5A5A5A" },
  { name: "Light Gray", value: "#D9D9D9" },
];

function TweaksPanel({ open, tweaks, setTweaks, onClose }) {
  if (!open) return null;
  return (
    <div className="tweaks-panel" data-open="true" role="dialog" aria-label="Tweaks">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h4>Tweaks</h4>
        <button className="ghost" style={{ padding: "0.25rem 0.5rem", fontSize: "0.7rem" }} onClick={onClose}>Close</button>
      </div>
      <div className="group">
        <h4 style={{ marginBottom: "0.45rem" }}>Accent color</h4>
        <div className="swatches">
          {ACCENTS.map((a) => (
            <button key={a.value} className="swatch" style={{ background: a.value }} title={a.name} aria-label={`Accent: ${a.name}`} aria-pressed={tweaks.accent === a.value} onClick={() => setTweaks({ ...tweaks, accent: a.value })} />
          ))}
        </div>
      </div>
      <div className="group">
        <h4 style={{ marginBottom: "0.45rem" }}>Density</h4>
        <div className="density-opts">
          {["compact", "comfy", "airy"].map((d) => (
            <button key={d} aria-pressed={tweaks.density === d} onClick={() => setTweaks({ ...tweaks, density: d })}>{d}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

function GlossTerm({ word, children, onOpen, bold = true }) {
  const term = findVocabTerm(word);
  if (!term) return bold ? <strong>{children}</strong> : <>{children}</>;
  const link = (
      <button
        className="gloss-term"
        style={bold ? undefined : { fontWeight: "inherit" }}
        onClick={() => onOpen(term)}
        aria-label={DEFAULT_LOCALE.startsWith("es")
          ? `Abrir definición: ${term.word_es || term.word}`
          : `Open definition: ${term.word}`}
      >
        {children}
      </button>
  );
  return bold ? <strong>{link}</strong> : link;
}

Object.assign(window, {
  Flashcard, VocabGrid, VocabModal, StagesInteractive, FillInTheBlanks, TweaksPanel, GlossTerm,
  VOCAB, STAGES, REVIEW, ACCENTS, findGlossaryVocabTerm: findVocabTerm,
});
