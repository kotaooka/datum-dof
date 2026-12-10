import functools, http.server, json, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'

GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']

EXPECT = {
    'dof-1': {'x': '自由', 'y': '自由', 'z': '自由', 'u': '自由', 'v': '自由', 'w': '自由'},
    'abc-1': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'abc-2': {'x': '自由', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'B', 'w': 'A'},
    'abc-3': {'x': 'C', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'B', 'w': 'A'},
    'order-2': {'x': 'C', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'B', 'w': 'A'},
    'order-3': {'x': 'C', 'y': 'A', 'z': 'B', 'u': 'B', 'v': 'B', 'w': 'A'},
    'tgt-1': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'tgt-2': {'x': '自由', 'y': 'A', 'z': '自由', 'u': '自由', 'v': '自由', 'w': 'A'},
    'tgt-3': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'tgt-4': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'tgt-5': {'x': 'C', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'B', 'w': 'A'},
    'shaft-1': {'x': '自由', 'y': 'A', 'z': 'A', 'u': '自由', 'v': 'A', 'w': 'A'},
    'shaft-2': {'x': 'B', 'y': 'A', 'z': 'A', 'u': '自由', 'v': 'A', 'w': 'A'},
    'shaft-3': {'x': 'B', 'y': 'A', 'z': 'A', 'u': 'C', 'v': 'A', 'w': 'A'},
    'plate-1': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'plate-2': {'x': 'B', 'y': 'A', 'z': 'B', 'u': 'A', 'v': '自由', 'w': 'A'},
    'plate-3': {'x': 'B', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'C', 'w': 'A'},
    'over-1': {'x': '自由', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'B', 'w': 'A'},
    'over-2': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'over-3': {'x': 'B', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'C', 'w': 'A'},
    'over-4': {'x': 'B', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'C', 'w': 'A'},
    'pos-1': {'x': 'C', 'y': '―', 'z': 'B', 'u': 'A', 'v': '―', 'w': 'A'},
    'pos-2': {'x': '自由', 'y': '―', 'z': '自由', 'u': 'A', 'v': '―', 'w': 'A'},
    'pos-3': {'x': '自由', 'y': '―', 'z': 'B', 'u': 'A', 'v': '―', 'w': 'A'},
    'pos-4': {'x': 'C', 'y': '―', 'z': 'B', 'u': 'A', 'v': '―', 'w': 'A'},
    'prof-1': {'x': '自由', 'y': '自由', 'z': '―', 'u': '自由', 'v': '自由', 'w': '自由'},
    'prof-2': {'x': '自由', 'y': 'A', 'z': '―', 'u': 'A', 'v': '自由', 'w': 'A'},
    'prof-3': {'x': 'B', 'y': 'A', 'z': '―', 'u': 'A', 'v': 'B', 'w': 'A'},
    'pline-1': {'x': '自由', 'y': '―', 'z': '自由', 'u': '―', 'v': '自由', 'w': '―'},
    'pline-2': {'x': 'C', 'y': '―', 'z': 'B', 'u': '―', 'v': 'B', 'w': '―'},
    'pline-3': {'x': '自由', 'y': '―', 'z': '自由', 'u': '自由', 'v': '自由', 'w': '自由'},
    'pline-4': {'x': 'C', 'y': '―', 'z': 'B', 'u': 'A', 'v': 'B', 'w': 'A'},
    'pline-5': {'x': 'C', 'y': '―', 'z': 'B', 'u': '―', 'v': 'B', 'w': '―'},
}

passed, failed = 0, 0


def check(name, ok, detail=''):
    global passed, failed
    if ok:
        passed += 1
    else:
        failed += 1
        print(f'✕ {name} {detail}')


READ_TABLE = """() => {
  const cells = [...document.querySelectorAll('#dof > div')].filter(d => d.querySelector('.sym'));
  const out = {};
  for (const c of cells) {
    const d = c.querySelector('.sym').textContent.trim();
    if (c.classList.contains('na')) out[d] = '―';
    else if (c.classList.contains('free')) out[d] = '自由';
    else out[d] = c.querySelector('.by').textContent.trim();
  }
  return out;
}"""


def new_page(b, **kw):
    ctx = b.new_context(service_workers='block', **kw)
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    return ctx, pg, errors


with sync_playwright() as p:
    b = p.chromium.launch(args=GL_ARGS)

    ctx, pg, errors = new_page(b, viewport={'width': 1280, 'height': 900})
    pg.goto(URL)
    pg.wait_for_selector('#view canvas')
    for key, want in EXPECT.items():
        prev = pg.evaluate("[location.hash, document.querySelector('#title').textContent]")
        pg.evaluate(f"location.hash = '#{key}'")
        if prev[0] != f'#{key}':
            pg.wait_for_function("t => document.querySelector('#title').textContent !== t", arg=prev[1])
        pg.wait_for_timeout(80)
        got = pg.evaluate(READ_TABLE)
        check(f'{key} の6自由度の表', got == want, f'\n  got:  {got}\n  want: {want}')
    n_steps = pg.evaluate("document.querySelectorAll('nav.tabs button').length")
    check('章のタブが10', n_steps == 10, str(n_steps))
    total = 0
    pg.evaluate("location.hash = '#dof-1'")
    pg.wait_for_timeout(100)
    while True:
        total += 1
        if pg.inner_text('#nextBtn') == 'はじめに戻る ↺' or total > 34:
            break
        pg.click('#nextBtn')
    check('前へ／次へで全手順をたどれる（34手順）', total == 34, str(total))
    check('最後の手順で「はじめに戻る」が押せる', not pg.is_disabled('#nextBtn'))
    pg.click('#nextBtn')
    pg.wait_for_timeout(100)
    check('「はじめに戻る」で最初の手順に戻る', pg.evaluate('location.hash') == '#dof-1', pg.evaluate('location.hash'))

    for key, want in [('order-2', '40.0 mm'), ('order-3', '43.4 mm')]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(1200)
        got = pg.evaluate("document.querySelector('.measure')?.textContent")
        check(f'{key} の高さの表示', got == want, str(got))

    for key, ok in [('pos-1', True), ('pos-4', False)]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(100)
        cls = pg.evaluate("document.querySelector('.verdict')?.className")
        check(f'{key} の判定', cls == ('verdict ok' if ok else 'verdict ng'), str(cls))
        pts = pg.evaluate("[...document.querySelectorAll('.labels .pt')].map(e => e.className.replace('pt ', ''))")
        check(f'{key} の軸の両端の点', sorted(pts) == (['ok', 'ok'] if ok else ['ng', 'ok']), str(pts))
        dev = pg.evaluate("[document.querySelector('.labels .dev-l')?.textContent, document.querySelector('.verdict .num')?.textContent]")
        check(f'{key} のずれの表示が判定と同じ', dev[0] is not None and dev[0] == dev[1], str(dev))
        drift = pg.evaluate("""() => {
          const v = document.getElementById('view').viewer;
          const top = v.step.verdict.top;
          const pos = v.inner.children[0].geometry.attributes.position;
          let worst = 0, n = 0;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            if (Math.abs(y - 12) > 1e-6) continue;
            const d = Math.hypot(x - top[0], z - top[1]);
            if (d < 9) { worst = Math.max(worst, Math.abs(d - 7)); n++; }
          }
          return [n, worst];
        }""")
        check(f'{key} の穴の上のふちが実際の軸の上端を囲む', drift[0] > 0 and drift[1] < 1e-3, str(drift))
    pg.evaluate("location.hash = '#pos-2'")
    pg.wait_for_timeout(100)
    n_pts = pg.evaluate("document.querySelectorAll('.labels .pt, .labels .dev-l').length")
    check('pos-2（判定なし）には端の点とずれの表示を出さない', n_pts == 0, str(n_pts))

    MOTION = """async () => {
      const v = document.getElementById('view').viewer;
      const st = v.step.stab;
      const pts = v.step.state.applied[0].pts;
      const [W, , D] = [60, 40, 50];
      const up = v.step.warp ? 3 : 0;
      const bottom = (x, z) => (z / D >= x / W ? up * (z / D - x / W) : 0);
      const world = (x, z) => { v.inner.updateWorldMatrix(true, false); return v.inner.localToWorld(new v.inner.position.constructor(x, bottom(x, z), z)).y; };
      v.start(v.step.state.free, st);
      let best = { a: -1 }, seen = new Set(), rest = null;
      const t0 = performance.now();
      while (performance.now() - t0 < (st.kind === 'tip' ? 3000 : 1200)) {
        await new Promise(r => requestAnimationFrame(r));
        const q = v.wiggle.quaternion;
        const a = 2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI;
        if (a > best.a) best = { a, corners: [[0, 0], [60, 0], [60, 50], [0, 50]].map(([x, z]) => world(x, z)), pins: pts.map(p => world(p[0], p[2])) };
        const m = document.querySelector('#dof .moving .sym');
        if (m) seen.add(m.textContent.trim());
      }
      const cyc = st.kind === 'tip' ? 3800 : 1200, hold = st.kind === 'tip' ? 1500 : 400, back = st.kind === 'tip' ? 3400 : 1000;
      const loop = [v.motionAt(hold), v.motionAt(back), v.motionAt(5 * cyc + hold), v.motionAt(5 * cyc + back)];
      v.stop();
      return { deg: st.deg, best, seen: [...seen], loop, rest: pts.map(p => world(p[0], p[2])) };
    }"""
    for key, kind, deg in [('tgt-2', 'tip', 10.81), ('tgt-3', 'rock', 4.47), ('tgt-4', 'tip', 7.37)]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(300)
        cls = pg.evaluate("document.querySelector('.verdict')?.className")
        check(f'{key} は不安定と出る', cls == 'verdict ng', str(cls))
        r = pg.evaluate(MOTION)
        bst = r['best']
        check(f'{key}：一番傾いたときの角度', abs(bst['a'] - deg) < 0.01, f"{bst['a']:.3f}")
        check(f'{key}：元の姿勢に戻り、繰り返す', r['loop'] == [1, 0, 1, 0], str(r['loop']))
        if kind == 'tip':
            low = min(bst['corners'])
            check(f'{key}：倒れた角が定盤（y = 0）に当たって止まる', abs(low) < 0.02, f'{low:.4f}')
            on = sorted(bst['pins'])
            check(f'{key}：回る線の2点はピンの上に残る', abs(on[0] - 6) < 1e-3 and abs(on[1] - 6) < 1e-3, str(on))
        else:
            pins = [round(v, 3) for v in bst['pins']]
            check(f'{key}：傾いた姿勢では A1・A3・A4 がピンに当たり A2 が浮く', pins[0] == pins[2] == pins[3] == 6 and pins[1] > 6.5, str(pins))
            rest = [round(v, 3) for v in r['rest']]
            check(f'{key}：元の姿勢では A1・A2・A3 がピンに当たり A4 にすき間', rest[:3] == [6, 6, 6] and rest[3] > 7, str(rest))
        if key == 'tgt-2':
            check('tgt-2：倒れる間は表の u を示す', r['seen'] == ['u'], str(r['seen']))
    for key, n in [('tgt-1', 3), ('tgt-3', 4), ('tgt-5', 6)]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(200)
        names = pg.evaluate("[...document.querySelectorAll('.labels .tgt')].map(e => e.textContent)")
        check(f'{key} のデータムターゲット記入枠が {n} つ', len(names) == n, str(names))
    pg.evaluate("location.hash = '#tgt-5'")
    pg.wait_for_timeout(200)
    st = pg.evaluate("[document.querySelector('.verdict')?.className, document.querySelector('#playBtn').disabled]")
    check('tgt-5（6点）は安定で、動ける向きが無い', st == ['verdict ok', True], str(st))

    for key, cls, txt, dup in [('over-1', 'verdict ng', '4.0°', 'u は A と B の両方'), ('over-2', 'verdict ng', 'すき間', 'y・u・w'),
                               ('over-3', 'verdict ng', '入らない', 'B と C を結ぶ向き'), ('over-4', 'verdict ok', '入る', None)]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(200)
        got = pg.evaluate("[document.querySelector('.verdict')?.className, document.querySelector('.verdict')?.textContent, document.querySelector('.order .dup')?.textContent ?? null]")
        check(f'{key} の判定', got[0] == cls and txt in got[1], str(got))
        check(f'{key} の二重に止める自由度の注記', (dup is None and got[2] is None) or (dup is not None and got[2] is not None and dup in got[2]), str(got[2]))
    DROP = """async () => {
      const v = document.getElementById('view').viewer;
      v.start(v.step.state.free, v.step.stab);
      const ys = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 1600) {
        await new Promise(r => requestAnimationFrame(r));
        v.inner.updateWorldMatrix(true, false);
        ys.push(v.inner.localToWorld(new v.inner.position.constructor(0, 0, 0)).y);
      }
      const loop = [v.motionAt(1500), v.motionAt(3400)];
      v.stop();
      return { min: Math.min(...ys), max: Math.max(...ys), loop };
    }"""
    for key, rest in [('over-3', 15), ('over-4', 0)]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(900)
        r = pg.evaluate(DROP)
        check(f'{key}：板が下りて y = {rest} で止まる', abs(r['min'] - rest) < 0.01 and r['max'] > rest + 10, str(r))
        check(f'{key}：上から下りる動きを繰り返す', r['loop'] == [1, 0], str(r['loop']))
    pg.evaluate("location.hash = '#over-4'")
    pg.wait_for_timeout(200)
    fit = pg.evaluate("""() => {
      const v = document.getElementById('view').viewer;
      const m = v.simGroup.children.filter(o => o.isMesh && o.geometry.type === 'ExtrudeGeometry');
      if (m.length !== 1) return null;
      const pos = m[0].geometry.attributes.position, hc = [50 + 2 * 50 / Math.hypot(50, 30), 30 + 2 * 30 / Math.hypot(50, 30)];
      let far = 0;
      for (let i = 0; i < pos.count; i++) far = Math.max(far, Math.hypot(pos.getX(i) + 50 - hc[0], pos.getZ(i) + 30 - hc[1]));
      return far;
    }""")
    check('over-4：削りピンが、ずれた穴（半径 6）の中に収まる', fit is not None and fit <= 6, str(fit))
    for key, cls, txt in [('over-3', 'ng', 'ずれ 0.4 mm ＞ すき間 0.2 mm'), ('over-4', 'ok', 'ずれ 0.4 mm：削った向きなので当たらない')]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(200)
        got = pg.evaluate("[...document.querySelectorAll('.labels .mark-l')].map(e => [e.className, e.textContent])")
        check(f'{key}：C の穴のずれの表示', got == [['mark-l ' + cls, txt]], str(got))
    notes = []
    for i in range(1, 6):
        pg.evaluate(f"location.hash = '#pline-{i}'")
        pg.wait_for_timeout(150)
        notes.append(pg.evaluate("[...document.querySelectorAll('#body p')].map(p => p.classList.contains('note'))"))
    check('線の輪郭度の章：規格の補足は最後の段落だけ', all(n.count(True) <= 1 and (True not in n or n[-1]) for n in notes) and sum(n.count(True) for n in notes) == 4, str(notes))
    for key, sym, ipi, around, what in [('pos-1', 'φ0.2ABC', False, False, ''), ('prof-1', '0.4', False, False, ''), ('pline-1', '0.4', True, False, '側面'),
                                         ('pline-3', '0.4', False, True, '側面'), ('pline-5', '0.4ABC', False, False, '稜線')]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(200)
        got = pg.evaluate("""() => {
          const c = [...document.querySelectorAll('.labels .callout')];
          return [c.length, c[0]?.querySelector('.fcf')?.textContent ?? '', !!c[0]?.querySelector('.ipi'), document.querySelectorAll('.labels .around').length, c[0]?.querySelector('.what')?.textContent ?? ''];
        }""")
        check(f'{key}：図に公差記入枠と指示線がある', got[0] == 1 and got[1].endswith(sym) and got[2] == ipi and got[3] == (1 if around else 0) and got[4] == what, str(got))
    pg.evaluate("location.hash = '#abc-2'")
    pg.wait_for_timeout(200)
    check('公差域の無い手順には公差記入枠を出さない', pg.evaluate("document.querySelectorAll('.labels .callout').length") == 0)
    pg.evaluate("location.hash = '#over-2'")
    pg.wait_for_timeout(200)
    clamp = pg.evaluate("[...document.querySelectorAll('.labels .act-l')].map(e => e.textContent)")
    check('over-2：押さえ板を表示する', '押さえ板' in clamp, str(clamp))

    for key, cls, dev in [('pline-1', 'verdict ok', '0.00'), ('pline-2', 'verdict ng', '0.60'), ('pline-3', 'verdict ng', '0.30'),
                          ('pline-4', 'verdict ng', '0.60'), ('pline-5', 'verdict ok', '0.00')]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(200)
        got = pg.evaluate("[document.querySelector('.verdict')?.className, document.querySelector('.verdict .num')?.textContent]")
        check(f'{key} の判定とずれ', got == [cls, dev], str(got))
    for key, n, ipi in [('pline-1', 4, True), ('pline-3', 0, False), ('pline-5', 1, False)]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(200)
        got = pg.evaluate("[document.getElementById('view').viewer.bands?.length ?? 0, !!document.querySelector('#body .ipi')]")
        check(f'{key}：断面の帯の数と交差平面指示', got == [n, ipi], str(got))
    pg.evaluate("location.hash = '#pline-1'")
    pg.wait_for_timeout(900)
    moved = pg.evaluate("""async () => {
      const v = document.getElementById('view').viewer;
      v.start(v.step.state.free);
      let diff = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 800) {
        await new Promise(r => requestAnimationFrame(r));
        const xs = v.bands.map(b => b.obj.position.x - b.base.x);
        diff = Math.max(diff, Math.max(...xs) - Math.min(...xs));
      }
      v.stop();
      return diff;
    }""")
    check('pline-1：断面の帯が別々に動く', moved > 1, str(moved))
    pg.evaluate("location.hash = '#pline-2'")
    pg.wait_for_timeout(200)
    fixed = pg.evaluate("[document.querySelector('#playBtn').disabled, document.getElementById('view').viewer.bands.map(b => b.base.x)]")
    check('pline-2：データムで帯がそろって固定される', fixed == [True, [0, 0, 0, 0]], str(fixed))

    SAMPLE = """async ([zone, pt]) => {
      const v = document.getElementById('view').viewer;
      v.start(v.step.state.free);
      const out = [], seen = new Set(), pts = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 1600 * v.step.state.free.length) {
        await new Promise(r => requestAnimationFrame(r));
        const o = zone ? v.zoneOuter : v.wiggle;
        const base = zone ? v.zonePivot : v.pivot;
        const local = o.position.clone();
        out.push({ p: [local.x - base[0], local.y - base[1], local.z - base[2]], q: [o.quaternion.x, o.quaternion.y, o.quaternion.z] });
        const m = document.querySelector('#dof .moving .sym');
        if (m) seen.add(m.textContent.trim());
        if (pt) { v.inner.updateWorldMatrix(true, false); pts.push(v.inner.localToWorld(new v.inner.position.constructor(...pt)).toArray()); }
      }
      v.stop();
      return { out, pts, seen: [...seen], free: v.step.state.free, poseQ: v.pose.quaternion.toArray() };
    }"""

    def rot_local(q, vec):
        x, y, z, w = q
        vx, vy, vz = vec
        ix = w * vx + y * vz - z * vy
        iy = w * vy + z * vx - x * vz
        iz = w * vz + x * vy - y * vx
        iw = -x * vx - y * vy - z * vz
        return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]

    for key, zone, fixed_t, fixed_r in [('abc-1', False, [1], [0, 2]), ('shaft-1', False, [1, 2], [1, 2]), ('plate-2', False, [0, 1, 2], [0, 2]),
                                         ('pos-2', True, [1], [0, 1, 2]), ('prof-2', True, [1], [0, 2])]:
        pg.evaluate(f"location.hash = '#{key}'")
        pg.wait_for_timeout(900)
        r = pg.evaluate(SAMPLE, [zone, [0, 5, 0] if key == 'plate-2' else None])
        if r['pts']:
            drift = max(max(abs(a - b) for a, b in zip(q, r['pts'][0])) for q in r['pts'])
            check(f'{key}：ピンの位置（回転の中心）は動かない', drift < 1e-4, f'{drift:.2e}')
        worst_t = 0
        worst_r = 0
        moved = 0
        for s in r['out']:
            pw = rot_local(r['poseQ'], s['p']) if not zone else s['p']
            qw = rot_local(r['poseQ'], s['q']) if not zone else s['q']
            worst_t = max([worst_t] + [abs(pw[i]) for i in fixed_t])
            worst_r = max([worst_r] + [abs(qw[i]) for i in fixed_r])
            moved = max(moved, max(abs(v) for v in s['p'] + s['q']))
        check(f'{key}：止まった向きには動かない', worst_t < 1e-6 and worst_r < 1e-6, f'並進 {worst_t:.2e} 回転 {worst_r:.2e}')
        check(f'{key}：自由な向きには動く', moved > 0.05, str(moved))
        check(f'{key}：揺れた自由度は自由なものだけ', set(r['seen']) <= set(r['free']) and len(r['seen']) > 0, f"{r['seen']} / {r['free']}")

    pg.evaluate("location.hash = '#abc-1'")
    pg.wait_for_timeout(1200)
    PLAY = "(() => { const v = document.getElementById('view').viewer; const q = v.wiggle.quaternion, p = v.wiggle.position; const moved = Math.abs(q.x) + Math.abs(q.y) + Math.abs(q.z) + Math.abs(p.x - v.pivot[0]) + Math.abs(p.z - v.pivot[2]); return [!!v.play, document.querySelector('#playBtn').textContent, moved > 1e-3]; })()"
    check('手順を開くと図が自分で動く', pg.evaluate(PLAY) == [True, '止める', True], str(pg.evaluate(PLAY)))
    pg.evaluate("document.getElementById('view').viewer.play.t0 -= 60000")
    pg.wait_for_timeout(100)
    check('動きは止まらずに繰り返す', pg.evaluate(PLAY)[0] is True, str(pg.evaluate(PLAY)))
    pg.click('#playBtn')
    pg.wait_for_timeout(100)
    check('「止める」で止まる', pg.evaluate(PLAY)[:2] == [False, '動かす'], str(pg.evaluate(PLAY)))
    pg.evaluate("location.hash = '#abc-2'")
    pg.wait_for_timeout(1200)
    check('止めたあとは、手順を変えても止まったまま', pg.evaluate(PLAY)[:2] == [False, '動かす'], str(pg.evaluate(PLAY)))
    pg.click('#playBtn')
    pg.wait_for_timeout(300)
    check('「動かす」でまた動く', pg.evaluate(PLAY)[:2] == [True, '止める'], str(pg.evaluate(PLAY)))
    pg.evaluate("location.hash = '#abc-1'")
    pg.wait_for_timeout(100)
    before = pg.evaluate("document.getElementById('view').viewer.colors.part")
    pg.click('#themeBtn')
    pg.click('#themeBtn')
    after = pg.evaluate("[document.documentElement.dataset.theme, document.getElementById('view').viewer.colors.part, getComputedStyle(document.documentElement).getPropertyValue('--part').trim()]")
    check('表示切替でダークになり、図の色も追いつく', after[0] == 'dark' and after[1] == after[2] == '#5d6a78', f'{before} -> {after}')
    check('ページのエラーなし', not errors, str(errors))
    ctx.close()

    ctx, pg, errors = new_page(b, viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
    pg.goto(URL + '#abc-1')
    pg.wait_for_selector('#view canvas')
    pg.wait_for_timeout(1000)
    st = pg.evaluate("[!!document.getElementById('view').viewer.play, document.querySelector('#playBtn').textContent]")
    check('「視差効果を減らす」の設定では最初は止まっている', st == [False, '動かす'], str(st))
    ctx.close()

    for theme in ['light', 'dark']:
        ctx, pg, errors = new_page(b, viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme=theme)
        pg.goto(URL + '#abc-2')
        pg.wait_for_selector('#view canvas')
        bottom = pg.evaluate("Math.max(document.querySelector('#view').getBoundingClientRect().bottom, document.querySelector('#count').getBoundingClientRect().bottom)")
        check(f'スマホ幅（{theme}）で図と表がスクロールせずに見える', bottom <= 844, str(bottom))
        width = pg.evaluate("document.documentElement.scrollWidth")
        check(f'スマホ幅（{theme}）で横にはみ出さない', width <= 390, str(width))
        check(f'スマホ幅（{theme}）のエラーなし', not errors, str(errors))
        ctx.close()

    for w, h in [(1280, 900), (800, 1000), (390, 844)]:
        ctx, pg, errors = new_page(b, viewport={'width': w, 'height': h})
        pg.goto(URL + '#dof-1')
        pg.wait_for_selector('#view canvas')
        for i in range(33):
            pg.click('#nextBtn')
            pg.wait_for_timeout(60)
        pg.goto(URL + '#dof-1')
        pg.reload()
        pg.wait_for_selector('#view canvas')
        tops = set()
        for i in range(34):
            tops.add(round(pg.evaluate("document.querySelector('#nextBtn').getBoundingClientRect().top + scrollY")))
            if i < 33:
                pg.click('#nextBtn')
                pg.wait_for_timeout(60)
        check(f'幅 {w}：「次へ」の位置が全手順で同じ', len(tops) == 1, str(sorted(tops)))
        ctx.close()

    ctx = b.new_context()
    pg = ctx.new_page()
    pg.goto(URL.replace('index.html', ''))
    pg.evaluate("navigator.serviceWorker.ready.then(() => true)")
    pg.reload()
    pg.wait_for_function("navigator.serviceWorker.controller !== null", timeout=15000)
    cached = pg.evaluate("""async () => {
      const name = (await caches.keys()).find(k => k.startsWith('datum-dof-v'));
      return (await (await caches.open(name)).keys()).map(r => new URL(r.url).pathname);
    }""")
    sw_src = (ROOT / 'sw.js').read_text(encoding='utf-8')
    assets = ['/' + x for x in re.findall(r"'\./([^']*)'", sw_src.split('];')[0])]
    missing = [x for x in assets if x not in cached]
    check('sw.js の ASSETS がすべてキャッシュされる', assets and not missing, str(missing))
    ctx.set_offline(True)
    pg.reload()
    pg.wait_for_selector('#view canvas', timeout=15000)
    title = pg.evaluate("document.querySelector('#title').textContent")
    check('通信を切っても再読み込みで動く', bool(title), title)
    pg.goto(URL.replace('index.html', 'en/'))
    pg.wait_for_selector('#view canvas', timeout=15000)
    en = pg.evaluate("[document.documentElement.lang, document.querySelector('#title').textContent]")
    check('通信を切っても英語版が英語で開く', en == ['en', 'A part can move in 6 ways'], str(en))
    pg.goto(URL.replace('index.html', ''))
    pg.wait_for_selector('#view canvas', timeout=15000)
    ja = pg.evaluate("document.documentElement.lang")
    check('英語版を開いた後も、日本語版は日本語で開く', ja == 'ja', ja)
    ctx.close()
    b.close()

    b = p.chromium.launch(args=['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'])
    ctx, pg, errors = new_page(b, viewport={'width': 1280, 'height': 900})
    pg.goto(URL + '#abc-2')
    pg.wait_for_selector('#title:not(:empty)')
    msg = pg.evaluate("document.querySelector('.nogl')?.textContent")
    table = pg.evaluate(READ_TABLE)
    check('WebGL が無いときに案内が出る', bool(msg), str(msg))
    check('WebGL が無くても表は使える', table == EXPECT['abc-2'], str(table))
    check('WebGL が無いときのエラーなし', not errors, str(errors))
    b.close()

print(f'{passed} 件合格、{failed} 件不合格')
sys.exit(1 if failed else 0)
