"""Dựng 3 tư thế Bánh Bao (hungry/eating/receive) từ assets/mascot/wave.webp bằng vẽ chồng (PIL). -> assets-src/images/mascot/*.png"""
import pathlib, math
import numpy as np
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets-src/images/mascot"
BG = (255, 254, 255)
K = 3
FACE = (254, 252, 250, 255)
SKIN = (254, 251, 247, 255); INK = (112, 60, 40, 255); PINK = (255, 126, 110, 255)
MOUTH = (200, 70, 80, 255)

def base():
    im = Image.open(ROOT / "assets/mascot/wave.webp").convert("RGBA")
    w, h = im.size
    # xoá tay đang vẫy: dán nửa phản chiếu (mép phải thân) lên vùng tay trái
    fl = im.transpose(Image.FLIP_LEFT_RIGHT)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).polygon([(0, 112), (90, 112), (140, 190), (150, 290), (150, 440), (0, 440)], fill=255)
    from PIL import ImageFilter
    mask = mask.filter(ImageFilter.GaussianBlur(10))
    im.paste(fl, (SHIFT, 0), mask)
    ImageDraw.Draw(im).rectangle([0, 120, 24, 280], fill=(0, 0, 0, 0))
    PAD = 100
    cv = Image.new("RGBA", (w + 2 * PAD, h + 2 * PAD), (0, 0, 0, 0)); cv.paste(im, (PAD, PAD))
    return cv.resize(((w + 2 * PAD) * K, (h + 2 * PAD) * K), Image.LANCZOS)

SHIFT = 16
PADO = 100
def P(*pts): return [((x + PADO) * K, (y + PADO) * K) for x, y in pts]
def limb(d, pts, width, hand_r, fill=SKIN):
    pts = P(*pts); ow = 5 * K
    for col, wd in ((INK, width * K + 2 * ow), (fill, width * K)):
        d.line(pts, fill=col, width=int(wd), joint="curve")
        for x, y in (pts[0], pts[-1]):
            r = wd / 2; d.ellipse([x - r, y - r, x + r, y + r], fill=col)
    x, y = pts[-1]; r = hand_r * K
    d.ellipse([x - r - ow, y - r - ow, x + r + ow, y + r + ow], fill=INK)
    d.ellipse([x - r, y - r, x + r, y + r], fill=fill)
def cover(d, box, fill=SKIN):
    from PIL import ImageFilter
    x0, y0, x1, y1 = box
    m = Image.new("L", d._image.size, 0)
    ImageDraw.Draw(m).ellipse([(x0 + PADO) * K, (y0 + PADO) * K, (x1 + PADO) * K, (y1 + PADO) * K], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(6 * K))
    d._image.paste(Image.new("RGBA", m.size, FACE), (0, 0), m)
    return
    d.ellipse([(x0 + PADO) * K, (y0 + PADO) * K, (x1 + PADO) * K, (y1 + PADO) * K], fill=fill)
def stroke(d, pts, w, col=INK):
    pts = P(*pts); d.line(pts, fill=col, width=int(w * K), joint="curve")
    for x, y in (pts[0], pts[-1]):
        r = w * K / 2; d.ellipse([x - r, y - r, x + r, y + r], fill=col)
def ell(d, cx, cy, rx, ry, fill, ow=0):
    cx += PADO; cy += PADO
    if ow: d.ellipse([(cx - rx - ow) * K, (cy - ry - ow) * K, (cx + rx + ow) * K, (cy + ry + ow) * K], fill=INK)
    d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=fill)
def arc_pts(cx, cy, rx, ry, a0, a1, n=24):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def hungry():
    im = base(); d = ImageDraw.Draw(im); cover(d, (122, 214, 164, 282))
    cover(d, (288, 212, 412, 305)); cover(d, (222, 55, 305, 130)); cover(d, (405, 55, 490, 130))
    stroke(d, [(232, 112), (265, 98), (298, 78)], 9); stroke(d, [(402, 78), (435, 98), (468, 112)], 9)
    # miệng mếu: elip nhỏ dẹt, méo xuống
    ell(d, 350, 268, 27, 21, MOUTH, ow=4); ell(d, 350, 276, 15, 8, PINK)
    stroke(d, arc_pts(350, 262, 34, 16, 200, 340), 6)  # nếp môi trên mếu (vòm)
    cover(d, (326, 238, 374, 252))  # che nửa trên cho vòm sạch
    stroke(d, arc_pts(350, 262, 30, 14, 205, 335), 6)
    # tay xoa bụng
    limb(d, [(100, 350), (140, 420), (230, 428), (275, 420)], 46, 30)
    limb(d, [(600, 350), (560, 420), (470, 428), (425, 420)], 46, 30)
    return im

def eating():
    im = base(); d = ImageDraw.Draw(im); cover(d, (122, 214, 164, 282))
    cover(d, (288, 212, 412, 305)); cover(d, (225, 140, 312, 240)); cover(d, (390, 140, 477, 240))
    for cx in (268, 432):  # mắt cười nhắm
        stroke(d, arc_pts(cx, 200, 34, 28, 205, 335), 10)
    # má phồng
    for cx in (205, 495): ell(d, cx, 255, 52, 40, (255, 150, 135, 255))
    for cx in (205, 495): ell(d, cx, 250, 36, 26, (255, 126, 110, 255))
    # miệng đang nhai
    ell(d, 350, 268, 30, 24, MOUTH, ow=4); ell(d, 350, 278, 16, 9, PINK)
    # tay phải cầm bánh
    limb(d, [(610, 345), (585, 405), (535, 392)], 46, 30)
    ell(d, 478, 372, 52, 48, (255, 205, 110, 255), ow=5)       # bánh quy
    for (x, y) in ((462, 355), (495, 368), (470, 392), (500, 395)): ell(d, x, y, 8, 7, (150, 85, 55, 255))
    ell(d, 458, 345, 14, 8, (255, 238, 190, 255))
    limb(d, [(585, 405), (550, 392)], 46, 30)
    for (x, y, r) in ((300, 300, 6), (410, 305, 5), (330, 318, 4)): ell(d, x, y, r, r, (235, 190, 120, 255))
    return im

def receive():
    im = base(); d = ImageDraw.Draw(im); cover(d, (122, 214, 164, 282))
    # hai tay đưa ra trước/hai bên, bàn tay xoè ngửa
    limb(d, [(92, 340), (40, 385), (0, 380)], 46, 34)
    limb(d, [(608, 340), (660, 385), (700, 380)], 46, 34)
    return im

def save(im, name):
    bb = im.getbbox(); im = im.crop(bb)
    w, h = im.size; s = min(900 / w, 860 / h)
    im = im.resize((int(w * s), int(h * s)), Image.LANCZOS)
    cv = Image.new("RGB", (1024, 1024), BG)
    cv.paste(im, ((1024 - im.width) // 2, (1024 - im.height) // 2), im)
    OUT.mkdir(parents=True, exist_ok=True); cv.save(OUT / name)

if __name__ == "__main__":
    save(hungry(), "hungry.png"); save(eating(), "eating.png"); save(receive(), "receive.png")
