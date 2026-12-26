#!/usr/bin/env node
/**
 * إرسال صفحات الموقع المتغيّرة إلى IndexNow (Bing وYandex وSeznam وNaver).
 * جوجل مش من ضمنهم — جوجل بتعتمد على السايت ماب وSearch Console.
 *
 * الاستخدام:
 *   node tools/indexnow.mjs --all                # كل روابط السايت ماب
 *   node tools/indexnow.mjs --files "a.html b.html"   # صفحات محددة (نسبية لجذر الموقع)
 *
 * بيرجع كود الخروج 0 لو الإرسال نجح (200 أو 202).
 */
import fs from 'node:fs';
import path from 'node:path';

const KEY = '2164d30614bf24950a2a8cda4d6811e3';
const HOST = 'elkhbrnge.github.io';
const BASE = 'https://elkhbrnge.github.io/';

const root = process.cwd();
const argv = process.argv.slice(2);
const all = argv.includes('--all');
const fi = argv.indexOf('--files');
const files = fi >= 0 ? String(argv[fi + 1] || '').split(/\s+/).filter(Boolean) : [];

function urlFor(f) {
  const clean = f.replace(/^\.\//, '');
  if (clean === 'index.html') return BASE;
  return BASE + clean;
}

let urls = [];
if (all) {
  const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
} else {
  urls = files.filter((f) => f.endsWith('.html') && !f.includes('404') && !/ \(\d+\)\.html$/.test(f)).map(urlFor);
}

urls = [...new Set(urls)];
if (!urls.length) { console.log('لا صفحات متغيرة — لا إرسال'); process.exit(0); }

const payload = { host: HOST, key: KEY, keyLocation: BASE + KEY + '.txt', urlList: urls };
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});
console.log('URLs: ' + urls.length);
console.log('HTTP ' + res.status);
const body = await res.text();
if (body) console.log(body.slice(0, 300));
process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
