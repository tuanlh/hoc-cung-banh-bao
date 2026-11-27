# -*- coding: utf-8 -*-
"""Kiem tra tu dong 6 kich ban."""
import json, os, re, string, sys
TV_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))  # tools/teacher-video
SC = os.path.join(TV_ROOT, "scripts")
OUT = os.environ.get("TV_OUT_TOPICS", os.path.join(TV_ROOT, "out", "topics"))  # sinh ra, bi .gitignore
VOCAB = {
 "hello": {"hello": "hello", "goodbye": "goodbye", "good-morning": "good morning", "good-night": "good night", "thank-you": "thank you",
           "youre-welcome": "you're welcome", "please": "please", "sorry": "sorry", "yes": "yes", "no": "no"},
 "animals": {w: w for w in "dog cat fish bird cow duck pig horse".split()},
 "fruits-food": {w: w for w in "apple banana orange grapes bread milk egg".split()},
 "things-toys": {"ball": "ball", "car": "car", "doll": "doll", "teddy-bear": "teddy bear", "book": "book"},
 "numbers": {w: w for w in "one two three four five six seven eight nine ten".split()},
}
AW = "apple banana cat dog egg fish grapes horse ice-cream juice kite lion milk nest orange pig queen rabbit sun teddy-bear umbrella violin watermelon xylophone yo-yo zebra".split()
VOCAB["alphabet"] = {f"letter-{l.lower()}": w.replace("-", " ") if w not in ("yo-yo",) else w for l, w in zip(string.ascii_uppercase, AW)}
def clean(t): return re.sub(r"\[(.+?)\]\(/.+?/\)", r"\1", t)
def count(text, phrase):
    return len(re.findall(r"(?<![\w'])" + re.escape(phrase) + r"(?![\w'])", text, flags=re.I))
ok_all = True
def rep(ok, msg):
    global ok_all
    ok_all &= ok; print(("PASS " if ok else "FAIL ") + msg)
for topic, voc in VOCAB.items():
    d = json.load(open(os.path.join(SC, topic + ".json"), encoding="utf8"))
    lines = d["lines"]; text = " ".join(clean(l["text"]) for l in lines)
    print(f"== {topic}")
    if topic == "alphabet":
        low = {}
        for slug, w in voc.items():
            L = slug[-1].upper()
            n_word = count(text, w); n_pair = count(text, f"{L}, {w}")
            low[slug] = (n_word, n_pair)
        bad = {k: v for k, v in low.items() if v[0] < 3 or v[1] < 3}
        rep(not bad, f"26 chu cai: tu mau >=3 lan va cap 'X, tu' >=3 lan (loi: {bad})")
    else:
        cnts = {slug: count(text, w) for slug, w in voc.items()}
        bad = {k: v for k, v in cnts.items() if v < 3}
        rep(not bad, f"tu vung >=3 lan: min={min(cnts.values())} {cnts if bad else ''} (loi: {bad})")
    lis = [l for l in lines if l.get("cue") == "listen"]
    turns = [l for l in lis if 4000 <= l["pauseAfterMs"] <= 6000]
    rep(len(turns) >= 3, f"dong listen co pause 4-6 s = {len(turns)} (>=3); tong listen = {len(lis)}")
    asks = [l for l in lines if l["id"].startswith("ask-")]
    rep(2 <= len(asks) <= 3 and all(l.get("cue") == "listen" and 4000 <= l["pauseAfterMs"] <= 6000 for l in asks), f"luot be noi/lam (ask) = {len(asks)} (2-3), moi luot listen 4-6 s")
    rep(all(l.get("cue") in (None, "listen", "goodbye") for l in lines), "cue chi gom listen/goodbye (khong tapChoices)")
    raw = open(os.path.join(SC, topic + ".json"), encoding="utf8").read()
    rep(not re.search(r"tapChoices|promptLineId", raw), "JSON khong con tapChoices/promptLineId")
    bad_w = re.findall(r"\b(?:tap|taps|tapped|touch|press|click|screen|find|found)\b", text, flags=re.I)
    rep(not bad_w, f"khong co tap/touch/press/click/screen/find trong loi co {bad_w}")
    rep(len(set(l["id"] for l in lines)) == len(lines), "id dong duy nhat")
    gb = [l for l in lines if l.get("cue") == "goodbye"]
    rep(len(gb) == 1 and gb[0] is lines[-1], "dung 1 cue goodbye o dong cuoi")
    viet = re.search(r"[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]", text, re.I)
    rep(not viet, "khong co tieng Viet (dau)")
    # cau ngan <=8 tu o cau day tu (thong ke mem)
    # phan: moi dong co part, tang dan, moi phan <=33 s
    rep(all("part" in l for l in lines) and [l["part"] for l in lines] == sorted(l["part"] for l in lines), "moi dong co 'part' tang dan")
    parts = json.load(open(os.path.join(OUT, topic, "parts.json"), encoding="utf8"))
    mx = max(p["durationS"] for p in parts)
    rep(mx <= 33.0, f"moi phan <=33 s (max {mx:.2f} s, {len(parts)} phan)")
    rep(lines[0]["id"] == "greet-1" and "Hello" in lines[0]["text"] and lines[0]["part"] == 1, "phan 1 bat dau bang loi chao")
    # moi phan ket thuc bang khoang lang >=1000 ms
    last_pause = [[l for l in lines if l["part"] == p["part"]][-1]["pauseAfterMs"] for p in parts]
    rep(all(x >= 1000 for x in last_pause), "moi phan cat o cho dang lang (>=1 s)")
    # khong phan nao cat giua cau: dong la don vi, cau ket thuc bang dau cau
    rep(all(re.search(r"[.!?]$", l["text"]) for l in lines), "moi dong ket thuc bang dau cau (khong cat giua cau)")
    # cue atMs hop le
    cj = json.load(open(os.path.join(OUT, topic, "cues.json"), encoding="utf8"))
    total = sum(p["durationS"] for p in parts) * 1000
    g = [c for c in cj if c["type"] == "goodbye"][0]
    rep(total - g["atMs"] <= 15000, f"goodbye cach cuoi video {(total-g['atMs'])/1000:.1f} s (<=15 s)")
    rep(all(c["type"] in ("listen", "goodbye") for c in cj), "cues.json chi con listen/goodbye")
    ls = [c for c in cj if c["type"] == "listen"]
    rep(len(ls) == len(lis) and all(isinstance(c["atMs"], int) for c in cj), f"cues.json: {len(ls)} listen + 1 goodbye, atMs la so nguyen")
    rep(all(ls[i + 1]["atMs"] >= ls[i]["atMs"] + ls[i]["durationMs"] - 5 for i in range(len(ls) - 1)) and ls[-1]["atMs"] + ls[-1]["durationMs"] <= g["atMs"] + 5, "cue khong chong nhau")
print("\nTONG:", "TAT CA PASS" if ok_all else "CO FAIL")
sys.exit(0 if ok_all else 1)
