import math, pathlib, sys
from PIL import Image, ImageDraw, ImageFont

# ---- ツールごとに変えるところ ----
# --en を付けると英語版の og-en.png を作る
EN = "--en" in sys.argv
ARGS = [a for a in sys.argv[1:] if a != "--en"]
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


# ---- ここから下は QC Workbench の og 画像で共通（qc-workbench-new-tool の references/images.md） ----
REPO = pathlib.Path(__file__).resolve().parent.parent
FONT_DIRS = [pathlib.Path(ARGS[0])] if ARGS else [pathlib.Path("C:/Windows/Fonts"), pathlib.Path.home() / ".fonts"]
FONT_FILES = {"Regular": ["BIZUDPGothic-Regular.ttf", "BIZ-UDGothicR.ttc"], "Bold": ["BIZUDPGothic-Bold.ttf", "BIZ-UDGothicB.ttc"]}
TOP, BOTTOM = (29, 92, 150), (26, 83, 136)
SOFT = (222, 232, 244)
K = 2
MARGIN, GAP = 72, 48


def font(weight, size):
    for d in FONT_DIRS:
        for name in FONT_FILES[weight]:
            path = d / name
            if not path.exists():
                continue
            for index in range(4):
                try:
                    f = ImageFont.truetype(str(path), size * K, index=index)
                except OSError:
                    break
                if f.getname()[0] == "BIZ UDPGothic":
                    return f
    sys.exit(f"BIZ UDPGothic（{weight}）が見つからない。フォントのフォルダを引数で指定する")


def main():
    W, H = 1200 * K, 630 * K
    im = Image.new("RGB", (W, H))
    g = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        g.line([(0, y), (W, y)], fill=tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))

    left = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(left)
    d.text((0, 0), "QC Workbench", font=font("Regular", 28), fill=SOFT)
    y = 44
    for line in NAME:
        d.text((-2 * K, y * K), line, font=font("Bold", 66), fill=(255, 255, 255))
        y += 80
    y += 16
    for line in SUBTITLE:
        d.text((0, y * K), line, font=font("Regular", 27), fill=SOFT)
        y += 42
    y += 26
    pf = font("Regular", 22)
    for row in CHIPS:
        x = 0
        for name in row:
            w = d.textlength(name, font=pf) + 40 * K
            d.rounded_rectangle([x, y * K, x + w, (y + 46) * K], radius=23 * K, fill=(255, 255, 255, 28), outline=(255, 255, 255, 110), width=2 * K)
            d.text((x + 20 * K, (y + 9) * K), name, font=pf, fill=(255, 255, 255))
            x += w + 12 * K
        y += 56

    right = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    figure(ImageDraw.Draw(right), font)

    lb, rb = left.getbbox(), right.getbbox()
    M = MARGIN * K
    lx, ly = M - lb[0], (H - (lb[3] - lb[1])) // 2 - lb[1]
    rx, ry = W - M - rb[2], (H - (rb[3] - rb[1])) // 2 - rb[1]
    assert lb[2] + lx + GAP * K <= rb[0] + rx, "左の文字と右の図が近すぎる"
    assert ly + lb[1] >= M // 2, "上下の余白が狭すぎる"
    im.paste(left, (lx, ly), left)
    im.paste(right, (rx, ry), right)
    im.resize((1200, 630), Image.LANCZOS).save(REPO / OUT, optimize=True)
    print(f"{OUT} を書き出した")


if __name__ == "__main__":
    main()
