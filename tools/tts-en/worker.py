"""Worker TTS tiếng Anh Mỹ (Kokoro-82M, GPU). Giao thức giống tools/tts-local/worker.py:
mỗi dòng stdin là JSON {"text","voice","out","speed"} (tuỳ chọn "parts" hoặc "letter":{"letter","word"}); stdout trả {"ok":true} hoặc {"ok":false,"error":...}."""
import json
import os
import sys

_proto = sys.stdout
sys.stdout = sys.stderr
sys.stdin.reconfigure(encoding="utf-8")

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
from kokoro import KPipeline  # noqa: E402
from letters import letter_clip  # noqa: E402

pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")  # a = American English
SR = 24000
_proto.write(json.dumps({"ready": True}) + "\n")
_proto.flush()

def synth(text, voice, speed):
    chunks = [np.asarray(a, dtype=np.float32) for _, _, a in pipe(text, voice=voice, speed=speed)]
    if not chunks:
        raise ValueError("không sinh được audio")
    return np.concatenate(chunks)


def trim(a, thr=0.01, margin_ms=30):
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0:
        return a
    m = int(SR * margin_ms / 1000)
    return a[max(0, idx[0] - m): min(len(a), idx[-1] + m)]


for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    try:
        req = json.loads(line)
        speed = float(req.get("speed", 0.9))
        parts = req.get("parts")
        if req.get("letter"):
            # Tên chữ cái kiểu giáo viên: "A … A as in apple … A" (xem letters.py)
            audio = letter_clip(pipe, req["voice"], req["letter"]["letter"], req["letter"]["word"], speed=speed)
        elif parts:
            # parts: chuỗi lời (str) xen khoảng lặng (số ms). Mỗi đoạn lời được cắt lặng đầu/cuối rồi ghép lại.
            segs = []
            for part in parts:
                if isinstance(part, (int, float)):
                    segs.append(np.zeros(int(SR * part / 1000), dtype=np.float32))
                else:
                    segs.append(trim(synth(part, req["voice"], speed)))
            audio = np.concatenate(segs)
        else:
            audio = synth(req["text"], req["voice"], speed)
        os.makedirs(os.path.dirname(os.path.abspath(req["out"])), exist_ok=True)
        sf.write(req["out"], audio, SR)
        res = {"ok": True}
    except Exception as e:  # noqa: BLE001
        res = {"ok": False, "error": f"{type(e).__name__}: {e}"}
    _proto.write(json.dumps(res, ensure_ascii=False) + "\n")
    _proto.flush()
