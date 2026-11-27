# -*- coding: utf-8 -*-
"""Sinh content/teacher-call/manifest.json tu video that (ffprobe) + cues.json (moc goodbye) + extract_props.py (propCues).
Hop dong: specs/002-teacher-video-call/contracts/teacher-call-manifest.md. KHONG sua tay manifest.

Dung:
  python 06_manifest.py [--cues-root <dir co <topic>/cues.json>] [--assets assets/video/teacher-call]
                        [--out content/teacher-call/manifest.json] [--generated-at YYYY-MM-DD]
Mac dinh duong dan tinh tu goc repo (3 cap tren file nay). Can ffprobe + ffmpeg trong PATH.
Neu bo qua --cues-root, doc moc goodbyeAtMs tu manifest hien co (hoac tu dong cuoi cua extract_props)."""
import argparse
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import extract_props  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
TOPICS = ["hello", "animals", "fruits-food", "things-toys", "numbers", "alphabet"]
MODEL = {
    "name": "InfiniteTalk (Wan2.1-I2V-14B)",
    "version": "InfiniteTalk-Single + Wan2.1-I2V-14B-480P (fp8 scaled, lightx2v LoRA)",
    "license": "Apache-2.0 (unverified: tu the model upstream, chua doi chieu ban phat hanh)",
}


def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=codec_name,pix_fmt,width,height,r_frame_rate:format=duration", "-of", "json", path],
        check=True, capture_output=True, text=True, timeout=60).stdout
    j = json.loads(out)
    s = j["streams"][0]
    return dict(ms=round(float(j["format"]["duration"]) * 1000), w=s["width"], h=s["height"],
                codec=s["codec_name"], pix=s["pix_fmt"], fps=s["r_frame_rate"])


def goodbye_at(cues_path):
    cues = json.load(open(cues_path, encoding="utf8"))
    g = [c["atMs"] for c in cues if c.get("type") == "goodbye"]
    if len(g) != 1:
        sys.exit(f"{cues_path}: can dung 1 cue goodbye, co {len(g)}")
    return int(g[0])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cues-root", default=None)
    ap.add_argument("--assets", default=os.path.join(REPO, "assets", "video", "teacher-call"))
    ap.add_argument("--out", default=os.path.join(REPO, "content", "teacher-call", "manifest.json"))
    ap.add_argument("--generated-at", default=None)
    ap.add_argument("--version", type=int, default=None)
    a = ap.parse_args()

    existing = {}
    if os.path.exists(a.out):
        existing = json.load(open(a.out, encoding="utf8")).get("calls", {})

    calls = {}
    for t in TOPICS:
        full_mp4 = os.path.join(a.assets, t + ".mp4")
        v = probe(full_mp4)
        st = probe(os.path.join(a.assets, "stub", t + ".mp4"))
        prev = existing.get(t, {})
        if a.cues_root:
            g = goodbye_at(os.path.join(a.cues_root, t, "cues.json"))
        elif "goodbyeAtMs" in prev:
            g = int(prev["goodbyeAtMs"])
        else:
            sc = json.load(open(os.path.join(extract_props.SCRIPTS_DIR, t + ".json"), encoding="utf8"))
            segs = extract_props.align_lines(t, sc["lines"], extract_props.extract_energies(full_mp4))
            g = max(1, segs[-1][0] - 100)
        sg = max(2000, 2000 + (8000 - (v["ms"] - g)))
        prop_cues, stub_prop_cues, _ = extract_props.extract_topic_props(t, mp4_path=full_mp4, verify_goodbye_ms=g)
        calls[t] = {
            "version": a.version if a.version is not None else int(prev.get("version", 1)),
            "aiGenerated": True,
            "model": MODEL,
            "generatedAt": a.generated_at or prev.get("generatedAt", "2026-11-20"),
            "videoFile": f"teacher-call/{t}",
            "width": v["w"],
            "height": v["h"],
            "orientation": "portrait",
            "aspect": "9:16",
            "fit": "cover",
            "durationMs": v["ms"],
            "poster": f"teacher-call/posters/{t}",
            "goodbyeAtMs": g,
            "stubFile": f"teacher-call/stub/{t}",
            "stubDurationMs": st["ms"],
            "stubGoodbyeAtMs": sg,
            "propCues": prop_cues,
            "stubPropCues": stub_prop_cues,
        }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, "w", encoding="utf8", newline="\n") as f:
        json.dump({"schemaVersion": 1, "calls": calls}, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("ghi", a.out)


if __name__ == "__main__":
    main()
