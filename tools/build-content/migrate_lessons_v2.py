"""Migrate content/lessons/** (dạng cũ 1 game) sang V2 games[3] + 6 bài review (T115–T122).
Chạy 1 lần từ gốc repo: python tools/build-content/migrate_lessons_v2.py
Giữ id bài, thumbnail, intro/outro cũ, reward cũ; ghi lại content/topics.json + content/stickers.json (6 cúp)."""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
LESSONS = ROOT / "content" / "lessons"


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


def dump(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def old(topic_dir, lid):
    return load(LESSONS / topic_dir / f"{lid}.json")


def step(game_type, params=None, item_ids=None):
    s = {"gameType": game_type, "params": params or {}}
    if item_ids:
        s["itemIds"] = item_ids
    return s


FIND = {"choices": 3, "rounds": 3}
FIND2 = {"choices": 2, "rounds": 2}
POP = {"balloons": 3, "maxOnScreen": 3, "rounds": 3, "speed": "slow"}
POP2 = {"balloons": 3, "maxOnScreen": 3, "rounds": 2, "speed": "slow"}


def lesson(topic_dir, lid, order, item_ids, games, minutes=None, thumbnail="keep"):
    o = old(topic_dir, lid)
    out = {
        "id": lid,
        "topicId": o["topicId"],
        "order": order,
        "kind": "lesson",
        "itemIds": item_ids,
    }
    thumb = o.get("thumbnail") if thumbnail == "keep" else thumbnail
    if thumb and thumb in item_ids:
        out["thumbnail"] = thumb
    if o.get("cover"):
        out["cover"] = o["cover"]
    out["games"] = games
    out["script"] = {"intro": o["script"]["intro"], "outro": o["script"]["outro"]}
    out["reward"] = o["reward"]
    out["estimatedMinutes"] = minutes or o["estimatedMinutes"]
    dump(LESSONS / topic_dir / f"{lid}.json", out)
    return out


def review(topic_dir, topic, order, item_ids, games):
    lid = f"{topic}-review"
    dump(LESSONS / topic_dir / f"{lid}.json", {
        "id": lid, "topicId": topic, "order": order, "kind": "review", "itemIds": item_ids,
        "games": games,
        "script": {"intro": "vi/review-intro", "outro": "vi/review-outro"},
        "reward": f"trophy-{topic}", "estimatedMinutes": 4,
    })


TTH3 = {"layout": "scene", "perScene": 3}
TTH4 = {"layout": "scene", "perScene": 4}
MEM1 = {"pairs": 2, "rounds": 1}
MEM2 = {"pairs": 2, "rounds": 2}

# ---- hello: G1 talk-scene (giữ params cũ) ----
def talk(lid):
    return step("talk-scene", old("hello", lid)["params"])

H = ["hello-talk", "hello-morning", "hello-thanks", "hello-please", "hello-yesno"]
hello_items = {lid: old("hello", lid)["items"] for lid in H}
lesson("hello", "hello-talk", 1, hello_items["hello-talk"], [talk("hello-talk"), step("find-it", FIND2), step("memory-match", MEM1)])
lesson("hello", "hello-morning", 2, hello_items["hello-morning"], [talk("hello-morning"), step("find-it", FIND2), step("jigsaw", {"pieces": 2, "rounds": 2})])
lesson("hello", "hello-thanks", 3, hello_items["hello-thanks"], [talk("hello-thanks"), step("feed-mascot", {"choices": 2, "rounds": 2, "mode": "give"}), step("memory-match", MEM1)])
lesson("hello", "hello-please", 4, hello_items["hello-please"], [talk("hello-please"), step("find-it", FIND2), step("jigsaw", {"pieces": 2, "rounds": 2})])
lesson("hello", "hello-yesno", 5, hello_items["hello-yesno"], [talk("hello-yesno"), step("pop-balloons", POP2), step("memory-match", MEM1)])
review("hello", "hello", 6,
       ["phrase-hello", "phrase-goodbye", "phrase-thank-you", "phrase-please", "phrase-yes", "phrase-no"],
       [step("find-it", FIND), step("memory-match", MEM2),
        step("feed-mascot", {"choices": 3, "rounds": 3, "mode": "give"}, ["phrase-hello", "phrase-thank-you", "phrase-yes"])])

# ---- animals ----
lesson("animals", "animals-pets", 1, ["dog", "cat", "fish"], [step("tap-to-hear", TTH3), step("find-it", FIND), step("memory-match", MEM2)])
lesson("animals", "animals-farm", 2, ["cow", "duck", "pig", "horse"], [step("tap-to-hear", TTH4), step("shadow-match", {"choices": 3, "rounds": 3}), step("jigsaw", {"pieces": 2, "rounds": 2})])
lesson("animals", "animals-balloons", 3, ["dog", "cat", "fish", "bird"], [step("tap-to-hear", TTH4), step("pop-balloons", POP), step("drag-match", {"target": "home", "snapRadiusDp": 100})])
lesson("animals", "animals-match", 4, ["dog", "cat", "fish"], [step("tap-to-hear", TTH3), step("feed-mascot", {"choices": 3, "rounds": 3, "mode": "give"}), step("memory-match", MEM2)])
review("animals", "animals", 5, ["dog", "cat", "bird", "cow", "duck", "pig"],
       [step("find-it", FIND), step("memory-match", MEM2), step("drag-match", {"target": "home", "snapRadiusDp": 100}, ["dog", "cow", "duck", "pig"])])

# ---- fruits-food ----
lesson("fruits-food", "fruits-1", 1, ["apple", "banana", "orange"], [step("tap-to-hear", TTH3), step("feed-mascot", {"choices": 3, "rounds": 3, "mode": "eat"}), step("drag-match", {"target": "basket", "snapRadiusDp": 100})])
lesson("fruits-food", "fruits-find", 2, ["apple", "banana", "orange", "grapes"], [step("tap-to-hear", TTH4), step("find-it", FIND), step("jigsaw", {"pieces": 2, "rounds": 2})])
lesson("fruits-food", "food-1", 3, ["bread", "milk", "egg"], [step("tap-to-hear", TTH3), step("shadow-match", {"choices": 3, "rounds": 3}), step("memory-match", MEM2)])
review("fruits-food", "fruits-food", 4, ["apple", "banana", "orange", "grapes", "bread", "milk"],
       [step("find-it", FIND), step("memory-match", MEM2), step("drag-match", {"target": "basket", "snapRadiusDp": 100}, ["apple", "banana", "bread", "milk"])])

# ---- things-toys ----
lesson("things-toys", "toys-1", 1, ["ball", "car", "doll", "teddy-bear"], [step("tap-to-hear", TTH4), step("find-it", FIND), step("drag-match", {"target": "basket", "snapRadiusDp": 100})])
lesson("things-toys", "toys-find", 2, ["ball", "car", "doll", "teddy-bear", "book"], [step("tap-to-hear", {"layout": "scene", "perScene": 3}), step("shadow-match", {"choices": 3, "rounds": 3}), step("memory-match", MEM2)])
lesson("things-toys", "toys-match", 3, ["ball", "car", "doll"], [step("tap-to-hear", TTH3), step("feed-mascot", {"choices": 3, "rounds": 3, "mode": "give"}), step("jigsaw", {"pieces": 2, "rounds": 2})])
review("things-toys", "things-toys", 4, ["ball", "car", "doll", "teddy-bear", "book"],
       [step("find-it", FIND), step("memory-match", MEM2), step("drag-match", {"target": "basket", "snapRadiusDp": 100}, ["ball", "car", "doll", "book"])])

# ---- numbers (sắp lại thứ tự theo ma trận spec) ----
N = lambda *ns: [f"number-{n}" for n in ns]
cnt = lambda to: {"object": "apple", "from": 1, "to": to}
lesson("numbers", "numbers-count", 1, N(1, 2, 3), [step("tap-to-hear", {"layout": "grid", "perScene": 3}), step("pop-balloons", POP), step("count", cnt(3))])
lesson("numbers", "numbers-hear", 2, N(4, 5, 6, 7, 8), [step("tap-to-hear", {"layout": "grid", "perScene": 3}), step("find-it", {"choices": 2, "rounds": 3}), step("trace-letter", {"rounds": 3, "fallbackAfterWrong": 2}, N(4, 5, 6))])
lesson("numbers", "numbers-count-2", 3, N(1, 2, 3, 4, 5, 6), [step("tap-to-hear", {"layout": "grid", "perScene": 3}), step("pop-balloons", POP), step("count", cnt(6))])
lesson("numbers", "numbers-find", 4, N(6, 7, 8, 9, 10), [step("tap-to-hear", {"layout": "grid", "perScene": 3}), step("find-it", {"choices": 2, "rounds": 3}), step("trace-letter", {"rounds": 3, "fallbackAfterWrong": 2}, N(7, 8, 9))], thumbnail="number-6")
lesson("numbers", "numbers-count-3", 5, N(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), [step("tap-to-hear", {"layout": "grid", "perScene": 4}, N(7, 8, 9, 10)), step("pop-balloons", POP, N(7, 8, 9, 10)), step("count", cnt(10))], thumbnail="number-3")
review("numbers", "numbers", 6, N(1, 2, 3, 4, 5, 6), [step("find-it", {"choices": 2, "rounds": 3}), step("memory-match", MEM2), step("count", cnt(6))])

# ---- alphabet ----
LETTERS = [("a", "b", "c"), ("d", "e", "f"), ("g", "h", "i"), ("j", "k", "l"), ("m", "n", "o"), ("p", "q", "r"), ("s", "t", "u"), ("v", "w", "x"), ("y", "z", "x")]
for i, ls in enumerate(LETTERS, start=1):
    ids = [f"letter-{c}" for c in ls]
    if i % 2 == 1:
        g = [step("tap-to-hear", TTH3), step("pop-balloons", POP), step("trace-letter", {"rounds": 3, "fallbackAfterWrong": 2})]
    else:
        g = [step("tap-to-hear", TTH3), step("find-it", {"choices": 2, "rounds": 3}), step("memory-match", MEM2)]
    # bài 9 có chữ x lặp: itemIds phải khác nhau
    lesson("alphabet", f"alphabet-{i}", i, list(dict.fromkeys(ids)), g)
review("alphabet", "alphabet", 10, [f"letter-{c}" for c in "adimsz"],
       [step("find-it", {"choices": 2, "rounds": 3}), step("memory-match", MEM2), step("pop-balloons", POP)])

# ---- topics.json: lessons[] kết thúc bằng <topic>-review ----
topics = load(ROOT / "content" / "topics.json")
for t in topics:
    files = sorted((LESSONS / t["id"]).glob("*.json"))
    meta = [load(f) for f in files]
    t["lessons"] = [m["id"] for m in sorted(meta, key=lambda m: m["order"])]
dump(ROOT / "content" / "topics.json", topics)

# ---- stickers: 6 cúp ----
stickers = load(ROOT / "content" / "stickers.json")
have = {s["id"] for s in stickers}
for topic, item in [("alphabet", "letter-a"), ("numbers", "number-1"), ("animals", "dog"), ("things-toys", "ball"), ("fruits-food", "apple"), ("hello", "phrase-hello")]:
    sid = f"trophy-{topic}"
    if sid not in have:
        stickers.append({"id": sid, "image": "ui/trophy", "itemId": item, "lessonId": f"{topic}-review"})
dump(ROOT / "content" / "stickers.json", stickers)
print("xong")
