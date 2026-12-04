import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const read = name => JSON.parse(fs.readFileSync(name, 'utf8'));
const toc = read('content/es/toc.json');
const model = read('dist/resource-hub-data.json');
const catalog = read('content/data/chapter_videos.json');
const chapters = toc.units.flatMap(unit => unit.chapters);
const report = {chapters: 0, lessons: 0, videos: 0, vocabularyCards: 0, audioFiles: model.audioSources.length,
  lessonQuestions: 0, chapterQuestions: 0, localReferences: 0, pages: 0, missingAudio: [], checks: [],
  browser: 'See browser QA report; this validator performs structural checks only.',
  visual: 'Desktop/mobile visual comparison not run.', playback: 'Audible audio and hosted video playback not run.'};
assert.equal(model.chapters.length, chapters.length);
assert.equal(model.counts.lessons, chapters.flatMap(c => c.lessons).length);
for (const [chapterIndex, chapter] of chapters.entries()) {
  const actual = model.chapters[chapterIndex];
  assert.equal(actual.id, chapter.id);
  assert.equal(actual.title, chapter.title);
  assert.equal(actual.intro.video.embedUrl, catalog.chapters.find(item => String(item.chapter) === String(chapter.number)).es.embedUrl);
  assert.ok(actual.intro.video.embedUrl.startsWith('https://'));
  report.chapters++; report.videos++;
  const chapterKey = read(`content/es/review-answers/${chapter.review.id}.json`);
  assert.equal(String(chapterKey.chapter), String(chapter.number));
  assert.equal(actual.review.questions.length, chapterKey.testYourKnowledge.length, `${chapter.id}: question/key count`);
  assert.ok(actual.review.questions.length > 0);
  for (const [index, question] of actual.review.questions.entries()) {
    assert.equal(question.correctAnswer, chapterKey.testYourKnowledge[index].answer.toLowerCase());
    assert.ok(question.choices.some(choice => choice.key === question.correctAnswer));
    assert.ok(question.prompt);
    report.chapterQuestions++;
  }
  assert.equal(actual.lessons.length, chapter.lessons.length);
  for (const [lessonIndex, lesson] of chapter.lessons.entries()) {
    const item = actual.lessons[lessonIndex];
    assert.equal(item.id, lesson.id);
    assert.equal(item.title, lesson.title);
    const data = read(`build/data/es/${lesson.id}.data.json`);
    assert.equal(data.locale, 'es');
    assert.equal(data.source.lessonMarkdown.replace(/\\/g, '/'), lesson.source);
    const key = read(`content/es/review-answers/${lesson.id}.json`);
    assert.equal(key.lesson, lesson.number);
    assert.equal(item.review.prompts.length, key.reviewingConcepts.length, `${lesson.id}: question/key count`);
    assert.ok(item.review.prompts.length > 0);
    for (const [index, prompt] of item.review.prompts.entries()) {
      const blanks = (prompt.prompt.replace(/\\_/g, '_').match(/_{3,}/g) || []).length;
      assert.equal(blanks, prompt.answers.length, `${lesson.id}, question ${index+1}: blank/key count`);
      assert.ok(blanks > 0);
      assert.deepEqual(prompt.answers, key.reviewingConcepts[index].answers);
      assert.deepEqual(prompt.accepts, key.reviewingConcepts[index].accepts || []);
      assert.equal(prompt.prompt, data.review.reviewingConcepts[index]);
      report.lessonQuestions++;
    }
    assert.equal(item.terms.length, data.overview.termsToLearn.length, `${lesson.id}: vocabulary count`);
    assert.ok(item.terms.length > 0);
    for (const term of item.terms) {
      for (const field of ['word', 'word_es', 'def', 'def_es']) assert.ok(term[field], `${lesson.id}: missing ${field}`);
      for (const language of ['es', 'en']) {
        const audio = term.audio[language];
        assert.ok(audio.sourcePath.endsWith(`_${language}.mp3`), `${lesson.id}: audio language`);
        if (!audio.exists) report.missingAudio.push({lesson: lesson.id, term: term.word, language, path: audio.sourcePath});
        else {
          assert.ok(fs.statSync(path.join('dist', audio.sourcePath)).size > 0);
          assert.equal(fs.readFileSync(audio.sourcePath).compare(fs.readFileSync(path.join('dist', audio.sourcePath))), 0);
        }
      }
      report.vocabularyCards++;
    }
    report.lessons++;
  }
}
// Validate every HTML link, fragment, ARIA target, audio path and CSS font URL.
const pages = fs.readdirSync('dist').filter(name => name.endsWith('.html'));
assert.equal(pages.length, chapters.length + 1);
for (const name of pages) {
  const html = fs.readFileSync(path.join('dist', name), 'utf8');
  assert.match(html, /<html lang="es">/);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `${name}: duplicate IDs`);
  for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.includes(id), `${name}: missing ARIA target ${id}`);
  }
  for (const match of html.matchAll(/(?:href|src|data-audio-en|data-audio-es)="([^"]+)"/g)) {
    const url = match[1];
    if (!url || /^https:\/\//.test(url)) continue;
    assert.ok(!/^(?:[A-Za-z]:|\/|file:)/.test(url), `${name}: absolute path ${url}`);
    const [file, fragment] = url.split('#');
    const target = path.resolve('dist', file || name);
    assert.ok(target.startsWith(path.resolve('dist') + path.sep));
    assert.ok(fs.existsSync(target), `${name}: missing ${url}`);
    if (fragment) assert.ok(fs.readFileSync(target, 'utf8').includes(`id="${fragment}"`), `${name}: missing fragment ${url}`);
    report.localReferences++;
  }
  assert.ok(!/>(?:Home|Overview|View chapter|Check answers|Reset|Tap to open|Vocabulary cards)</.test(html));
  report.pages++;
}
const css = fs.readFileSync('dist/resource-hub.css', 'utf8');
for (const match of css.matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join('dist', match[1])));
assert.equal(report.lessons, chapters.flatMap(c => c.lessons).length);
// Missing canonical assets remain disabled, with exact paths reported, never substituted.
for (const missing of report.missingAudio) {
  assert.equal(fs.existsSync(missing.path), false, 'Refresh/rebuild after adding canonical audio');
}
for (const [name, hash] of Object.entries(read('source-manifest.json'))) {
  assert.equal(createHash('sha256').update(fs.readFileSync(name)).digest('hex'), hash, `Canonical snapshot modified: ${name}`);
}
report.checks = ['Spanish TOC order/titles and all Foundations associations', 'Foundations Spanish JSON video selections with no English fallback',
  'All lesson blank counts, primary answers and approved variants', 'All chapter choice keys and answer associations',
  'Vocabulary resolution counts, both definitions, both audio languages and copied bytes',
  'All Spanish pages, relative local links/fragments, CSS fonts, unique IDs and ARIA label targets',
  'Canonical snapshot SHA-256 verification'];
fs.mkdirSync('qa', {recursive:true});
fs.writeFileSync('qa/validation.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
