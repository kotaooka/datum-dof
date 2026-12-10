import { constrain, zoneConstrain, candidates } from '../js/dof.js';
import { SETS, CHAPTERS, ZONES } from '../js/steps.js';
import { MODELS, poseFor, probeHeight, SKEW_DEG, axisDeviation, actualAt, tipOf, rockOf, stability, bottomY, pinFit, profileDev, PROFILE } from '../js/models.js';
import { readFileSync } from 'node:fs';
import { build, JA } from '../tools/make-en.js';
import { scan } from '../tools/i18n-scan.js';

let pass = 0, fail = 0;
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++;
  else { fail++; console.log(`✕ ${name}\n  got:  ${g}\n  want: ${w}`); }
}
function near(name, got, want, tol) {
  if (Math.abs(got - want) <= tol) pass++;
  else { fail++; console.log(`✕ ${name}: got ${got}, want ${want} ±${tol}`); }
}

const added = set => constrain(SETS[set]).steps.map(s => [s.label, s.added]);

eq('三平面データム系 A|B|C は 3-2-1', added('block'), [['A', ['y', 'u', 'w']], ['B', ['z', 'v']], ['C', ['x']]]);
eq('順番 A|B|C', added('skewABC'), [['A', ['y', 'u', 'w']], ['B', ['z', 'v']], ['C', ['x']]]);
eq('順番 B|A|C', added('skewBAC'), [['B', ['z', 'u', 'v']], ['A', ['y', 'w']], ['C', ['x']]]);
eq('円筒の軸 4-1-1', added('shaft'), [['A', ['y', 'z', 'v', 'w']], ['B', ['x']], ['C', ['u']]]);
eq('面と2つの穴 3-2-1', added('plate'), [['A', ['y', 'u', 'w']], ['B', ['x', 'z']], ['C', ['v']]]);
eq('端面を第1にした軸 3-2', constrain([{ type: 'plane', dir: 'x', label: 'B' }, { type: 'axis', dir: 'x', label: 'A' }]).steps.map(s => s.added), [['x', 'v', 'w'], ['y', 'z']]);
for (const set of ['block', 'skewABC', 'skewBAC', 'shaft', 'plate']) eq(`${set} で6つとも止まる`, Object.keys(constrain(SETS[set]).by).length, 6);

eq('データムターゲット 3点：A で y・u・w', added('tgt3'), [['A', ['y', 'u', 'w']]]);
eq('データムターゲット 2点（x の向きに並ぶ）：A で y・w', added('tgt2'), [['A', ['y', 'w']]]);
eq('データムターゲット 4点：A で y・u・w', added('tgt4'), [['A', ['y', 'u', 'w']]]);
eq('データムターゲット 4点：余分は1点', constrain(SETS.tgt4).steps[0].extra, 1);
eq('データムターゲット 3点：余分なし', constrain(SETS.tgt3).steps[0].extra, 0);
eq('データムターゲット 寄った3点：A で y・u・w', added('tgtnear'), [['A', ['y', 'u', 'w']]]);
eq('データムターゲット 6点：3-2-1', added('tgt6'), [['A', ['y', 'u', 'w']], ['B', ['z', 'v']], ['C', ['x']]]);
eq('データムターゲット 6点で6つとも止まる', Object.keys(constrain(SETS.tgt6).by).length, 6);
const pts = (dir, list) => [{ type: 'points', dir, label: 'A', pts: list }];
eq('1点：法線の並進だけ', constrain(pts('y', [[30, 0, 25]])).steps[0].added, ['y']);
eq('2点（z の向きに並ぶ）：y・u', constrain(pts('y', [[20, 0, 8], [20, 0, 40]])).steps[0].added, ['y', 'u']);
eq('一直線の3点は2点と同じ', constrain(pts('y', [[20, 0, 8], [20, 0, 20], [20, 0, 40]])).steps[0].added, ['y', 'u']);
eq('一直線の3点：余分は1点', constrain(pts('y', [[20, 0, 8], [20, 0, 20], [20, 0, 40]])).steps[0].extra, 1);

const deg = r => r * 180 / Math.PI;
eq('3点：倒れない', tipOf(SETS.tgt3[0].pts).stable, true);
eq('6点の A：倒れない', tipOf(SETS.tgt6[0].pts).stable, true);
eq('4点：重心は4点の内側', tipOf(SETS.tgt4[0].pts).stable, true);
eq('重心の真下が2点の線の上ちょうど：倒れないとする', tipOf([[10, 0, 25], [50, 0, 25]]).stable, true);
eq('重心の真下が3点の辺の上ちょうど：倒れないとする', tipOf([[10, 0, 25], [50, 0, 25], [30, 0, 5]]).stable, true);
const t2 = tipOf(SETS.tgt2[0].pts);
eq('2点：倒れる', t2.stable, false);
near('2点：線から縁までの距離 50 − 18', t2.d, 32, 1e-9);
near('2点：倒れる角度 asin(6/32)', t2.deg, deg(Math.asin(6 / 32)), 1e-9);
near('2点：倒れる角度 10.81°', t2.deg, 10.81, 0.005);
eq('2点：回る線は A1–A2', t2.axis, [[8, 18], [52, 18]]);
const tn = tipOf(SETS.tgtnear[0].pts);
eq('寄った3点：倒れる', tn.stable, false);
eq('寄った3点：回る線は A2–A3', tn.axis, [[44, 6], [14, 16]]);
near('寄った3点：線から角 (60, 50) までの距離', tn.d, (16 * 10 + 44 * 30) / Math.sqrt(1000), 1e-9);
near('寄った3点：倒れる角度 7.37°', tn.deg, 7.37, 0.005);
const rk = rockOf(SETS.tgt4[0].pts);
near('4点：A4 のすき間 3 × (40/50 − 12/60)', rk.gap, 3 * (40 / 50 - 12 / 60), 1e-9);
near('4点：がたつく角度', rk.deg, deg(Math.atan(1.8 / (36 * 30 / Math.hypot(36, 30)))), 1e-9);
near('4点：がたつく角度 4.47°', rk.deg, 4.47, 0.005);
eq('4点：がたつく線は A1–A3', rk.axis, [[12, 10], [48, 40]]);
eq('4点：A1〜A3 はすき間なし', SETS.tgt4[0].pts.map(p => +bottomY(p[0], p[2]).toFixed(9)), [0, 0, 0, 1.8]);
eq('2点（x の向き）の倒れる回転は u', stability(SETS.tgt2).dof, 'u');
eq('2点（z の向き）の倒れる回転は w', stability([{ type: 'points', dir: 'y', label: 'A', pts: [[20, 0, 5], [20, 0, 45]] }]).dof, 'w');
eq('すき間の無い4点は、がたつきではなく重心で判定', stability([{ type: 'points', dir: 'y', label: 'A', pts: [[40, 0, 5], [55, 0, 5], [55, 0, 20], [40, 0, 20]] }]).kind, 'tip');
eq('手順ごとの安定', ['tgt3', 'tgt2', 'tgt4', 'tgtnear', 'tgt6'].map(k => stability(SETS[k]).kind), ['stable', 'tip', 'rock', 'tip', 'stable']);

const zone = (key, k) => { const z = ZONES[key]; return zoneConstrain(SETS[z.set].slice(0, k), z.relevant); };
eq('位置度：関係しない自由度', zone('pos', 3).na, ['y', 'v']);
eq('位置度 |A|：動ける', zone('pos', 1).free, ['x', 'z']);
eq('位置度 |A|B|：動ける', zone('pos', 2).free, ['x']);
eq('位置度 |A|B|C|：動ける', zone('pos', 3).free, []);
eq('位置度 |A|B|C|：止めたデータム', Object.entries(zone('pos', 3).by).sort(), [['u', 'A'], ['w', 'A'], ['x', 'C'], ['z', 'B']]);
eq('輪郭度：関係しない自由度', zone('prof', 0).na, ['z']);
eq('輪郭度 データムなし：動ける', zone('prof', 0).free, ['x', 'y', 'u', 'v', 'w']);
eq('輪郭度 |A|：動ける', zone('prof', 1).free, ['x', 'v']);
eq('輪郭度 |A|B|：動ける', zone('prof', 2).free, []);

eq('位置度：合格の例は公差域の中', axisDeviation('ok').ok, true);
eq('位置度：不合格の例は公差域の外', axisDeviation('ng').ok, false);
[['ok', 0, 30.35, 25.48571], ['ok', 12, 28.55, 26.51429], ['ng', 0, 30.72857, 25.13571], ['ng', 12, 34.67143, 23.16429]].forEach(([w, y, x, z]) => {
  const p = actualAt(w, y);
  near(`位置度：${w} の軸の y=${y} での x`, p[0], x, 1e-4);
  near(`位置度：${w} の軸の y=${y} での z`, p[1], z, 1e-4);
});
near('位置度：合格の例のずれ（直径）は φ0.1048', axisDeviation('ok').dev * 2, 0.1048, 1e-4);
near('位置度：不合格の例のずれ（直径）は φ0.2510', axisDeviation('ng').dev * 2, 0.2510, 1e-4);
eq('位置度：合格の例は両端とも中', axisDeviation('ok').ends.map(e => e.in), [true, true]);
eq('位置度：不合格の例は下の端が中・上の端が外', axisDeviation('ng').ends.map(e => e.in), [true, false]);
near('位置度：公差域の半径は φ0.2 の半分を40倍したもの', MODELS.posplate.zone.r, 0.1 * MODELS.posplate.zone.scale, 1e-9);
near('輪郭度：公差域の片側は 0.4 の半分を10倍したもの', MODELS.arcblock.zone.half, 0.2 * MODELS.arcblock.zone.scale, 1e-9);

const rad = SKEW_DEG * Math.PI / 180;
const [W, H, D] = MODELS.skew.size;
near('A|B|C の上面前端の高さ', probeHeight(MODELS.skew.alt.ABC), H, 1e-9);
near('B|A|C の上面前端の高さ = H cos + D sin', probeHeight(MODELS.skew.alt.BAC), H * Math.cos(rad) + D * Math.sin(rad), 1e-9);
near('B|A|C の値（説明文の 43.4）', Math.round(probeHeight(MODELS.skew.alt.BAC) * 10) / 10, 43.4, 1e-9);

const steps = CHAPTERS.flatMap(c => c.steps.map(s => ({ ...s, ch: c.id })));
for (const s of steps) {
  const m = MODELS[s.model];
  if (!m) { fail++; console.log(`✕ ${s.ch}: 部品 ${s.model} が無い`); continue; }
  if (!SETS[s.set]) { fail++; console.log(`✕ ${s.ch}: データムの組 ${s.set} が無い`); continue; }
  if (!poseFor(s.model, s)) { fail++; console.log(`✕ ${s.ch}「${s.title}」: 姿勢が無い`); continue; }
  for (const f of SETS[s.set]) if (!m.sims[f.label]) { fail++; console.log(`✕ ${s.ch}: ${f.label} の実用データム形体が無い`); }
  const t = s.title.match(/([1-6１-６])つ止まります/);
  if (t && !s.zone) {
    const n = +String.fromCharCode(t[1].charCodeAt(0) > 255 ? t[1].charCodeAt(0) - 0xfee0 : t[1].charCodeAt(0));
    eq(`${s.ch}「${s.title}」の数`, constrain(SETS[s.set]).steps[s.k - 1].added.length, n);
  }
}
eq('章の数', CHAPTERS.length, 10);
eq('手順の数', CHAPTERS.reduce((n, c) => n + c.steps.length, 0), 34);
eq('過剰拘束の章は「面と2つの穴」の後', CHAPTERS.map(c => c.id).indexOf('over'), CHAPTERS.map(c => c.id).indexOf('plate') + 1);
eq('線の輪郭度の章は最後', CHAPTERS.at(-1).id, 'pline');

const [oA, oB] = SETS.overSkew;
eq('直角でない2面：B が新しく止めるのは z・v', constrain(SETS.overSkew).steps[1].added, ['z', 'v']);
eq('直角でない2面：B の候補のうち A が止めた u が二重', candidates(oB, [oA]).filter(d => constrain([oA]).by[d]), ['u']);
eq('平行な2面で挟む：押さえ板の候補 y・u・w はすべて二重', candidates({ type: 'plane', dir: 'y' }, []).filter(d => constrain(SETS.overClamp).by[d]), ['y', 'u', 'w']);
const real = { R: 6, r: 5.8, e: 0.6, cB: 0.2 };
eq('丸ピン2本：穴の間隔が 0.6 長いと入らない', pinFit({ ...real }).ok, false);
near('丸ピン2本：寄せても C の中心のずれは 0.4', pinFit({ ...real }).offset, 0.4, 1e-9);
eq('丸ピン2本：ずれが 0.4 以下なら入る', pinFit({ ...real, e: 0.4 }).ok, true);
const dia = pinFit({ ...real, h: 1.5 });
eq('削りピン：入る', dia.ok, true);
near('削りピン：一番遠い点までの距離 √(0.4² + 2·0.4·1.5 + 5.8²)', dia.reach, Math.sqrt(0.16 + 1.2 + 33.64), 1e-9);
near('削りピン：その値 5.916', dia.reach, 5.916, 0.0005);
eq('削りピンでも幅が広いと入らない', pinFit({ ...real, h: 3 }).ok, false);

eq('線の輪郭度の公差域：関係なしは y・u・w', zone('pline', 0).na, ['y', 'u', 'w']);
eq('線の輪郭度 A B C：A は何も止めず、B が z・v、C が x', zone('pline', 3).steps.map(s => s.added), [[], ['z', 'v'], ['x']]);
eq('面の輪郭度（側面）：関係なしは y', zone('psurf', 0).na, ['y']);
eq('面の輪郭度（側面）A B C：A が u・w', zone('psurf', 3).steps.map(s => s.added), [['u', 'w'], ['z', 'v'], ['x']]);
const pd = (kind, datums, variant) => profileDev(kind, datums, variant).dev;
near('線の輪郭度・データムなし：ずれ 0', pd('line', false, 'top'), 0, 1e-9);
near('線の輪郭度・A B C：ずれ 0.6', pd('line', true, 'top'), 0.6, 1e-9);
near('面の輪郭度・データムなし：最良でも s/2 = 0.3', pd('surface', false, 'top'), 0.3, 1e-6);
near('面の輪郭度・A B C：ずれ 0.6', pd('surface', true, 'top'), 0.6, 1e-9);
near('稜線だけ・A B C（下半分がずれた部品）：ずれ 0', pd('edge', true, 'bottom'), 0, 1e-9);
near('稜線だけ・A B C（上半分がずれた部品）：ずれ 0.6', pd('edge', true, 'top'), 0.6, 1e-9);
eq('合否は片側の許容 0.2 と比べる', ['line:false', 'line:true', 'surface:false', 'surface:true'].map(k => profileDev(k.split(':')[0], k.endsWith('true'), 'top').ok), [true, false, false, false]);
eq('片側の許容は公差 0.4 の半分', PROFILE.tol / 2, 0.2);
eq('データムターゲットの章は「順番を変える」の後', CHAPTERS.map(c => c.id).indexOf('tgt'), CHAPTERS.map(c => c.id).indexOf('order') + 1);
const posText = CHAPTERS.find(c => c.id === 'pos').steps[0].body.join('');
eq('位置度の説明の倍率', posText.includes(`${MODELS.posplate.zone.scale}倍`), true);
const profText = CHAPTERS.find(c => c.id === 'prof').steps[0].body.join('');
eq('輪郭度の説明の倍率', profText.includes(`${MODELS.arcblock.zone.scale}倍`), true);

const DICT = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8'));
const built = build();
const onDisk = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const visible = html => html.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<script(?! type="application\/ld\+json")[\s\S]*?<\/script>/g, '');
eq('英語版：index.html の文に全部訳がある', built.missing, []);
eq('英語版：en/index.html が作り直されている', onDisk('en/index.html') === built.html, true);
eq('英語版：js/i18n-en.js が作り直されている', onDisk('js/i18n-en.js') === built.js, true);
const enMf = JSON.parse(built.manifest || '{}');
eq('英語版：en/manifest.webmanifest が作り直されていて、英語で英語版を開く', [onDisk('en/manifest.webmanifest') === built.manifest, enMf.lang, JA.test(enMf.name + enMf.short_name + enMf.description), built.html.includes('<link rel="manifest" href="manifest.webmanifest">')], [true, 'en', false, true]);
eq('英語版：en/index.html に日本語が残っていない（言語のリンクを除く）', visible(built.html).replace('>日本語</a>', '></a>').split('\n').filter(l => JA.test(l)), []);
const lits = scan();
eq('英語版：JS のテンプレート文字列に日本語を直接書かない', lits.templates.map(x => x.text), []);
eq('英語版：JS の日本語の文に全部訳がある', [...new Set(lits.strings.filter(x => JA.test(x.text) && !(x.text in DICT)).map(x => x.text))], []);
const usedKeys = new Set([...built.used, ...lits.strings.map(x => x.text)]);
eq('英語版：使っていない訳が無い', Object.keys(DICT).filter(k => !usedKeys.has(k)), []);
const marks = s => (s.match(/\{\d+\}/g) || []).sort().join();
const tags = s => (s.match(/<[^>]+>/g) || []).sort().join();
eq('英語版：訳に日本語が混ざらない', Object.values(DICT).filter(v => JA.test(v)), []);
eq('英語版：{0} などの差し込みが原文と同じ', Object.entries(DICT).filter(([k, v]) => marks(k) !== marks(v)).map(([k]) => k), []);
eq('英語版：訳の HTML のタグ（公差記入枠の印を含む）が原文と同じ', Object.entries(DICT).filter(([k, v]) => tags(k) !== tags(v.replace(/&ensp;/g, ''))).map(([k]) => k), []);
const enTitle = built.html.match(/<title>([^<]*)<\/title>/)[1];
eq('英語版：<title> と og:title が同じ', built.html.includes(`<meta property="og:title" content="${enTitle}">`), true);
eq('英語版：<title> は60字以内', enTitle.length <= 60, true);
eq('英語版：言語のリンクとポータルへのリンク', [built.html.includes('<a class="btn small lang" href="../" hreflang="ja" lang="ja">日本語</a>'), built.html.includes('href="https://kotaooka.github.io/qc-workbench/en/"')], [true, true]);
eq('英語版：canonical・og:url・og:image・og:locale', ['<link rel="canonical" href="https://kotaooka.github.io/datum-dof/en/">', '<meta property="og:url" content="https://kotaooka.github.io/datum-dof/en/">', '<meta property="og:image" content="https://kotaooka.github.io/datum-dof/og-en.png">', '<meta property="og:locale" content="en_US">', '<meta property="og:locale:alternate" content="ja_JP">'].filter(x => !built.html.includes(x)), []);
const ld = JSON.parse(built.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
eq('英語版：JSON-LD', [ld['@type'], ld.url, ld.inLanguage, ld.name], ['WebApplication', 'https://kotaooka.github.io/datum-dof/en/', 'en', 'Datum Degrees of Freedom Viewer']);
globalThis.document = { documentElement: { lang: 'en' } };
globalThis.I18N_EN = DICT;
const enT = (await import('../js/i18n.js?en')).t;
globalThis.document.documentElement.lang = 'ja';
const jaT = (await import('../js/i18n.js?ja')).t;
delete globalThis.document; delete globalThis.I18N_EN;
eq('英語版：t() が訳と差し込みを返す', [enT('次へ：{0} →', enT('円筒の軸')), enT('A'), jaT('次へ：{0} →', '円筒の軸'), enT('{0}番目', 3)], ['Next: Cylinder axis →', 'A', '次へ：円筒の軸 →', 'Step 3']);

console.log(`${pass} 件合格、${fail} 件不合格`);
process.exit(fail ? 1 : 0);
