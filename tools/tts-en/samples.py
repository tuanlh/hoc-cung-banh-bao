"""Sinh mẫu giọng nữ Mỹ để phụ huynh chọn: uv run python samples.py"""
import soundfile as sf
from kokoro import KPipeline

pipe = KPipeline(lang_code="a")  # a = American English
TEXTS = ["apple", "Hello!", "banana", "A. B. C.", "one two three", "This is a cat."]
for voice in ["af_heart", "af_bella", "af_nicole", "af_sarah", "af_sky"]:
    for i, t in enumerate(TEXTS):
        for _, _, audio in pipe(t, voice=voice, speed=0.9):
            sf.write(f"samples/{voice}-{i}.wav", audio, 24000)
            break
print("done")
