# Foundations Spanish Web Resource build report

December 4, 2026. Local build only; no publication, deployment or Git push.

## Result

The hub reuses the Comprehensive WR layout, CSS, runtime, parser, locale/ZIP utilities and DOM harness. All editorial inputs come from Foundations IWT canonical sources. Ordinary builds require only this directory, Node.js 20+ and Python 3.10+. Full textbook lesson packages are excluded from deployment.

| Checked resource | Count |
| --- | ---: |
| Chapters / Spanish introductory videos | 15 / 15 |
| Lesson vocabulary sets / lesson reviews | 61 each |
| Chapter reviews | 15 |
| Vocabulary cards | 454 |
| Lesson review questions | 398 |
| Chapter questions / choices | 150 / 601 |
| Approved alternative strings | 153 |
| Packaged audio files | 900 |
| HTML pages | 16 |

## Wording verification

`qa/wording-audit.json` independently extracts all in-scope Markdown reviews and reads XLSX cells using Python XML tools. It compares all 61 lessons and 15 chapters against generated data and HTML: displayed questions/choices and emphasis, TOC titles, lesson-review headings, chapter directions, vocabulary labels, definitions, glossary/alias/override resolution, audio filenames, primary answers and separately stored approved alternatives. Structural validation additionally checks every answer-letter association and Spanish video selection. No generated wording discrepancies were found for these canonical fields.

Markdown escapes are presentation syntax; blank runs become inputs or visual blanks. Wrapping, numbering and semantic HTML are intended format changes. Bold/italic text becomes strong/em markup. Choice-letter case is retained. Reveal inserts the exact primary answer. Matching ignores case and edge whitespace only; it preserves accents, punctuation and internal spaces. Negative interaction checks reject unauthorized accent removal, punctuation and doubled internal spaces. This is stricter than the IWT renderer’s legacy punctuation/diacritic stripping, in accordance with the request against broadened matching.

Canonical files are copied byte for byte and SHA-256 recorded. Foundations templates and locale utilities were inspected and snapshotted under `source-reference/`. All 91 Spanish XLIFF lesson files are snapshotted under `localization/xliff/es/`; these are translation intermediates, not an interface bundle, and were not reimported over current Markdown.

## Interface wording

The inventory identifies 21 reused Foundations literals/templates and 54 new hub literals/templates. [New interface strings](NEW_INTERFACE_STRINGS.md) and `qa/interface-wording.json` list exact text and locations. New hub descriptions, navigation, audio and accessibility labels use separately reviewed Spanish implementation wording where no Spanish Foundations equivalent was found. They are not editorial replacements.

Review controls use the original “Comprobar respuestas”, “Mostrar todo”, “Restablecer”, original instruction with italic button label, original correct/incorrect feedback and score wording. The renderer now preserves both bold and italic emphasis throughout questions and choices.

## Missing assets and source differences

Lesson 9.4’s glossary term `refusal skills` references absent canonical files `assets/audio/refusal_skills_en.mp3` and `assets/audio/refusal_skills_es.mp3`. Filenames remain in the model; unavailable URLs are omitted from HTML and the audio control is disabled in both languages. No substitute audio was added.

The following 64 differences exist within the supplied sources. They include TOC versus body headings and Markdown vocabulary labels versus glossary/approved card overrides. Existing IWT selection rules are retained: TOC titles and glossary/approved-override card labels. No source wording was corrected; original strings remain in the snapshot. These differences are reported for decisions, not silently reconciled.

| Source and exact wording | Other source and exact wording |
| --- | --- |
| content/es/lessons/chapter-1-review.md:H1 — Capítulo 1 Revisión: Entender mi salud | content/es/toc.json:chapter-1-review.title — Entender mi salud — Revisión del capítulo |
| content/es/lessons/lesson-1-2.md:15 — advocacy | content/data/health_glossary_bilingual.xlsx:sheet1 row 15 term_es — apoyo |
| content/es/lessons/lesson-1-2.md:17 — mala información | content/data/health_glossary_bilingual.xlsx:sheet1 row 281 term_es — información errónea |
| content/es/lessons/lesson-1-2.md:19 — alfabetización en salud | content/data/health_glossary_bilingual.xlsx:sheet1 row 216 term_es — conocimientos sobre la salud |
| content/es/lessons/lesson-1-2.md:20 — metas a largo plazo | content/data/health_glossary_bilingual.xlsx:sheet1 row 262 term_es — meta a largo plazo |
| content/es/lessons/lesson-1-2.md:24 — metas a corto plazo | content/data/health_glossary_bilingual.xlsx:sheet1 row 389 term_es — meta a corto plazo |
| content/es/lessons/lesson-1-3.md:16 — anticuerpos | content/data/health_glossary_bilingual.xlsx:sheet1 row 30 term_es — anticuerpo |
| content/es/lessons/lesson-1-3.md:17 — bacterias | content/data/health_glossary_bilingual.xlsx:sheet1 row 42 term_es — bacteria |
| content/es/lessons/lesson-1-4.md:15 — contagiosa | content/data/health_glossary_bilingual.xlsx:sheet1 row 97 term_es — contagioso |
| content/es/lessons/lesson-1-4.md:16 — hongos | content/data/health_glossary_bilingual.xlsx:sheet1 row 186 term_es — hongo |
| content/es/lessons/lesson-1-4.md:19 — toxinas | content/data/health_glossary_bilingual.xlsx:sheet1 row 439 term_es — toxina |
| content/es/lessons/chapter-2-review.md:H1 — Capítulo 2 Revisión: Salud personal y del consumidor | content/es/toc.json:chapter-2-review.title — Salud personal y del consumidor — Revisión del capítulo |
| content/es/lessons/lesson-2-3.md:18 — privado de sueño | content/data/health_glossary_bilingual.xlsx:sheet1 row 398 term_es — privado del sueño |
| content/es/lessons/chapter-3-review.md:H1 — Capítulo 3 Revisión: Equidad en salud y salud pública | content/es/toc.json:chapter-3-review.title — Equidad en salud y salud pública — Revisión del capítulo |
| content/es/lessons/lesson-3-1.md:15 — disparidades de salud | content/data/health_glossary_bilingual.xlsx:sheet1 row 214 term_es — disparidad de salud |
| content/es/lessons/lesson-3-3.md:16 — epidemiólogos | content/data/health_glossary_bilingual.xlsx:sheet1 row 154 term_es — epidemiólogo |
| content/es/lessons/chapter-4-review.md:H1 — Capítulo 4 Revisión: La alimentación y tu salud | content/es/toc.json:chapter-4-review.title — La alimentación y tu salud — Revisión del capítulo |
| content/es/lessons/lesson-4-1.md:16 — calorías | content/data/health_glossary_bilingual.xlsx:sheet1 row 65 term_es — caloría |
| content/es/lessons/lesson-4-1.md:17 — carbohidratos | content/data/health_glossary_bilingual.xlsx:sheet1 row 67 term_es — carbohidrato |
| content/es/lessons/lesson-4-1.md:18 — proteínas completas | content/data/health_glossary_bilingual.xlsx:sheet1 row 89 term_es — proteína completa |
| content/es/lessons/lesson-4-1.md:20 — grasas | content/data/health_glossary_bilingual.xlsx:sheet1 row 164 term_es — grasa |
| content/es/lessons/lesson-4-1.md:22 — proteínas incompletas | content/data/health_glossary_bilingual.xlsx:sheet1 row 240 term_es — proteína incompleta |
| content/es/lessons/lesson-4-1.md:25 — bebidas no nutritivas | content/data/health_glossary_bilingual.xlsx:sheet1 row 301 term_es — bebida no nutritiva |
| content/es/lessons/lesson-4-1.md:26 — nutrientes | content/data/health_glossary_bilingual.xlsx:sheet1 row 304 term_es — nutriente |
| content/es/lessons/lesson-4-1.md:27 — bebidas nutritivas | content/data/health_glossary_bilingual.xlsx:sheet1 row 306 term_es — bebida nutritiva |
| content/es/lessons/lesson-4-1.md:31 — alimentos integrales | content/data/health_glossary_bilingual.xlsx:sheet1 row 465 term_es — alimento integral |
| content/es/lessons/lesson-4-4.md:26 — prebióticos | content/data/health_glossary_bilingual.xlsx:sheet1 row 337 term_es — prebiótico |
| content/es/lessons/lesson-4-4.md:27 — probióticos | content/data/health_glossary_bilingual.xlsx:sheet1 row 342 term_es — probiótico |
| content/es/lessons/chapter-5-review.md:H1 — Capítulo 5 Revisión: Manejo de una buena nutrición | content/es/toc.json:chapter-5-review.title — Manejo de una buena nutrición — Revisión del capítulo |
| content/es/lessons/lesson-5-2.md:21 — alimentos genéticamente modificados | content/data/health_glossary_bilingual.xlsx:sheet1 row 195 term_es — alimento genéticamente modificado |
| content/es/lessons/lesson-5-2.md:24 — pesticidas | content/data/health_glossary_bilingual.xlsx:sheet1 row 325 term_es — pesticida |
| content/es/lessons/lesson-5-4.md:17 — trastornos alimentarios | content/data/health_glossary_bilingual.xlsx:sheet1 row 134 term_es — trastorno alimentario |
| content/es/lessons/chapter-6-review.md:H1 — Capítulo 6 Revisión: Mantenerse activo y saludable | content/es/toc.json:chapter-6-review.title — Mantenerse activo y saludable — Revisión del capítulo |
| content/es/lessons/lesson-6-2.md:15 — músculos cardíacos | content/data/health_glossary_bilingual.xlsx:sheet1 row 70 term_es — músculo cardíaco |
| content/es/lessons/lesson-6-2.md:22 — articulaciones | content/data/health_glossary_bilingual.xlsx:sheet1 row 253 term_es — articulación |
| content/es/lessons/lesson-6-2.md:29 — escala de índice de esfuerzo percibido (RPE) | content/es/vocab-card-labels.json:6.2.rating of perceived exertion (RPE) scale — escala de índice de esfuerzo percibido |
| content/es/lessons/lesson-6-2.md:34 — músculos lisos | content/data/health_glossary_bilingual.xlsx:sheet1 row 401 term_es — músculo liso |
| content/es/lessons/lesson-6-3.md:17 — deportes duales | content/data/health_glossary_bilingual.xlsx:sheet1 row 132 term_es — deporte dual |
| content/es/lessons/lesson-6-3.md:18 — deportes individuales | content/data/health_glossary_bilingual.xlsx:sheet1 row 241 term_es — deporte individual |
| content/es/lessons/lesson-6-3.md:19 — deportes en equipo | content/data/health_glossary_bilingual.xlsx:sheet1 row 429 term_es — deporte en equipo |
| content/es/lessons/chapter-7-review.md:H1 — Capítulo 7 Revisión: Bienestar emocional | content/es/toc.json:chapter-7-review.title — Bienestar emocional — Revisión del capítulo |
| content/es/lessons/lesson-7-5.md:15 — costumbres | content/data/health_glossary_bilingual.xlsx:sheet1 row 102 term_es — costumbre |
| content/es/lessons/lesson-7-5.md:18 — rituales | content/data/health_glossary_bilingual.xlsx:sheet1 row 363 term_es — ritual |
| content/es/lessons/chapter-8-review.md:H1 — Capítulo 8 Revisión: Salud mental | content/es/toc.json:chapter-8-review.title — Salud mental — Revisión del capítulo |
| content/es/lessons/lesson-8-2.md:16 — trastornos de ansiedad | content/data/health_glossary_bilingual.xlsx:sheet1 row 34 term_es — trastorno de ansiedad |
| content/es/lessons/lesson-8-3.md:16 — trastornos del estado de ánimo | content/data/health_glossary_bilingual.xlsx:sheet1 row 284 term_es — trastorno del estado de ánimo |
| content/es/lessons/chapter-9-review.md:H1 — Capítulo 9 Revisión: Relaciones y salud social | content/es/toc.json:chapter-9-review.title — Relaciones y salud social — Revisión del capítulo |
| content/es/lessons/lesson-9-1.md:19 — relaciones saludables | content/data/health_glossary_bilingual.xlsx:sheet1 row 218 term_es — relación saludable |
| content/es/lessons/lesson-9-1.md:23 — relaciones | content/data/health_glossary_bilingual.xlsx:sheet1 row 355 term_es — relación |
| content/es/lessons/lesson-9-2.md:15 — normas culturales | content/data/health_glossary_bilingual.xlsx:sheet1 row 101 term_es — norma cultural |
| content/es/lessons/chapter-10-review.md:H1 — Capítulo 10 Revisión Violencia y conflicto | content/es/toc.json:chapter-10-review.title — Violencia y conflicto — Revisión del capítulo |
| content/es/lessons/chapter-11-review.md:H1 — Capítulo 11 Revisión: Alcohol | content/es/toc.json:chapter-11-review.title — Alcohol — Revisión del capítulo |
| content/es/lessons/lesson-11-1.md:16 — consumo excesivo | content/data/health_glossary_bilingual.xlsx:sheet1 row 49 term_es — consumo excesivo de alcohol |
| content/es/lessons/lesson-11-1.md:17 — contenido de alcohol en sangre (BAC) | content/data/health_glossary_bilingual.xlsx:sheet1 row 53 term_es — contenido de alcohol en sangre (en inglés BAC) |
| content/es/lessons/lesson-11-1.md:21 — trastorno del espectro alcohólico fetal (TEAF) | content/data/health_glossary_bilingual.xlsx:sheet1 row 167 term_es — trastornos del espectro alcohólico fetal (TEAF) |
| content/es/lessons/lesson-11-1.md:24 — menor en posesión (MIP) | content/data/health_glossary_bilingual.xlsx:sheet1 row 280 term_es — menor en posesión (en inglés MIP) |
| content/es/lessons/lesson-11-1.md:25 — consumo moderado | content/data/health_glossary_bilingual.xlsx:sheet1 row 282 term_es — beber con moderación |
| content/es/lessons/chapter-12-review.md:H1 — Capítulo 12 Revisión: Tabaco y cigarrillos electrónicos | content/es/toc.json:chapter-12-review.title — Tabaco y cigarrillos electrónicos — Revisión del capítulo |
| content/es/lessons/lesson-12-2.md:16 — Administración de Alimentos y Medicamentos | content/data/health_glossary_bilingual.xlsx:sheet1 row 177 term_es — Administración de Alimentos y Medicamentos (Food and Drug Administration—FDA) |
| content/es/lessons/lesson-12-3.md:16 — terapia de reemplazo de nicotina | content/data/health_glossary_bilingual.xlsx:sheet1 row 298 term_es — terapia de reemplazo de nicotina (en inglés NRT) |
| content/es/lessons/chapter-13-review.md:H1 — Capítulo 13 Revisión: Drogas legales e ilegales | content/es/toc.json:chapter-13-review.title — Drogas legales e ilegales — Revisión del capítulo |
| content/es/lessons/chapter-14-review.md:H1 — Capítulo 14 Revisión: Prevención de lesiones, seguridad y primeros auxilios | content/es/toc.json:chapter-14-review.title — Prevención de lesiones, seguridad y primeros auxilios — Revisión del capítulo |
| content/es/lessons/lesson-14-3.md:19 — software malicioso | content/data/health_glossary_bilingual.xlsx:sheet1 row 266 term_es — software malicioso (malware) |
| content/es/lessons/chapter-15-review.md:H1 — Capítulo 15 Revisión: Salud ambiental | content/es/toc.json:chapter-15-review.title — Salud ambiental — Revisión del capítulo |

## Validation and limits

- Complete build passed: all 91 canonical objects regenerated, hub rendered, structural validation, actual runtime interaction tests and independent wording audit executed.
- Structural checks cover every TOC association, question/key, vocabulary/audio mapping, Spanish video, 1,225 local references, fonts, fragments, unique IDs and ARIA label targets.
- The shipped handlers passed in a Node VM DOM harness: all 61 lesson quizzes, all 15 chapter quizzes, all 153 approved alternatives, 15 vocabulary dialogs, EN/ES selection, modal focus confinement, Escape, background inertness and original-card focus restoration. These are simulated interactions, not browser tests.
- ZIP integrity and byte parity passed: all 921 members equal `dist/`, with root `index.html`. See `qa/zip-parity.json`.
- HTTP smoke checks passed for home, all chapter pages, CSS/JS/data, representative EN/ES audio and a font, with exact `dist/` bytes. See `qa/http-preview.json`.
- Both reference projects remain unchanged against pre-build Git status and hashes. All 1,348 imported canonical files/assets match Foundations; see `qa/upstream-audit.json`.
- Real browser review was attempted but blocked: browser access host unavailable; native Edge control stopped because it could not verify the current URL. Desktop/mobile visual layout, native keyboard/screen-reader behavior, audible MP3 playback, hosted-video playback and captions remain unverified. No visual or playback success is claimed.

## Delivery

Deployable site: `dist/`. ZIP: `Live-Well-Foundations-HS-Health-2E-Spanish-WR.zip`. Source snapshots and full intermediate lesson models stay outside the ZIP. [README](../README.md) provides exact build, refresh, packaging and preview commands. Foundations QA was generated anew; Comprehensive content, manifests, output and QA results were not imported.
