"""Clip ABC A->Z: giai dieu 'Twinkle Twinkle / ABC song' (public domain, khong loi) + renderer.

60 bpm -> 1 phach = 1.0s. intro 4 phach, 26 chu (moi chu 1 phach, cuoi cum nghi them 1 phach), outro 6 phach = 42s.
Moi chu doc nguyen tieng (letter-x.m4a), KHONG co gian: giong noi bat dau dung tai phach (bu 0.12s lead cua file).
Cum chu (nhip truyen thong): ABCD EFG | HIJK LMNOP | QRS TUV | WXY | Z.
"""
import math
import random
import string

from PIL import Image, ImageDraw, ImageFont

from timeline import AUDIO_EN, Event, FONT, FPS, H, ROOT, W
import render as R

BPM = 60
BEAT = 60.0 / BPM
INTRO_BEATS = 4
OUTRO_BEATS = 6
OUT = ROOT / 'assets-src' / 'video' / 'alphabet-song.mp4'
LEAD = 0.12  # giay trong dau file giong truoc khi bat dau noi

# (chu cai, midi, do dai phach); cum chu = phach nghi o cuoi
PHRASES = [
    [('a', 72, 1), ('b', 72, 1), ('c', 79, 1), ('d', 79, 1)],
    [('e', 81, 1), ('f', 81, 1), ('g', 79, 2)],
    [('h', 77, 1), ('i', 77, 1), ('j', 76, 1), ('k', 76, 1)],
    [('l', 74, 1), ('m', 74, 1), ('n', 74, 1), ('o', 74, 1), ('p', 72, 2)],
    [('q', 79, 1), ('r', 79, 1), ('s', 77, 2)],
    [('t', 76, 1), ('u', 76, 1), ('v', 74, 2)],
    [('w', 79, 1), ('x', 79, 1), ('y', 77, 2)],
    [('z', 76, 2)],
]
HUES = [0.08, 0.93, 0.15, 0.55, 0.30, 0.72, 0.99, 0.38]
INTRO_HUE, OUTRO_HUE = 0.13, 0.50

PICS = {
    'a': ('fruits-food', 'apple', 'apple'), 'b': ('things-toys', 'ball', 'ball'), 'c': ('animals', 'cat', 'cat'),
    'd': ('animals', 'dog', 'dog'), 'e': ('fruits-food', 'egg', 'egg'), 'f': ('animals', 'fish', 'fish'),
    'g': ('fruits-food', 'grapes', 'grapes'), 'h': ('animals', 'horse', 'horse'),
    'i': ('alphabet', 'ice-cream', 'ice cream'), 'j': ('alphabet', 'juice', 'juice'), 'k': ('alphabet', 'kite', 'kite'),
    'l': ('alphabet', 'lion', 'lion'), 'm': ('fruits-food', 'milk', 'milk'), 'n': ('alphabet', 'nest', 'nest'),
    'o': ('fruits-food', 'orange', 'orange'), 'p': ('animals', 'pig', 'pig'), 'q': ('alphabet', 'queen', 'queen'),
    'r': ('alphabet', 'rabbit', 'rabbit'), 's': ('alphabet', 'sun', 'sun'), 't': ('things-toys', 'teddy-bear', 'teddy bear'),
    'u': ('alphabet', 'umbrella', 'umbrella'), 'v': ('alphabet', 'violin', 'violin'),
    'w': ('alphabet', 'watermelon', 'watermelon'), 'x': ('alphabet', 'xylophone', 'xylophone'),
    'y': ('alphabet', 'yo-yo', 'yo-yo'), 'z': ('alphabet', 'zebra', 'zebra'),
}

# Bo cuc theo phach: danh sach (letter, beat, midi, dur) + moc ket thuc cum
LETTERS = []
PHRASE_ENDS = []
_b = INTRO_BEATS
for ph in PHRASES:
    for ch, m, d in ph:
        LETTERS.append((ch, _b, m, d))
        _b += d
    PHRASE_ENDS.append(_b)
OUTRO_START_BEAT = PHRASE_ENDS[-1]
TOTAL_BEATS = OUTRO_START_BEAT + OUTRO_BEATS
DURATION = TOTAL_BEATS * BEAT


def build_events():
    ev = [Event(0.5 * BEAT, 'voice', AUDIO_EN / 'alphabet.m4a', 'alphabet', -1)]
    for i, (ch, b, m, d) in enumerate(LETTERS):
        ev.append(Event(b * BEAT - LEAD, 'voice', AUDIO_EN / f'letter-{ch}.m4a', f'letter-{ch}', i))
    return ev


EVENTS = build_events()


def music_notes():
    mel, bass, stabs, shakes = [], [], [], []
    for ch, b, m, d in LETTERS:
        mel.append((b, m, d))
    mel += [(0, 60, 1), (1, 64, 1), (2, 67, 1), (3, 72, 1)]
    o = OUTRO_START_BEAT
    mel += [(o, 74, 1), (o + 1, 72, 4), (o + 1, 79, 4), (o + 1, 67, 4)]
    bs = [(4, 48), (6, 48), (8, 53), (10, 48), (12, 53), (14, 48), (16, 55), (18, 55), (20, 48), (22, 48), (24, 53),
          (26, 48), (28, 55), (30, 48), (32, 53), (34, 55), (o, 55), (o + 1, 48), (o + 3, 36)]
    for b, m in bs:
        bass.append((b, m, 2))
    chord = {48: (64, 67), 53: (65, 69), 55: (62, 67), 36: (64, 67)}
    for b, m in bs:
        if b < o:
            stabs.append((b + 0.5, chord[m], 1))
            stabs.append((b + 1.5, chord[m], 1))
    b = 0.5
    while b < TOTAL_BEATS - 0.5:
        shakes.append((b, 0.5 if (b % 1) else 0.8))
        b += 1.0
    return mel, bass, stabs, shakes


def music():
    import synth
    mel, bass, stabs, shakes = music_notes()
    return synth.render_notes(mel, bass, stabs, shakes, DURATION, BEAT)


def letter_index(t):
    """Chi so chu dang doc (giu sang qua nhip nghi). -1 neu chua toi."""
    cur = -1
    for i, (ch, b, m, d) in enumerate(LETTERS):
        if t >= b * BEAT - 0.02:
            cur = i
    return cur


class AlphabetRenderer(R.Renderer):
    STRIP_Y = 100
    STEP = 68

    def __init__(self):
        self.texts = {}
        self.colors = [R.pastel(INTRO_HUE)] + [R.pastel(h) for h in HUES] + [R.pastel(OUTRO_HUE)]
        self.bounds = [INTRO_BEATS * BEAT] + [e * BEAT for e in PHRASE_ENDS]
        self.pics = {ch: Image.open(ROOT / 'assets' / 'images' / d / f'{n}.webp').convert('RGBA').resize((520, 520), Image.LANCZOS)
                     for ch, (d, n, w) in PICS.items()}
        self.strip_font = ImageFont.truetype(str(FONT), 54)
        rng = random.Random(7)
        self.dots = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(18, 55), rng.uniform(10, 26), rng.uniform(0, 6.28))
                     for _ in range(16)]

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
        cur = letter_index(t)
        if t < intro_end:
            self.draw_intro(im, t, intro_end)
        elif t >= outro_start:
            self.draw_outro(im, t - outro_start)
        else:
            self.draw_letter(im, t, cur)
        self.draw_strip(im, bg, t, -1 if t >= outro_start else cur, t < intro_end)
        return im

    def draw_strip(self, im, bg, t, cur, intro):
        d = ImageDraw.Draw(im)
        x0 = W / 2 - 12.5 * self.STEP
        soft = R.mix_c(R.TEXT_DARK, bg, 0.22)
        for k, ch in enumerate(string.ascii_uppercase):
            cx = x0 + k * self.STEP
            if intro:
                p = (t - 0.4 - 0.05 * k) / 0.3
                if p <= 0:
                    continue
            if k == cur:
                d.rounded_rectangle((cx - 31, self.STRIP_Y - 44, cx + 31, self.STRIP_Y + 44), radius=18, fill=R.TEXT_DARK)
                d.text((cx, self.STRIP_Y), ch, font=self.strip_font, fill=(255, 255, 255), anchor='mm')
            else:
                d.text((cx, self.STRIP_Y), ch, font=self.strip_font, fill=soft if (cur >= 0 and k > cur) else R.TEXT_DARK, anchor='mm')

    def draw_intro(self, im, t, end):
        fade = 1 - R.smooth((t - (end - 0.4)) / 0.4)
        self.paste_scaled(im, self.text_layer('Alphabet', 240), W / 2, 460, R.ease_out_back((t - 0.3) / 0.45), fade)
        self.paste_scaled(im, self.text_layer('A B C', 160), W / 2, 760, R.ease_out_back((t - 1.0) / 0.45), fade)

    def draw_outro(self, im, u):
        self.paste_scaled(im, self.text_layer('Great job!', 240), W / 2, 460, R.ease_out_back((u - 0.15) / 0.4), 1.0)
        self.paste_scaled(im, self.text_layer('A to Z', 160), W / 2, 760 + 8 * math.sin(2 * math.pi * 0.9 * u),
                          R.ease_out_back((u - 0.5) / 0.4), 1.0)

    def draw_letter(self, im, t, i):
        ch, b, m, dur = LETTERS[i]
        u = t - b * BEAT
        s = 1.0 + (0.05 * math.sin(math.pi * (t - (b * BEAT - LEAD)) / 0.5) if 0 <= t - (b * BEAT - LEAD) < 0.5 else 0.0)
        nxt = (LETTERS[i + 1][1] * BEAT) if i + 1 < len(LETTERS) else OUTRO_START_BEAT * BEAT
        al = 1.0 - R.smooth((t - (nxt - 0.12)) / 0.12) if nxt - t < 0.12 else 1.0
        label = ch.upper() + ch
        self.paste_scaled(im, self.text_layer(label, 520), 600, 540, R.ease_out_back(u / 0.35) * s, al)
        bob = 8 * math.sin(2 * math.pi * 0.8 * t)
        self.paste_scaled(im, self.pics[ch], 1370, 520 + bob, 0.5 + 0.5 * R.ease_out_back((u - 0.1) / 0.45), R.smooth((u - 0.1) / 0.3) * al)
        self.paste_scaled(im, self.text_layer(PICS[ch][2], 130), 1370, 905, R.ease_out_back((u - 0.25) / 0.4), al)


def make_renderer():
    return AlphabetRenderer()
