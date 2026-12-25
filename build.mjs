import fs from 'node:fs';
import path from 'node:path';
import { buildAll } from './assets/js/render.js';

const root = process.cwd();
const demo = process.argv.includes('--demo');
const outDir = demo ? path.join(root, '_demo') : root;
const srcFile = demo ? '/downloads/mansheet-demo/articles.json' : path.join(root, 'data/articles.json');

const site = JSON.parse(fs.readFileSync(path.join(root, 'data/site.json'), 'utf8'));
if (process.env.BASE_URL) site.baseUrl = process.env.BASE_URL;
const articles = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
// متغير واحد لرابط أداة VideoStyler: غيّره في data/site.json
const TOOL_URL = site.toolUrl || '';
for (const a of (Array.isArray(articles) ? articles : articles.articles || [])) {
  for (const k of ['body', 'lead', 'description']) {
    if (typeof a[k] === 'string') a[k] = a[k].replaceAll('{{TOOL_URL}}', TOOL_URL);
  }
}
const files = buildAll(site, articles);

if (demo) {
  for (const d of ['assets', 'img']) fs.cpSync(path.join(root, d), path.join(outDir, d), { recursive: true });
  fs.copyFileSync(path.join(root, 'favicon.svg'), path.join(outDir, 'favicon.svg'));
}

for (const f of files) {
  const dest = path.join(outDir, f.path);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const outHtml = dest.endsWith('.html') ? f.content.replace(/(img\/[A-Za-z0-9._-]+\.jpg)(?!\?)/g, '$1?v=2') : f.content;
  fs.writeFileSync(dest, outHtml, 'utf8');
}
console.log((demo ? 'DEMO build -> _demo/ : ' : 'LIVE build: ') + files.length + ' files, ' + articles.length + ' articles');
