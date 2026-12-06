from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SVG = (ROOT / 'icons' / 'icon.svg').read_text(encoding='utf-8')
INNER = SVG.split('>', 1)[1].rsplit('</svg>', 1)[0]
MASKABLE = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1d5c96"/><g transform="translate(51.2 51.2) scale(.8)">{INNER}</g></svg>'

with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, svg in [('icon-512.png', 512, SVG), ('icon-192.png', 192, SVG), ('apple-touch-icon.png', 180, SVG), ('icon-maskable-512.png', 512, MASKABLE)]:
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<body style="margin:0">{svg.replace("<svg ", f"<svg width={size} height={size} ", 1)}</body>')
        pg.screenshot(path=str(ROOT / 'icons' / name))
        pg.close()
    b.close()
