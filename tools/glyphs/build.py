"""Sinh content/glyphs.json (T107): nét A-Z và 1-9.
Schema: { version, space, glyphs: { "<ký tự>": { strokes: [ [[x,y], ...chấm theo thứ tự...], ... ] } } }
 - toạ độ chuẩn hoá 0..1 (gốc trên-trái, y hướng xuống), nét theo thứ tự viết, chấm theo chiều viết.
 - Mỗi chấm là 1 "checkpoint" để bé kéo ngón tay qua (dung sai >= 48dp ở phía app).
Chạy: tools/tts-local/.venv/Scripts/python.exe tools/glyphs/build.py ; xem: preview.py"""
import json, math, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
SPACING = 0.2

def line(*pts): return ("line", list(pts))
def arc(cx, cy, rx, ry, a0, a1):
    n = max(8, int(abs(a1 - a0) / 5))
    return ("arc", [(cx + rx*math.cos(math.radians(a0 + (a1-a0)*i/n)), cy + ry*math.sin(math.radians(a0 + (a1-a0)*i/n))) for i in range(n+1)])

def sample(parts, _unused=None):
    """nối primitive thành 1 polyline; giữ đỉnh góc của đoạn thẳng + đầu/cuối cung; chia đều chấm giữa các điểm giữ."""
    pts, keep = [], set()
    for kind, p in parts:
        for j, q in enumerate(p):
            if pts and math.dist(pts[-1], q) < 1e-6:
                i = len(pts) - 1
            else:
                pts.append(q); i = len(pts) - 1
            if kind == "line" or j in (0, len(p) - 1): keep.add(i)
    keep |= {0, len(pts) - 1}
    cum = [0.0]
    for i in range(1, len(pts)): cum.append(cum[-1] + math.dist(pts[i-1], pts[i]))
    kp = sorted(keep)
    res = [pts[kp[0]]]
    for a, b in zip(kp, kp[1:]):
        seg = cum[b] - cum[a]
        k = max(1, round(seg / SPACING))
        for t in range(1, k + 1):
            target = cum[a] + seg * t / k
            j = max(m for m in range(a, b) if cum[m] <= target + 1e-9)
            f = (target - cum[j]) / max(cum[j+1] - cum[j], 1e-9)
            res.append((pts[j][0] + (pts[j+1][0]-pts[j][0])*f, pts[j][1] + (pts[j+1][1]-pts[j][1])*f))
    return [[round(x, 3), round(y, 3)] for x, y in res]

def S(*prims): return prims  # một nét = danh sách primitive nối tiếp

def mirror(strokes):
    return [tuple((k, [(1-x, 1-y) for x, y in p]) for k, p in st) for st in strokes]

V = lambda x: line((x, .1), (x, .9))
G = {}
G["A"] = [S(line((.5,.1),(.15,.9))), S(line((.5,.1),(.85,.9))), S(line((.28,.62),(.72,.62)))]
G["B"] = [S(V(.2)), S(line((.2,.1),(.5,.1)), arc(.5,.3,.28,.2,-90,90), line((.5,.5),(.2,.5)), line((.2,.5),(.52,.5)), arc(.52,.7,.3,.2,-90,90), line((.52,.9),(.2,.9)))]
G["C"] = [S(arc(.55,.5,.35,.4,-40,-320))]
G["D"] = [S(V(.2)), S(line((.2,.1),(.45,.1)), arc(.45,.5,.4,.4,-90,90), line((.45,.9),(.2,.9)))]
G["E"] = [S(V(.2)), S(line((.2,.1),(.8,.1))), S(line((.2,.5),(.7,.5))), S(line((.2,.9),(.8,.9)))]
G["F"] = [S(V(.2)), S(line((.2,.1),(.8,.1))), S(line((.2,.5),(.7,.5)))]
G["G"] = [S(arc(.55,.5,.35,.4,-40,-320), line((.82,.757),(.82,.52),(.56,.52)))]
G["H"] = [S(V(.2)), S(V(.8)), S(line((.2,.5),(.8,.5)))]
G["I"] = [S(line((.3,.1),(.7,.1))), S(V(.5)), S(line((.3,.9),(.7,.9)))]
G["J"] = [S(line((.7,.1),(.7,.65)), arc(.45,.65,.25,.25,0,160))]
G["K"] = [S(V(.2)), S(line((.8,.1),(.22,.58))), S(line((.38,.43),(.8,.9)))]
G["L"] = [S(line((.25,.1),(.25,.9),(.8,.9)))]
G["M"] = [S(line((.15,.9),(.15,.1),(.5,.6),(.85,.1),(.85,.9)))]
G["N"] = [S(line((.2,.9),(.2,.1),(.8,.9),(.8,.1)))]
G["O"] = [S(arc(.5,.5,.35,.4,-90,-430))]
G["P"] = [S(V(.2)), S(line((.2,.1),(.5,.1)), arc(.5,.3,.3,.2,-90,90), line((.5,.5),(.2,.5)))]
G["Q"] = [S(arc(.5,.5,.35,.4,-90,-430)), S(line((.55,.65),(.85,.92)))]
G["R"] = [S(V(.2)), S(line((.2,.1),(.5,.1)), arc(.5,.3,.3,.2,-90,90), line((.5,.5),(.2,.5))), S(line((.45,.5),(.82,.9)))]
G["S"] = [S(arc(.5,.3,.3,.2,-30,-270), arc(.5,.7,.3,.2,-90,150))]
G["T"] = [S(line((.15,.1),(.85,.1))), S(V(.5))]
G["U"] = [S(line((.2,.1),(.2,.55)), arc(.5,.55,.3,.35,180,0), line((.8,.55),(.8,.1)))]
G["V"] = [S(line((.15,.1),(.5,.9),(.85,.1)))]
G["W"] = [S(line((.1,.1),(.3,.9),(.5,.3),(.7,.9),(.9,.1)))]
G["X"] = [S(line((.15,.1),(.85,.9))), S(line((.85,.1),(.15,.9)))]
G["Y"] = [S(line((.15,.1),(.5,.5))), S(line((.85,.1),(.5,.5))), S(line((.5,.5),(.5,.9)))]
G["Z"] = [S(line((.2,.1),(.8,.1),(.2,.9),(.8,.9)))]
G["1"] = [S(line((.3,.3),(.55,.1),(.55,.9)))]
G["2"] = [S(arc(.5,.32,.3,.22,-170,30), line((.76,.43),(.2,.9),(.82,.9)))]
G["3"] = [S(arc(.48,.3,.28,.2,-150,90), arc(.48,.7,.32,.2,-90,150))]
G["4"] = [S(line((.65,.1),(.15,.65),(.85,.65))), S(line((.65,.1),(.65,.9)))]
G["5"] = [S(line((.75,.1),(.3,.1),(.3,.45)), arc(.48,.65,.3,.25,-130,140))]
G["6"] = [S(arc(.55,.5,.35,.4,-60,-180), line((.2,.5),(.2,.68)), arc(.5,.68,.3,.22,180,-175))]
G["7"] = [S(line((.2,.1),(.8,.1),(.4,.9)))]
G["8"] = [S(arc(.5,.3,.25,.2,-90,-440)), S(arc(.5,.7,.3,.2,-90,-440))]
G["9"] = mirror(G["6"])

out = {"version": 1, "space": "unit square 0..1, y down; strokes in writing order; dots in drawing direction", "glyphs": {}}
for ch, strokes in G.items():
    out["glyphs"][ch] = {"strokes": [sample(list(st), None) for st in strokes]}
p = ROOT / "content/glyphs.json"
p.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("ok", len(out["glyphs"]), "glyphs;", sum(len(s) for g in out["glyphs"].values() for s in g["strokes"]), "dots")
