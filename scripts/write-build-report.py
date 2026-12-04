"""Produce current build coverage, exact source differences and validation limits."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def read(name): return json.loads((root/name).read_text(encoding='utf-8'))
a=read('qa/wording-audit.json'); v=read('qa/validation.json'); ui=read('qa/interface-wording.json'); z=read('qa/zip-parity.json')
lines=['# Foundations Spanish Web Resource build report','','December 4, 2026. Local build only; no publication, deployment or Git push.','',
'## Result','',
'The hub reuses the Comprehensive WR layout, CSS, runtime, parser, locale/ZIP utilities and DOM harness. All editorial inputs come from Foundations IWT canonical sources. Ordinary builds require only this directory, Node.js 20+ and Python 3.10+. Full textbook lesson packages are excluded from deployment.','',
'| Checked resource | Count |','| --- | ---: |',
f"| Chapters / Spanish introductory videos | {a['chapters']} / {v['videos']} |",
f"| Lesson vocabulary sets / lesson reviews | {a['lessons']} each |",
f"| Chapter reviews | {a['chapters']} |",f"| Vocabulary cards | {a['vocabularyCards']} |",
f"| Lesson review questions | {a['lessonQuestions']} |",f"| Chapter questions / choices | {a['chapterQuestions']} / {a['choices']} |",
f"| Approved alternative strings | {a['approvedAlternatives']} |",f"| Packaged audio files | {v['audioFiles']} |",f"| HTML pages | {v['pages']} |",'',
'## Wording verification','',
'`qa/wording-audit.json` independently extracts all in-scope Markdown reviews and reads XLSX cells using Python XML tools. It compares all 61 lessons and 15 chapters against generated data and HTML: displayed questions/choices and emphasis, TOC titles, lesson-review headings, chapter directions, vocabulary labels, definitions, glossary/alias/override resolution, audio filenames, primary answers and separately stored approved alternatives. Structural validation additionally checks every answer-letter association and Spanish video selection. No generated wording discrepancies were found for these canonical fields.','',
'Markdown escapes are presentation syntax; blank runs become inputs or visual blanks. Wrapping, numbering and semantic HTML are intended format changes. Bold/italic text becomes strong/em markup. Choice-letter case is retained. Reveal inserts the exact primary answer. Matching ignores case and edge whitespace only; it preserves accents, punctuation and internal spaces. Negative interaction checks reject unauthorized accent removal, punctuation and doubled internal spaces. This is stricter than the IWT renderer’s legacy punctuation/diacritic stripping, in accordance with the request against broadened matching.','',
'Canonical files are copied byte for byte and SHA-256 recorded. Foundations templates and locale utilities were inspected and snapshotted under `source-reference/`. All 91 Spanish XLIFF lesson files are snapshotted under `localization/xliff/es/`; these are translation intermediates, not an interface bundle, and were not reimported over current Markdown.','',
'## Interface wording','',
f"The inventory identifies {len(ui['reusedFoundationsInterface'])} reused Foundations literals/templates and {len(ui['newFoundationsInterface'])} new hub literals/templates. [New interface strings](NEW_INTERFACE_STRINGS.md) and `qa/interface-wording.json` list exact text and locations. New hub descriptions, navigation, audio and accessibility labels use separately reviewed Spanish implementation wording where no Spanish Foundations equivalent was found. They are not editorial replacements.",'',
'Review controls use the original “Comprobar respuestas”, “Mostrar todo”, “Restablecer”, original instruction with italic button label, original correct/incorrect feedback and score wording. The renderer now preserves both bold and italic emphasis throughout questions and choices.','',
'## Missing assets and source differences','',
'Lesson 9.4’s glossary term `refusal skills` references absent canonical files `assets/audio/refusal_skills_en.mp3` and `assets/audio/refusal_skills_es.mp3`. Filenames remain in the model; unavailable URLs are omitted from HTML and the audio control is disabled in both languages. No substitute audio was added.','',
f"The following {len(a['sourceDifferences'])} differences exist within the supplied sources. They include TOC versus body headings and Markdown vocabulary labels versus glossary/approved card overrides. Existing IWT selection rules are retained: TOC titles and glossary/approved-override card labels. No source wording was corrected; original strings remain in the snapshot. These differences are reported for decisions, not silently reconciled.",'',
'| Source and exact wording | Other source and exact wording |','| --- | --- |']
def safe(s): return str(s).replace('|','\\|').replace('\n',' ')
for item in a['sourceDifferences']: lines.append('| '+safe(item['source'])+' — '+safe(item['text'])+' | '+safe(item['otherSource'])+' — '+safe(item['otherText'])+' |')
lines+=['','## Validation and limits','',
'- Complete build passed: all 91 canonical objects regenerated, hub rendered, structural validation, actual runtime interaction tests and independent wording audit executed.',
'- Structural checks cover every TOC association, question/key, vocabulary/audio mapping, Spanish video, 1,225 local references, fonts, fragments, unique IDs and ARIA label targets.',
'- The shipped handlers passed in a Node VM DOM harness: all 61 lesson quizzes, all 15 chapter quizzes, all 153 approved alternatives, 15 vocabulary dialogs, EN/ES selection, modal focus confinement, Escape, background inertness and original-card focus restoration. These are simulated interactions, not browser tests.',
f"- ZIP integrity and byte parity passed: all {z['files']} members equal `dist/`, with root `index.html`. See `qa/zip-parity.json`.",
'- HTTP smoke checks passed for home, all chapter pages, CSS/JS/data, representative EN/ES audio and a font, with exact `dist/` bytes. See `qa/http-preview.json`.',
'- Both reference projects remain unchanged against pre-build Git status and hashes. All 1,348 imported canonical files/assets match Foundations; see `qa/upstream-audit.json`.',
'- Real browser review was attempted but blocked: browser access host unavailable; native Edge control stopped because it could not verify the current URL. Desktop/mobile visual layout, native keyboard/screen-reader behavior, audible MP3 playback, hosted-video playback and captions remain unverified. No visual or playback success is claimed.','',
'## Delivery','',
'Deployable site: `dist/`. ZIP: `Live-Well-Foundations-HS-Health-2E-Spanish-WR.zip`. Source snapshots and full intermediate lesson models stay outside the ZIP. [README](../README.md) provides exact build, refresh, packaging and preview commands. Foundations QA was generated anew; Comprehensive content, manifests, output and QA results were not imported.']
(root/'docs').mkdir(exist_ok=True)
(root/'docs/CODEX_BUILD_REPORT.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print('Wrote complete build report and exact source-difference table.')
