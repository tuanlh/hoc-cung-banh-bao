"""Worker sinh ảnh local (FLUX.1-schnell, GPU). Giao thức như worker.py: mỗi dòng stdin là JSON
{"prompt","seed","out","size"}; stdout trả {"ok":true} hoặc {"ok":false,"error":...}.
Cần đã `hf auth login` và chấp nhận điều khoản tại huggingface.co/black-forest-labs/FLUX.1-schnell."""
import json
import os
import sys

_proto = sys.stdout
sys.stdout = sys.stderr
sys.stdin.reconfigure(encoding="utf-8")

import torch  # noqa: E402
from flux_loader import load_pipe  # noqa: E402

pipe = load_pipe()
_proto.write(json.dumps({"ready": True}) + "\n")
_proto.flush()

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    try:
        req = json.loads(line)
        size = int(req.get("size", 1024))
        img = pipe(
            req["prompt"],
            height=size,
            width=size,
            num_inference_steps=4,  # schnell được chưng cất cho 1-4 bước
            guidance_scale=0.0,
            max_sequence_length=256,
            generator=torch.Generator("cpu").manual_seed(int(req["seed"])),
        ).images[0]
        os.makedirs(os.path.dirname(os.path.abspath(req["out"])), exist_ok=True)
        img.save(req["out"])
        res = {"ok": True}
    except Exception as e:  # noqa: BLE001
        res = {"ok": False, "error": f"{type(e).__name__}: {e}"}
    _proto.write(json.dumps(res, ensure_ascii=False) + "\n")
    _proto.flush()
