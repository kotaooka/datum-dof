import functools, http.server, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

# ---- ここから QC Workbench の撮影で共通（qc-workbench-new-tool の references/images.md） ----
ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT
OUT = ROOT / 'docs' / 'screenshots'
FONT_DIR = Path(sys.argv[1] if len(sys.argv) > 1 else 'fonts')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(SITE)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_port}/index.html'


URL = serve()


def font_css():
    css = ''
    for pkg, files in [('biz-udpgothic', ['400.css', '700.css']), ('ibm-plex-mono', ['500.css'])]:
        base = next(FONT_DIR.glob(f'fontsource-{pkg}-*/package'))
        for f in files:
            css += re.sub(r'url\(\./files/([^)]+)\)', lambda m: f'url(https://fonts.local/{pkg}/{m.group(1)})', (base / f).read_text(encoding='utf-8'))
    return css


def route_fonts(page):
    css = font_css()
    page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=css))
    def serve_font(r):
        pkg, name = r.request.url.split('https://fonts.local/')[1].split('/', 1)
        path = next(FONT_DIR.glob(f'fontsource-{pkg}-*/package/files')) / name
        r.fulfill(status=200, content_type='font/woff2' if name.endswith('woff2') else 'font/woff', body=path.read_bytes())
    page.route('https://fonts.local/**', serve_font)
# ---- ここまで共通 ----


def open_page(b, w, h, scale, theme, hash_, lang=''):
    ctx = b.new_context(service_workers='block', viewport={'width': w, 'height': h}, device_scale_factor=scale, color_scheme=theme, reduced_motion='reduce')
    pg = ctx.new_page()
    route_fonts(pg)
    pg.goto(URL.replace('index.html', lang + 'index.html') + hash_)
    pg.wait_for_load_state('networkidle')
    pg.wait_for_selector('#view canvas')
    ok = pg.evaluate("""async (s) => { await document.fonts.ready;
        await document.fonts.load("15px 'BIZ UDPGothic'", s);
        await document.fonts.load("500 15px 'IBM Plex Mono'", "1");
        return [document.fonts.check("15px 'BIZ UDPGothic'", s), document.fonts.check("500 15px 'IBM Plex Mono'", "1")]; }""", 'Datum' if lang else 'データム')
    assert all(ok), f'フォント未読込: {ok}'
    pg.mouse.move(0, 0)
    pg.wait_for_timeout(1500)
    return ctx, pg


# 日本語版は docs/screenshots/abc.png など、英語版（en/）は en-abc.png など
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    OUT.mkdir(parents=True, exist_ok=True)
    for lang, pre in [('', ''), ('en/', 'en-')]:
        for name, hash_ in [('abc.png', '#abc-2'), ('order.png', '#order-3'), ('position.png', '#pos-4'), ('profile.png', '#prof-2'), ('overconstraint.png', '#over-3'), ('line-profile.png', '#pline-2')]:
            ctx, pg = open_page(b, 1200, 820, 1, 'light', hash_, lang)
            pg.screenshot(path=str(OUT / (pre + name)), clip={'x': 0, 'y': 0, 'width': 1200, 'height': 790})
            ctx.close()
        ctx, pg = open_page(b, 1200, 820, 1, 'light', '#tgt-4', lang)
        pg.click('#playBtn')
        pg.wait_for_timeout(1600)
        pg.screenshot(path=str(OUT / (pre + 'target.png')), clip={'x': 0, 'y': 0, 'width': 1200, 'height': 790})
        ctx.close()
        ctx, pg = open_page(b, 390, 844, 2, 'dark', '#plate-2', lang)
        pg.screenshot(path=str(OUT / (pre + 'mobile.png')))
        ctx.close()
    b.close()
