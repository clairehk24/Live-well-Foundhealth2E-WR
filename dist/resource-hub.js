(function () {
  const root = document.documentElement;
  const page = document.body;

  if (!page || !page.classList.contains("page")) return;

  initVocabModal();
  initFillInTheBlanks();
  initMultipleChoiceQuizzes();

  function initVocabModal() {
    const cards = Array.from(document.querySelectorAll("[data-vocab-term]"));
    if (!cards.length) return;

    const terms = cards.map((card, index) => readTerm(card, index));
    cards.forEach((card, index) => {
      card.dataset.vocabIndex = String(index);
      card.addEventListener("click", () => openTerm(index));
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openTerm(index);
        }
      });
    });

    const modal = buildModal();
    let currentIndex = -1;
    let currentGroup = [];
    let previousFocus = null;
    let audio = null;

    function openTerm(index) {
      const term = terms[index];
      if (!term) return;
      currentIndex = index;
      currentGroup = cards
        .filter((card) => card.dataset.lessonId === term.lessonId)
        .map((card) => readTerm(card, Number(card.dataset.vocabIndex || 0)));
      if (modal.backdrop.hidden) previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setLanguage("es");
      renderTerm(term, index);
      modal.backdrop.hidden = false;
      document.querySelector(".hub-shell").inert = true;
      root.classList.add("has-modal-open");
      modal.closeButton.focus();
    }

    function closeTerm() {
      stopAudio();
      modal.backdrop.hidden = true;
      document.querySelector(".hub-shell").inert = false;
      root.classList.remove("has-modal-open");
      if (previousFocus) previousFocus.focus();
    }

    function move(delta) {
      if (!currentGroup.length) return;
      const groupIndex = currentGroup.findIndex((term) => term.index === currentIndex);
      const nextIndex = currentGroup[(groupIndex + delta + currentGroup.length) % currentGroup.length];
      if (!nextIndex) return;
      openTerm(nextIndex.index);
    }

    function stopAudio() {
      modal.audioButton.dataset.playing = "false";
      modal.audioButton.setAttribute("aria-pressed", "false");
      if (!audio) return;
      audio.pause();
      audio.currentTime = 0;
      audio = null;
    }

    function playAudio(src, button) {
      stopAudio();
      if (!src) return;
      if (button) { button.dataset.playing = "true"; button.setAttribute("aria-pressed", "true"); }
      audio = new Audio(resolveAssetUrl(src));
      const playingAudio = audio;
      audio.preload = "auto";
      audio.addEventListener("ended", () => {
        if (audio !== playingAudio) return;
        if (button) {
          button.dataset.playing = "false";
          button.textContent = "Reproducir";
          button.setAttribute("aria-pressed", "false");
        }
        audio = null;
      });
      audio.play().catch(() => {
        if (audio !== playingAudio) return;
        modal.error.textContent = "No se pudo reproducir el audio. Inténtalo de nuevo.";
        if (button) {
          button.dataset.playing = "false";
          button.textContent = "Reproducir";
          button.setAttribute("aria-pressed", "false");
        }
        audio = null;
      });
    }

    function renderTerm(term, index) {
      modal.error.textContent = "";
      const isEs = modal.langToggle.dataset.lang === "es";
      const word = isEs ? term.word_es : term.word;
      const definition = isEs ? term.def_es : term.def;
      const audioData = isEs ? term.audio.es : term.audio.en;
      const src = audioData?.path || "";
      const available = Boolean(audioData?.exists && src);
      const groupIndex = Math.max(
        0,
        currentGroup.findIndex((item) => item.index === index)
      );
      const groupCount = currentGroup.length || terms.length;
      const canNavigate = groupCount > 1;

      modal.count.textContent = `${String(groupIndex + 1).padStart(2, "0")} / ${String(groupCount).padStart(2, "0")}`;
      modal.word.textContent = word;
      modal.word.setAttribute("lang", isEs ? "es" : "en");
      modal.definition.textContent = definition;
      modal.definition.setAttribute("lang", isEs ? "es" : "en");
      modal.audioButton.dataset.playing = "false";
      modal.audioButton.textContent = available ? "Reproducir" : "No disponible";
      modal.audioButton.disabled = !available;
      modal.audioButton.setAttribute("aria-pressed", "false");
      modal.audioButton.dataset.src = src;
      modal.audioButton.setAttribute("aria-label", available ? `Reproducir audio: ${word}` : `Audio no disponible: ${word}`);
      modal.prevButton.disabled = !canNavigate;
      modal.nextButton.disabled = !canNavigate;
      modal.langToggle.setAttribute("aria-label", `Idioma de ${word}`);
      stopAudio();
    }

    function setLanguage(lang) {
      const nextLang = lang === "es" ? "es" : "en";
      modal.langToggle.dataset.lang = nextLang;
      modal.langEnButton.setAttribute("aria-pressed", nextLang === "en" ? "true" : "false");
      modal.langEsButton.setAttribute("aria-pressed", nextLang === "es" ? "true" : "false");
      modal.langEnButton.classList.toggle("is-active", nextLang === "en");
      modal.langEsButton.classList.toggle("is-active", nextLang === "es");
      if (currentIndex >= 0) renderTerm(terms[currentIndex], currentIndex);
    }

    modal.backdrop.addEventListener("click", (event) => {
      if (event.target === modal.backdrop) closeTerm();
    });

    modal.closeButton.addEventListener("click", closeTerm);
    modal.prevButton.addEventListener("click", () => move(-1));
    modal.nextButton.addEventListener("click", () => move(1));
    modal.langEnButton.addEventListener("click", () => setLanguage("en"));
    modal.langEsButton.addEventListener("click", () => setLanguage("es"));
    modal.audioButton.addEventListener("click", () => {
      const src = modal.audioButton.dataset.src || "";
      if (!src || modal.audioButton.disabled) return;

      const isPlaying = modal.audioButton.dataset.playing === "true";
      if (isPlaying) {
        stopAudio();
        modal.audioButton.dataset.playing = "false";
        modal.audioButton.textContent = "Reproducir";
        modal.audioButton.setAttribute("aria-pressed", "false");
        return;
      }

      modal.audioButton.dataset.playing = "true";
      modal.audioButton.textContent = "Detener";
      modal.audioButton.setAttribute("aria-pressed", "true");
      playAudio(src, modal.audioButton);
    });

    document.addEventListener("keydown", (event) => {
      if (modal.backdrop.hidden) return;
      if (event.key === "Tab") {
        const focusable = Array.from(modal.backdrop.querySelectorAll("button:not(:disabled)"));
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      } else if (event.key === "Escape") {
        closeTerm();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      }
    });

    function buildModal() {
      const backdrop = document.createElement("div");
      backdrop.className = "vocab-modal-backdrop";
      backdrop.hidden = true;
      backdrop.innerHTML = `
        <div class="vocab-modal" role="dialog" aria-modal="true" aria-labelledby="vocab-modal-word">
          <div class="vocab-modal__head">
            <span class="mono vocab-modal__count">01 / 01</span>
            <div class="vocab-modal__head-right">
              <div class="vocab-lang-toggle" role="group" aria-label="Idioma">
                <button type="button" class="vocab-lang-toggle__button is-active" aria-pressed="true" data-lang="en" aria-label="Inglés">EN</button>
                <button type="button" class="vocab-lang-toggle__button" aria-pressed="false" data-lang="es" aria-label="Español">ES</button>
              </div>
              <button type="button" class="ghost vocab-modal__close" aria-label="Cerrar diálogo">×</button>
            </div>
          </div>
          <div id="vocab-modal-word" class="vocab-modal__word"></div>
          <div class="vocab-modal__def"></div><p class="vocab-modal__error" role="status" aria-live="polite"></p>
          <div class="vocab-modal__audio">
            <button type="button" class="vocab-audio-btn" disabled>No disponible</button>
          </div>
          <div class="vocab-modal__nav">
            <button type="button" class="ghost" data-nav="prev">← Anterior</button>
            <span class="mono vocab-modal__hint">ESC para cerrar · ← → para navegar</span>
            <button type="button" class="ghost" data-nav="next">Siguiente →</button>
          </div>
        </div>`;
      document.body.appendChild(backdrop);

      const modal = {
        backdrop,
        count: backdrop.querySelector(".vocab-modal__count"),
        word: backdrop.querySelector(".vocab-modal__word"),
        definition: backdrop.querySelector(".vocab-modal__def"),
        error: backdrop.querySelector(".vocab-modal__error"),
        audioButton: backdrop.querySelector(".vocab-audio-btn"),
        closeButton: backdrop.querySelector(".vocab-modal__close"),
        prevButton: backdrop.querySelector('[data-nav="prev"]'),
        nextButton: backdrop.querySelector('[data-nav="next"]'),
        langToggle: backdrop.querySelector(".vocab-lang-toggle"),
        langEnButton: backdrop.querySelector('.vocab-lang-toggle__button[data-lang="en"]'),
        langEsButton: backdrop.querySelector('.vocab-lang-toggle__button[data-lang="es"]'),
      };

      return modal;
    }
  }

  function initFillInTheBlanks() {
    const quizzes = Array.from(document.querySelectorAll("[data-fib-quiz]"));
    quizzes.forEach((quiz) => {
      const questions = Array.from(quiz.querySelectorAll(".fib-question"));
      const status = quiz.parentElement?.querySelector(".quiz-status");
      const buttons = {
        check: quiz.parentElement?.querySelector('[data-quiz-action="check"]'),
        reveal: quiz.parentElement?.querySelector('[data-quiz-action="reveal"]'),
        reset: quiz.parentElement?.querySelector('[data-quiz-action="reset"]'),
      };

      const state = {
        checked: false,
        revealed: false,
      };

      const norm = (value) => String(value || "").trim().toLocaleLowerCase("es");

      buttons.check?.addEventListener("click", () => {
        state.checked = true;
        state.revealed = false;
        let correctCount = 0;
        let gradableCount = 0;

        questions.forEach((question) => {
          const answers = readJsonAttr(question.dataset.answers, []);
          const inputs = Array.from(question.querySelectorAll("input.fib-input"));
          const allFilled = inputs.every((input) => input.value.trim().length > 0);

          if (!answers.length) {
            question.dataset.state = "";
            updateFibFeedback(question, "No se califica automáticamente.");
            return;
          }

          gradableCount += 1;

          if (!allFilled) {
            question.dataset.state = "";
            inputs.forEach((input) => { input.dataset.state = ""; });
            updateFibFeedback(question, "No has ingresado una respuesta");
            return;
          }

          const isCorrect = answers.every((accepted, blankIndex) => {
            const alternatives = readJsonAttr(question.dataset.accepts, []);
            const extra = answers.length === 1 ? alternatives : (alternatives[blankIndex] || []);
            const acceptedList = [accepted, ...extra];
            return acceptedList.map(norm).includes(norm(inputs[blankIndex]?.value));
          });

          question.dataset.state = isCorrect ? "correct" : "wrong";
          inputs.forEach((input) => {
            input.dataset.state = question.dataset.state;
          });
          updateFibFeedback(question, isCorrect ? "CORRECTO." : "INCORRECTO.");
          if (isCorrect) correctCount += 1;
        });

        if (status) {
          status.textContent = gradableCount > 0 ? `${correctCount} de ${gradableCount} correctas.` : "";
        }
      });

      buttons.reveal?.addEventListener("click", () => {
        state.revealed = true;
        state.checked = false;
        questions.forEach((question) => {
          const answers = readJsonAttr(question.dataset.answers, []);
          const inputs = Array.from(question.querySelectorAll("input.fib-input"));
          inputs.forEach((input, blankIndex) => {
            const answer = Array.isArray(answers[blankIndex]) ? answers[blankIndex][0] : answers[blankIndex];
            input.value = answer || "";
            input.dataset.state = "revealed";
          });
          question.dataset.state = answers.length ? "correct" : "";
          updateFibFeedback(question, answers.length ? "Se muestran las respuestas correctas." : "No se califica automáticamente.");
        });
        if (status) status.textContent = "Se muestran las respuestas correctas.";
      });

      buttons.reset?.addEventListener("click", () => {
        state.checked = false;
        state.revealed = false;
        questions.forEach((question) => {
          question.dataset.state = "";
          Array.from(question.querySelectorAll("input.fib-input")).forEach((input) => {
            input.value = "";
            input.dataset.state = "";
          });
          updateFibFeedback(question, "");
        });
        if (status) status.textContent = "";
      });
    });
  }

  function initMultipleChoiceQuizzes() {
    const quizzes = Array.from(document.querySelectorAll("[data-mcq-quiz]"));
    quizzes.forEach((quiz) => {
      const questions = Array.from(quiz.querySelectorAll(".mcq-question"));
      const status = quiz.parentElement?.querySelector(".quiz-status");
      const buttons = {
        check: quiz.parentElement?.querySelector('[data-quiz-action="check"]'),
        reveal: quiz.parentElement?.querySelector('[data-quiz-action="reveal"]'),
        reset: quiz.parentElement?.querySelector('[data-quiz-action="reset"]'),
      };
      const state = {
        checked: false,
        revealed: false,
      };

      buttons.check?.addEventListener("click", () => {
        state.checked = true;
        state.revealed = false;
        let correctCount = 0;
        let gradableCount = 0;
        let answeredCount = 0;

        questions.forEach((question) => {
          const correctAnswer = (question.dataset.correctAnswer || "").trim().toLowerCase();
          const selected = question.querySelector('input[type="radio"]:checked')?.value || "";
          const feedback = question.querySelector(".mcq-question__feedback");

          if (!correctAnswer) {
            feedback.textContent = "No se califica automáticamente.";
            question.dataset.state = "";
            return;
          }

          gradableCount += 1;
          if (selected) answeredCount += 1;

          if (!selected) {
            question.dataset.state = "";
            feedback.textContent = "No has ingresado una respuesta";
            return;
          }

          const isCorrect = selected === correctAnswer;
          question.dataset.state = isCorrect ? "correct" : "wrong";
          feedback.textContent = isCorrect ? "CORRECTO." : "INCORRECTO.";
          if (isCorrect) correctCount += 1;
        });

        if (status) {
          status.textContent = gradableCount > 0
            ? `${correctCount} de ${gradableCount} correctas. ${answeredCount} de ${questions.length} preguntas respondidas.`
            : `${answeredCount} de ${questions.length} respondidas.`;
        }
      });

      buttons.reveal?.addEventListener("click", () => {
        state.checked = false;
        state.revealed = true;
        questions.forEach((question) => {
          const correctAnswer = (question.dataset.correctAnswer || "").trim().toLowerCase();
          const inputs = Array.from(question.querySelectorAll('input[type="radio"]'));
          inputs.forEach((input) => {
            input.checked = input.value === correctAnswer;
          });
          const feedback = question.querySelector(".mcq-question__feedback");
          const choiceText = question.querySelector(`input[value="${cssEscape(correctAnswer)}"]`)?.closest("label")?.querySelector(".mcq-choice__text")?.textContent || "";
          feedback.textContent = correctAnswer ? `RESPUESTA CORRECTA: ${correctAnswer}. ${choiceText}`.trim() : "No se califica automáticamente.";
          question.dataset.state = correctAnswer ? "correct" : "";
        });
        if (status) status.textContent = "Se muestran las respuestas correctas.";
      });

      buttons.reset?.addEventListener("click", () => {
        state.checked = false;
        state.revealed = false;
        questions.forEach((question) => {
          question.dataset.state = "";
          Array.from(question.querySelectorAll('input[type="radio"]')).forEach((input) => {
            input.checked = false;
          });
          const feedback = question.querySelector(".mcq-question__feedback");
          feedback.textContent = "";
        });
        if (status) status.textContent = "";
      });
    });
  }

  function readTerm(card, index) {
    return {
      index,
      lessonId: card.dataset.lessonId || "",
      word: card.dataset.word || "",
      word_es: card.dataset.wordEs || "",
      def: card.dataset.def || "",
      def_es: card.dataset.defEs || "",
      audio: {
        en: {
          path: card.dataset.audioEn || "",
          exists: card.dataset.audioEnExists === "true",
        },
        es: {
          path: card.dataset.audioEs || "",
          exists: card.dataset.audioEsExists === "true",
        },
      },
    };
  }

  function updateFibFeedback(question, message) {
    const feedback = question.querySelector(".fib-question__feedback");
    if (feedback) feedback.textContent = message || "";
  }

  function readJsonAttr(value, fallback) {
    if (!value) return fallback;
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, "\\$&");
  }

  function resolveAssetUrl(src) {
    try {
      return new URL(src, window.location.href).href;
    } catch {
      return src;
    }
  }
})();
