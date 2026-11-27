import sys
from vieneu import Vieneu

tts = Vieneu()
print("backend:", getattr(tts, "backend", "?"))
voices = tts.list_preset_voices()
for label, vid in voices:
    print(vid, "|", label)
