"""Clip 'dem so' 1->10: timeline + giai dieu tu sang tac + renderer.

112 bpm -> 1 phach = 0.5357s. intro 4 phach, 10 so x 8 phach (4.29s), outro 4 phach = 88 phach = 47.1s.
Moi so: so hien o phach 0, doc so (phach 0.3); vat bat len lan luot tu phach 1.5 (moi vat mot tieng 'ting' di len
gam ngu cung); doc lai so sau vat cuoi.
"""
import math
import random

from PIL import Image, ImageDraw

from timeline import AUDIO_EN, Event, FPS, H, ROOT, W
import render as R

BPM = 112
BEAT = 60.0 / BPM
INTRO_BEATS, SLOT_BEATS, OUTRO_BEATS = 4, 8, 4
N = 10
TOTAL_BEATS = INTRO_BEATS + SLOT_BEATS * N + OUTRO_BEATS
DURATION = TOTAL_BEATS * BEAT
OUTRO_START_BEAT = INTRO_BEATS + SLOT_BEATS * N
OUT = ROOT / 'assets-src' / 'video' / 'numbers-song.mp4'

WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
OBJECTS = [('fruits-food', 'apple'), ('things-toys', 'ball'), ('fruits-food', 'banana'), ('things-toys', 'car'),
           ('fruits-food', 'orange'), ('fruits-food', 'egg'), ('animals', 'duck'), ('things-toys', 'book'),
           ('things-toys', 'doll'), ('things-toys', 'teddy-bear')]
HUES = [0.08, 0.93, 0.15, 0.55, 0.30, 0.72, 0.99, 0.38, 0.62, 0.05]
INTRO_HUE, OUTRO_HUE = 0.13, 0.50
GRID = {1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [5, 4], 10: [5, 5]}
POP_MIDI = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93]
COUNT_START = 1.5


def slot_start(i):
    return INTRO_BEATS + SLOT_BEATS * i


def pop_dt(n):
    return min(0.9, 4.2 / n)


def pop_beats(i):
    n = i + 1
    return [COUNT_START + k * pop_dt(n) for k in range(n)]


def build_events():
    ev = [Event(0.5 * BEAT, 'voice', AUDIO_EN / 'numbers.m4a', 'numbers', -1)]
    for i in range(N):
        s = slot_start(i)
        ev.append(Event((s + 0.3) * BEAT, 'voice', AUDIO_EN / f'{WORDS[i]}.m4a', WORDS[i], i))
        last = pop_beats(i)[-1]
        ev.append(Event((s + last + 0.9) * BEAT, 'voice', AUDIO_EN / f'{WORDS[i]}.m4a', WORDS[i] + '#2', i))
    return ev


EVENTS = build_events()

# Giai dieu tu sang tac (C truong), chu ky 16 phach = 4 nhip: (pos, midi, dur)
PHRASE = [(0, 67, 1), (1, 72, 1), (2, 76, 1), (3, 72, 1),
          (4, 79, 2), (6, 76, 1), (7, 72, 1),
          (8, 69, 1), (9, 74, 1), (10, 77, 1), (11, 74, 1),
          (12, 76, 1), (13, 74, 1), (14, 72, 2)]
BASS = [(0, 48), (4, 48), (6, 55), (8, 53), (10, 57), (12, 55), (14, 48)]
STABS = [(1.5, (64, 67)), (3.5, (64, 67)), (5.5, (60, 64)), (7.5, (60, 64)),
         (9.5, (65, 69)), (11.5, (62, 67)), (13.5, (62, 67))]


def music_notes():
    mel, bass, stabs, shakes, pops = [], [], [], [], []
    end = OUTRO_START_BEAT
    for c in range(0, 6):
        base = INTRO_BEATS + 16 * c
        for pos, m, d in PHRASE:
            if base + pos < end:
                mel.append((base + pos, m, d))
        for pos, m in BASS:
            if base + pos < end:
                bass.append((base + pos, m, 2))
        for pos, ms in STABS:
            if base + pos < end:
                stabs.append((base + pos, ms, 1))
    mel += [(0, 60, 1), (1, 64, 1), (2, 67, 1), (3, 72, 1)]  # intro: arpeggio
    o = OUTRO_START_BEAT
    mel += [(o, 67, 1), (o + 1, 72, 1), (o + 2, 76, 2), (o + 2, 79, 2), (o + 2, 72, 2)]
    bass += [(o, 48, 2), (o + 2, 36, 2)]
    b = 0.5
    while b < TOTAL_BEATS - 0.5:
        shakes.append((b, 0.5 if (b % 1) else 0.8))
        b += 1.0
    for i in range(N):
        for k, pb in enumerate(pop_beats(i)):
            pops.append((slot_start(i) + pb, POP_MIDI[k]))
    return mel, bass, stabs, shakes, pops


def music():
    import synth
    mel, bass, stabs, shakes, pops = music_notes()
    return synth.render_notes(mel, bass, stabs, shakes, DURATION, BEAT, pops)


class NumbersRenderer(R.Renderer):
    def __init__(self):
        self.texts = {}
        self.colors = [R.pastel(INTRO_HUE)] + [R.pastel(h) for h in HUES] + [R.pastel(OUTRO_HUE)]
        self.bounds = [INTRO_BEATS * BEAT] + [(slot_start(i) + SLOT_BEATS) * BEAT for i in range(N)]
        self.obj = {i: Image.open(ROOT / 'assets' / 'images' / d / f'{name}.webp').convert('RGBA')
                    for i, (d, name) in enumerate(OBJECTS)}
        self.cache = {}
        rng = random.Random(7)
        self.dots = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(18, 55), rng.uniform(10, 26), rng.uniform(0, 6.28))
                     for _ in range(16)]
        self.voice_t = {}
        for e in EVENTS:
            self.voice_t.setdefault(e.section, []).append(e.t)

    def sized(self, i, px):
        k = (i, px)
        if k not in self.cache:
            self.cache[k] = self.obj[i].resize((px, px), Image.LANCZOS)
        return self.cache[k]

    def frame(self, n):
        t = n / FPS
        bg = self.bg_color(t)
        im = Image.new('RGB', (W, H), bg)
        d = ImageDraw.Draw(im)
        dc = R.mix_c(bg, (255, 255, 255), 0.35)
        for x0, y0, r, sp, ph in self.dots:
            y = (y0 - sp * t) % (H + 2 * r) - r
            x = x0 + 25 * math.sin(0.6 * t + ph)
            d.ellipse((x - r, y - r, x + r, y + r), fill=dc)
        intro_end = INTRO_BEATS * BEAT
        outro_start = OUTRO_START_BEAT * BEAT
        if t < intro_end + 0.01:
            self.draw_intro(im, t, intro_end)
        elif t >= outro_start - 0.01:
            self.draw_outro(im, t - outro_start)
        else:
            self.draw_number(im, t, min(int((t - intro_end) // (SLOT_BEATS * BEAT)), N - 1))
        return im

    def draw_intro(self, im, t, end):
        fade = 1 - R.smooth((t - (end - 0.4)) / 0.4)
        self.paste_scaled(im, self.text_layer('Numbers', 230), W / 2, 330, R.ease_out_back((t - 0.3) / 0.45), fade)
        for k in range(N):
            cx = 960 + (k - 4.5) * 160
            p = (t - 0.5 - 0.1 * k) / 0.4
            self.paste_scaled(im, self.text_layer(str(k + 1), 130), cx, 700 + 10 * math.sin(3 * t + k),
                              0.5 + 0.5 * R.ease_out_back(p), R.smooth(p / 0.6) * fade)

    def draw_outro(self, im, u):
        self.paste_scaled(im, self.text_layer('Great job!', 230), W / 2, 330, R.ease_out_back((u - 0.15) / 0.4), 1.0)
        for k in range(N):
            cx = 960 + (k - 4.5) * 160
            p = (u - 0.3 - 0.06 * k) / 0.35
            self.paste_scaled(im, self.text_layer(str(k + 1), 130), cx, 700 + 10 * math.sin(2 * math.pi * 0.9 * u + k),
                              0.5 + 0.5 * R.ease_out_back(p), R.smooth(p / 0.6))

    def draw_number(self, im, t, i):
        n = i + 1
        u = t - slot_start(i) * BEAT
        al = R.smooth((u - 0.05) / 0.3) * (1 - R.smooth((u - (SLOT_BEATS * BEAT - 0.4)) / 0.4))
        s = 1.0
        for tv in self.voice_t[i]:
            if 0 <= t - tv < 0.5:
                s += 0.06 * math.sin(math.pi * (t - tv) / 0.5)
        self.paste_scaled(im, self.text_layer(str(n), 640 if n < 10 else 560), 470, 450, R.ease_out_back((u - 0.05) / 0.5) * s, al)
        self.paste_scaled(im, self.text_layer(WORDS[i], 190), 470, 895, R.ease_out_back((u - 0.25) / 0.4), al)
        rows = GRID[n]
        px = int(min(420, 1040 / max(rows) - 14, 640 / len(rows) - 14))
        draw_px = int(px * 1.25)
        gap = 14
        pb = pop_beats(i)
        idx = 0
        y0 = 540 - (len(rows) * (px + gap) - gap) / 2 + px / 2
        for r, cnt in enumerate(rows):
            x0 = 1330 - (cnt * (px + gap) - gap) / 2 + px / 2
            for c in range(cnt):
                p = (u - pb[idx] * BEAT) / 0.35
                bob = 6 * math.sin(2 * math.pi * 0.9 * t + idx)
                self.paste_scaled(im, self.sized(i, draw_px), x0 + c * (px + gap), y0 + r * (px + gap) + bob,
                                  0.4 + 0.6 * R.ease_out_back(p), R.smooth(p / 0.5) * al)
                idx += 1


def make_renderer():
    return NumbersRenderer()
