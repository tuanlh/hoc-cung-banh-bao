"""Dung toan bo clip 'tieng con vat' -> assets-src/video/animals-song.mp4 + ban duyet trong .qa-out/song-pilot/."""
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from timeline import ROOT, DURATION  # noqa: E402
import mix  # noqa: E402
import render  # noqa: E402

OUT = ROOT / 'assets-src' / 'video' / 'animals-song.mp4'
PILOT = ROOT / '.qa-out' / 'song-pilot'


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        raise RuntimeError(' '.join(map(str, cmd)) + '\n' + r.stderr[-600:])


def main():
    t0 = time.time()
    tmp = Path(tempfile.gettempdir()) / 'animals-song'
    tmp.mkdir(exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    PILOT.mkdir(parents=True, exist_ok=True)
    raw, norm = tmp / 'mix_raw.wav', tmp / 'mix_norm.wav'
    print(f'[1/4] nhac + mix ({DURATION:.1f}s)')
    mix.build_mix(raw)
    print('[2/4] loudnorm 2 luot')
    d = mix.loudnorm(raw, norm)
    print('      pass1:', {k: d[k] for k in ('input_i', 'input_tp', 'input_lra')})
    print('[3/4] ve khung + ghep')
    n = render.render_video(norm, OUT, tmp / 'ffmpeg.log')
    print(f'      {n} khung -> {OUT}')
    print('[4/4] ban duyet')
    shutil.copyfile(OUT, PILOT / 'animals-song-preview.mp4')
    run(['ffmpeg', '-y', '-v', 'error', '-i', str(OUT), '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', str(PILOT / 'animals-song-audio.mp3')])
    run(['ffmpeg', '-y', '-v', 'error', '-i', str(OUT), '-vf', 'fps=0.8,scale=320:-1,tile=6x6', '-frames:v', '1', '-update', '1',
         str(PILOT / 'animals-song-contact.jpg')])
    print(f'Xong trong {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
