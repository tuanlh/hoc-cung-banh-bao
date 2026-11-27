"""Vẽ bằng code (PIL/numpy/scipy): bóng bãi biển, -> assets-src/images/. Chạy bằng tools/tts-local/.venv."""
import pathlib, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets-src/images"
BG = (255, 254, 255); INK = (96, 56, 40)
K = 2; S = 1024 * K

def finish(arr_or_im, path):
    im = arr_or_im if isinstance(arr_or_im, Image.Image) else Image.fromarray(arr_or_im)
    p = OUT / path; p.parent.mkdir(parents=True, exist_ok=True)
    im.convert("RGB").resize((1024, 1024), Image.LANCZOS).save(p)

def comp(canvas, color, mask, alpha=1.0):
    """canvas float HxWx3, mask float HxW 0..1"""
    m = (mask * alpha)[..., None]
    canvas[:] = canvas * (1 - m) + np.array(color, float) * m

def blur(m, r): return ndi.gaussian_filter(m.astype(float), r)

# ---------- BÓNG ----------
def ball():
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    cx = cy = S / 2; R = 360 * K
    d = np.hypot(xx - cx, yy - cy)
    inside = np.clip((R - d) / 2.0, 0, 1)
    outline = np.clip((R + 14 * K - d) / 2.0, 0, 1)
    ang = (np.degrees(np.arctan2(yy - cy, xx - cx)) + 360 + 15) % 360
    wedge = (ang // 45).astype(int) % 8
    cols = [(240, 64, 64), (255, 255, 255), (60, 140, 240), (255, 212, 50)] * 2
    c = np.zeros((S, S, 3)); c[:] = BG
    comp(c, INK, outline)
    wc = np.zeros((S, S, 3))
    for i, col in enumerate(cols): wc[wedge == i] = col
    m = inside[..., None]; c = c * (1 - m) + wc * m
    # đường chia múi
    for i in range(8):
        a = math.radians(i * 45 - 15)
        ln = Image.new("L", (S, S), 0); ImageDraw.Draw(ln).line([(cx, cy), (cx + math.cos(a) * R, cy + math.sin(a) * R)], fill=255, width=9 * K)
        comp(c, INK, np.asarray(ln, float) / 255 * inside)
    # nắp giữa
    cap = np.clip((46 * K - d) / 2.0, 0, 1); capo = np.clip((46 * K + 9 * K - d) / 2.0, 0, 1)
    comp(c, INK, capo); comp(c, (255, 244, 200), cap)
    # bóng tối dưới-phải, sáng trên-trái
    sh = np.clip(((xx - cx) * 0.7 + (yy - cy) * 0.7) / R, 0, 1) ** 2
    comp(c, (40, 20, 60), inside * sh * 0.22)
    hl = Image.new("L", (S, S), 0); ImageDraw.Draw(hl).ellipse([cx - 255 * K, cy - 265 * K, cx - 95 * K, cy - 150 * K], fill=255)
    hl = hl.rotate(40, center=(cx - 175 * K, cy - 207 * K))
    comp(c, (255, 255, 255), blur(np.asarray(hl, float) / 255, 2 * K) * inside, 0.65)
    finish(np.clip(c, 0, 255).astype(np.uint8), "things-toys/ball.png")

# ---------- SỐ ----------
FONT = "C:/Windows/Fonts/seguibl.ttf"
def digit_mask(text, size):
    f = ImageFont.truetype(FONT, size)
    m = Image.new("L", (S, S), 0); d = ImageDraw.Draw(m)
    # đo từng chữ, đặt sát nhau
    ws = [d.textlength(ch, font=f) for ch in text]
    gap = -size * 0.04
    total = sum(ws) + gap * (len(text) - 1)
    x = (S - total) / 2
    for ch, w in zip(text, ws):
        d.text((x, S / 2), ch, font=f, fill=255, anchor="lm"); x += w + gap
    a = np.asarray(m, float) / 255
    a = (blur(a, 9 * K) > 0.5).astype(float)   # bo tròn góc
    ys, xs = np.where(a > 0.5)
    return a, (xs.min(), xs.max(), ys.min(), ys.max())

def number(n):
    text = str(n)
    size = 1000 * K // 2 * 1.0
    a, (x0, x1, y0, y1) = digit_mask(text, int(size * 1.35))
    # chuẩn: chữ số cao ~ 700 px (đơn vị 1024); với "10" giới hạn bề ngang 780
    h = (y1 - y0) / K; w = (x1 - x0) / K
    s = min(700 / h if n < 10 else 700 / h, 780 / w)
    if s != 1.0:
        a, (x0, x1, y0, y1) = digit_mask(text, int(size * 1.35 * s))
    # căn giữa khung theo bbox
    sh_y = int(S / 2 - (y0 + y1) / 2); sh_x = int(S / 2 - (x0 + x1) / 2)
    a = ndi.shift(a, (sh_y, sh_x), order=0)
    body = a > 0.5
    ink = ndi.binary_dilation(body, structure=disk(20 * K))
    ink = blur(ink, 1.2) ; ink = np.clip((ink - 0.5) * 6 + 0.5, 0, 1)
    c = np.zeros((S, S, 3)); c[:] = BG
    comp(c, INK, ink)
    bm = np.clip((blur(body, 1.2) - 0.5) * 6 + 0.5, 0, 1)
    comp(c, (255, 90, 60), bm)
    inner = ndi.binary_erosion(body, structure=disk(13 * K))
    o = 15 * K
    light = inner & ~ndi.shift(inner.astype(float), (o, o), order=0).astype(bool)
    dark = inner & ~ndi.shift(inner.astype(float), (-o, -o), order=0).astype(bool)
    comp(c, (255, 214, 80), blur(light, 3 * K) * bm, 0.95)
    comp(c, (205, 50, 30), blur(dark, 3 * K) * bm, 0.55)
    # chấm bóng nhỏ ở góc trên-trái của thân
    ys, xs = np.where(inner)
    top = ys.min()
    row = np.where(inner[top + 40 * K])[0]
    if len(row):
        gx, gy = row.min() + 26 * K, top + 40 * K
        hl = Image.new("L", (S, S), 0); ImageDraw.Draw(hl).ellipse([gx - 14 * K, gy - 8 * K, gx + 14 * K, gy + 8 * K], fill=255)
        comp(c, (255, 255, 235), blur(np.asarray(hl, float) / 255, 1.5 * K) * inner, 0.9)
    finish(np.clip(c, 0, 255).astype(np.uint8), f"numbers/{n}.png")

def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r

if __name__ == "__main__":
    import sys
    which = sys.argv[1:] or ["ball"]
    if "ball" in which: ball()
