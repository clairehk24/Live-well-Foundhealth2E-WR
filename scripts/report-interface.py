"""Inventory hub interface wording separately from canonical editorial content."""
import html, json, re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sources=['source-reference/prototype/components.jsx','source-reference/prototype/directionA.jsx','source-reference/scripts/locale-utils.mjs']
corpus={s:(root/s).read_text(encoding='utf-8') for s in sources}
strings={}
for name in ['scripts/build-resource-hub.mjs','site/resource-hub.js']:
    code=(root/name).read_text(encoding='utf-8')
    # Literal visible template text and accessibility labels; exclude data expressions.
    for match in re.finditer(r'>([^<>\n]+)<|(?:aria-label|title)="([^"\n]+)"',code):
        text=html.unescape((match[1] or match[2]).strip())
        if not text or '${' in text or not re.search('[A-Za-záéíóúÁÉÍÓÚñÑ]',text): continue
        if re.search(r'[{};=]|^function |^return ',text): continue
        strings.setdefault(text,[]).append(name+':'+str(code[:match.start()].count('\n')+1))
    if name.startswith('site/'):
        for match in re.finditer(r'"([^"\n]+)"',code):
            text=match[1]
            if not re.match(r'^[A-ZÁÉÍÓÚÑ]',text) or not re.search('[a-záéíóúñ]',text): continue
            if text in {'Enter','Tab','Escape','ArrowLeft','ArrowRight','NFC','Audio','CSS'}: continue
            strings.setdefault(text,[]).append(name+':'+str(code[:match.start()].count('\n')+1))
dynamic=[
    '{count} de {total} correctas.',
    '{correctCount} de {gradableCount} correctas. {answeredCount} de {totalCount} preguntas respondidas.',
    'RESPUESTA CORRECTA: {key}. {choice}',
    'Reproducir audio: {word}', 'Audio no disponible: {word}', 'Idioma de {word}',
    'Espacio {blank} de la pregunta {question}', 'Pregunta {number}',
    'Abrir tarjeta de vocabulario: {word}',
    'Unidad {roman}', 'Capítulo {number}', 'Lección {number}',
    '{count} videos', '{count} conjuntos de vocabulario', '{count} revisiones de lección',
    '{count} revisiones de capítulo', '{count} lecciones', '{count} términos de vocabulario',
    'Vive bien: Fundamentos de la salud en la escuela preparatoria 2E — Recurso web en español',
]
for text in dynamic: strings.setdefault(text,['scripts/build-resource-hub.mjs / site/resource-hub.js dynamic template'])
reused=[]; new=[]
for text,locations in sorted(strings.items()):
    matches=[]
    for name,code in corpus.items():
        if text in code: matches.append(name+':'+str(code[:code.index(text)].count('\n')+1))
    if text=='{count} de {total} correctas.': matches=['source-reference/prototype/components.jsx:641 (same template with variable names mapped)']
    if text=='{correctCount} de {gradableCount} correctas. {answeredCount} de {totalCount} preguntas respondidas.': matches=['source-reference/prototype/directionA.jsx:947']
    if text=='RESPUESTA CORRECTA: {key}. {choice}': matches=['source-reference/prototype/directionA.jsx:968 (label and answer template)']
    for label in ['Unidad','Capítulo','Lección','Pregunta']:
        if text.startswith(label+' {'):
            code=corpus['source-reference/prototype/directionA.jsx']
            matches=['source-reference/prototype/directionA.jsx:'+str(code[:code.index('"'+label+'"')].count('\n')+1)+' (exact label; number from TOC)']
    if text=='Revisión del capítulo': matches=['content/es/toc.json:chapter review titles (exact recurring suffix)']
    record={'text':text,'usedAt':sorted(set(locations))}
    if matches: record['FoundationsSource']=matches; reused.append(record)
    else: new.append(record)
report={'scope':'Interface only. Editorial titles, questions, vocabulary, definitions, answer keys and alternatives are covered by wording-audit.json. Dynamic text uses named placeholders.',
        'newStringPolicy':'No Spanish control equivalent found in the Foundations templates/locale utilities. New hub descriptions, navigation and accessibility/audio labels retain the reviewed Spanish WR implementation wording. They are new Foundations interface text, not authorized editorial changes.',
        'localizationInspected':'Foundations locale-utils.mjs and localization/xliff/es: 91 lesson/editorial XLIFF files, not an interface bundle. Markdown/TOC/glossary remain canonical; XLIFF was not reimported.',
        'reusedFoundationsInterface':reused,'newFoundationsInterface':new}
(root/'qa/interface-wording.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(root/'docs').mkdir(exist_ok=True)
lines=['# New Foundations interface strings','','These hub strings have no Spanish control equivalent in the inspected Foundations templates or locale utilities. Editorial content is excluded. Braces mark runtime values.','']
lines+=['| New interface text | Used at |','| --- | --- |']
for item in new: lines.append('| '+item['text'].replace('|','\\|')+' | '+', '.join(item['usedAt'])+' |')
lines+=['','Exact reused Foundations UI strings and locations are in `qa/interface-wording.json`. The review controls use “Comprobar respuestas”, “Mostrar todo”, and “Restablecer”. Lesson directions preserve the Foundations wording and italic button name.']
(root/'docs/NEW_INTERFACE_STRINGS.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print(f'Interface inventory: {len(reused)} reused Foundations strings/templates, {len(new)} new hub strings/templates.')
