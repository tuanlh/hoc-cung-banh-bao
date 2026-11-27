"""Vẽ content/glyphs.json ra PNG (tools/glyphs/preview.png): mỗi nét một màu, chấm đánh số theo thứ tự, mũi tên chiều viết.
Chạy: tools/tts-local/.venv/Scripts/python.exe tools/glyphs/preview.py [đường-dẫn-ra.png]"""
import json, math, pathlib, sys
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parents[2]
data = json.loads((ROOT / "content/glyphs.json").read_text(encoding="utf-8"))["glyphs"]
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "tools/glyphs/preview.png"
C, COLS = 240, 7
keys = list(data)
rows = math.ceil(len(keys) / COLS)
im = Image.new("RGB", (C * COLS, C * rows), "white"); d = ImageDraw.Draw(im)
COL = [(220, 50, 50), (40, 110, 220), (30, 150, 70), (200, 120, 0)]
for n, k in enumerate(keys):
    ox, oy = (n % COLS) * C, (n // COLS) * C
    d.rectangle([ox, oy, ox + C - 1, oy + C - 1], outline=(200, 200, 200))
    d.text((ox + 6, oy + 4), k, fill="black")
    P = lambda p: (ox + 20 + p[0] * (C - 40), oy + 20 + p[1] * (C - 40))
    cnt = 0
    for si, st in enumerate(data[k]["strokes"]):
        c = COL[si % 4]
        pts = [P(p) for p in st]
        if len(pts) > 1: d.line(pts, fill=c, width=2)
        if len(pts) > 1:
            a, b = pts[-2], pts[-1]; ang = math.atan2(b[1]-a[1], b[0]-a[0])
            for s in (2.6, -2.6):
                d.line([b, (b[0] - 10*math.cos(ang+0.4*s/2.6), b[1] - 10*math.sin(ang+0.4*s/2.6))], fill=c, width=2)
        for i, p in enumerate(pts):
            d.ellipse([p[0]-8, p[1]-8, p[0]+8, p[1]+8], fill=c)
            cnt += 1; d.text((p[0]-3, p[1]-5), str(cnt), fill="white")
im.save(out); print("saved", out)
