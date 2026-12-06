export const AXES = ['x', 'y', 'z'];
export const ROT = { x: 'u', y: 'v', z: 'w' };
export const DOFS = ['x', 'y', 'z', 'u', 'v', 'w'];

const others = a => AXES.filter(b => b !== a);

export function candidates(feature, established) {
  const a = feature.dir;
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
    steps.push({ label: f.label, added: DOFS.filter(d => added.includes(d)), free: DOFS.filter(d => !(d in by)) });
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
