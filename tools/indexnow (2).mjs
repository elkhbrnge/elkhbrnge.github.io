#!/usr/bin/env node
/**
 * إرسال صفحات الموقع المتغيّرة إلى IndexNow (Bing وYandex وSeznam وNaver).
 * جوجل مش من ضمنهم — جوجل بتعتمد على السايت ماب وSearch Console.
 *
 * الترتيب المهم: ما بيبعتش غير بعد ما الصفحات تبقى شغالة فعلًا على الموقع.
 *   1. لو شغال جوه GitHub Actions: يستنى انتهاء نشر Pages للكوميت الحالي.
 *   2. يتأكد إن كل رابط بيرجع 200 (بكاش باستر) قبل ما يبعته.
 *   3. يبعت، ويطبع كود الرد، ويفشل (exit 1) لو الإرسال ما نجحش.
 *
 * الاستخدام:
 *   node tools/indexnow.mjs --all                       # كل روابط السايت ماب
 *   node tools/indexnow.mjs --files "a.html b.html"     # صفحات محددة
 */
import fs from 'node:fs';
import path from 'node:path';

const KEY = '2164d30614bf24950a2a8cda4d6811e3';
const HOST = 'elkhbrnge.github.io';
const BASE = 'https://elkhbrnge.github.io/';
const UA = { 'User-Agent': 'instinct-indexnow', Accept: 'application/vnd.github+json' };

const root = process.cwd();
const argv = process.argv.slice(2);
const all = argv.includes('--all');
const fi = argv.indexOf('--files');
const files = fi >= 0 ? String(argv[fi + 1] || '').split(/\s+/).filter(Boolean) : [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function urlFor(f) {
  const clean = f.replace(/^\.\//, '');
  if (clean === 'index.html') return BASE;
  return BASE + clean;
}

async function waitForPages(maxMs = 600000) {
  const repo = process.env.GITHUB_REPOSITORY;
  const sha = process.env.GITHUB_SHA;
  if (!repo || !sha) return true; // تشغيل محلي: الصفحات المفروض شغالة بالفعل
  const t0 = Date.now();
  console.log('بانتظار انتهاء نشر GitHub Pages للكوميت ' + sha.slice(0, 7) + ' ...');
  while (Date.now() - t0 < maxMs) {
    try {
      const r = await fetch(`https://api.github.com/repos/${repo}/deployments?environment=github-pages&per_page=20`, { headers: UA });
      if (r.ok) {
        const list = await r.json();
        const dep = list.find((d) => d.sha === sha);
        if (dep) {
          const s = await fetch(dep.statuses_url, { headers: UA });
          if (s.ok) {
            const st = await s.json();
            const state = st[0] && st[0].state;
            if (state === 'success') { console.log('النشر خلص بنجاح'); return true; }
            if (state === 'failure' || state === 'error') { console.log('النشر فشل: ' + state); return false; }
          }
        }
      }
    } catch (e) { console.log('خطأ في فحص النشر: ' + e.message); }
    await sleep(15000);
  }
  console.log('انتهت مدة الانتظار بدون تأكيد نشر');
  return false;
}

async function isLive(u, maxMs = 180000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    try {
      const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'cb=' + Date.now(), { cache: 'no-store', redirect: 'follow' });
      if (r.status === 200) return true;
    } catch (e) { /* retry */ }
    await sleep(10000);
  }
  return false;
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

await waitForPages();

const ready = [];
for (const u of urls) {
  if (await isLive(u)) ready.push(u);
  else console.log('تخطي (مش شغال 200): ' + u);
}
if (!ready.length) { console.log('مفيش روابط جاهزة للإرسال'); process.exit(1); }

const payload = { host: HOST, key: KEY, keyLocation: BASE + KEY + '.txt', urlList: ready };
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});
console.log('URLs submitted: ' + ready.length);
console.log('HTTP ' + res.status);
const body = await res.text();
if (body) console.log(body.slice(0, 300));
process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
