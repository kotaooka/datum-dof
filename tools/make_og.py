import math
from qcw_og import EN, K, render

OUT = "og-en.png" if EN else "og.png"
NAME = ["Datum Degrees", "of Freedom", "Viewer"] if EN else ["データム自由度", "ビューア"]
SUBTITLE = ["How datums constrain the 6 DOF", "and set tolerance zones, in 3D"] if EN else ["データムが止める6自由度と", "公差域の決まり方を3Dで学ぶ"]
CHIPS = [["Three-plane datum system", "3-2-1"], ["Position / Profile", "JIS B 0022"]] if EN else [["三平面データム系", "3-2-1"], ["位置度 / 面の輪郭度", "JIS B 0022"]]
FIG_W = 400


def figure(d, font):
    c = math.cos(math.radians(30))
    ox, oy, s = 200, 300, 1.0

    def P(x, y, z):
        return ((ox + (x - z) * c * s) * K, (oy - y * s + (x + z) * 0.5 * s) * K)

    planes = [
        [(0, 0, 0), (190, 0, 0), (190, 0, 170), (0, 0, 170)],
        [(0, 0, 0), (190, 0, 0), (190, 150, 0), (0, 150, 0)],
        [(0, 0, 0), (0, 0, 170), (0, 150, 170), (0, 150, 0)],
    ]
    for pl in planes:
        d.polygon([P(*v) for v in pl], fill=(255, 255, 255, 26), outline=(255, 255, 255, 120), width=2 * K)
    W, H, D = 110, 70, 90
    top = [(0, H, 0), (W, H, 0), (W, H, D), (0, H, D)]
    front = [(0, 0, D), (W, 0, D), (W, H, D), (0, H, D)]
    side = [(W, 0, 0), (W, 0, D), (W, H, D), (W, H, 0)]
    for face, a in ((side, 60), (front, 85), (top, 120)):
        d.polygon([P(*v) for v in face], fill=(255, 255, 255, a), outline=(255, 255, 255), width=3 * K)
    for x, y, z in [(30, 0, 30), (85, 0, 30), (55, 0, 75), (25, 25, 0), (85, 25, 0), (0, 35, 45)]:
        cx, cy = P(x, y, z)
        r = 6 * K
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255))
    lf = font("Bold", 26)
    for lab, v in (("A", (175, 0, 160)), ("B", (175, 140, 0)), ("C", (0, 140, 160))):
        x, y = P(*v)
        d.rectangle([x - 18 * K, y - 18 * K, x + 18 * K, y + 18 * K], outline=(255, 255, 255), width=3 * K, fill=(29, 92, 150, 255))
        d.text((x, y), lab, font=lf, fill=(255, 255, 255), anchor="mm")


render(OUT, NAME, SUBTITLE, CHIPS, figure)
