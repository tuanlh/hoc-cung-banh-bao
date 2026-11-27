"""Timeline/score dung chung cho am thanh (mix.py, synth.py) va hinh (render.py).

Don vi goc: PHACH (beat). 96 bpm -> 1 phach = 0.625s.
  intro  : phach 0-4   (2.5s)
  con vat: 8 con x 8 phach (5s moi con), bat dau phach 4 + 8*i
  outro  : phach 68-72 (2.5s)
Tong 72 phach = 45.0s.
"""
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AUDIO_EN = ROOT / 'assets' / 'audio' / 'en'
AUDIO_SFX = ROOT / 'assets' / 'audio' / 'sfx'
IMG_DIR = ROOT / 'assets' / 'images' / 'animals'
FONT = ROOT / 'assets' / 'fonts' / 'Baloo2_800ExtraBold.ttf'

SR = 44100
FPS = 30
W, H = 1920, 1080
BPM = 96
BEAT = 60.0 / BPM

INTRO_BEATS = 4
SLOT_BEATS = 8
OUTRO_BEATS = 4

# id, tu hien thi, sfx (None = khong co), hue nen
ANIMALS = [
    dict(id='dog', word='dog', sfx='dog-bark', hue=0.08),
    dict(id='cat', word='cat', sfx='cat-meow', hue=0.93),
    dict(id='fish', word='fish', sfx=None, hue=0.55),
    dict(id='bird', word='bird', sfx='bird-tweet', hue=0.38),
    dict(id='cow', word='cow', sfx='cow-moo', hue=0.72),
    dict(id='duck', word='duck', sfx='duck-quack', hue=0.15),
    dict(id='pig', word='pig', sfx='pig-oink', hue=0.99),
    dict(id='horse', word='horse', sfx='horse-neigh', hue=0.30),
]
INTRO_HUE = 0.13
OUTRO_HUE = 0.50

TOTAL_BEATS = INTRO_BEATS + SLOT_BEATS * len(ANIMALS) + OUTRO_BEATS
DURATION = TOTAL_BEATS * BEAT


def slot_start_beat(i):
    return INTRO_BEATS + SLOT_BEATS * i


OUTRO_START_BEAT = slot_start_beat(len(ANIMALS))


@dataclass
class Event:
    t: float          # giay
    kind: str         # 'voice' | 'sfx'
    path: Path
    label: str
    section: int      # -1 intro, 0..7 con vat, 8 outro


def build_events():
    ev = [Event(0.5 * BEAT, 'voice', AUDIO_EN / 'animals.m4a', 'animals', -1)]
    for i, a in enumerate(ANIMALS):
        s = slot_start_beat(i)
        ev.append(Event((s + 1) * BEAT, 'voice', AUDIO_EN / f"{a['id']}.m4a", a['id'], i))
        if a['sfx']:
            ev.append(Event((s + 3.5) * BEAT, 'sfx', AUDIO_SFX / f"{a['sfx']}.m4a", a['sfx'], i))
        else:
            # ca khong co tieng keu: doc ten lan nua, khong them gi khac
            ev.append(Event((s + 3.5) * BEAT, 'voice', AUDIO_EN / f"{a['id']}.m4a", a['id'] + '#2', i))
    return ev


EVENTS = build_events()

# ---- Giai dieu Old MacDonald (C truong), chu ky 16 phach, goc tai phach 4 ----
# (pos, midi, dur_beats)
PHRASE = [
    (0, 72, 1), (1, 72, 1), (2, 72, 1), (3, 67, 1),      # Old Mac-Don-ald
    (4, 69, 1), (5, 69, 1), (6, 67, 2),                  # had a farm
    (8, 76, 1), (9, 76, 1), (10, 74, 1), (11, 74, 1),    # E-I-E-I
    (12, 72, 4),                                         # O
]
# (pos, midi bass) va hop am (pos bat dau, cac not)
BASS = [(0, 48), (2, 55), (4, 53), (6, 53), (8, 48), (10, 43), (12, 48)]
STABS = [  # hop am nhe o nua phach
    (1.5, (64, 67)), (3.5, (64, 67)),
    (5.5, (60, 69)), (7.5, (60, 69)),
    (9.5, (64, 67)), (11.5, (62, 67)),
]


def music_notes():
    """Tra ve (melody, bass, stabs, shakes): moi nut (beat, midi/list, dur_beats)."""
    mel, bass, stabs, shakes = [], [], [], []
    end = OUTRO_START_BEAT
    for c in range(-1, 5):
        base = INTRO_BEATS + 16 * c
        for pos, m, d in PHRASE:
            b = base + pos
            if 0 <= b < end:
                mel.append((b, m, d))
        for pos, m in BASS:
            b = base + pos
            if 0 <= b < end:
                bass.append((b, m, 2))
        for pos, ms in STABS:
            b = base + pos
            if 0 <= b < end:
                stabs.append((b, ms, 1))
    # outro: len len len keo ve C chu
    o = OUTRO_START_BEAT
    mel += [(o, 67, 1), (o + 1, 72, 1), (o + 2, 76, 2)]
    mel += [(o + 2, 79, 2), (o + 2, 72, 2)]
    bass += [(o, 48, 2), (o + 2, 36, 2)]
    # lac nhe o nua phach
    b = 0.5
    while b < TOTAL_BEATS - 0.5:
        shakes.append((b, 0.5 if (b % 1) else 0.8))
        b += 1.0
    return mel, bass, stabs, shakes
