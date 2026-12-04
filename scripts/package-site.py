"""Create an upload-ready ZIP whose index.html is at its root."""
import json
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
site = root / 'dist'
if not (site / 'index.html').is_file():
    raise SystemExit('Build the site first: node scripts/build.mjs')
target = root / 'Live-Well-Foundations-HS-Health-2E-Spanish-WR.zip'
with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as archive:
    for item in sorted(site.rglob('*')):
        if item.is_file():
            archive.write(item, item.relative_to(site).as_posix())
with zipfile.ZipFile(target) as archive:
    assert 'index.html' in archive.namelist()
    assert archive.testzip() is None
    expected = {p.relative_to(site).as_posix(): p for p in site.rglob('*') if p.is_file()}
    assert set(archive.namelist()) == set(expected)
    for name, p in expected.items():
        assert archive.read(name) == p.read_bytes(), name
    (root/'qa/zip-parity.json').write_text(json.dumps({'zip':target.name,'files':len(expected),'integrity':'passed','byteParity':'every file identical','rootIndex':True},indent=2)+'\n', encoding='utf-8')
print(f'{target.name}: {target.stat().st_size:,} bytes; ZIP integrity verified.')
