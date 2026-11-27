"""Worker TTS local (VieNeu-TTS v3 Turbo, GPU). Giao thức: mỗi dòng stdin là 1 JSON
{"text","voice","out"}; trả về mỗi dòng stdout 1 JSON {"ok":true} hoặc {"ok":false,"error":...}.
Nạp mô hình 1 lần rồi phục vụ nhiều yêu cầu."""
import json
import os
import sys

# stdout chỉ dành cho giao thức; log của thư viện đẩy sang stderr
_proto = sys.stdout
sys.stdout = sys.stderr
sys.stdin.reconfigure(encoding="utf-8")

from vieneu import Vieneu  # noqa: E402

tts = Vieneu()
_proto.write(json.dumps({"ready": True}) + "\n")
_proto.flush()

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    try:
        req = json.loads(line)
        audio = tts.infer(req["text"], voice=req["voice"])
        os.makedirs(os.path.dirname(os.path.abspath(req["out"])), exist_ok=True)
        tts.save(audio, req["out"])
        res = {"ok": True}
    except Exception as e:  # noqa: BLE001
        res = {"ok": False, "error": f"{type(e).__name__}: {e}"}
    _proto.write(json.dumps(res, ensure_ascii=False) + "\n")
    _proto.flush()
