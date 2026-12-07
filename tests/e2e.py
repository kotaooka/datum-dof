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
    'shaft-1': {'x': '自由', 'y': 'A', 'z': 'A', 'u': '自由', 'v': 'A', 'w': 'A'},
    'shaft-2': {'x': 'B', 'y': 'A', 'z': 'A', 'u': '自由', 'v': 'A', 'w': 'A'},
    'shaft-3': {'x': 'B', 'y': 'A', 'z': 'A', 'u': 'C', 'v': 'A', 'w': 'A'},
    'plate-1': {'x': '自由', 'y': 'A', 'z': '自由', 'u': 'A', 'v': '自由', 'w': 'A'},
    'plate-2': {'x': 'B', 'y': 'A', 'z': 'B', 'u': 'A', 'v': '自由', 'w': 'A'},
    'plate-3': {'x': 'B', 'y': 'A', 'z': 'B', 'u': 'A', 'v': 'C', 'w': 'A'},
    'pos-1': {'x': 'C', 'y': '―', 'z': 'B', 'u': 'A', 'v': '―', 'w': 'A'},
    'pos-2': {'x': '自由', 'y': '―', 'z': '自由', 'u': 'A', 'v': '―', 'w': 'A'},
    'pos-3': {'x': '自由', 'y': '―', 'z': 'B', 'u': 'A', 'v': '―', 'w': 'A'},
    'pos-4': {'x': 'C', 'y': '―', 'z': 'B', 'u': 'A', 'v': '―', 'w': 'A'},
    'prof-1': {'x': '自由', 'y': '自由', 'z': '―', 'u': '自由', 'v': '自由', 'w': '自由'},
    'prof-2': {'x': '自由', 'y': 'A', 'z': '―', 'u': 'A', 'v': '自由', 'w': 'A'},
    'prof-3': {'x': 'B', 'y': 'A', 'z': '―', 'u': 'A', 'v': 'B', 'w': 'A'},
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
    check('章のタブが7つ', n_steps == 7, str(n_steps))
    total = 0
    pg.evaluate("location.hash = '#dof-1'")
    pg.wait_for_timeout(100)
    while True:
        total += 1
        if pg.inner_text('#nextBtn') == 'はじめに戻る ↺' or total > 20:
            break
        pg.click('#nextBtn')
    check('前へ／次へで全手順をたどれる（20手順）', total == 20, str(total))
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
    pg.wait_for_timeout(100)
    before = pg.evaluate("document.getElementById('view').viewer.colors.part")
    pg.click('#themeBtn')
    pg.click('#themeBtn')
    after = pg.evaluate("[document.documentElement.dataset.theme, document.getElementById('view').viewer.colors.part, getComputedStyle(document.documentElement).getPropertyValue('--part').trim()]")
    check('表示切替でダークになり、図の色も追いつく', after[0] == 'dark' and after[1] == after[2] == '#5d6a78', f'{before} -> {after}')
    check('ページのエラーなし', not errors, str(errors))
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
        tops = set()
        for i in range(20):
            tops.add(round(pg.evaluate("document.querySelector('#nextBtn').getBoundingClientRect().top + scrollY")))
            if i < 19:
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
