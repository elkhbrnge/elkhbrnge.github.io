// Apply one article payload (from /api/agent/dispatch) to this repo:
// write its images into img/ and insert/replace its entry in data/articles.json.
// usage: node tools/apply_article.mjs /tmp/article.json
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const payload = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/article.json', 'utf8'));
const row = payload.row;
const slug = payload.slug;
if (!row || !slug) { console.error('bad payload'); process.exit(2); }

const ID_PREFIX = 'k-';

for (const img of payload.images || []) {
  if (!img || !img.name) continue;
  fs.mkdirSync(path.join(root, 'img'), { recursive: true });
  fs.writeFileSync(path.join(root, 'img', img.name), Buffer.from(img.b64 || '', 'base64'));
  if (img.thumbName && img.thumbB64) {
    fs.writeFileSync(path.join(root, 'img', img.thumbName), Buffer.from(img.thumbB64, 'base64'));
  }
  console.log('image', img.name, img.thumbName || '');
}

let site = {};
try { site = JSON.parse(fs.readFileSync(path.join(root, 'data/site.json'), 'utf8')); } catch (e) { site = {}; }

const p = path.join(root, 'data/articles.json');
const articles = JSON.parse(fs.readFileSync(p, 'utf8'));
let inline = [];
try { inline = JSON.parse(row.inline || '[]') || []; } catch (e) { inline = []; }
let sources = [];
try { sources = JSON.parse(row.sources || '[]') || []; } catch (e) { sources = []; }

let body = String(row.body || '').trim();
if (sources.length) {
  body += '\n\n## المصادر\n\n' + sources.map((s) => `- [${s.name}](${s.url})`).join('\n');
}

const paras = body.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
const cairo = new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 19) + '+02:00';

const idx = articles.findIndex((a) => a.slug === slug);
const prev = idx > -1 ? articles[idx] : null;
const entry = {
  id: prev && prev.id ? prev.id : ID_PREFIX + slug,
  slug,
  section: row.section || 'egypt',
  title: row.title,
  seoTitle: row.title,
  description: (row.dek || paras[0] || '').slice(0, 200),
  lead: (paras[0] || '').slice(0, 240),
  body,
  date: prev && prev.date ? prev.date : cairo,
  updated: cairo,
  author: row.author_name || site.author || row.author || '',
  breaking: false,
  featured: false,
  views: prev && prev.views ? prev.views : 0,
  tags: prev && prev.tags ? prev.tags : [],
};
if (row.image) entry.hero = { src: row.image, alt: row.title, caption: '' };
if (inline.length) entry.inline = inline;

if (idx > -1) articles[idx] = entry; else articles.push(entry);
fs.writeFileSync(p, JSON.stringify(articles, null, 1) + '\n');
console.log('entry', slug, idx > -1 ? 'updated' : 'added', '| images:', (inline.length || 0) + (row.image ? 1 : 0));
