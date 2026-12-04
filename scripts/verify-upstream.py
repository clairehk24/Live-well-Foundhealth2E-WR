"""Read-only audit of imported source hashes and upstream Git state."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
args = parser.parse_args()
manifest = json.loads((root/'source-manifest.json').read_text(encoding='utf-8'))
changed = [name for name,expected in manifest.items()
           if hashlib.sha256((args.source/name.removeprefix('source-reference/')).read_bytes()).hexdigest() != expected]
assert not changed, changed
status = subprocess.check_output(['git','-C',str(args.source),'status','--porcelain=v1'], text=True)
baseline=json.loads((root/'qa/reference-baseline.json').read_text(encoding='utf-8'))
references=[]
for project_name, before in baseline.items():
    project=root.parent/project_name
    now=subprocess.check_output(['git','-C',str(project),'status','--porcelain=v1','--untracked-files=all'],text=True)
    assert now==before['gitStatus'], 'Reference working tree changed: '+project_name
    differences=[name for name,expected in before['files'].items() if hashlib.sha256((project/name).read_bytes()).hexdigest()!=expected]
    assert not differences, differences
    references.append({'project':project_name,'gitStatusUnchanged':True,'filesCompared':len(before['files']),'changedFiles':differences})
report = {'canonicalFilesCompared':len(manifest), 'changedCanonicalFiles':changed, 'references':references,
          'note':'Compared with pre-build hashes and Git status, including pre-existing changes.'}
(root/'qa/upstream-audit.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
print(json.dumps(report, indent=2))
