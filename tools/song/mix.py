"""Dat giong doc/sfx len nhac, ducking -8 dB, loudnorm 2 luot (-16 LUFS, TP -1.5)."""
import json
import re
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import gaussian_filter1d

from timeline import SR, DURATION, EVENTS
from synth import render_music

VOICE_RMS_DB = -19.0
SFX_RMS_DB = -21.0
MUSIC_RMS_DB = -25.0
DUCK_DB = -8.0


def load_mono(path):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'],
                       capture_output=True, timeout=60, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64)


def _rms_active(x):
    m = np.abs(x) > 0.02 * max(1e-9, np.abs(x).max())
    return float(np.sqrt(np.mean(x[m] ** 2))) if m.any() else 1e-6


def _scale_to(x, db):
    g = 10 ** (db / 20) / _rms_active(x)
    y = x * g
    pk = np.abs(y).max()
    if pk > 0.85:
        y *= 0.85 / pk
    return y


def build_mix(out_wav, events=None, duration=None, music=None):
    """Mac dinh: clip animals. Clip khac truyen events/duration/music (mang float (N,2) da tong hop)."""
    events = EVENTS if events is None else events
    duration = DURATION if duration is None else duration
    n = int(duration * SR)
    music = render_music() if music is None else music
    music *= 10 ** (MUSIC_RMS_DB / 20) / float(np.sqrt(np.mean(music ** 2)))
    speech = np.zeros(n)
    mask = np.zeros(n)
    for e in events:
        x = load_mono(e.path)
        x = _scale_to(x, VOICE_RMS_DB if e.kind == 'voice' else SFX_RMS_DB)
        # fade 5ms dau/cuoi tranh click
        f = int(0.005 * SR)
        x[:f] *= np.linspace(0, 1, f)
        x[-f:] *= np.linspace(1, 0, f)
        i = int(round(e.t * SR))
        j = min(n, i + len(x))
        speech[i:j] += x[: j - i]
        mask[max(0, i - int(0.08 * SR)): j + int(0.12 * SR)] = 1.0
    env = gaussian_filter1d(mask, sigma=0.10 * SR)
    env = np.clip(env * 1.15, 0, 1)
    gain = 10 ** (DUCK_DB * env / 20)
    mix = music * gain[:, None] + speech[:, None]
    # fade out 0.9s cuoi
    fo = int(0.9 * SR)
    mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
    mix = np.clip(mix, -0.99, 0.99)
    sf.write(out_wav, mix, SR, subtype='PCM_16')
    return mix


def loudnorm(in_wav, out_wav, target=-16.0, tp=-1.5, lra=11):
    base = f'loudnorm=I={target}:TP={tp}:LRA={lra}'
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(in_wav), '-af', base + ':print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True, timeout=120)
    m = re.findall(r'\{[^{}]*\}', r.stderr)
    if not m:
        raise RuntimeError('loudnorm pass1 loi:\n' + r.stderr[-800:])
    d = json.loads(m[-1])
    af = (f"{base}:measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}"
          f":measured_thresh={d['input_thresh']}:offset={d['target_offset']}:linear=true:print_format=summary")
    r2 = subprocess.run(['ffmpeg', '-hide_banner', '-y', '-i', str(in_wav), '-af', af, '-ar', str(SR), '-c:a', 'pcm_s16le', str(out_wav)],
                        capture_output=True, text=True, timeout=120)
    if r2.returncode != 0:
        raise RuntimeError('loudnorm pass2 loi:\n' + r2.stderr[-800:])
    return d
