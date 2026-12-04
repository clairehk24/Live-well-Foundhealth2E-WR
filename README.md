# Live Well Foundations of High School Health 2E — Spanish Web Resource

Local static resource hub: 15 chapters, 15 Spanish introductory videos, 61 lesson vocabulary sets, 61 interactive lesson reviews and 15 chapter reviews. Full textbook lesson packages are excluded. Nothing has been published, deployed or pushed.

The Foundations IWT is authoritative for Spanish editorial and existing interface wording. The Comprehensive WR supplies implementation and design. See the [build report](docs/CODEX_BUILD_REPORT.md) for complete coverage, exact source differences, missing audio and validation limits. [New interface strings](docs/NEW_INTERFACE_STRINGS.md) are identified separately.

## Build and package

Requires Node.js 20+ and Python 3.10+ (standard library only). No npm installation is required. Run from this directory:

```powershell
node scripts/build.mjs
python scripts/report-interface.py
python scripts/package-site.py
python scripts/write-build-report.py
```

Node is outside PATH on this workstation. Use this exact build command:

```powershell
& 'C:\Users\ClaireC\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts/build.mjs
```

The build regenerates all 91 objects from canonical local inputs, renders the hub, validates local links/associations/assets, runs the actual runtime handlers in a simulated DOM, and independently audits Markdown/XLSX against generated data and displayed HTML. `resource-scope.json` records verified TOC counts; update it only for an approved scope change. A successful build alone does not establish wording accuracy.

Outputs:

- `dist/index.html`: site home. The complete `dist/` folder is upload ready.
- `Live-Well-Foundations-HS-Health-2E-Spanish-WR.zip`: deployable site with `index.html` at root. Packaging checks every ZIP member against `dist/` bytes.
- `build/data/es/`: intermediate full lesson models, excluded from deployment.
- `qa/`: structural, wording, interaction, source, preview and packaging evidence.

`dist/` is regenerated. Edit implementation in `scripts/` or `site/`; refresh approved editorial edits from the IWT. Do not edit generated output.

## Local preview

```powershell
python -m http.server 8017 --bind 127.0.0.1 --directory dist
```

Open <http://127.0.0.1:8017/>. Stop with Ctrl+C. While it runs, a second terminal can check the preview:

```powershell
python scripts/check-preview.py http://127.0.0.1:8017/
```

All local site paths are relative, so deployment beneath a subdirectory is supported. Chapter videos remain external Brightcove links selected strictly from the Foundations Spanish catalog.

## Canonical snapshot and refresh

Read-only references:

```text
Foundations IWT:
C:\Users\ClaireC\OneDrive - hkusa.com\Coding\live-well-foundshealth-2e

Comprehensive implementation:
C:\Users\ClaireC\OneDrive - hkusa.com\Coding\Live-well-comphshealth2E-WR
```

Normal builds do not access either reference. To refresh after approved upstream changes:

```powershell
python scripts/import-sources.py 'C:\Users\ClaireC\OneDrive - hkusa.com\Coding\live-well-foundshealth-2e'
node scripts/build.mjs
python scripts/report-interface.py
python scripts/package-site.py
python scripts/verify-upstream.py 'C:\Users\ClaireC\OneDrive - hkusa.com\Coding\live-well-foundshealth-2e'
python scripts/write-build-report.py
```

Use the absolute Node command above if needed. Review `source-manifest.json`, scope and wording report changes. The upstream audit compares both projects with a saved initial baseline; intentional future edits require deliberately renewing that baseline.

Canonical inputs: Spanish TOC, lesson Markdown, Spanish answer keys, bilingual glossary XLSX, glossary aliases, approved vocabulary-card labels, Spanish chapter-video records, audio and fonts. Template/locale snapshots are under `source-reference/`; Spanish XLIFF intermediates are under `localization/xliff/es/`. Imported inputs are SHA-256 recorded. No Comprehensive content, manifest, generated output or QA was copied.

## Review limits

Every in-scope resource passed the independent wording audit. Its report records 64 source differences, preserved using the IWT's TOC/glossary/approved-override selection rules. Primary answers and 153 explicit alternative strings remain separate. Matching ignores case and edge whitespace only; accents, punctuation and internal whitespace remain significant.

Lesson 9.4 lacks both source audio files for `refusal skills`; those controls are unavailable. The other 900 used audio files are packaged. Browser automation was blocked, so desktop/mobile visual review, native keyboard/screen-reader checks, audible audio and hosted-video playback remain unverified. Structural and simulated checks are documented separately.
