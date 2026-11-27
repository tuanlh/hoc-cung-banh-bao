"""Tong hop 'swish' mem (vuot trang) ~0,24 s -> WAV 44,1 kHz; chuyen sang AAC bang ffmpeg:
  python tools/gen-sfx/swipe.py out.wav
  ffmpeg -y -i out.wav -c:a aac -b:a 64k assets/audio/sfx/swipe.m4a
"""
import math
import random
import struct
import sys
import wave

RATE = 44100
MS = 240
n = int(RATE * MS / 1000)
random.seed(7)
out = []
lp1 = lp2 = 0.0
for i in range(n):
    t = i / n
    noise = random.uniform(-1, 1)
    # bo loc thong thap 2 tang, cat tan tang dan roi giam (am mem, khong choi)
    a = 0.02 + 0.10 * math.sin(math.pi * min(1.0, t * 1.2)) ** 2
    lp1 += a * (noise - lp1)
    lp2 += a * (lp1 - lp2)
    env = math.sin(math.pi * t) ** 2  # vao/ra mem, khong click
    out.append(lp2 * env)
peak = max(abs(x) for x in out) or 1.0
scale = 0.5 / peak  # dinh ~ -6 dBFS (volume phat con ha them o app)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes(b''.join(struct.pack('<h', int(x * scale * 32767)) for x in out))
