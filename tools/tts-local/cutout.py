"""Tách nền trắng của ảnh linh vật (flood-fill từ viền) -> WebP trong suốt, cắt sát, 768px."""
import sys
from collections import deque
from PIL import Image

def cut(src, dst, tol=28):
    im = Image.open(src).convert("RGBA"); w, h = im.size; px = im.load()
    def bg(p): return p[0] >= 255 - tol and p[1] >= 255 - tol and p[2] >= 255 - tol
    seen = bytearray(w * h); q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[y * w + x] or not bg(px[x, y]): continue
        seen[y * w + x] = 1; px[x, y] = (255, 255, 255, 0)
        q.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))
    bbox = im.getbbox(); im = im.crop(bbox)
    im.thumbnail((768, 768), Image.LANCZOS)
    im.save(dst, "WEBP", quality=92, method=6)

for pose in ("wave", "sleep", "jump"):
    cut(f"tools/tts-local/mascot-candidates/{pose}-11.png", f"assets/mascot/{pose}.webp")
    print("ok", pose)
