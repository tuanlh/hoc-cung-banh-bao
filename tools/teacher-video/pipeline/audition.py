# -*- coding: utf-8 -*-
"""Thu giong: cung 1 doan hello, moi giong 1 wav 24k mono. Dung: python audition.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, soundfile as sf
import build, azure_tts
D = json.load(open(os.path.join(build.SC, "hello.json"), encoding="utf8"))
byid = {l["id"]: l for l in D["lines"]}
# (id, pause ms) - khoang dung rut gon de doan ~25-30 s
PICK = [("greet-1", 1200), ("chat-1", 3000), ("chat-2", 1000), ("teach-1", 3000), ("teach-2", 3000), ("ask-1", 3500), ("askr-1", 1000), ("bye-1", 0)]
OUTD = os.environ.get("TV_OUT_AUDITION", os.path.join(build.TV_ROOT, "out", "voice_audition")); os.makedirs(OUTD, exist_ok=True)
def mix(fn):
    ch = []
    for i, p in PICK: ch += [fn(byid[i]["text"]), np.zeros(int(24000 * p / 1000), dtype=np.float32)]
    return np.concatenate(ch)
VOICES = sys.argv[1:] or ["en-US-AvaMultilingualNeural", "en-US-JennyNeural", "en-US-AriaNeural", "en-US-EmmaMultilingualNeural", "en-US-AmandaMultilingualNeural"]
for v in VOICES:
    try:
        sf.write(os.path.join(OUTD, v + ".wav"), mix(lambda t: azure_tts.speech(t, v, -10)), 24000, subtype="PCM_16"); print("OK", v)
    except Exception as e:
        print("FAIL", v, str(e)[:200])
if not sys.argv[1:]:
    sf.write(os.path.join(OUTD, "kokoro_af_heart.wav"), mix(lambda t: build.speech(t, "af_heart", 0.9)), 24000, subtype="PCM_16"); print("OK kokoro")
