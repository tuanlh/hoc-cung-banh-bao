"""T147: ASR bằng faster-whisper cho kiểm định giọng đọc.

Dùng venv tools/tts-local/.venv (cài: `uv pip install --python tools/tts-local/.venv/Scripts/python.exe faster-whisper`,
đã ghi trong tools/tts-local/pyproject.toml).

    python tools/qa/asr.py clips.json [--cache .qa-out/voice/asr-cache.json] [--vi-model small] [--en-model small.en]

clips.json: [{"id": "vi/xxx", "path": "C:/.../xxx.m4a", "lang": "vi"|"en"}, ...]
Stdout: JSON [{"id","lang","text","duration","model","cached"}, ...] (UTF-8). Tiến độ ghi ra stderr.
Cache theo sha1(file)+model+lang nên chạy lại nhanh.
"""
import argparse
import hashlib
import json
import os
import sys
import time


def sha1(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("clips")
    ap.add_argument("--cache", default=None)
    ap.add_argument("--vi-model", default="small")
    ap.add_argument("--en-model", default="small.en")
    ap.add_argument("--beam", type=int, default=5)
    args = ap.parse_args()

    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    with open(args.clips, encoding="utf-8") as f:
        clips = json.load(f)

    cache = {}
    if args.cache and os.path.exists(args.cache):
        try:
            with open(args.cache, encoding="utf-8") as f:
                cache = json.load(f)
        except Exception:
            cache = {}

    models = {}
    names = {"vi": args.vi_model, "en": args.en_model}

    def model_for(lang):
        if lang not in models:
            from faster_whisper import WhisperModel
            print(f"[asr] load model {names[lang]} ({lang})...", file=sys.stderr, flush=True)
            models[lang] = WhisperModel(names[lang], device="cpu", compute_type="int8")
        return models[lang]

    out = []
    t0 = time.time()
    for i, c in enumerate(clips, 1):
        lang = c["lang"]
        key = f"{sha1(c['path'])}|{names[lang]}|{lang}"
        hit = cache.get(key)
        if hit:
            out.append({"id": c["id"], "lang": lang, "text": hit["text"], "duration": hit["duration"], "model": names[lang], "cached": True})
            continue
        try:
            segs, info = model_for(lang).transcribe(
                c["path"], language=lang, beam_size=args.beam, vad_filter=False, condition_on_previous_text=False,
            )
            text = " ".join(s.text.strip() for s in segs).strip()
            res = {"text": text, "duration": round(info.duration, 3)}
            cache[key] = res
            out.append({"id": c["id"], "lang": lang, **res, "model": names[lang], "cached": False})
        except Exception as e:  # clip hỏng: báo lỗi, không dừng cả lượt
            out.append({"id": c["id"], "lang": lang, "text": None, "duration": None, "model": names[lang], "cached": False, "error": str(e)})
        if i % 10 == 0:
            print(f"[asr] {i}/{len(clips)} ({time.time() - t0:.0f}s)", file=sys.stderr, flush=True)
            if args.cache:
                with open(args.cache, "w", encoding="utf-8") as f:
                    json.dump(cache, f, ensure_ascii=False)

    if args.cache:
        os.makedirs(os.path.dirname(os.path.abspath(args.cache)), exist_ok=True)
        with open(args.cache, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False)
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
