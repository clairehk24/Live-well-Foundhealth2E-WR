"""Independent Markdown/XLSX -> model -> displayed HTML wording audit.

Does not use the JS parser. Whitespace wrapping and Markdown presentation syntax
are the only text transformations allowed; blanks become input placeholders.
"""
import hashlib, html, json, re, zipfile
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def read(name): return json.loads((ROOT/name).read_text(encoding='utf-8'))
def md(name): return (ROOT/name).read_text(encoding='utf-8').replace('\r\n','\n')
def section(text, title, level=3):
    match=re.search(r'^'+('#'*level)+r' '+re.escape(title)+r'\s*\n(.*?)(?=^#{1,'+str(level)+r'} |^:::\s*$|\Z)',text,re.M|re.S)
    assert match, title
    return match[1].strip()
def numbered(text):
    return [m[1].strip().replace('\n',' ') for m in re.finditer(r'^\d+\. (.*?)(?=^\d+\. |\Z)',text,re.M|re.S)]
def inline(text):
    text=text.replace('\\_','_')
    text=re.sub(r'\[[^\]]+\]\(glossary:[^)]+\)', lambda m:m[0][1:m[0].index(']')],text)
    text=html.escape(text,quote=True)
    text=re.sub(r'\*\*([^*]+)\*\*',r'<strong>\1</strong>',text)
    text=re.sub(r'\*([^*]+)\*',r'<em>\1</em>',text)
    return re.sub(r'(?<!_)_([^_]+)_(?!_)',r'<em>\1</em>',text)
class Node:
    def __init__(self,tag='',attrs=()): self.tag=tag; self.attrs=dict(attrs); self.children=[]
    def all(self,tag=None,cls=None,attr=None):
        out=[]
        if (not tag or self.tag==tag) and (not cls or cls in self.attrs.get('class','').split()) and (not attr or attr in self.attrs): out.append(self)
        for c in self.children:
            if isinstance(c,Node): out.extend(c.all(tag,cls,attr))
        return out
    def text(self): return ''.join(c.text() if isinstance(c,Node) else c for c in self.children)
    def signature(self):
        if self.tag=='input' or 'mcq-blank' in self.attrs.get('class','').split(): return '⟦blank⟧'
        text=''.join(c.signature() if isinstance(c,Node) else c for c in self.children)
        return f'<{self.tag}>{text}</{self.tag}>' if self.tag in {'em','strong'} else text
class DOM(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True); self.root=Node(); self.stack=[self.root]; self.feed(text)
    def handle_starttag(self,tag,attrs):
        n=Node(tag,attrs); self.stack[-1].children.append(n)
        if tag not in {'input','meta','link','br','img','hr','source'}: self.stack.append(n)
    def handle_startendtag(self,tag,attrs): self.handle_starttag(tag,attrs)
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,0,-1):
            if self.stack[i].tag==tag: self.stack=self.stack[:i]; break
    def handle_data(self,data): self.stack[-1].children.append(data)
def norm(text): return re.sub(r'\s+',' ',text).strip()
def expected(text): return norm(DOM(inline(text)).root.signature().replace('\\_','_'))
def with_blanks(text): return expected(re.sub(r'_{3,}','⟦blank⟧',text.replace('\\_','_')))
def same(actual,wanted,where): assert actual==wanted, f'{where}\nACTUAL: {actual!r}\nSOURCE: {wanted!r}'

toc=read('content/es/toc.json'); model=read('dist/resource-hub-data.json'); overrides=read('content/es/vocab-card-labels.json')
# Independently read actual cell strings, including rich-text runs.
ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile(ROOT/'content/data/health_glossary_bilingual.xlsx') as z:
    ss=ET.fromstring(z.read('xl/sharedStrings.xml')) if 'xl/sharedStrings.xml' in z.namelist() else []
    strings=[''.join(si.itertext()) for si in []] # only <t> content, excluding formatting metadata
    strings=[''.join(t.text or '' for t in si.findall('.//s:t',ns)) for si in ss]
    sheet=ET.fromstring(z.read('xl/worksheets/sheet1.xml')); rows=[]
    for row in sheet.findall('.//s:row',ns):
        cells={}
        for c in row.findall('s:c',ns):
            v=c.find('s:v',ns); value=v.text if v is not None else ''
            if c.get('t')=='s': value=strings[int(value)]
            elif c.get('t')=='inlineStr': value=''.join(t.text or '' for t in c.findall('.//s:t',ns))
            cells[re.sub(r'\d','',c.get('r'))]=value or ''
        rows.append(cells)
    headers=rows[0]; glossary=[{headers[k].lower().strip():v for k,v in row.items() if k in headers} for row in rows[1:]]
glossary_rows={r.get('term_en',r.get('english term')):i+2 for i,r in enumerate(glossary)}
glossary={r.get('term_en',r.get('english term')):r for r in glossary}
def lookup_key(s):
    s=re.sub('[’‘]',"'",s.strip().lower())
    s=re.sub('[‐‑‒–—―]','-',s)
    return re.sub(r'\s+',' ',re.sub(r'\s*-\s*','-',s))
by_en={lookup_key(k):r for k,r in glossary.items()}
by_es={}
for r in glossary.values(): by_es.setdefault(lookup_key(r.get('term_es',r.get('spanish term',''))),r)
aliases=read('content/glossary-aliases.json')['aliases']
aliases={lookup_key(k):lookup_key(v) for k,v in aliases.items()}
report={'method':'Independent Python source extraction and HTML text/emphasis audit; not browser rendering','chapters':0,'lessons':0,'lessonQuestions':0,'chapterQuestions':0,'choices':0,'vocabularyCards':0,'approvedAlternatives':0,'coverage':[],'sourceDifferences':[],'discrepancies':[]}
chapters=[c for u in toc['units'] for c in u['chapters']]
for ci,c in enumerate(chapters):
    actual=model['chapters'][ci]; tree=DOM(md('dist/'+c['id']+'.html')).root
    same(actual['title'],c['title'],c['id']+' TOC title')
    same(next(n for n in tree.all(tag='h2') if n.attrs.get('id')=='chapter-title').text(),c['title'],c['id']+' displayed chapter title')
    same(actual['intro']['title'],c['intro']['title'],c['id']+' introduction title')
    review_source=md(c['review']['source'])
    source_heading=re.search(r'^# (.+)$',review_source,re.M)[1]
    same(actual['review']['title'],c['review']['title'],c['id']+' review title')
    if source_heading!=c['review']['title']: report['sourceDifferences'].append({'source':c['review']['source']+':H1','text':source_heading,'otherSource':'content/es/toc.json:'+c['review']['id']+'.title','otherText':c['review']['title'],'handling':'Retained IWT parser selection of TOC title. Markdown heading remains unchanged in snapshot; decision pending if a different display title is wanted.'})
    quiz=section(review_source,'Evalúa tus conocimientos',2)
    instructions=quiz.split('\n\n',1)[0]
    same(actual['review']['instructions'],instructions,c['id']+' directions')
    same(norm(tree.all(cls='chapter-review__instructions')[-1].signature()),expected(instructions),c['id']+' displayed directions')
    questions=[]
    for match in re.finditer(r'^(\d+)\. (.*?)(?=^\d+\. |^:::|\Z)',quiz,re.M|re.S):
        body=match[2].strip(); parts=re.split(r'\n\s*- ([a-z])\. ',body)
        questions.append({'number':int(match[1]),'prompt':parts[0].strip(),'choices':[{'key':parts[j],'text':parts[j+1].strip().replace('\n',' ')} for j in range(1,len(parts),2)]})
    same(len(actual['review']['questions']),len(questions),c['id']+' question count')
    mcq=tree.all(cls='mcq-question')
    for qi,(q,s) in enumerate(zip(actual['review']['questions'],questions)):
        same(q['prompt'],s['prompt'],c['id']+f' question {qi+1}')
        same(q['choices'],s['choices'],c['id']+f' choices {qi+1}')
        prompt=mcq[qi].all(cls='mcq-question__prompt')[0]
        sig=norm(prompt.signature()); sig=re.sub(r'^\d+\s*','',sig)
        same(sig,with_blanks(s['prompt']),c['id']+f' displayed question {qi+1}')
        for node,choice in zip(mcq[qi].all(cls='mcq-choice__text'),s['choices']): same(norm(node.signature()),expected(choice['text']),c['id']+' displayed choice')
        report['chapterQuestions']+=1; report['choices']+=len(s['choices'])
    for li,lesson in enumerate(c['lessons']):
        item=actual['lessons'][li]; text=md(lesson['source']); key=read('content/es/review-answers/'+lesson['id']+'.json')
        subtree=next(n for n in tree.all(tag='details') if n.attrs.get('id')==lesson['id'])
        prompts=numbered(section(text,'Revisión de conceptos y vocabulario'))
        same(len(prompts),len(item['review']['prompts']),lesson['id']+' prompt count')
        same(item['title'],lesson['title'],lesson['id']+' TOC title')
        same(next(n for n in subtree.all(tag='span') if n.attrs.get('id')==lesson['id']+'-title').text(),lesson['title'],lesson['id']+' displayed lesson title')
        review_heading=re.search(r'^## (Revisión de la lección.+)$',text,re.M)[1]
        same(item['review']['title'],review_heading,lesson['id']+' review heading')
        review_label=next(n for n in subtree.all(tag='h4') if n.attrs.get('id')==lesson['id']+'-review-title')
        same(norm(review_label.signature()),expected(review_heading),lesson['id']+' displayed review heading')
        same(norm(subtree.all(cls='chapter-review__instructions')[0].signature()),'Completa cada espacio en blanco y luego presiona <em>Comprobar respuestas</em>.',lesson['id']+' Foundations UI directions and emphasis')
        fib=subtree.all(cls='fib-question')
        for qi,(p,s,k) in enumerate(zip(item['review']['prompts'],prompts,key['reviewingConcepts'])):
            same(p['prompt'],s,lesson['id']+f' question {qi+1}')
            same(p['answers'],k['answers'],lesson['id']+' primary answers')
            same(p['accepts'],k.get('accepts',[]),lesson['id']+' approved alternatives')
            same(json.loads(fib[qi].attrs['data-answers']),k['answers'],lesson['id']+' displayed primary data')
            same(json.loads(fib[qi].attrs['data-accepts']),k.get('accepts',[]),lesson['id']+' displayed alternative data')
            sig=norm(fib[qi].all(cls='fib-question__prompt')[0].signature()); sig=re.sub(r'^\d+\s*','',sig)
            same(sig,with_blanks(s),lesson['id']+f' displayed question {qi+1}')
            report['lessonQuestions']+=1
            report['approvedAlternatives']+=sum(len(a) if isinstance(a,list) else 1 for a in k.get('accepts',[]))
        terms=[s[2:].strip() for s in section(text,'Términos a aprender').splitlines() if s.startswith('- ')]
        same(len(item['terms']),len(terms),lesson['id']+' vocabulary count')
        cards=subtree.all(attr='data-vocab-term')
        for ti,term in enumerate(item['terms']):
            row=glossary[term['word']]
            key_term=lookup_key(terms[ti])
            resolved=by_en[aliases[key_term]] if key_term in aliases else by_es.get(key_term,by_en.get(key_term))
            same(row,resolved,lesson['id']+' glossary resolution from source term '+terms[ti])
            for field,keys in [('word',('term_en','english term')),('def',('definition_en','english def')),('word_es',('term_es','spanish term')),('def_es',('definition_es','spanish def'))]:
                value=row.get(keys[0],row.get(keys[1]))
                if field=='word_es': value=overrides.get(lesson['number'],{}).get(term['word'],value)
                same(term[field],value,lesson['id']+':'+field)
                same(cards[ti].attrs['data-'+field.replace('_','-')],value,lesson['id']+':HTML '+field)
            same(cards[ti].all(cls='vocab-card__word')[0].text(),term['word_es'],lesson['id']+' displayed vocabulary')
            if terms[ti]!=term['word_es']:
                other='content/es/vocab-card-labels.json:'+lesson['number']+'.'+term['word'] if term['word'] in overrides.get(lesson['number'],{}) else 'content/data/health_glossary_bilingual.xlsx:sheet1 row '+str(glossary_rows[term['word']])+' term_es'
                line=next(i+1 for i,s in enumerate(text.splitlines()) if s=='- '+terms[ti])
                report['sourceDifferences'].append({'source':lesson['source']+':'+str(line),'text':terms[ti],'otherSource':other,'otherText':term['word_es'],'handling':'Retained IWT glossary/override card label, as its renderer does. Neither source changed; wording decision pending.'})
            for lang in ['en','es']:
                filename=row.get('audio_'+lang+'_filename') or row.get('slug','')+'_'+lang+'.mp3'
                same(Path(term['audio'][lang]['sourcePath']).name,filename,lesson['id']+' audio '+lang)
            report['vocabularyCards']+=1
        report['lessons']+=1
        report['coverage'].append({'id':lesson['id'],'source':lesson['source'],'questions':len(prompts),'vocabulary':len(terms),'checked':['title','review heading','prompts','primary answers','alternatives','HTML text and emphasis','vocabulary labels and definitions','audio mapping']})
    report['chapters']+=1
    report['coverage'].append({'id':c['id'],'sources':[c['intro']['source'],c['review']['source']],'chapterQuestions':len(questions),'checked':['TOC title','review heading','directions','questions','choices','HTML text and emphasis','answer associations in validate.mjs','Spanish video in validate.mjs']})
(ROOT/'qa/wording-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k not in {'coverage','sourceDifferences'}},ensure_ascii=False,indent=2))
print(f"Preserved and reported {len(report['sourceDifferences'])} source differences; see qa/wording-audit.json.")
