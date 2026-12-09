export const SKEW_DEG = 4;
const t = 40 * Math.tan(SKEW_DEG * Math.PI / 180);

export const MODELS = {
  block: {
    size: [60, 40, 50], center: [30, 20, 25],
    poses: [
      { p: [25, 35, 30], r: [8, -18, 6] },
      { p: [25, 0, 30], r: [0, -18, 0] },
      { p: [25, 0, 0], r: [0, 0, 0] },
      { p: [0, 0, 0], r: [0, 0, 0] }
    ],
    sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'plane', dir: 'z' }, C: { kind: 'plane', dir: 'x' } },
    contacts: {
      A: [[8, 0, 8], [52, 0, 8], [30, 0, 44]],
      B: [[8, 0, 0], [52, 0, 0]],
      C: [[0, 20, 25]]
    }
  },
  skew: {
    size: [60, 40, 50], center: [30, 20, 25], skewTop: t,
    poses: [
      { p: [25, 35, 30], r: [8, -18, 6] },
      { p: [25, 0, 30], r: [0, -18, 0] },
      { p: [25, 0, 0], r: [0, 0, 0] },
      { p: [0, 0, 0], r: [0, 0, 0] }
    ],
    alt: { ABC: { p: [0, 0, 0], r: [0, 0, 0] }, BAC: { p: [0, 0, 0], r: [-SKEW_DEG, 0, 0] } },
    sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'plane', dir: 'z' }, C: { kind: 'plane', dir: 'x' } },
    contactsBy: {
      ABC: { A: [[8, 0, 8], [52, 0, 8], [30, 0, 44]], B: [[8, 0, 0], [52, 0, 0]], C: [[0, 20, 25]] },
      BAC: { B: [[8, 8, 0], [52, 8, 0], [30, 34, 0]], A: [[8, 0, 0], [52, 0, 0]], C: [[0, 20, 22]] }
    },
    probe: [60, 40, 50]
  },
  shaft: {
    length: 80, radius: 15, flat: 12, center: [40, 0, 0],
    poses: [
      { p: [30, 30, 25], r: [35, 15, -10] },
      { p: [30, 0, 0], r: [35, 0, 0] },
      { p: [0, 0, 0], r: [35, 0, 0] },
      { p: [0, 0, 0], r: [0, 0, 0] }
    ],
    sims: { A: { kind: 'tube' }, B: { kind: 'plane', dir: 'x' }, C: { kind: 'flat' } }
  },
  plate: {
    rect: [-15, 65, -15, 45], thick: 10, holeR: 6, holes: [[0, 0], [50, 30]], center: [25, 5, 15],
    poses: [
      { p: [20, 30, 25], r: [10, 25, -6] },
      { p: [20, 0, 25], r: [0, 25, 0] },
      { p: [0, 0, 0], r: [0, 25, 0] },
      { p: [0, 0, 0], r: [0, 0, 0] }
    ],
    pivotAt: { 2: [0, 5, 0] },
    sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'pin', at: [0, 0] }, C: { kind: 'pin', at: [50, 30] } }
  }
};

export const ARC = { R: 60, top: 44, cx: 40, width: 80, depth: 40 };

MODELS.posplate = {
  size: [80, 12, 60], center: [40, 6, 30], hole: { x: 30, z: 25, r: 7 },
    poses: [0, 1, 2, 3].map(() => ({ p: [0, 0, 0], r: [0, 0, 0] })),
  sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'plane', dir: 'z' }, C: { kind: 'plane', dir: 'x' } },
  zone: { r: 4, scale: 40 },
  actual: {
    ok: [[30.5, -1, 25.4], [28.4, 13, 26.6]],
    ng: [[30.4, -1, 25.3], [35, 13, 23]]
  }
};

MODELS.arcblock = {
  center: [40, 20, 20], wave: 0.9, lift: 0.4,
    poses: [0, 1, 2, 3].map(() => ({ p: [0, 0, 0], r: [0, 0, 0] })),
  sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'plane', dir: 'x' } },
  zone: { half: 2, scale: 10 }
};

export function arcY(x) {
  const c = ARC.top - ARC.R;
  return c + Math.sqrt(ARC.R * ARC.R - (x - ARC.cx) * (x - ARC.cx));
}

export function poseFor(modelName, step) {
  const m = MODELS[modelName];
  if (step.pose && m.alt) return m.alt[step.pose];
  return m.poses[step.k];
}

export function rotate(v, rDeg) {
  let [x, y, z] = v;
  const [a, b, c] = rDeg.map(d => d * Math.PI / 180);
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  return [x, y, z];
}

export function probeHeight(pose) {
  const v = rotate(MODELS.skew.probe, pose.r);
  return v[1] + pose.p[1];
}

export function actualAt(which, y) {
  const [a, b] = MODELS.posplate.actual[which];
  const t = (y - a[1]) / (b[1] - a[1]);
  return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
}

export function axisDeviation(which) {
  const m = MODELS.posplate;
  const ends = [0, m.size[1]].map(y => {
    const at = actualAt(which, y);
    const d = Math.hypot(at[0] - m.hole.x, at[1] - m.hole.z);
    return { y, at, d, in: d <= m.zone.r };
  });
  const worst = ends[0].d >= ends[1].d ? ends[0] : ends[1];
  return { dev: worst.d / m.zone.scale, ok: ends.every(e => e.in), ends, worst, top: ends[1].at };
}

MODELS.tblock = {
  size: [60, 40, 50], center: [30, 20, 25], pin: 6, warp: 3,
  poses: [0, 1, 2, 3].map(() => ({ p: [0, 6, 0], r: [0, 0, 0] })),
  sims: { A: { kind: 'targets', dir: 'y' }, B: { kind: 'targets', dir: 'z' }, C: { kind: 'targets', dir: 'x' } }
};

const corners = () => { const [W, , D] = MODELS.tblock.size; return [[0, 0], [W, 0], [W, D], [0, D]]; };
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function hull(p) {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => list.reduce((h, q) => {
    while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop();
    h.push(q);
    return h;
  }, []);
  const lo = half(s), hi = half([...s].reverse());
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

function tipOver(a, b, g) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let n = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
  if ((g[0] - a[0]) * n[0] + (g[1] - a[1]) * n[1] < 0) n = n.map(v => -v);
  const d = Math.max(...corners().map(c => (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1]));
  return { stable: false, axis: [a, b], n, d, deg: Math.asin(MODELS.tblock.pin / d) * 180 / Math.PI };
}

export function tipOf(pts3) {
  const m = MODELS.tblock;
  const p = pts3.map(q => [q[0], q[2]]);
  const g = [m.center[0], m.center[2]];
  const h = hull(p);
  if (h.length < 3) return Math.abs(cross(h[0], h[h.length - 1], g)) < 1e-9 ? { stable: true } : tipOver(h[0], h[h.length - 1], g);
  let worst = null;
  h.forEach((a, i) => {
    const b = h[(i + 1) % h.length];
    const out = -cross(a, b, g) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (out > 1e-9 && (!worst || out > worst.out)) worst = { a, b, out };
  });
  return worst ? tipOver(worst.a, worst.b, g) : { stable: true };
}

export function bottomY(x, z) {
  const [W, , D] = MODELS.tblock.size;
  return z / D >= x / W ? MODELS.tblock.warp * (z / D - x / W) : 0;
}

export function rockOf(pts3) {
  const p = pts3.map(q => [q[0], q[2]]);
  const gaps = p.map(q => bottomY(q[0], q[1]));
  const hi = gaps.findIndex(v => v > 1e-9);
  if (hi < 0) return null;
  const a = p[(hi + 1) % 4], b = p[(hi + 3) % 4], c = p[hi];
  const r = Math.abs(cross(a, b, c)) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let n = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
  if ((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1] < 0) n = n.map(v => -v);
  const axis = [a, b].sort((u, v) => u[0] - v[0]);
  return { gap: gaps[hi], axis, n, deg: Math.atan(gaps[hi] / r) * 180 / Math.PI };
}

export function stability(set) {
  const a = set.find(f => f.type === 'points' && f.dir === 'y');
  if (!a) return null;
  const count = a.pts.length;
  const rock = count === 4 ? rockOf(a.pts) : null;
  if (rock) return { kind: 'rock', count, ...rock };
  const t = tipOf(a.pts);
  if (t.stable) return { kind: 'stable', count };
  const [p, q] = t.axis;
  const dof = count === 2 ? (Math.abs(p[1] - q[1]) < 1e-9 ? 'u' : Math.abs(p[0] - q[0]) < 1e-9 ? 'w' : null) : null;
  return { kind: 'tip', count, dof, ...t };
}

export function pinFit({ R, r, e, cB, h }) {
  const c = Math.max(0, e - cB);
  const reach = h === undefined ? c + r : Math.sqrt(c * c + 2 * c * h + r * r);
  return { offset: c, reach, ok: reach <= R + 1e-12 };
}

const PIN_DIR = (() => { const l = Math.hypot(50, 30); return [50 / l, 30 / l]; })();

MODELS.pinplate = {
  rect: [-15, 65, -15, 45], thick: 10, holeR: 6, pinR: 5, pinH: 20, land: 1.5, center: [25, 5, 15],
  holes: [[0, 0], [50, 30]], spread: 3, dir: PIN_DIR,
  poses: [0, 1, 2, 3].map(() => ({ p: [0, 0, 0], r: [0, 0, 0] })),
  alt: { stuck: { p: [-PIN_DIR[0], 15, -PIN_DIR[1]], r: [0, 0, 0] }, fit: { p: [-PIN_DIR[0], 0, -PIN_DIR[1]], r: [0, 0, 0] } },
  sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'pin', at: [0, 0] }, C: { kind: 'pin', at: [50, 30] } }
};

MODELS.clampblock = {
  ...MODELS.block, gap: 3,
  poses: [0, 1, 2, 3].map(() => ({ p: [0, 0, 0], r: [0, 0, 0] }))
};

export const PROFILE = { tol: 0.4, step: 0.6, scale: 20, size: [80, 20, 50], split: 10, sections: [2.5, 7.5, 12.5, 17.5] };

MODELS.stepblock = {
  size: PROFILE.size, center: [40, 10, 25],
  poses: [0, 1, 2, 3].map(() => ({ p: [0, 0, 0], r: [0, 0, 0] })),
  sims: { A: { kind: 'plane', dir: 'y' }, B: { kind: 'plane', dir: 'z' }, C: { kind: 'plane', dir: 'x' } }
};

export function dxAt(variant, y) {
  const up = y >= PROFILE.split;
  return (variant === 'top' ? up : !up) ? PROFILE.step : 0;
}

export function profileDev(kind, datums, variant) {
  const H = PROFILE.size[1];
  const ys = kind === 'edge' ? [H] : kind === 'line' ? PROFILE.sections : Array.from({ length: 81 }, (_, i) => i * H / 80).concat(PROFILE.split - 1e-9);
  const d = ys.map(y => dxAt(variant, y));
  let dev;
  if (datums) dev = Math.max(...d.map(Math.abs));
  else if (kind !== 'surface') dev = 0;
  else {
    const err = b => { const r = d.map((v, i) => v - b * ys[i]); return (Math.max(...r) - Math.min(...r)) / 2; };
    let lo = -1, hi = 1;
    for (let i = 0; i < 200; i++) {
      const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
      if (err(m1) < err(m2)) hi = m2; else lo = m1;
    }
    dev = err((lo + hi) / 2);
  }
  return { dev, ok: dev <= PROFILE.tol / 2 + 1e-9 };
}

export const OVER = {
  swap: { kind: 'rock', deg: SKEW_DEG, pivot3: [0, 0, 0], dir3: [1, 0, 0], sign: -1 },
  clamp: { kind: 'rock', move: [0, MODELS.clampblock.gap, 0], head: '✕ がたつく', msg: '押さえ板とのすき間の分だけ上下に動きます' },
  stuck: { kind: 'tip', move: [0, 20, 0], invert: true, head: '✕ 入らない', msg: 'C の丸ピンに当たって、板が下がりません', mark: 'ずれ 0.4 mm ＞ すき間 0.2 mm' },
  fit: { kind: 'tip', move: [0, 30, 0], invert: true, head: '○ 入る', msg: '削りピンは B と C を結ぶ向きに逃げがあります', ok: true, mark: 'ずれ 0.4 mm：削った向きなので当たらない' }
};
