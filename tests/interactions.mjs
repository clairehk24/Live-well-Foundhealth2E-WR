import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createDocument, Element } from './dom-harness.mjs';

const script = fs.readFileSync('dist/resource-hub.js', 'utf8');
const result = {method:'Node VM with a small DOM harness; not browser QA', chapters:0, lessonQuizzes:0,
  chapterQuizzes:0, approvedVariants:0, modals:0, audioSelections:0, checks:[]};
const toc = JSON.parse(fs.readFileSync('content/es/toc.json', 'utf8'));
for (const {number: chapter} of toc.units.flatMap(u => u.chapters)) {
  const document = createDocument(fs.readFileSync(`dist/chapter-${chapter}.html`, 'utf8'));
  const audioCalls = [];
  class Audio {
    constructor(src) { this.src=src; this.listeners={}; audioCalls.push(this); }
    addEventListener(type, callback) {this.listeners[type]=callback;}
    play() {this.played=true; return Promise.resolve();}
    pause() {this.paused=true;}
  }
  vm.runInNewContext(script, {document, window:{location:{href:`http://localhost/nested/chapter-${chapter}.html`}}, HTMLElement:Element, Audio, URL});
  for (const quiz of document.querySelectorAll('[data-fib-quiz]')) {
    const section = quiz.parentElement;
    const check = () => section.querySelector('[data-quiz-action="check"]').dispatch('click');
    const reset = () => section.querySelector('[data-quiz-action="reset"]').dispatch('click');
    check();
    for (const question of quiz.querySelectorAll('.fib-question')) assert.equal(question.querySelector('.fib-question__feedback').textContent, 'No has ingresado una respuesta');
    section.querySelector('[data-quiz-action="reveal"]').dispatch('click');
    check();
    for (const question of quiz.querySelectorAll('.fib-question')) assert.equal(question.dataset.state, 'correct');
    for (const question of quiz.querySelectorAll('.fib-question')) {
      const answers = JSON.parse(question.dataset.answers);
      const alternatives = JSON.parse(question.dataset.accepts);
      const inputs = question.querySelectorAll('input.fib-input');
      for (let blank=0; blank<inputs.length; blank++) {
        inputs[blank].value = '  ' + answers[blank].toLocaleUpperCase('es') + '  ';
        check(); assert.equal(question.dataset.state, 'correct');
        const variants = answers.length === 1 ? alternatives : alternatives[blank] || [];
        for (const value of variants) {
          inputs[blank].value = value;
          check(); assert.equal(question.dataset.state, 'correct'); result.approvedVariants++;
        }
        inputs[blank].value = answers[blank];
      }
    }
    const first = quiz.querySelector('input.fib-input');
    // Reject unapproved punctuation, accent removal and internal-space variants.
    for (const question of quiz.querySelectorAll('.fib-question')) {
      const primary = JSON.parse(question.dataset.answers);
      const alternatives = JSON.parse(question.dataset.accepts);
      const inputs = question.querySelectorAll('input.fib-input');
      inputs.forEach((input, i) => { input.value = primary[i]; });
      for (let i=0; i<primary.length; i++) {
        const allowed = [primary[i], ...(primary.length===1 ? alternatives : alternatives[i] || [])].map(s=>s.trim().toLocaleLowerCase('es'));
        const candidates = [primary[i]+'!', primary[i].normalize('NFD').replace(/[\u0300-\u036f]/g,''), primary[i].replace(' ','  ')];
        for (const candidate of candidates) {
          if (allowed.includes(candidate.trim().toLocaleLowerCase('es'))) continue;
          inputs[i].value=candidate; check();
          assert.equal(question.dataset.state, 'wrong', 'Unapproved variant must be rejected: '+candidate);
        }
        inputs[i].value=primary[i];
      }
    }
    first.value = 'respuesta equivocada'; check(); assert.equal(quiz.querySelector('.fib-question').dataset.state, 'wrong');
    first.value = ''; check(); assert.equal(quiz.querySelector('.fib-question').dataset.state, '');
    assert.equal(first.dataset.state, '', 'Clearing an answer clears stale styling');
    reset();
    for (const input of quiz.querySelectorAll('input.fib-input')) assert.equal(input.value, '');
    assert.equal(section.querySelector('.quiz-status').textContent, '');
    result.lessonQuizzes++;
  }
  const mcq = document.querySelector('[data-mcq-quiz]');
  const actions = mcq.parentElement;
  actions.querySelector('[data-quiz-action="check"]').dispatch('click');
  assert.equal(mcq.querySelector('.mcq-question__feedback').textContent, 'No has ingresado una respuesta');
  actions.querySelector('[data-quiz-action="reveal"]').dispatch('click');
  actions.querySelector('[data-quiz-action="check"]').dispatch('click');
  for (const question of mcq.querySelectorAll('.mcq-question')) assert.equal(question.dataset.state, 'correct');
  assert.match(actions.querySelector('.quiz-status').textContent, /^\d+ de \d+ correctas\./);
  const q = mcq.querySelector('.mcq-question');
  for (const radio of q.querySelectorAll('input')) radio.checked = radio.value !== q.dataset.correctAnswer;
  actions.querySelector('[data-quiz-action="check"]').dispatch('click');
  assert.equal(q.dataset.state, 'wrong');
  actions.querySelector('[data-quiz-action="reset"]').dispatch('click');
  for (const radio of mcq.querySelectorAll('input')) assert.equal(radio.checked, false);
  result.chapterQuizzes++;

  const card = document.querySelector('[data-vocab-term]');
  card.focus(); card.dispatch('keydown', {key:'Enter'});
  const backdrop = document.querySelector('.vocab-modal-backdrop');
  const word = backdrop.querySelector('.vocab-modal__word');
  assert.equal(backdrop.hidden, false);
  assert.equal(word.textContent, card.dataset.wordEs);
  assert.equal(document.querySelector('.hub-shell').inert, true);
  backdrop.querySelector('.vocab-audio-btn').dispatch('click');
  assert.ok(audioCalls.at(-1).src.endsWith('_es.mp3')); result.audioSelections++;
  backdrop.querySelector('.vocab-lang-toggle__button[data-lang="en"]').dispatch('click');
  assert.equal(word.textContent, card.dataset.word);
  assert.equal(audioCalls.at(-1).paused, true);
  backdrop.querySelector('.vocab-audio-btn').dispatch('click');
  assert.ok(audioCalls.at(-1).src.endsWith('_en.mp3')); result.audioSelections++;
  backdrop.querySelector('.vocab-lang-toggle__button[data-lang="es"]').dispatch('click');
  assert.equal(word.textContent, card.dataset.wordEs);
  const focusable = backdrop.querySelectorAll('button:not(:disabled)');
  focusable.at(-1).focus(); document.dispatch('keydown', {key:'Tab'}); assert.equal(document.activeElement, focusable[0]);
  document.dispatch('keydown', {key:'Tab',shiftKey:true}); assert.equal(document.activeElement, focusable.at(-1));
  document.dispatch('keydown', {key:'ArrowRight'});
  document.dispatch('keydown', {key:'Escape'});
  assert.equal(backdrop.hidden, true);
  assert.equal(document.querySelector('.hub-shell').inert, false);
  assert.equal(document.activeElement, card, 'Focus returns to original card after navigating terms');
  const unavailable = document.querySelectorAll('[data-vocab-term]').find(item => item.dataset.word === 'refusal skills');
  if (unavailable) {
    const before = audioCalls.length;
    unavailable.dispatch('click');
    assert.equal(backdrop.querySelector('.vocab-audio-btn').disabled, true);
    backdrop.querySelector('.vocab-lang-toggle__button[data-lang="en"]').dispatch('click');
    assert.equal(backdrop.querySelector('.vocab-audio-btn').disabled, true);
    assert.equal(audioCalls.length, before, 'No substitute audio for missing canonical source');
    document.dispatch('keydown', {key:'Escape'});
  }
  result.modals++; result.chapters++;
}
result.checks = ['All Foundations fill-in quizzes: empty, reveal, check, case/edge-space normalization, approved alternatives, wrong and reset; reject unapproved punctuation, accent removal and internal spacing',
  'All Foundations multiple-choice quizzes: unanswered, reveal, full score, wrong choice, reset',
  'All Foundations vocabulary dialogs: Spanish default, EN/ES switching and matching audio source selection',
  'Modal keyboard handlers: Enter, Tab boundaries, arrows, Escape, background inert and original-card focus restoration'];
fs.writeFileSync('qa/interaction-tests.json', JSON.stringify(result, null, 2)+'\n');
console.log(JSON.stringify(result, null, 2));
