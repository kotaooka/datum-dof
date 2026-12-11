from playwright.sync_api import sync_playwright
from qcw_shot import OUT, open_page, serve

URL = serve()


def open_at(b, w, h, scale, theme, hash_, lang=''):
    pg = open_page(b, URL + lang + 'index.html' + hash_, 'Datum' if lang else 'データム', '1', viewport={'width': w, 'height': h}, device_scale_factor=scale, color_scheme=theme, reduced_motion='reduce')
    pg.wait_for_selector('#view canvas')
    pg.mouse.move(0, 0)
    pg.wait_for_timeout(1500)
    return pg.context, pg


with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    OUT.mkdir(parents=True, exist_ok=True)
    for lang, pre in [('', ''), ('en/', 'en-')]:
        for name, hash_ in [('abc.png', '#abc-2'), ('order.png', '#order-3'), ('position.png', '#pos-4'), ('profile.png', '#prof-2'), ('overconstraint.png', '#over-3'), ('line-profile.png', '#pline-2')]:
            ctx, pg = open_at(b, 1200, 820, 1, 'light', hash_, lang)
            pg.screenshot(path=str(OUT / (pre + name)), clip={'x': 0, 'y': 0, 'width': 1200, 'height': 790})
            ctx.close()
        ctx, pg = open_at(b, 1200, 820, 1, 'light', '#tgt-4', lang)
        pg.click('#playBtn')
        pg.wait_for_timeout(1600)
        pg.screenshot(path=str(OUT / (pre + 'target.png')), clip={'x': 0, 'y': 0, 'width': 1200, 'height': 790})
        ctx.close()
        ctx, pg = open_at(b, 390, 844, 2, 'dark', '#plate-2', lang)
        pg.screenshot(path=str(OUT / (pre + 'mobile.png')))
        ctx.close()
    b.close()
