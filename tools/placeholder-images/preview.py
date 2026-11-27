import pathlib, sys
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
def checker(w, h, t=24):
    a = np.indices((h, w)).sum(0) // t % 2
    return Image.fromarray(np.where(a[..., None] == 0, 235, 200).astype(np.uint8).repeat(3, 2))
def sheet(items, cols, cell, out):
    rows = (len(items) + cols - 1) // cols
    W = checker(cols * cell, rows * cell)
    for i, (p, bgtransparent) in enumerate(items):
        im = Image.open(p).convert("RGBA").resize((cell, cell), Image.LANCZOS)
        W.paste(im, ((i % cols) * cell, (i // cols) * cell), im)
    out.parent.mkdir(parents=True, exist_ok=True); W.save(out)
A = ROOT / "assets/images"
if sys.argv[1] == "1":
    items = [(A / "things-toys/ball.webp", 1)] + [(A / f"numbers/{n}.webp", 1) for n in range(1, 11)]
    sheet(items, 4, 360, ROOT / ".qa-out/review/new-art-1.png")
else:
    items = [(ROOT / "assets/mascot/wave.webp", 1)] + [(A / f"mascot/{n}.webp", 1) for n in ("hungry", "eating", "receive")]
    sheet(items, 4, 400, ROOT / ".qa-out/review/new-art-2.png")
