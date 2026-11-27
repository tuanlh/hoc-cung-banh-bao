"""Sinh ẢNH TẠM (placeholder, cần thay ảnh thật) cho T103 -> assets-src/images/{ui,mascot}/*.png (nền kem, 1024x1024).
Sau đó chạy: npm run content:optimize (tách nền -> assets/images/**.webp RGBA)."""
import pathlib
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets-src/images"
BG = (250, 246, 235); K = 2; S = 1024 * K
INK = (92, 64, 51)
def new(): 
    im = Image.new("RGB", (S, S), BG); return im, ImageDraw.Draw(im)
def sc(v): return int(v * K)
def circ(d, cx, cy, r, fill, ow=10):
    d.ellipse([sc(cx-r), sc(cy-r), sc(cx+r), sc(cy+r)], fill=fill, outline=INK, width=sc(ow))
def rrect(d, b, r, fill, ow=10):
    d.rounded_rectangle([sc(v) for v in b], radius=sc(r), fill=fill, outline=INK, width=sc(ow))
def save(im, name):
    p = OUT / name; p.parent.mkdir(parents=True, exist_ok=True)
    im.resize((1024, 1024), Image.LANCZOS).save(p)
def face(d, cx, cy, mood="happy"):
    for dx in (-90, 90):
        if mood == "happy_closed": d.arc([sc(cx+dx-30), sc(cy-30), sc(cx+dx+30), sc(cy+20)], 200, 340, fill=INK, width=sc(12))
        else: circ(d, cx+dx, cy, 24, INK, 0)
    for dx in (-150, 150): circ(d, cx+dx, cy+60, 34, (255, 170, 170), 0)
    if mood == "hungry": d.ellipse([sc(cx-35), sc(cy+50), sc(cx+35), sc(cy+110)], fill=(200, 90, 90), outline=INK, width=sc(8))
    elif mood == "eating": d.ellipse([sc(cx-50), sc(cy+40), sc(cx+50), sc(cy+120)], fill=(200, 90, 90), outline=INK, width=sc(8))
    else: d.arc([sc(cx-60), sc(cy+10), sc(cx+60), sc(cy+100)], 20, 160, fill=INK, width=sc(12))
def bun(d, mood):
    d.ellipse([sc(200), sc(260), sc(824), sc(880)], fill=(255, 226, 170), outline=INK, width=sc(12))
    d.arc([sc(380), sc(280), sc(640), sc(420)], 200, 340, fill=INK, width=sc(10))
    face(d, 512, 560, mood)
def star(d, cx, cy, R, fill):
    import math
    pts = []
    for i in range(10):
        r = R if i % 2 == 0 else R * 0.45; a = -math.pi/2 + i*math.pi/5
        pts.append((sc(cx + r*math.cos(a)), sc(cy + r*math.sin(a))))
    d.polygon(pts, fill=fill, outline=INK, width=sc(10))

# trophy
im, d = new()
d.arc([sc(200), sc(260), sc(380), sc(500)], 90, 270, fill=INK, width=sc(22))
d.arc([sc(644), sc(260), sc(824), sc(500)], 270, 90, fill=INK, width=sc(22))
d.polygon([(sc(320), sc(220)), (sc(704), sc(220)), (sc(650), sc(560)), (sc(374), sc(560))], fill=(255, 205, 60), outline=INK, width=sc(12))
d.rectangle([sc(470), sc(560), sc(554), sc(720)], fill=(255, 190, 40), outline=INK, width=sc(12))
rrect(d, (340, 720, 684, 820), 24, (240, 160, 40))
star(d, 512, 390, 90, (255, 245, 200)); save(im, "ui/trophy.png")
# review-chest
im, d = new()
rrect(d, (170, 420, 854, 800), 30, (176, 112, 64))
d.pieslice([sc(170), sc(230), sc(854), sc(610)], 180, 360, fill=(196, 130, 76), outline=INK, width=sc(12))
d.rectangle([sc(170), sc(420), sc(854), sc(450)], fill=(120, 80, 50))
rrect(d, (462, 420, 562, 560), 16, (255, 205, 60))
circ(d, 512, 490, 16, INK, 0)
star(d, 512, 210, 70, (255, 230, 90)); save(im, "ui/review-chest.png")
# card-back
im, d = new()
rrect(d, (240, 150, 784, 874), 60, (120, 190, 235), 14)
rrect(d, (290, 200, 734, 824), 40, (150, 210, 245), 8)
star(d, 512, 512, 150, (255, 235, 120)); save(im, "ui/card-back.png")
# mascot
for m in ("hungry", "eating", "receive"):
    im, d = new(); bun(d, m)
    if m == "hungry":
        d.line([sc(250), sc(640), sc(300), sc(760)], fill=INK, width=sc(14))
        d.line([sc(774), sc(640), sc(724), sc(760)], fill=INK, width=sc(14))
    if m == "eating":
        circ(d, 760, 770, 80, (255, 150, 80), 10)
    if m == "receive":
        rrect(d, (330, 780, 694, 930), 30, (255, 245, 220), 10)
        d.line([sc(250), sc(640), sc(330), sc(800)], fill=INK, width=sc(14))
        d.line([sc(774), sc(640), sc(694), sc(800)], fill=INK, width=sc(14))
    save(im, f"mascot/{m}.png")
print("ok")
