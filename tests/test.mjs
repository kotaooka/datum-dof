import { constrain, zoneConstrain } from '../js/dof.js';
import { SETS, CHAPTERS, ZONES } from '../js/steps.js';
import { MODELS, poseFor, probeHeight, SKEW_DEG, axisDeviation, actualAt, tipOf, rockOf, stability, bottomY } from '../js/models.js';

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
eq('章の数', CHAPTERS.length, 8);
eq('データムターゲットの章は「順番を変える」の後', CHAPTERS.map(c => c.id).indexOf('tgt'), CHAPTERS.map(c => c.id).indexOf('order') + 1);
const posText = CHAPTERS.find(c => c.id === 'pos').steps[0].body.join('');
eq('位置度の説明の倍率', posText.includes(`${MODELS.posplate.zone.scale}倍`), true);
const profText = CHAPTERS.find(c => c.id === 'prof').steps[0].body.join('');
eq('輪郭度の説明の倍率', profText.includes(`${MODELS.arcblock.zone.scale}倍`), true);

console.log(`${pass} 件合格、${fail} 件不合格`);
process.exit(fail ? 1 : 0);
