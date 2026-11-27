"""Sinh mẫu để phụ huynh nghe và chọn giọng (T019). Ra: tools/tts-local/samples/*.wav"""
import os
import sys
from vieneu import Vieneu

sys.stdout.reconfigure(encoding="utf-8")
VOICES = ["Trúc Ly", "Ngọc Huyền", "Ngọc Linh", "Đoan Trang", "Quỳnh Anh", "Mỹ Duyên"]
VI = "Chào buổi sáng Bánh Bao! Mình cùng học nào! Hoan hô, Bánh Bao giỏi quá!"
EN = "Dog. Apple. Banana. Cat."

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "samples")
os.makedirs(out, exist_ok=True)
tts = Vieneu()
for v in VOICES:
    slug = v.replace(" ", "_")
    for tag, text in (("vi", VI), ("en", EN)):
        try:
            tts.save(tts.infer(text, voice=v), os.path.join(out, f"{slug}-{tag}.wav"))
            print("OK", v, tag)
        except Exception as e:  # noqa: BLE001
            print("FAIL", v, tag, e)
