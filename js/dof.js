export const AXES = ['x', 'y', 'z'];
export const ROT = { x: 'u', y: 'v', z: 'w' };
export const DOFS = ['x', 'y', 'z', 'u', 'v', 'w'];

const others = a => AXES.filter(b => b !== a);

const IDX = { x: 0, y: 1, z: 2 };

export function pointRank(feature) {
  const a = feature.dir, p = feature.pts;
  if (p.length < 2) return { dofs: [a], used: p.length };
  const d = p.slice(1).map(q => q.map((v, i) => v - p[0][i]));
  const [b, c] = others(a).map(k => IDX[k]);
  const area = d.some(u => d.some(w => Math.abs(u[b] * w[c] - u[c] * w[b]) > 1e-9));
  if (area) return { dofs: [a, ...others(a).map(b => ROT[b])], used: 3 };
  const along = others(a).filter(b => d.some(u => Math.abs(u[IDX[b]]) > 1e-9));
  if (along.length !== 1) throw new Error('points must lie along an axis');
  return { dofs: [a, ROT[others(a).find(b => b !== along[0])]], used: 2 };
}

export function candidates(feature, established) {
  const a = feature.dir;
  if (feature.type === 'points') return pointRank(feature).dofs;
  if (feature.type === 'plane') return [a, ...others(a).map(b => ROT[b])];
  if (feature.type === 'axis') {
    const c = [...others(a), ...others(a).map(b => ROT[b])];
    if (established.some(f => f.type === 'axis' && f.dir === a)) c.push(ROT[a]);
    return c;
  }
  throw new Error('unknown feature type: ' + feature.type);
}

export function constrain(features) {
  const by = {};
  const steps = [];
  features.forEach((f, i) => {
    const added = candidates(f, features.slice(0, i)).filter(d => !(d in by));
    added.forEach(d => { by[d] = f.label; });
    const extra = f.type === 'points' ? f.pts.length - pointRank(f).used : 0;
    steps.push({ label: f.label, added: DOFS.filter(d => added.includes(d)), free: DOFS.filter(d => !(d in by)), extra });
  });
  return { by, steps };
}

export function zoneConstrain(features, relevant) {
  const all = constrain(features);
  const by = {};
  Object.entries(all.by).forEach(([d, l]) => { if (relevant.includes(d)) by[d] = l; });
  return {
    by,
    free: DOFS.filter(d => relevant.includes(d) && !(d in by)),
    na: DOFS.filter(d => !relevant.includes(d)),
    steps: all.steps.map(s => ({ label: s.label, added: s.added.filter(d => relevant.includes(d)) }))
  };
}
