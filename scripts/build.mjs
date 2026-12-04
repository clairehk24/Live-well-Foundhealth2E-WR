import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.chdir(root);
const toc = JSON.parse(fs.readFileSync('content/es/toc.json', 'utf8'));
const scope = JSON.parse(fs.readFileSync('resource-scope.json', 'utf8'));
const chapters = toc.units.flatMap(unit => unit.chapters);
if (chapters.length !== scope.chapters || chapters.flatMap(chapter => chapter.lessons).length !== scope.lessons) {
  throw new Error('Foundations Spanish TOC differs from verified resource-scope.json');
}
// Always regenerate from Markdown, spreadsheet, aliases and Spanish answer keys.
const objects = chapters.flatMap(chapter => [chapter.intro, ...chapter.lessons, chapter.review]);
for (const item of objects) {
  if (!item.source.startsWith('content/es/lessons/')) throw new Error(`Non-Spanish source: ${item.source}`);
  execFileSync(process.execPath, ['scripts/build-lesson-1-1-data.mjs', item.source], {stdio: 'pipe'});
}
execFileSync(process.execPath, ['scripts/build-resource-hub.mjs'], {stdio: 'inherit'});
execFileSync(process.execPath, ['scripts/validate.mjs'], {stdio: 'inherit'});
execFileSync(process.execPath, ['tests/interactions.mjs'], {stdio: 'inherit'});
execFileSync('python', ['scripts/audit-wording.py'], {stdio: 'inherit'});
console.log(`Regenerated ${objects.length} canonical objects. Upload dist/ or run python scripts/package-site.py.`);
