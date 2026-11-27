"""Kiem tra tu dong clip. Dung: python check_video.py [file.mp4]. exit != 0 neu loi."""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve

sys.path.insert(0, str(Path(__file__).resolve().parent))
from timeline import ROOT, EVENTS, SR  # noqa: E402
from mix import load_mono  # noqa: E402

fails = []


def report(name, ok, detail):
    print(f"[{'OK ' if ok else 'LOI'}] {name}: {detail}")
    if not ok:
        fails.append(name)


def sh(cmd, timeout=300):
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def main():
    f = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'assets-src' / 'video' / 'animals-song.mp4'
    events = EVENTS
    if f.stem == 'numbers-song':
        import song_numbers
        events = song_numbers.EVENTS
    elif f.stem == 'alphabet-song':
        import song_alphabet
        events = song_alphabet.EVENTS
    info = json.loads(sh(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(f)]).stdout)
    v = next(s for s in info['streams'] if s['codec_type'] == 'video')
    a = next(s for s in info['streams'] if s['codec_type'] == 'audio')
    dur = float(info['format']['duration'])
    fr = eval(v['r_frame_rate'])
    report('video h264 1920x1080 yuv420p 30fps', v['codec_name'] == 'h264' and (v['width'], v['height']) == (1920, 1080)
           and v['pix_fmt'] == 'yuv420p' and abs(fr - 30) < 0.01, f"{v['codec_name']} {v['width']}x{v['height']} {v['pix_fmt']} {fr:.2f}fps")
    abr = int(a.get('bit_rate') or info['format']['bit_rate'])
    report('audio AAC >=128k', a['codec_name'] == 'aac' and abr >= 128000, f"{a['codec_name']} {abr // 1000}k")
    report('thoi luong <=60s', dur <= 60, f'{dur:.2f}s')

    r = sh(['ffmpeg', '-hide_banner', '-nostats', '-i', str(f), '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    summ = r.stderr.split('Summary:')[-1]
    li = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summ).group(1))
    tp = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', summ).group(1))
    report('loudness -16+-1 LUFS', abs(li + 16) <= 1, f'{li} LUFS')
    report('true peak <= -1.0 dBTP (muc tieu -1.5, AAC co the lech)', tp <= -1.0, f'{tp} dBTP')

    r = sh(['ffmpeg', '-hide_banner', '-nostats', '-i', str(f), '-an', '-vf',
            'signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'])
    y = np.array([float(x) for x in re.findall(r'YAVG=([\d.]+)', r.stdout)])
    dy = np.abs(np.diff(y)) / 255 * 100
    report('YAVG nhay giua khung <=10%', dy.max() <= 10, f'max {dy.max():.3f}% ({len(y)} khung)')
    report('khong khung toan den/trang', y.min() > 20 and y.max() < 235, f'YAVG {y.min():.1f}..{y.max():.1f}')
    # dao chieu sang/toi: zigzag co hysteresis 3 don vi YAVG (~1.2%)
    ext, direc, last = [], 0, y[0]
    for i, val in enumerate(y):
        if direc >= 0 and val < last - 3:
            if direc == 1:
                ext.append(i)
            direc, last = -1, val
        elif direc <= 0 and val > last + 3:
            if direc == -1:
                ext.append(i)
            direc, last = 1, val
        elif (direc >= 0 and val > last) or (direc <= 0 and val < last):
            last = val
    worst = max((sum(1 for e in ext if s <= e < s + 30) for s in range(len(y))), default=0)
    report('dao chieu sang/toi <=3 lan/giay', worst <= 3, f'toi da {worst} lan/cua so 1s; sai khac YAVG {y.max() - y.min():.1f}/255')

    # lech phach: tuong quan clip goc voi am thanh trong file
    ra = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                        capture_output=True, timeout=120).stdout
    au = np.frombuffer(ra, dtype=np.float32).astype(np.float64)
    worst_off, rows = 0.0, []
    for e in events:
        clip = load_mono(e.path)
        s0 = max(0, int((e.t - 0.3) * SR))
        win = au[s0: int((e.t + len(clip) / SR + 0.3) * SR)]
        c = fftconvolve(win, clip[::-1], mode='valid')
        off = (s0 + int(np.argmax(c))) / SR - e.t
        worst_off = max(worst_off, abs(off))
        rows.append(f'{e.label}@{e.t:.2f}:{off * 1000:+.0f}ms')
    report('khop moc giong/sfx voi timeline (<=30ms)', worst_off <= 0.03, f'lech toi da {worst_off * 1000:.0f}ms')
    print('   ' + ' '.join(rows))
    print('KET QUA:', 'DAT' if not fails else 'LOI -> ' + ', '.join(fails))
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
