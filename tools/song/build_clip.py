"""Dung clip 'numbers' hoac 'alphabet': python build_clip.py numbers|alphabet
-> assets-src/video/<ten>-song.mp4 + .qa-out/song-pilot/ (preview, audio mp3, contact sheet 6x6)."""
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from timeline import ROOT  # noqa: E402
import mix  # noqa: E402
import render  # noqa: E402

PILOT = ROOT / '.qa-out' / 'song-pilot'


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        raise RuntimeError(' '.join(map(str, cmd)) + '\n' + r.stderr[-600:])


def main():
    name = sys.argv[1]
    mod = __import__({'numbers': 'song_numbers', 'alphabet': 'song_alphabet'}[name])
    clip = f'{name}-song'
    t0 = time.time()
    tmp = Path(tempfile.gettempdir()) / clip
    tmp.mkdir(exist_ok=True)
    mod.OUT.parent.mkdir(parents=True, exist_ok=True)
    PILOT.mkdir(parents=True, exist_ok=True)
    raw, norm = tmp / 'mix_raw.wav', tmp / 'mix_norm.wav'
    print(f'[1/4] nhac + mix ({mod.DURATION:.1f}s)')
    mix.build_mix(raw, events=mod.EVENTS, duration=mod.DURATION, music=mod.music())
    print('[2/4] loudnorm 2 luot')
    d = mix.loudnorm(raw, norm)
    print('      pass1:', {k: d[k] for k in ('input_i', 'input_tp', 'input_lra')})
    print('[3/4] ve khung + ghep')
    n = render.render_video(norm, mod.OUT, tmp / 'ffmpeg.log', renderer=mod.make_renderer(), duration=mod.DURATION)
    print(f'      {n} khung -> {mod.OUT}')
    print('[4/4] ban duyet')
    shutil.copyfile(mod.OUT, PILOT / f'{clip}-preview.mp4')
    run(['ffmpeg', '-y', '-v', 'error', '-i', str(mod.OUT), '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', str(PILOT / f'{clip}-audio.mp3')])
    fps = 36 / mod.DURATION
    run(['ffmpeg', '-y', '-v', 'error', '-i', str(mod.OUT), '-vf', f'fps={fps:.4f},scale=320:-1,tile=6x6', '-frames:v', '1', '-update', '1',
         str(PILOT / f'{clip}-contact.jpg')])
    print(f'Xong trong {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
