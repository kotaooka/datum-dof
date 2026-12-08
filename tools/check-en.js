// 日本語版と英語版を Playwright で開き、全手順で自由度の表・判定・図の数値が同じこと、
// 英語版に日本語が残らないこと（ボタン・表示切替の後も）、言語のリンク、スマホ幅の見え方、コンソールのエラーが無いことを確かめる。
// NODE_PATH に playwright のある node_modules を指定して node tools/check-en.js
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { JA } from './make-en.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

const STATE = () => {
  const cells = [...document.querySelectorAll('#dof > div')].filter(d => d.querySelector('.sym'));
  const table = cells.map(c => [c.querySelector('.sym').textContent, c.className.trim(), c.querySelector('.by')?.textContent || '']);
  const nums = s => [...document.querySelectorAll(s)].map(e => e.textContent.match(/[\d.]+/g)).flat().filter(Boolean);
  return {
    table,
    count: nums('#count .num'),
    verdict: document.querySelector('.verdict')?.className || '',
    verdictNums: nums('.verdict .num'),
    order: [...document.querySelectorAll('#order .by')].map(e => e.textContent),
    fcf: [...document.querySelectorAll('#body .fcf')].map(e => e.textContent),
    labels: [...document.querySelectorAll('.labels .tag, .labels .dof-l, .labels .ted, .labels .tgt, .labels .pt, .labels .dev-l, .labels .measure')].map(e => e.className + ':' + e.textContent),
    dots: document.querySelectorAll('#progress .dot').length,
    play: [document.querySelector('#playBtn').disabled, document.querySelector('#prevBtn').disabled],
  };
};

const LEFT = re => {
  const ja = new RegExp(re);
  const out = [];
  document.body.innerText.replace('日本語', '').split('\n').forEach(l => { if (ja.test(l)) out.push(l); });
  document.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach(el => {
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v && ja.test(v)) out.push(`${a}=${v}`); }
  });
  if (ja.test(document.title)) out.push(document.title);
  return out;
};

const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch({ args: GL_ARGS });
const errors = [];
const problems = [];
const open = async (url, opts = {}) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${url}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${url}: ${m.text()}`); });
  await page.goto(base + url);
  await page.waitForSelector('#view canvas');
  return page;
};
const goStep = async (pg, hash) => {
  await pg.evaluate(h => { location.hash = h; }, hash);
  await pg.waitForFunction(h => location.hash === h, hash);
  await pg.waitForTimeout(150);
};

const ja = await open('');
const en = await open('en/');
const hashes = await ja.evaluate(async () => {
  const out = [];
  location.hash = '#dof-1';
  await new Promise(r => setTimeout(r, 50));
  for (let i = 0; i < 40; i++) {
    out.push(location.hash);
    if (document.querySelector('#nextBtn').classList.contains('primary') === false) break;
    document.querySelector('#nextBtn').click();
  }
  return out;
});
let compared = 0;
for (const h of hashes) {
  await goStep(ja, h); await goStep(en, h);
  if (h.startsWith('#order-')) { await ja.waitForTimeout(1300); await en.waitForTimeout(1300); }
  const a = await ja.evaluate(STATE), b = await en.evaluate(STATE);
  if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`表示が違う ${h}\n  ja ${JSON.stringify(a)}\n  en ${JSON.stringify(b)}`);
  compared++;
  const left = await en.evaluate(LEFT, JA.source);
  if (left.length) problems.push(`英語版に日本語が残る ${h}: ${left.join(' | ')}`);
  const link = await en.evaluate(() => document.querySelector('a.lang').getAttribute('href'));
  if (link !== '../' + h) problems.push(`言語のリンクが手順を引き継がない ${h}: ${link}`);
}
await goStep(en, '#tgt-2');
for (const b of ['#playBtn', '#playBtn', '#resetBtn', '#themeBtn', '#themeBtn', '#themeBtn', '#nextBtn', '#prevBtn']) {
  await en.click(b);
  await en.waitForTimeout(100);
  const left = await en.evaluate(LEFT, JA.source);
  if (left.length) problems.push(`英語版に日本語が残る（${b} の後）: ${left.join(' | ')}`);
}
const theme = await en.evaluate(() => [...Array(3)].map(() => { document.querySelector('#themeBtn').click(); return document.querySelector('#themeBtn').textContent; }));
if (JSON.stringify(theme.slice().sort()) !== JSON.stringify(['Theme: Auto', 'Theme: Dark', 'Theme: Light'])) problems.push('表示切替の文言が違う: ' + theme);
const links = await en.evaluate(() => [document.documentElement.lang, document.querySelector('a.lang').textContent, document.querySelector('a.lang').getAttribute('hreflang'), document.querySelector('a.home').getAttribute('href')]);
if (JSON.stringify(links) !== JSON.stringify(['en', '日本語', 'ja', 'https://kotaooka.github.io/qc-workbench/en/'])) problems.push('言語・ポータルのリンクが違う: ' + links);
const jaLink = await ja.evaluate(() => [document.querySelector('a.lang').textContent, document.querySelector('a.lang').getAttribute('href')]);
if (jaLink[0] !== 'English' || !jaLink[1].startsWith('en/#')) problems.push('日本語版の言語のリンクが違う: ' + jaLink);
await ja.context().close(); await en.context().close();

for (const [w, h] of [[1280, 900], [800, 1000], [390, 844], [320, 700]]) {
  const pg = await open('en/#dof-1', { viewport: { width: w, height: h } });
  // 英文は長く「次へ：章の名前」のボタンが2行になることがあるので、1行のときのボタンの中心が、全手順でボタンの上にあることを確かめる
  const box = () => pg.evaluate(() => { const r = document.querySelector('#nextBtn').getBoundingClientRect(); return [r.left, r.top + scrollY, r.right, r.bottom + scrollY]; });
  await pg.click('#nextBtn'); await pg.waitForTimeout(60);
  const b0 = await box();
  const pt = [(b0[0] + b0[2]) / 2, (b0[1] + b0[3]) / 2];
  await pg.click('#prevBtn'); await pg.waitForTimeout(60);
  const tops = new Set();
  let wide = 0;
  for (let i = 0; i < hashes.length; i++) {
    const r = await box();
    tops.add(pt[0] >= r[0] && pt[0] <= r[2] && pt[1] >= r[1] && pt[1] <= r[3] ? 'ok' : `${hashes[i]} ${r.map(Math.round)}`);
    wide = Math.max(wide, await pg.evaluate(() => document.documentElement.scrollWidth));
    if (i < hashes.length - 1) { await pg.click('#nextBtn'); await pg.waitForTimeout(60); }
  }
  if (tops.size !== 1 || !tops.has('ok')) problems.push(`英語版の幅 ${w}：「次へ」のボタンが同じ位置に無い手順がある ${[...tops].filter(x => x !== 'ok')}`);
  if (wide > w) problems.push(`英語版の幅 ${w}：横にはみ出す ${wide}`);
  await pg.context().close();
}
for (const theme of ['light', 'dark']) {
  const pg = await open('en/#abc-2', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme });
  const bottom = await pg.evaluate(() => Math.max(document.querySelector('#view').getBoundingClientRect().bottom, document.querySelector('#count').getBoundingClientRect().bottom));
  if (bottom > 844) problems.push(`英語版のスマホ幅（${theme}）で図と表がスクロールせずに見えない: ${bottom}`);
  await pg.context().close();
}
await browser.close();
srv.close();
errors.forEach(e => problems.push('コンソールのエラー ' + e));
console.log(`日英の表示の比較 ${compared} 手順、ボタン 8 回の後、幅 4 通りで「次へ」のボタンの位置とはみ出し、スマホ幅 2 通りを確認`);
if (problems.length) { problems.forEach(p => console.log('✕ ' + p)); process.exit(1); }
console.log('問題なし');
