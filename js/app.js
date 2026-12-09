import { CHAPTERS, SETS, ZONES } from './steps.js';
import { constrain, zoneConstrain, DOFS } from './dof.js';
import { axisDeviation, stability, OVER, profileDev } from './models.js';
import { Viewer } from './scene.js';
import { t, list } from './i18n.js';

const $ = s => document.querySelector(s);
const NAME = { x: 'x', y: 'y', z: 'z', u: 'u', v: 'v', w: 'w' };
const DATUM_VAR = { A: 'var(--s1)', B: 'var(--s2)', C: 'var(--s3)' };

const SYMBOL = {
  position: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.2"/><path d="M8 1.2v13.6M1.2 8h13.6"/></svg>',
  profile: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 11.5a6 6 0 0 1 12 0z"/></svg>',
  line: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 11.5a6 6 0 0 1 12 0"/></svg>'
};
const SYMBOL_NAME = { position: '位置度', profile: '面の輪郭度', line: '線の輪郭度' };

export function fcf(key, k) {
  const z = ZONES[key];
  const ds = SETS[z.set].slice(0, k).map(f => `<span class="d">${f.label}</span>`).join('');
  const text = `${t(SYMBOL_NAME[z.symbol])} ${z.value}${k ? ' ' + SETS[z.set].slice(0, k).map(f => f.label).join(' ') : ''}`;
  const ip = z.plane ? `<span class="ipi" role="img" aria-label="${t('交差平面 {0} に平行', z.plane)}"><span>∥</span><span>${z.plane}</span></span>` : '';
  return `<span class="fcf" role="img" aria-label="${text}"><span class="sym">${SYMBOL[z.symbol]}</span><span class="num">${z.value}</span>${ds}</span>${ip}`;
}

export function stateOf(step) {
  const set = SETS[step.set];
  if (step.zone) {
    const applied = set.slice(0, step.k);
    const z = zoneConstrain(applied, ZONES[step.zone].relevant);
    return { applied, by: z.by, added: [], free: z.free, na: z.na, chain: z.steps.slice(0, step.k), zone: true };
  }
  const { steps } = constrain(set);
  const applied = set.slice(0, step.k);
  const by = {};
  steps.slice(0, step.k).forEach(s => s.added.forEach(d => { by[d] = s.label; }));
  return {
    applied, by,
    added: step.k ? steps[step.k - 1].added : [],
    free: DOFS.filter(d => !(d in by)),
    na: [],
    chain: steps.slice(0, step.k)
  };
}

const PROFILE_KIND = { pline: 'line', psurf: 'surface', pedge: 'edge' };
const flat = [];
CHAPTERS.forEach((c, ci) => c.steps.forEach((s, si) => flat.push({ ...s, ci, si })));
flat.forEach(s => {
  s.state = stateOf(s);
  if (s.actual && s.k === SETS[s.set].length) s.verdict = axisDeviation(s.actual);
  s.stab = stability(SETS[s.set].slice(0, s.k)) || (s.over ? OVER[s.over] : null);
  if (s.zone) s.callout = fcf(s.zone, s.k);
  if (PROFILE_KIND[s.zone]) s.pverdict = profileDev(PROFILE_KIND[s.zone], s.k > 0, s.variant);
});

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch (e) { return false; }
}
let viewer;
try {
  if (!hasWebGL()) throw new Error('no webgl');
  viewer = new Viewer($('#view'));
  viewer.auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('#view').viewer = viewer;
} catch (e) {
  $('#view').insertAdjacentHTML('beforeend', `<p class="nogl">${t('この端末のブラウザでは3Dの図を表示できません。説明と自由度の表は使えます。')}</p>`);
  $('#playBtn').hidden = true;
  $('#resetBtn').hidden = true;
  document.querySelector('.view-note').hidden = true;
  viewer = { show() {}, applyTheme() {}, start() {}, stop() {}, setAuto() {}, resetView() {}, play: null, auto: false, dofLabels: {} };
}
let cur = 0;
const langLink = document.querySelector('a.lang');
const langHref = langLink?.getAttribute('href');

const tabs = $('#chapters');
CHAPTERS.forEach((c, ci) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'tab');
  b.textContent = t(c.name);
  b.addEventListener('click', () => go(flat.findIndex(s => s.ci === ci)));
  tabs.appendChild(b);
});

function datumBox(letter) {
  return `<span class="by" style="border-color:${DATUM_VAR[letter]}">${letter}</span>`;
}

function renderDof(step, moving) {
  const { by, added } = step.state;
  const rows = [['並進', ['x', 'y', 'z']], ['回転', ['u', 'v', 'w']]];
  let h = '<div></div>' + ['x', 'y', 'z'].map(a => `<div style="font-size:.78rem;color:var(--ink2)">${t('{0} 軸', a)}</div>`).join('');
  rows.forEach(([name, ds]) => {
    h += `<div>${t(name)}</div>`;
    ds.forEach(d => {
      if (step.state.na.includes(d)) { h += `<div class="na"><span class="sym">${NAME[d]}</span><span class="st">${t('― 関係なし')}</span></div>`; return; }
      const fixed = d in by;
      const cls = [fixed ? 'fixed' : 'free', added.includes(d) ? 'new' : '', moving === d ? 'moving' : ''].join(' ');
      h += `<div class="${cls}"><span class="sym">${NAME[d]}</span><span class="st">${t(fixed ? '止' : '自由')}</span>${fixed ? datumBox(by[d]) : ''}</div>`;
    });
  });
  $('#dof').innerHTML = h;
  const nFree = step.state.free.length, nAll = 6 - step.state.na.length;
  const who = t(step.state.zone ? '公差域の自由度' : '部品の自由度');
  $('#count').innerHTML = `<span>${t('{0}：止まっている <b class="num">{1}</b> / {2}', who, nAll - nFree, nAll)}</span><span>${t('動ける向き：<b>{0}</b>', nFree ? list(step.state.free) : t('なし'))}</span>`;
}

function renderOrder(step) {
  const { chain } = step.state;
  if (!chain.length) { $('#order').innerHTML = step.state.zone ? `<div class="order">${t('参照するデータム：なし')}</div>` : ''; return; }
  const count = c => !c.added.length ? '' : c.extra ? t('（{0}つ、{1}点は余分）', c.added.length, c.extra) : t('（{0}つ）', c.added.length);
  const items = chain.map((c, i) => `<span class="item">${datumBox(c.label)}<span>${t('{0}：<b>{1}</b>', t(['第1', '第2', '第3'][i]), c.added.length ? list(c.added) : t('なし'))}${count(c)}</span></span>`);
  const dup = step.dup ? `<div class="dup">${t(step.dup)}</div>` : '';
  $('#order').innerHTML = `<div class="order">${t(step.state.zone ? '公差域で止まった自由度' : '止まった自由度')}<div class="chain">${items.join('<span class="arrow">→</span>')}</div>${dup}</div>`;
}

function updateMore() {
  const b = $('#body');
  b.classList.toggle('more', b.scrollHeight - b.scrollTop - b.clientHeight > 1);
}
$('#body').addEventListener('scroll', updateMore, { passive: true });
new ResizeObserver(updateMore).observe($('#body'));

const playLabel = () => t(viewer.auto ? '止める' : '動かす');
const moves = step => !!step.stab && step.stab.kind !== 'stable';

function stabText(st) {
  if (st.head) return `<p class="verdict ${st.ok ? 'ok' : 'ng'}">${t('<b>{0}</b>　{1}', t(st.head), t(st.msg))}</p>`;
  const deg = `<span class="num">${st.deg?.toFixed(1)}°</span>`;
  if (st.kind === 'stable') return `<p class="verdict ok">${t('<b>○ 安定</b>　重心が、支える点を結ぶ三角形の内側にあります')}</p>`;
  if (st.kind === 'rock') return `<p class="verdict ng">${t('<b>✕ がたつく</b>　2つの姿勢の間を {0} 行き来します', deg)}</p>`;
  const why = st.count === 2 ? '<b>✕ 倒れる</b>　2点を結ぶ線のまわりに {0} 傾いて止まります' : '<b>✕ 倒れる</b>　重心が三角形の外にあり、{0} 傾いて止まります';
  return `<p class="verdict ng">${t(why, deg)}</p>`;
}

function go(i) {
  cur = Math.max(0, Math.min(flat.length - 1, i));
  const step = flat[cur];
  [...tabs.children].forEach((b, ci) => b.setAttribute('aria-selected', String(ci === step.ci)));
  const sel = tabs.children[step.ci], nr = tabs.getBoundingClientRect(), br = sel.getBoundingClientRect();
  if (br.left < nr.left || br.right > nr.right) tabs.scrollLeft += br.left - nr.left - (nr.width - br.width) / 2;
  const ch = CHAPTERS[step.ci];
  $('#progress').innerHTML = `<span>${t(ch.name)}</span>` + ch.steps.map((s, si) =>
    `<button class="dot" type="button" aria-label="${t('{0}番目', si + 1)}" ${si === step.si ? 'aria-current="step"' : ''} data-si="${si}"></button>`).join('') +
    `<span class="num">${step.si + 1} / ${ch.steps.length}</span>`;
  $('#progress').querySelectorAll('.dot').forEach(d => d.addEventListener('click', () => go(flat.findIndex(s => s.ci === step.ci && s.si === +d.dataset.si))));
  $('#title').textContent = t(step.title);
  renderOrder(step);
  $('#body').innerHTML = step.body.map(p => `<p${/^補足：/.test(p) ? ' class="note"' : ''}>${t(p)}</p>`).join('').replace(/<span data-fcf="(\w+):(\d)"><\/span>/g, (_, k, n) => fcf(k, +n));
  if (step.verdict) {
    const v = step.verdict;
    const dev = `<span class="num">φ${(v.dev * 2).toFixed(2)}</span>`;
    $('#body').insertAdjacentHTML('afterbegin', `<p class="verdict ${v.ok ? 'ok' : 'ng'}">${t('<b>{0}</b>　軸のずれ（直径で）{1}／公差 {2}', t(v.ok ? '○ 合格' : '✕ 不合格'), dev, '<span class="num">φ0.2</span>')}</p>`);
  }
  if (step.stab) $('#body').insertAdjacentHTML('afterbegin', stabText(step.stab));
  if (step.pverdict) {
    const v = step.pverdict;
    const dev = `<span class="num">${v.dev.toFixed(2)}</span>`;
    const msg = t('<b>{0}</b>　ずれ {1} mm／片側の許容 {2} mm', t(v.ok ? '○ 合格' : '✕ 不合格'), dev, '<span class="num">0.20</span>');
    $('#body').insertAdjacentHTML('afterbegin', `<p class="verdict ${v.ok ? 'ok' : 'ng'}">${msg}</p>`);
  }
  $('#body').scrollTop = 0;
  updateMore();
  renderDof(step);
  $('#prevBtn').disabled = cur === 0;
  const last = cur === flat.length - 1;
  $('#nextBtn').classList.toggle('primary', !last);
  $('#nextBtn').textContent = last ? t('はじめに戻る ↺') : flat[cur + 1].ci !== step.ci ? t('次へ：{0} →', t(CHAPTERS[flat[cur + 1].ci].name)) : t('次へ →');
  $('#playBtn').disabled = !step.state.free.length && !moves(step);
  $('#playBtn').textContent = playLabel();
  viewer.show(step);
  history.replaceState(null, '', `#${ch.id}-${step.si + 1}`);
  if (langLink) langLink.setAttribute('href', `${langHref}#${ch.id}-${step.si + 1}`);
}

viewer.onPlay = d => {
  renderDof(flat[cur], d);
  Object.entries(viewer.dofLabels || {}).forEach(([k, lb]) => lb.element.classList.toggle('moving', k === d));
  $('#playBtn').textContent = playLabel();
};

$('#playBtn').addEventListener('click', () => {
  viewer.setAuto(!viewer.auto);
  $('#playBtn').textContent = playLabel();
});
$('#resetBtn').addEventListener('click', () => viewer.resetView());
$('#prevBtn').addEventListener('click', () => go(cur - 1));
$('#nextBtn').addEventListener('click', () => go(cur === flat.length - 1 ? 0 : cur + 1));
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === 'ArrowRight') go(cur + 1);
  if (e.key === 'ArrowLeft') go(cur - 1);
});

const THEMES = ['auto', 'light', 'dark'], THEME_LABEL = { auto: '表示：自動', light: '表示：ライト', dark: '表示：ダーク' };
const THEME_KEY = 'qc-workbench-theme';
const readTheme = () => { try { const t = localStorage.getItem(THEME_KEY); return THEMES.includes(t) ? t : 'auto'; } catch (e) { return 'auto'; } };
const mq = matchMedia('(prefers-color-scheme: dark)');
let theme = readTheme();
function applyTheme() {
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.resolved = theme === 'auto' ? (mq.matches ? 'dark' : 'light') : theme;
  $('#themeBtn').textContent = t(THEME_LABEL[theme]);
  viewer.applyTheme();
}
$('#themeBtn').addEventListener('click', () => {
  theme = THEMES[(THEMES.indexOf(theme) + 1) % 3];
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { }
  applyTheme();
});
mq.addEventListener('change', () => { if (theme === 'auto') applyTheme(); });
window.addEventListener('storage', e => { if (e.key === THEME_KEY || e.key === null) { theme = readTheme(); applyTheme(); } });
applyTheme();

function fromHash() {
  const m = location.hash.toLowerCase().match(/^#([a-z]+)-(\d+)$/);
  if (!m) return -1;
  return flat.findIndex(s => CHAPTERS[s.ci].id === m[1] && s.si === +m[2] - 1);
}
window.addEventListener('hashchange', () => {
  const i = fromHash();
  if (i < 0) go(cur);
  else if (i !== cur) go(i);
});
go(Math.max(0, fromHash()));
document.querySelector('.layout').classList.add('ready');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' }).catch(() => {});
