import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { buildAll } from './assets/js/render.js';

const root = process.cwd();
const demo = process.argv.includes('--demo');
const outDir = demo ? path.join(root, '_demo') : root;
const srcFile = demo ? '/downloads/mansheet-demo/articles.json' : path.join(root, 'data/articles.json');

const site = JSON.parse(fs.readFileSync(path.join(root, 'data/site.json'), 'utf8'));
// بصمة إصدار للأصول: بتتغيّر لما الـCSS أو الـJS يتغيّروا، عشان الكاش عند الزائر ما يخليه على نسخة قديمة
{
  const h = createHash('sha1');
  for (const f of ['assets/css/site.css', 'assets/js/site.js', 'assets/js/render.js']) {
    try { h.update(fs.readFileSync(path.join(root, f))); } catch (e) {}
  }
  site.assetVersion = h.digest('hex').slice(0, 8);
}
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
  for (const f of ['favicon.ico', 'favicon-32.png', 'favicon-48.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon-180.png']) fs.copyFileSync(path.join(root, 'img/brand', f), path.join(outDir, f));
}

for (const f of files) {
  const dest = path.join(outDir, f.path);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const outHtml = dest.endsWith('.html') ? f.content.replace(/(img\/[A-Za-z0-9._-]+\.jpg)(?!\?)/g, '$1?v=2') : f.content;
  fs.writeFileSync(dest, outHtml, 'utf8');
}
console.log((demo ? 'DEMO build -> _demo/ : ' : 'LIVE build: ') + files.length + ' files, ' + articles.length + ' articles');
