"""Refresh the canonical Spanish snapshot without writing to the upstream project."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
args = parser.parse_args()
source = args.source.resolve()
if source == ROOT or ROOT in source.parents or source in ROOT.parents:
    raise SystemExit("Source and destination must be separate, non-nested projects")

files = ["prototype/components.jsx", "prototype/directionA.jsx", "scripts/locale-utils.mjs","content/es/toc.json", "content/es/vocab-card-labels.json",
         "content/data/health_glossary_bilingual.xlsx", "content/data/chapter_videos.json",
         "content/glossary-aliases.json"]
for folder in ["content/es/lessons", "content/es/review-answers", "assets/audio", "prototype/assets/fonts", "localization/xliff/es"]:
    files += [p.relative_to(source).as_posix() for p in (source / folder).rglob("*")
              if p.is_file() and p.name not in {".DS_Store", "Thumbs.db"}]
manifest = {}
for name in sorted(files):
    original = source / name
    target = ROOT / ("source-reference/" + name if name.startswith("scripts/") or name in {"prototype/components.jsx", "prototype/directionA.jsx"} else name)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(original, target)
    manifest[target.relative_to(ROOT).as_posix()] = hashlib.sha256(original.read_bytes()).hexdigest()

(ROOT / "source-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(f"Imported {len(files)} canonical source/assets files; upstream unchanged.")
