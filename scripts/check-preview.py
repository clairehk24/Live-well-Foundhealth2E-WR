"""Read-only HTTP smoke checks against a running local preview."""
import argparse, hashlib, json, urllib.request
from pathlib import Path
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(); parser.add_argument('url',nargs='?',default='http://127.0.0.1:8017/'); args=parser.parse_args()
model=json.loads((root/'dist/resource-hub-data.json').read_text(encoding='utf-8'))
files=['index.html','resource-hub.css','resource-hub.js','resource-hub-data.json']+[c['id']+'.html' for c in model['chapters']]
files+=model['audioSources'][:2]+['assets/fonts/DMSans-VariableFont_opsz,wght.ttf']
results=[]
for name in files:
    with urllib.request.urlopen(args.url.rstrip('/')+'/'+name,timeout=15) as response:
        data=response.read(); assert response.status==200; assert data==(root/'dist'/name).read_bytes()
        results.append({'path':name,'httpStatus':200,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
(root/'qa/http-preview.json').write_text(json.dumps({'url':args.url,'checks':results,'limit':'HTTP only; no visual, browser, audible-audio or hosted-video playback check'},indent=2)+'\n',encoding='utf-8')
print(f'{len(results)} local preview resources returned HTTP 200 with exact dist bytes.')
