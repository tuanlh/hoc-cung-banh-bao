"""Ve tung khung 1920x1080@30fps bang PIL, day rawvideo vao ffmpeg cung am thanh."""
import colorsys
import random
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from timeline import (ANIMALS, BEAT, DURATION, EVENTS, FONT, FPS, H, IMG_DIR, INTRO_BEATS, INTRO_HUE,
                      OUTRO_HUE, OUTRO_START_BEAT, SLOT_BEATS, W, slot_start_beat)

TEXT_DARK = (58, 38, 92)
TARGET_Y = 218.0


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def ease_out_back(x, c1=1.70158):
    x = clamp(x)
    c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def pastel(hue):
    """Mau pastel cung do sang cam nhan (Y709 ~ TARGET_Y)."""
    lo, hi = 0.5, 0.99
    for _ in range(30):
        mid = (lo + hi) / 2
        r, g, b = colorsys.hls_to_rgb(hue, mid, 0.7)
        y = 255 * (0.2126 * r + 0.7152 * g + 0.0722 * b)
        if y < TARGET_Y:
            lo = mid
        else:
            hi = mid
    r, g, b = colorsys.hls_to_rgb(hue, (lo + hi) / 2, 0.7)
    return (int(r * 255), int(g * 255), int(b * 255))


def mix_c(a, b, k):
    return tuple(int(round(a[i] + (b[i] - a[i]) * k)) for i in range(3))


class Renderer:
    def __init__(self):
        self.colors = [pastel(INTRO_HUE)] + [pastel(a['hue']) for a in ANIMALS] + [pastel(OUTRO_HUE)]
        self.bounds = [INTRO_BEATS * BEAT] + [(slot_start_beat(i) + SLOT_BEATS) * BEAT for i in range(len(ANIMALS))]
        self.imgs = {a['id']: Image.open(IMG_DIR / f"{a['id']}.webp").convert('RGBA') for a in ANIMALS}
        self.big = {k: v.resize((640, 640), Image.LANCZOS) for k, v in self.imgs.items()}
        self.thumb = {k: v.resize((280, 280), Image.LANCZOS) for k, v in self.imgs.items()}
        self.small = {k: v.resize((200, 200), Image.LANCZOS) for k, v in self.imgs.items()}
        self.texts = {}
        rng = random.Random(7)
        self.dots = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(18, 55), rng.uniform(10, 26), rng.uniform(0, 6.28))
                     for _ in range(16)]
        self.voice_ev = [e for e in EVENTS if e.kind == 'voice']
        self.sfx_ev = [e for e in EVENTS if e.kind == 'sfx']
        self.sfx_dur = {}
        import mix as _m
        for e in self.sfx_ev:
            self.sfx_dur[e.label] = len(_m.load_mono(e.path)) / 44100.0

    def text_layer(self, word, size):
        key = (word, size)
        if key not in self.texts:
            font = ImageFont.truetype(str(FONT), size)
            sw = max(6, size // 22)
            bb = font.getbbox(word, stroke_width=sw)
            pad = 12
            lay = Image.new('RGBA', (bb[2] - bb[0] + 2 * pad, bb[3] - bb[1] + 2 * pad), (0, 0, 0, 0))
            ImageDraw.Draw(lay).text((pad - bb[0], pad - bb[1]), word, font=font, fill=TEXT_DARK,
                                     stroke_width=sw, stroke_fill=(255, 255, 255))
            self.texts[key] = lay
        return self.texts[key]

    def bg_color(self, t):
        for j, b in enumerate(self.bounds):
            if abs(t - b) < 0.25:
                return mix_c(self.colors[j], self.colors[j + 1], smooth((t - (b - 0.25)) / 0.5))
            if t < b:
                return self.colors[j]
        return self.colors[-1]

    @staticmethod
    def paste_scaled(canvas, layer, cx, cy, scale, alpha=1.0):
        if scale <= 0.02 or alpha <= 0.01:
            return
        w = max(1, int(layer.width * scale))
        h = max(1, int(layer.height * scale))
        im = layer.resize((w, h), Image.BICUBIC)
        if alpha < 0.999:
            a = im.getchannel('A').point([int(i * alpha) for i in range(256)])
            im.putalpha(a)
        canvas.paste(im, (int(cx - w / 2), int(cy - h / 2)), im)

    def pulse(self, t, section):
        """He so phong nhe khi doc tu / keu."""
        s = 1.0
        for e in self.voice_ev:
            if e.section == section and 0 <= t - e.t < 0.5:
                s += 0.06 * __import__('math').sin(3.14159 * (t - e.t) / 0.5)
        for e in self.sfx_ev:
            d = self.sfx_dur[e.label]
            if e.section == section and 0 <= t - e.t < d:
                w = __import__('math').sin(3.14159 * (t - e.t) / d)
                s += 0.035 * w * __import__('math').sin(2 * 3.14159 * 4 * (t - e.t))
        return s

    def frame(self, n):
        import math
        t = n / FPS
        bg = self.bg_color(t)
        im = Image.new('RGB', (W, H), bg)
        d = ImageDraw.Draw(im)
        dc = mix_c(bg, (255, 255, 255), 0.35)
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
            i = int((t - intro_end) // (SLOT_BEATS * BEAT))
            i = min(i, len(ANIMALS) - 1)
            self.draw_animal(im, t, i)
        return im

    def draw_animal(self, im, t, i):
        import math
        a = ANIMALS[i]
        st = slot_start_beat(i) * BEAT
        u = t - st
        p = u - 0.1
        sc = (0.55 + 0.45 * ease_out_back(p / 0.6)) * self.pulse(t, i)
        al = smooth(p / 0.4) * (1 - smooth((u - 4.55) / 0.4))
        bob = 8 * math.sin(2 * math.pi * 0.8 * t)
        self.paste_scaled(im, self.big[a['id']], W / 2, 440 + bob, sc, al)
        tv = [e.t for e in self.voice_ev if e.section == i][0]
        q = (t - tv) / 0.35
        if q > 0:
            ts = ease_out_back(q) * (0.5 + 0.5 * 1)
            ts = ease_out_back(q)
            self.paste_scaled(im, self.text_layer(a['word'], 200), W / 2, 905, ts, al if u > 4.0 else 1.0)

    def draw_intro(self, im, t, end):
        fade = 1 - smooth((t - (end - 0.4)) / 0.4)
        q = (t - 0.3) / 0.45
        self.paste_scaled(im, self.text_layer('Animals', 190), W / 2, 185, ease_out_back(q), fade)
        for k, a in enumerate(ANIMALS):
            r, c = divmod(k, 4)
            cx = 960 + (c - 1.5) * 340
            cy = 520 + r * 320
            p = (t - 0.5 - 0.12 * k) / 0.45
            self.paste_scaled(im, self.thumb[a['id']], cx, cy, 0.5 + 0.5 * ease_out_back(p), smooth(p / 0.7) * fade)

    def draw_outro(self, im, u):
        import math
        q = (u - 0.15) / 0.4
        self.paste_scaled(im, self.text_layer('Bye bye!', 230), W / 2, 330, ease_out_back(q), 1.0)
        for k, a in enumerate(ANIMALS):
            cx = 960 + (k - 3.5) * 230
            p = (u - 0.3 - 0.08 * k) / 0.4
            bob = 10 * math.sin(2 * math.pi * 0.9 * u + k)
            self.paste_scaled(im, self.small[a['id']], cx, 760 + bob, 0.5 + 0.5 * ease_out_back(p), smooth(p / 0.6))


def render_video(audio_wav, out_mp4, log_path, renderer=None, duration=None):
    r = Renderer() if renderer is None else renderer
    DURATION = globals()['DURATION'] if duration is None else duration
    nframes = int(round(DURATION * FPS))
    cmd = ['ffmpeg', '-hide_banner', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-i', str(audio_wav), '-map', '0:v', '-map', '1:a',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', str(FPS),
           '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', f'{DURATION:.3f}', str(out_mp4)]
    with open(log_path, 'wb') as lg:
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=lg, stdout=lg)
        try:
            for n in range(nframes):
                p.stdin.write(r.frame(n).tobytes())
            p.stdin.close()
            rc = p.wait(timeout=300)
        except Exception:
            p.kill()
            raise
    if rc != 0:
        raise RuntimeError(f'ffmpeg exit {rc}, xem {log_path}')
    return nframes
