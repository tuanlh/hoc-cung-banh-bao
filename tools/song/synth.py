"""Tong hop nhac nen Old MacDonald (khong loi) bang numpy. Am sac diu, khong song vuong/rang cua."""
import numpy as np
from scipy.signal import butter, lfilter

from timeline import SR, BEAT, DURATION, music_notes


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def _env(n, decay, attack=0.004):
    t = np.arange(n) / SR
    e = np.exp(-t * decay)
    a = max(1, int(attack * SR))
    e[:a] *= np.linspace(0, 1, a)
    return e


def marimba(freq, ring, amp=1.0, decay=4.5):
    n = int(ring * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for ratio, a, dm in ((1.0, 1.0, 1.0), (4.0, 0.22, 2.4), (9.9, 0.06, 4.5)):
        if freq * ratio < 9000:
            x += a * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t * decay * dm)
    x *= _env(n, 0.0)  # chi ap dung attack
    return amp * x


def musicbox(freq, ring, amp=1.0):
    n = int(ring * SR)
    t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t * 6)
         + 0.08 * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t * 9)) * np.exp(-t * 5.5)
    x *= _env(n, 0.0, 0.003)
    return amp * x


def bass(freq, ring, amp=1.0):
    n = int(ring * SR)
    t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * 2 * freq * t)) * np.exp(-t * 2.6)
    x *= _env(n, 0.0, 0.012)
    return amp * x


def shaker(amp=1.0, length=0.07):
    n = int(length * SR)
    rng = np.random.default_rng(3)
    x = rng.standard_normal(n)
    b, a = butter(2, [3500 / (SR / 2), 7500 / (SR / 2)], btype='band')
    x = lfilter(b, a, x)
    e = np.exp(-np.arange(n) / SR * 55)
    e[: int(0.006 * SR)] *= np.linspace(0, 1, int(0.006 * SR))
    return amp * x * e


def _add(buf, start_s, sig, pan=0.0):
    i = int(round(start_s * SR))
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    s = sig[: j - i]
    buf[i:j, 0] += s * (1 - max(0, pan))
    buf[i:j, 1] += s * (1 + min(0, pan))


def render_music():
    """Tra ve mang float (N,2), chua chuan hoa muc (clip animals)."""
    return render_notes(*music_notes(), duration=DURATION)


def render_notes(mel, bs, stabs, shakes, duration, beat=BEAT, pops=()):
    """Tong hop tu danh sach not (don vi phach). pops: [(beat, midi)] tieng 'ting' hop nhac nho."""
    DURATION = duration
    BEAT = beat
    n = int((DURATION + 2.0) * SR)
    buf = np.zeros((n, 2))
    for b, m, d in mel:
        ring = min(d * BEAT + 0.7, 3.0)
        _add(buf, b * BEAT, marimba(mtof(m), ring, 1.0, 5.0 if d <= 1 else 2.8), pan=-0.1)
    for b, m, d in bs:
        _add(buf, b * BEAT, bass(mtof(m), 1.6, 0.55))
    for b, ms, d in stabs:
        for m in ms:
            _add(buf, b * BEAT, musicbox(mtof(m), 0.7, 0.16), pan=0.15)
    for b, a in shakes:
        _add(buf, b * BEAT, shaker(0.10 * a), pan=0.3)
    for b, m in pops:
        _add(buf, b * BEAT, musicbox(mtof(m), 0.5, 0.30), pan=0.25)
    return buf[: int(DURATION * SR)]
