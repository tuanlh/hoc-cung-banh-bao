# -*- coding: utf-8 -*-
"""Trich xuat moc propCues dong bo theo am thanh that cua 6 video teacher-call (*.mp4).

Doc am thanh PCM 16 kHz tu assets/video/teacher-call/<topic>.mp4 bang ffmpeg, phan doan vung noi/im lang
va doi chieu 1-1 voi tung dong trong tools/teacher-video/scripts/<topic>.json, sau do chia nho cac dong
nhieu tu (review, count, play, cap tu, nhom chu cai) theo cum am thanh con.

Dung:
  python tools/teacher-video/pipeline/extract_props.py [--topic <id>] [--verify]
"""
import argparse
import json
import os
import string
import struct
import subprocess
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
SCRIPTS_DIR = os.path.join(REPO, "tools", "teacher-video", "scripts")
VIDEO_DIR = os.path.join(REPO, "assets", "video", "teacher-call")
IMAGES_DIR = os.path.join(REPO, "assets", "images")
TOPICS = ["hello", "animals", "fruits-food", "things-toys", "numbers", "alphabet"]

ALPHABET_WORDS = [
    ("apple", "fruits-food/apple"),
    ("banana", "fruits-food/banana"),
    ("cat", "animals/cat"),
    ("dog", "animals/dog"),
    ("egg", "fruits-food/egg"),
    ("fish", "animals/fish"),
    ("grapes", "fruits-food/grapes"),
    ("horse", "animals/horse"),
    ("ice-cream", "alphabet/ice-cream"),
    ("juice", "alphabet/juice"),
    ("kite", "alphabet/kite"),
    ("lion", "alphabet/lion"),
    ("milk", "fruits-food/milk"),
    ("nest", "alphabet/nest"),
    ("orange", "fruits-food/orange"),
    ("pig", "animals/pig"),
    ("queen", "alphabet/queen"),
    ("rabbit", "alphabet/rabbit"),
    ("sun", "alphabet/sun"),
    ("teddy-bear", "things-toys/teddy-bear"),
    ("umbrella", "alphabet/umbrella"),
    ("violin", "alphabet/violin"),
    ("watermelon", "alphabet/watermelon"),
    ("xylophone", "alphabet/xylophone"),
    ("yo-yo", "alphabet/yo-yo"),
    ("zebra", "alphabet/zebra"),
]

HELLO_ITEMS = [
    ("hello", "Hello!", "hello/hello"),
    ("goodbye", "Goodbye!", "hello/goodbye"),
    ("good-morning", "Good morning!", "hello/good-morning"),
    ("good-night", "Good night!", "hello/good-night"),
    ("thank-you", "Thank you!", "hello/thank-you"),
    ("youre-welcome", "You're welcome!", "hello/youre-welcome"),
    ("please", "Please!", "hello/please"),
    ("sorry", "Sorry!", "hello/sorry"),
    ("yes", "Yes!", "hello/yes"),
    ("no", "No!", "hello/no"),
]
HELLO_BY_KEY = {k: (lbl, img, "phrase") for k, lbl, img in HELLO_ITEMS}

ANIMAL_WORDS = ["dog", "cat", "fish", "bird", "cow", "duck", "pig", "horse"]
FOOD_WORDS = ["apple", "banana", "orange", "grapes", "bread", "milk", "egg"]
TOY_ITEMS = [
    ("ball", "ball", "things-toys/ball"),
    ("car", "car", "things-toys/car"),
    ("doll", "doll", "things-toys/doll"),
    ("teddy-bear", "teddy bear", "things-toys/teddy-bear"),
    ("book", "book", "things-toys/book"),
]
TOY_BY_KEY = {k: (lbl, img, "word") for k, lbl, img in TOY_ITEMS}


def probe_duration_ms(mp4_path: str) -> int:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", mp4_path],
        text=True,
        timeout=30,
    )
    return round(float(json.loads(out)["format"]["duration"]) * 1000)


def extract_energies(mp4_path: str, frame_ms: int = 10) -> list[float]:
    cmd = ["ffmpeg", "-v", "error", "-i", mp4_path, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"]
    raw = subprocess.check_output(cmd, timeout=60)
    samples = struct.unpack(f"<{len(raw) // 2}h", raw)
    step = int(16000 * frame_ms / 1000)
    energies = []
    for i in range(0, len(samples), step):
        chunk = samples[i : i + step]
        if not chunk:
            break
        rms = (sum(x * x for x in chunk) / len(chunk)) ** 0.5 / 32768.0
        energies.append(rms)
    return energies


def segment_speech(
    energies: list[float],
    frame_ms: int = 10,
    silence_thresh: float = 0.012,
    min_silence_ms: int = 750,
    min_speech_ms: int = 60,
) -> list[tuple[int, int]]:
    is_speech = [e > silence_thresh for e in energies]
    min_sil = max(1, min_silence_ms // frame_ms)
    i = 0
    while i < len(is_speech):
        if not is_speech[i]:
            j = i
            while j < len(is_speech) and not is_speech[j]:
                j += 1
            if i > 0 and j < len(is_speech) and (j - i) < min_sil:
                for k in range(i, j):
                    is_speech[k] = True
            i = j
        else:
            i += 1
    out = []
    i = 0
    while i < len(is_speech):
        if is_speech[i]:
            j = i
            while j < len(is_speech) and is_speech[j]:
                j += 1
            if (j - i) * frame_ms >= min_speech_ms:
                out.append((i * frame_ms, j * frame_ms))
            i = j
        else:
            i += 1
    return out


def align_lines(topic: str, lines: list[dict], energies: list[float]) -> list[tuple[int, int]]:
    for min_sil in (750, 800, 700, 850):
        segs = segment_speech(energies, min_silence_ms=min_sil)
        if len(segs) == len(lines):
            return segs
    raise RuntimeError(f"{topic}: khong khop so dong kich ban ({len(lines)}) voi phan doan am thanh")


def split_span_weighted(start_ms: int, end_ms: int, items: list[tuple[str, str, str, str]], gap_ms: int = 40) -> list[dict]:
    """Chia khoang [start_ms, end_ms] theo ty le do dai nhan cho cac muc lien tiep."""
    n = len(items)
    total = max(n * 450, end_ms - start_ms)
    weights = [max(4, len(lbl)) for _, lbl, _, _ in items]
    wsum = sum(weights)
    cues = []
    cur = start_ms
    for idx, (cid, lbl, img, kind) in enumerate(items):
        if idx == n - 1:
            e = start_ms + total
        else:
            share = round(total * weights[idx] / wsum)
            e = cur + max(420, share)
        cues.append({
            "id": cid,
            "startMs": cur,
            "endMs": max(cur + 400, e - (gap_ms if idx < n - 1 else 0)),
            "image": img,
            "label": lbl,
            "kind": kind,
        })
        cur = e
    return cues


def subs_in(sub_segs: list[tuple[int, int]], start_ms: int, end_ms: int) -> list[tuple[int, int]]:
    return [(s, e) for s, e in sub_segs if s >= start_ms - 10 and e <= end_ms + 10]


def make_single(cid: str, label: str, image: str, kind: str, start_ms: int, speech_end: int, next_start: int, listen: bool) -> dict:
    end_ms = max(start_ms + 800, next_start - 150)
    cue = {
        "id": cid,
        "startMs": start_ms,
        "endMs": end_ms,
        "image": image,
        "label": label,
        "kind": kind,
    }
    if listen and speech_end < end_ms:
        cue["listenStartMs"] = max(start_ms, speech_end)
    return cue


def extract_topic_props(topic: str, mp4_path: str | None = None, verify_goodbye_ms: int | None = None) -> tuple[list[dict], list[dict], int]:
    mp4 = mp4_path or os.path.join(VIDEO_DIR, f"{topic}.mp4")
    sc = json.load(open(os.path.join(SCRIPTS_DIR, f"{topic}.json"), encoding="utf8"))
    lines = sc["lines"]
    duration_ms = probe_duration_ms(mp4)
    energies = extract_energies(mp4)
    line_segs = align_lines(topic, lines, energies)
    sub_segs = segment_speech(energies, min_silence_ms=140)

    if verify_goodbye_ms is not None:
        gb_speech_start = line_segs[-1][0]
        if abs(gb_speech_start - verify_goodbye_ms) > 300:
            raise RuntimeError(
                f"{topic}: lech moc goodbye ({gb_speech_start} ms vs manifest {verify_goodbye_ms} ms)"
            )

    cues: list[dict] = []
    for i, (ln, (ls, le)) in enumerate(zip(lines, line_segs)):
        lid = ln["id"]
        next_start = line_segs[i + 1][0] if i + 1 < len(lines) else duration_ms
        is_listen = ln.get("cue") == "listen"
        subs = subs_in(sub_segs, ls, le)

        if topic == "hello":
            single_map = {
                "teach-1": "hello", "teach-2": "goodbye", "ask-1": "hello",
                "teach-4": "good-morning", "teach-5": "good-night",
                "teach-7": "thank-you", "teach-8": "youre-welcome", "ask-2": "thank-you",
                "teach-10": "please", "teach-11": "sorry",
                "teach-13": "yes", "teach-14": "no", "ask-3": "good-night",
            }
            pair_map = {
                "teach-3": ["hello", "goodbye"],
                "teach-6": ["good-morning", "good-night"],
                "teach-9": ["thank-you", "youre-welcome", "thank-you", "youre-welcome"],
                "teach-12": ["please", "sorry", "please", "sorry"],
                "teach-15": ["yes", "no"],
            }
            if lid in single_map:
                k = single_map[lid]
                lbl, img, kind = HELLO_BY_KEY[k]
                cues.append(make_single(f"{lid}-{k}", lbl, img, kind, ls, le, next_start, is_listen))
            elif lid in pair_map:
                keys = pair_map[lid]
                body = subs[1:] if len(subs) > 1 else subs
                if len(body) == len(keys):
                    for idx, (k, (ss, se)) in enumerate(zip(keys, body)):
                        lbl, img, kind = HELLO_BY_KEY[k]
                        end = (body[idx + 1][0] - 40) if idx + 1 < len(body) else min(next_start - 150, se + 600)
                        cues.append({"id": f"{lid}-{idx+1}-{k}", "startMs": ss, "endMs": max(ss + 400, end), "image": img, "label": lbl, "kind": kind})
                else:
                    span_start = body[0][0]
                    span_end = min(next_start - 150, le + 500)
                    items = [(f"{lid}-{idx+1}-{k}", *HELLO_BY_KEY[k]) for idx, k in enumerate(keys)]
                    cues.extend(split_span_weighted(span_start, span_end, items))
            elif lid == "review-1":
                # subs[0] = "Let's say them all!", subs[1..10] = 10 phrases
                keys = [k for k, _, _ in HELLO_ITEMS]
                if len(subs) == len(keys) + 1:
                    for idx, (k, (ss, se)) in enumerate(zip(keys, subs[1:])):
                        lbl, img, kind = HELLO_BY_KEY[k]
                        end = (subs[idx + 2][0] - 40) if idx + 2 < len(subs) else min(next_start - 150, se + 600)
                        cues.append({"id": f"{lid}-{k}", "startMs": ss, "endMs": max(ss + 400, end), "image": img, "label": lbl, "kind": kind})
                else:
                    items = [(f"{lid}-{k}", *HELLO_BY_KEY[k]) for k in keys]
                    cues.extend(split_span_weighted(subs[1][0] if len(subs) > 1 else ls, min(next_start - 150, le + 500), items))

        elif topic == "animals":
            teach_animal = {
                "teach-1": "dog", "teach-2": "dog",
                "teach-3": "cat", "teach-4": "cat",
                "teach-5": "fish", "teach-6": "fish",
                "teach-7": "bird", "teach-8": "bird",
                "ask-1": "cat",
                "teach-9": "cow", "teach-10": "cow",
                "teach-11": "duck", "teach-12": "duck",
                "teach-13": "pig", "teach-14": "pig",
                "teach-15": "horse", "teach-16": "horse",
                "ask-2": "bird",
            }
            if lid in teach_animal:
                w = teach_animal[lid]
                cues.append(make_single(f"{lid}-{w}", w, f"animals/{w}", "word", ls, le, next_start, is_listen))
            elif lid == "ask-3":
                cues.append(make_single(f"{lid}-animals", "animals", "icons/animals", "word", ls, le, next_start, is_listen))
            elif lid == "review-1":
                # subs[0]="Let's say them all!", subs[1..8]=8 animals, subs[9]="So many animals!"
                if len(subs) == len(ANIMAL_WORDS) + 2:
                    for idx, w in enumerate(ANIMAL_WORDS):
                        ss, _ = subs[idx + 1]
                        end = subs[idx + 2][0] - 40
                        cues.append({"id": f"{lid}-{w}", "startMs": ss, "endMs": max(ss + 400, end), "image": f"animals/{w}", "label": w, "kind": "word"})
                else:
                    items = [(f"{lid}-{w}", w, f"animals/{w}", "word") for w in ANIMAL_WORDS]
                    cues.extend(split_span_weighted(subs[1][0], subs[-1][0] - 40, items))

        elif topic == "fruits-food":
            teach_food = {
                "teach-1": "apple", "teach-2": "apple",
                "teach-3": "banana", "teach-4": "banana",
                "teach-5": "orange", "teach-6": "orange",
                "teach-7": "grapes", "teach-8": "grapes",
                "ask-1": "apple",
                "teach-9": "bread", "teach-10": "bread",
                "teach-11": "milk", "teach-12": "milk",
                "teach-13": "egg", "teach-14": "egg",
                "ask-2": "milk",
                "ask-3": "grapes",
            }
            if lid in teach_food:
                w = teach_food[lid]
                cues.append(make_single(f"{lid}-{w}", w, f"fruits-food/{w}", "word", ls, le, next_start, is_listen))
            elif lid == "review-1":
                # subs[0]="Let's say them all!", subs[1..7]=7 foods, subs[8]="Yum, yum, yum!"
                if len(subs) == len(FOOD_WORDS) + 2:
                    for idx, w in enumerate(FOOD_WORDS):
                        ss, _ = subs[idx + 1]
                        end = subs[idx + 2][0] - 40
                        cues.append({"id": f"{lid}-{w}", "startMs": ss, "endMs": max(ss + 400, end), "image": f"fruits-food/{w}", "label": w, "kind": "word"})
                else:
                    items = [(f"{lid}-{w}", w, f"fruits-food/{w}", "word") for w in FOOD_WORDS]
                    cues.extend(split_span_weighted(subs[1][0], subs[-1][0] - 40, items))

        elif topic == "things-toys":
            teach_toy = {
                "teach-1": "ball", "teach-2": "ball",
                "teach-3": "car", "teach-4": "car",
                "teach-5": "doll", "teach-6": "doll",
                "ask-1": "ball",
                "teach-7": "teddy-bear", "teach-8": "teddy-bear",
                "teach-9": "book", "teach-10": "book",
                "ask-2": "teddy-bear",
            }
            if lid in teach_toy:
                k = teach_toy[lid]
                lbl, img, kind = TOY_BY_KEY[k]
                cues.append(make_single(f"{lid}-{k}", lbl, img, kind, ls, le, next_start, is_listen))
            elif lid == "ask-3":
                cues.append(make_single(f"{lid}-toys", "toys", "icons/things-toys", "word", ls, le, next_start, is_listen))
            elif lid == "play-1":
                # subs[0]="Now, let's play!", [1]="Roll the ball!", [2..3]="Vroom, vroom, car!", [4]="Hug the doll!", [5..6]="Hug the teddy bear!", [7]="Read the book!"
                if len(subs) == 8:
                    spans = [
                        ("ball", subs[1][0], subs[2][0] - 40, False),
                        ("car", subs[2][0], subs[4][0] - 40, False),
                        ("doll", subs[4][0], subs[5][0] - 40, False),
                        ("teddy-bear", subs[5][0], subs[7][0] - 40, False),
                        ("book", subs[7][0], next_start - 150, True),
                    ]
                    for k, ss, ee, has_l in spans:
                        lbl, img, kind = TOY_BY_KEY[k]
                        c = {"id": f"{lid}-{k}", "startMs": ss, "endMs": max(ss + 400, ee), "image": img, "label": lbl, "kind": kind}
                        if has_l and le < c["endMs"]:
                            c["listenStartMs"] = max(ss, le)
                        cues.append(c)
                else:
                    items = [(f"{lid}-{k}", *TOY_BY_KEY[k]) for k, _, _ in TOY_ITEMS]
                    cues.extend(split_span_weighted(subs[1][0] if len(subs) > 1 else ls, le, items))
            elif lid == "review-1":
                # "Ball, car, doll, teddy bear, book! What fun toys!" -> last sub is "What fun toys!"
                end_list = subs[-1][0] - 40 if len(subs) > 1 else le
                items = [(f"{lid}-{k}", *TOY_BY_KEY[k]) for k, _, _ in TOY_ITEMS]
                cues.extend(split_span_weighted(ls, end_list, items))

        elif topic == "numbers":
            if lid.startswith("teach-"):
                n = int(lid.split("-")[1])
                cues.append(make_single(f"{lid}-n{n}", str(n), f"numbers/{n}", "number", ls, le, next_start, is_listen))
            elif lid == "ask-1":
                cues.append(make_single(f"{lid}-n3", "3", "numbers/3", "number", ls, le, next_start, is_listen))
            elif lid == "ask-2":
                cues.append(make_single(f"{lid}-n5", "5", "numbers/5", "number", ls, le, next_start, is_listen))
            elif lid == "ask-3":
                cues.append(make_single(f"{lid}-n10", "10", "numbers/10", "number", ls, le, next_start, is_listen))
            elif lid == "count-1":
                # subs[0]="Let's count together!", subs[1..5]=1..5, subs[6]="Count with me!" + listen
                for n in range(1, 6):
                    ss = subs[n][0]
                    ee = subs[n + 1][0] - 40
                    cues.append({"id": f"{lid}-n{n}", "startMs": ss, "endMs": max(ss + 350, ee), "image": f"numbers/{n}", "label": str(n), "kind": "number"})
                cues.append(make_single(f"{lid}-badge", "1 - 5", "icons/numbers", "phrase", subs[6][0], le, next_start, is_listen))
            elif lid == "count-2":
                # subs[0]="Let's count together!", subs[1]="Six, seven,", subs[2]="eight,", subs[3]="nine,", subs[4]="ten!", subs[5]="Count with me!" + listen
                if len(subs) == 6:
                    s67, e67 = subs[1]
                    mid67 = (s67 + subs[2][0]) // 2
                    n_spans = [
                        (6, s67, mid67 - 30),
                        (7, mid67, subs[2][0] - 40),
                        (8, subs[2][0], subs[3][0] - 40),
                        (9, subs[3][0], subs[4][0] - 40),
                        (10, subs[4][0], subs[5][0] - 40),
                    ]
                    for n, ss, ee in n_spans:
                        cues.append({"id": f"{lid}-n{n}", "startMs": ss, "endMs": max(ss + 350, ee), "image": f"numbers/{n}", "label": str(n), "kind": "number"})
                    cues.append(make_single(f"{lid}-badge", "6 - 10", "icons/numbers", "phrase", subs[5][0], le, next_start, is_listen))
                else:
                    items = [(f"{lid}-n{n}", str(n), f"numbers/{n}", "number") for n in range(6, 11)]
                    cues.extend(split_span_weighted(subs[1][0], subs[-1][0] - 40, items))
                    cues.append(make_single(f"{lid}-badge", "6 - 10", "icons/numbers", "phrase", subs[-1][0], le, next_start, is_listen))
            elif lid == "count-3":
                # subs[0]="Now, let's count all the way!", subs[1..10]=1..10
                if len(subs) == 11:
                    for n in range(1, 11):
                        ss, se = subs[n]
                        ee = (subs[n + 1][0] - 40) if n < 10 else min(next_start - 150, se + 500)
                        cues.append({"id": f"{lid}-n{n}", "startMs": ss, "endMs": max(ss + 350, ee), "image": f"numbers/{n}", "label": str(n), "kind": "number"})
                    badge_start = min(next_start - 800, le + 550)
                    cues.append({"id": f"{lid}-badge", "startMs": badge_start, "endMs": next_start - 150, "listenStartMs": badge_start, "image": "icons/numbers", "label": "1 - 10", "kind": "phrase"})
                else:
                    items = [(f"{lid}-n{n}", str(n), f"numbers/{n}", "number") for n in range(1, 11)]
                    cues.extend(split_span_weighted(subs[1][0], le + 400, items))
            elif lid == "review-1":
                cues.append(make_single(f"{lid}-badge", "1 - 10", "icons/numbers", "phrase", ls, le, next_start, False))

        elif topic == "alphabet":
            if lid.startswith("teach-"):
                tnum = int(lid.split("-")[1])
                grp_idx = (tnum - 1) // 2
                is_repeat = (tnum % 2 == 0)
                start_letter = grp_idx * 3
                indices = list(range(start_letter, min(start_letter + 3, 26)))
                span_start = subs[1][0] if (is_repeat and len(subs) > 1) else ls
                items = [
                    (f"{lid}-{string.ascii_lowercase[idx]}", f"{string.ascii_uppercase[idx]} {string.ascii_lowercase[idx]}", ALPHABET_WORDS[idx][1], "letter")
                    for idx in indices
                ]
                grp_cues = split_span_weighted(span_start, le + (0 if is_repeat else 400), items)
                if is_repeat and is_listen and grp_cues:
                    grp_cues[-1]["endMs"] = max(grp_cues[-1]["startMs"] + 800, next_start - 150)
                    grp_cues[-1]["listenStartMs"] = max(grp_cues[-1]["startMs"], le)
                cues.extend(grp_cues)
            elif lid == "ask-1":
                cues.append(make_single(f"{lid}-a", "A a", ALPHABET_WORDS[0][1], "letter", ls, le, next_start, is_listen))
            elif lid == "ask-2":
                cues.append(make_single(f"{lid}-m", "M m", ALPHABET_WORDS[12][1], "letter", ls, le, next_start, is_listen))
            elif lid == "ask-3":
                cues.append(make_single(f"{lid}-z", "Z z", ALPHABET_WORDS[25][1], "letter", ls, le, next_start, is_listen))
            elif lid.startswith("review-"):
                ranges = {
                    "review-1": range(0, 7),
                    "review-2": range(7, 14),
                    "review-3": range(14, 20),
                    "review-4": range(20, 26),
                }[lid]
                span_start = subs[1][0] if (lid == "review-1" and len(subs) > 1) else ls
                items = [
                    (f"{lid}-{string.ascii_lowercase[idx]}", f"{string.ascii_uppercase[idx]} {string.ascii_lowercase[idx]}", ALPHABET_WORDS[idx][1], "letter")
                    for idx in ranges
                ]
                cues.extend(split_span_weighted(span_start, min(next_start - 150, le + 500), items))

    stub_mp4 = os.path.join(VIDEO_DIR, "stub", f"{topic}.mp4")
    stub_dur = probe_duration_ms(stub_mp4) if os.path.exists(stub_mp4) else 10000
    stub_props = build_stub_props(topic, stub_dur)
    validate_cues(topic, cues, duration_ms)
    validate_cues(f"{topic} (stub)", stub_props, stub_dur)
    return cues, stub_props, duration_ms


def build_stub_props(topic: str, stub_dur: int) -> list[dict]:
    """Sinh 3 moc prop ngan trong cua so stub ~10s de QA/dev kiem tra CallPropStage."""
    samples = {
        "hello": [
            ("stub-hello", "Hello!", "hello/hello", "phrase"),
            ("stub-good-morning", "Good morning!", "hello/good-morning", "phrase"),
            ("stub-goodbye", "Goodbye!", "hello/goodbye", "phrase"),
        ],
        "animals": [
            ("stub-dog", "dog", "animals/dog", "word"),
            ("stub-cat", "cat", "animals/cat", "word"),
            ("stub-bird", "bird", "animals/bird", "word"),
        ],
        "fruits-food": [
            ("stub-apple", "apple", "fruits-food/apple", "word"),
            ("stub-banana", "banana", "fruits-food/banana", "word"),
            ("stub-grapes", "grapes", "fruits-food/grapes", "word"),
        ],
        "things-toys": [
            ("stub-ball", "ball", "things-toys/ball", "word"),
            ("stub-car", "car", "things-toys/car", "word"),
            ("stub-teddy-bear", "teddy bear", "things-toys/teddy-bear", "word"),
        ],
        "numbers": [
            ("stub-1", "1", "numbers/1", "number"),
            ("stub-2", "2", "numbers/2", "number"),
            ("stub-3", "3", "numbers/3", "number"),
        ],
        "alphabet": [
            ("stub-a", "A a", "fruits-food/apple", "letter"),
            ("stub-b", "B b", "fruits-food/banana", "letter"),
            ("stub-c", "C c", "animals/cat", "letter"),
        ],
    }[topic]
    windows = [
        (800, 3600, 2200),
        (3900, 6700, None),
        (7000, min(stub_dur - 400, 9500), None),
    ]
    out = []
    for (cid, lbl, img, kind), (s, e, listen_at) in zip(samples, windows):
        if s >= e:
            continue
        item = {"id": cid, "startMs": s, "endMs": e, "image": img, "label": lbl, "kind": kind}
        if listen_at is not None and s <= listen_at < e:
            item["listenStartMs"] = listen_at
        out.append(item)
    return out


def validate_cues(who: str, cues: list[dict], duration_ms: int) -> None:
    if not cues:
        raise RuntimeError(f"{who}: propCues rong")
    prev_end = 0
    for c in cues:
        s, e = c["startMs"], c["endMs"]
        if not (0 <= s < e <= duration_ms):
            raise RuntimeError(f"{who} {c['id']}: moc [{s}, {e}] ngoai [0, {duration_ms}]")
        if s < prev_end:
            raise RuntimeError(f"{who} {c['id']}: chong moc {s} < {prev_end}")
        if "listenStartMs" in c and not (s <= c["listenStartMs"] < e):
            raise RuntimeError(f"{who} {c['id']}: listenStartMs {c['listenStartMs']} ngoai [{s}, {e})")
        img_file = os.path.join(IMAGES_DIR, c["image"] + ".webp")
        if not os.path.exists(img_file):
            raise RuntimeError(f"{who} {c['id']}: thieu anh {img_file}")
        prev_end = e


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--topic", choices=TOPICS, help="Chi trich 1 chu de")
    ap.add_argument("--verify", action="store_true", help="Kiem doi chieu voi manifest.json")
    a = ap.parse_args()
    manifest = json.load(open(os.path.join(REPO, "content", "teacher-call", "manifest.json"), encoding="utf8"))["calls"] if a.verify else {}
    for t in ([a.topic] if a.topic else TOPICS):
        gb = manifest[t]["goodbyeAtMs"] if t in manifest else None
        cues, stub_cues, dur = extract_topic_props(t, verify_goodbye_ms=gb)
        print(f"{t}: {len(cues)} propCues (dur={dur}ms), {len(stub_cues)} stubPropCues; first={cues[0]['id']}@{cues[0]['startMs']}ms, last={cues[-1]['id']}@{cues[-1]['endMs']}ms")


if __name__ == "__main__":
    main()
