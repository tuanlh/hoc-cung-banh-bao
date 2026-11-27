# -*- coding: utf-8 -*-
"""Do thoi luong: TTS (CPU) tung dong -> chia phan <=33 s -> ghi part vao JSON, part_N.wav, cues.json, parts.json.
Dung dung logic cua tts_kokoro.py (cung KPipeline/voice/speed; moi dong sinh rieng + khoang lang) nhung nap model 1 lan.
Dung: python build.py [topic ...] [--nowrite]"""
import os, sys, json, math, hashlib, subprocess
os.environ["CUDA_VISIBLE_DEVICES"] = ""
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
TV_ROOT = os.path.abspath(os.path.join(HERE, ".."))  # tools/teacher-video
SC = os.path.join(TV_ROOT, "scripts")
OUT = os.environ.get("TV_OUT_TOPICS", os.path.join(TV_ROOT, "out", "topics"))  # sinh ra, bi .gitignore
CACHE = os.path.join(HERE, "_cache"); os.makedirs(CACHE, exist_ok=True)
SR = 24000
LIMIT_S = 32.5      # tran cung cua tool: 33 s
TOPICS = ["hello", "animals", "fruits-food", "things-toys", "numbers", "alphabet"]
_pipe = None
def speech(text, voice, speed):
    global _pipe
    key = hashlib.sha1(f"{voice}|{speed}|{text}".encode("utf8")).hexdigest()
    fp = os.path.join(CACHE, key + ".npy")
    if os.path.exists(fp): return np.load(fp)
    if _pipe is None:
        from kokoro import KPipeline
        _pipe = KPipeline(lang_code=voice[0], repo_id="hexgrad/Kokoro-82M")
    a = np.concatenate([np.asarray(x, dtype=np.float32) for _, _, x in _pipe(text, voice=voice, speed=speed)])
    np.save(fp, a); return a

def fmt(d):
    lines = d["lines"]
    head = "".join(f'  "{k}": {json.dumps(v, ensure_ascii=False)},\n' for k, v in d.items() if k != "lines")
    return "{\n" + head + '  "lines": [\n' + ",\n".join("    " + json.dumps(l, ensure_ascii=False) for l in lines) + "\n  ]\n}\n"

def probe(fp):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", fp], capture_output=True, text=True)
    return float(r.stdout.strip())

def assign_parts(durs, pauses):
    """Quy hoach dong: it phan nhat, roi can bang (min tong binh phuong). Chi cat sau dong co lang >=1000 ms."""
    n = len(durs); pre = [0.0]
    for x in durs: pre.append(pre[-1] + x)
    ok = [pauses[i] >= 1000 or i == n - 1 for i in range(n)]
    INF = (10**9, 0.0)
    best = [INF] * (n + 1); best[0] = (0, 0.0); prev = [-1] * (n + 1)
    for e_ in range(1, n + 1):
        if not ok[e_ - 1]: continue
        for s_ in range(e_):
            if best[s_] is INF or (s_ > 0 and not ok[s_ - 1]): continue
            ln = pre[e_] - pre[s_]
            if ln > LIMIT_S: continue
            cand = (best[s_][0] + 1, best[s_][1] + ln * ln)
            if cand < best[e_]: best[e_] = cand; prev[e_] = s_
    if best[n] is INF:
        raise RuntimeError("assign_parts: khong chia duoc de moi phan <= %.1f s (can them dong co pauseAfterMs >= 1000 de cat)" % LIMIT_S)
    parts, e_ = [], n
    while e_ > 0:
        s_ = prev[e_]; parts.append((s_, e_ - 1)); e_ = s_
    return parts[::-1]

ENGINE = {"name": "kokoro", "voice": None, "rate": -10, "out": OUT}
def run(topic, write=True):
    d = json.load(open(os.path.join(SC, topic + ".json"), encoding="utf8"))
    voice, speed = d["voice"], d["speed"]
    L = d["lines"]
    if ENGINE["name"] == "azure":
        import azure_tts
        sp = [azure_tts.speech(l["text"], ENGINE["voice"], ENGINE["rate"]) for l in L]
    else:
        sp = [speech(l["text"], voice, speed) for l in L]
    durs = [len(a) / SR + l["pauseAfterMs"] / 1000 for a, l in zip(sp, L)]
    parts = assign_parts(durs, [l["pauseAfterMs"] for l in L])
    res = {"topic": topic, "estTotalS": sum(durs), "estParts": [round(sum(durs[a:b+1]), 1) for a, b in parts]}
    if not write: return res
    od = os.path.join(ENGINE["out"], topic); os.makedirs(od, exist_ok=True)
    for f in os.listdir(od):
        if f.startswith("part_") and f.endswith(".wav"): os.remove(os.path.join(od, f))
    cues, plist, offset_ms = [], [], 0.0
    for pi, (a, b) in enumerate(parts, 1):
        chunks, t = [], 0.0
        for k in range(a, b + 1):
            l = L[k]; l["part"] = pi
            l_start = offset_ms + t * 1000
            chunks += [sp[k], np.zeros(int(SR * l["pauseAfterMs"] / 1000), dtype=np.float32)]
            sdur = len(sp[k]) / SR
            c = l.get("cue")
            if c:
                e = {"lineId": l["id"], "type": c, "atMs": int(round(l_start))}
                if c == "listen": e["durationMs"] = int(round(sdur * 1000 + l["pauseAfterMs"]))
                cues.append(e)
            t += sdur + l["pauseAfterMs"] / 1000
        wav = np.concatenate(chunks)
        fp = os.path.join(od, f"part_{pi}.wav")
        sf.write(fp, wav, SR, subtype="PCM_16")
        dur = probe(fp)
        plist.append({"part": pi, "file": f"part_{pi}.wav", "durationS": round(dur, 3), "frames": math.ceil(dur * 25) + 1,
                      "startMs": int(round(offset_ms)), "lines": [L[k]["id"] for k in range(a, b + 1)]})
        offset_ms += dur * 1000
    # cue.atMs tinh theo thoi luong ffprobe cua cac phan truoc: da cong dong bang offset_ms (ffprobe) + t (tinh)
    json.dump(cues, open(os.path.join(od, "cues.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    json.dump(plist, open(os.path.join(od, "parts.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    if ENGINE["name"] == "kokoro":   # azure: khong ghi 'part' nguoc vao kich ban; luu ban sao canh parts.json
        open(os.path.join(SC, topic + ".json"), "w", encoding="utf8").write(fmt(d))
    else:
        open(os.path.join(od, "script_parts.json"), "w", encoding="utf8").write(fmt(d))
    res.update(totalS=round(offset_ms / 1000, 2), parts=[(p["durationS"], p["frames"]) for p in plist])
    return res

if __name__ == "__main__":
    argv, opts, i = sys.argv[1:], {}, 0
    args = []
    while i < len(argv):
        if argv[i] in ("--engine", "--voice", "--rate", "--out"): opts[argv[i][2:]] = argv[i + 1]; i += 2
        else:
            if not argv[i].startswith("--"): args.append(argv[i])
            i += 1
    ENGINE.update(name=opts.get("engine", "kokoro"), voice=opts.get("voice"), rate=int(opts.get("rate", -10)), out=opts.get("out", OUT))
    if ENGINE["name"] == "azure" and not ENGINE["voice"]: sys.exit("--engine azure can --voice <ten>")
    write = "--nowrite" not in sys.argv
    allres = []
    for t in (args or TOPICS):
        r = run(t, write); allres.append(r); print(json.dumps(r), flush=True)
    if write and not args:
        os.makedirs(ENGINE["out"], exist_ok=True)
        json.dump(allres, open(os.path.join(ENGINE["out"], "summary.json"), "w"), indent=1)
