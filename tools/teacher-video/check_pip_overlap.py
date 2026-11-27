#!/usr/bin/env python
"""T292 / TR-004: kiểm PiP camera + thanh trên + nút kết thúc có che mặt cô không.

Ghép khung hình video (9:16) lên khung điện thoại dọc A22 (339x753 dp, cover => cắt ~10% mỗi bên),
vẽ vùng PiP (top 96, right 12, 96x128), thanh trên, nút KẾT THÚC; đo bbox mặt (YuNet qua kornia)
giao với từng vùng. Mặt dò bằng kornia.contrib.FaceDetector (YuNet, trọng số ~400KB tự tải lần đầu
vào cache torch hub; đặt TORCH_HOME để đổi chỗ). Không cần insightface/mediapipe.

Chạy (venv lab):  D:\\teacher-video-lab\\venv\\Scripts\\python.exe tools/teacher-video/check_pip_overlap.py [video ...]
Mặc định quét assets/video/teacher-call/*.mp4. Xuất tools/teacher-video/out/pip-overlap/{<id>.png, report.json, report.md}.
Mã thoát 0 = mọi video đạt faceClearOfPip, 1 = có vi phạm / không dò được mặt đáng tin.
Hàm `check_video(path, ...)` trả dict để 05_qc.py (T227) tích hợp tiêu chí faceClearOfPip.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "tools" / "teacher-video" / "out" / "pip-overlap"

# Hình học khung A22 dọc (dp) và CallScreen/CallTopBar/CallBottomBar.
W_DP, H_DP = 339.0, 753.0
PIP = dict(top=96.0, right=12.0, w=96.0, h=128.0)
END_BTN = 120.0
BOTTOM_PAD_MIN = 24.0
TOPBAR_CONTENT = 8 + 22 + 2 + 19 + 12  # paddingTop(sau insets)+tên+margin+đồng hồ+paddingBottom ~ 63dp
MIN_FACE_SCORE = 0.6
MIN_DETECT_RATE = 0.8  # tỉ lệ khung dò được mặt tối thiểu để kết luận "đáng tin"

# Vùng cấm đề xuất (hiệu chỉnh ở research.md R13).
PIP_ZONE_X_FRAC = 0.62
PIP_ZONE_Y_FRAC = 0.30
HEAD_FRAC = 0.12
BOTTOM_FRAC = 0.20


def zones(inset_top: float, inset_bottom: float) -> dict[str, tuple[float, float, float, float]]:
    """Mỗi vùng là (x0, y0, x1, y1) theo dp."""
    top_bar_h = inset_top + TOPBAR_CONTENT
    bottom_pad = max(BOTTOM_PAD_MIN, inset_bottom + BOTTOM_PAD_MIN)
    btn_y1 = H_DP - bottom_pad
    btn_y0 = btn_y1 - END_BTN
    cx = W_DP / 2
    pip_x1 = W_DP - PIP["right"]
    return {
        "pip": (pip_x1 - PIP["w"], PIP["top"], pip_x1, PIP["top"] + PIP["h"]),
        "pipZone": (W_DP * PIP_ZONE_X_FRAC, 0.0, W_DP, H_DP * PIP_ZONE_Y_FRAC),
        "topBar": (0.0, 0.0, W_DP, top_bar_h),
        "endButton": (cx - END_BTN / 2, btn_y0, cx + END_BTN / 2, btn_y1),
        "headBand": (0.0, 0.0, W_DP, H_DP * HEAD_FRAC),
        "bottomBand": (0.0, H_DP * (1 - BOTTOM_FRAC), W_DP, H_DP),
    }


def _inter_frac(face, z) -> float:
    ix = max(0.0, min(face[2], z[2]) - max(face[0], z[0]))
    iy = max(0.0, min(face[3], z[3]) - max(face[1], z[1]))
    area = max(1e-9, (face[2] - face[0]) * (face[3] - face[1]))
    return ix * iy / area


def _ffprobe_duration(video: Path) -> float:
    exe = shutil.which("ffprobe")
    if exe:
        r = subprocess.run([exe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)],
                           capture_output=True, text=True, timeout=60)
        return float(r.stdout.strip())
    raise RuntimeError("không tìm thấy ffprobe trong PATH")


def extract_frames(video: Path, n: int, tmp: Path) -> list[tuple[float, Path]]:
    dur = _ffprobe_duration(video)
    out = []
    for i in range(n):
        t = dur * (i + 0.5) / n
        p = tmp / f"{video.stem}_{i:02d}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(video), "-frames:v", "1", str(p)],
                       check=True, timeout=120)
        out.append((t, p))
    return out


_DETECTOR = None


def detect_face(bgr: np.ndarray):
    """Trả (x0,y0,x1,y1,score) mặt lớn nhất theo px ảnh nguồn, hoặc None."""
    global _DETECTOR
    import torch
    from kornia.contrib import FaceDetector
    if _DETECTOR is None:
        _DETECTOR = FaceDetector()
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    t = torch.from_numpy(rgb).permute(2, 0, 1).float().unsqueeze(0)
    with torch.no_grad():
        dets = _DETECTOR(t)[0]
    best = None
    for d in dets:
        d = d.tolist()
        score = d[14]
        if score < MIN_FACE_SCORE:
            continue
        x0, y0, x1, y1 = d[0], d[1], d[2], d[3]  # kornia YuNet trả xyxy (đã kiểm bằng mắt trên ảnh)
        if best is None or (x1 - x0) * (y1 - y0) > (best[2] - best[0]) * (best[3] - best[1]):
            best = (x0, y0, x1, y1, score)
    return best


def to_dp(box, src_w: int, src_h: int):
    s = H_DP / src_h  # cover theo chiều cao (video 9:16 hẹp hơn 9:20? ngược lại: rộng hơn khung => cắt hai bên)
    if src_w * s < W_DP:  # video hẹp hơn khung: cover theo chiều rộng
        s = W_DP / src_w
    off_x = (src_w * s - W_DP) / 2
    off_y = (src_h * s - H_DP) / 2
    return (box[0] * s - off_x, box[1] * s - off_y, box[2] * s - off_x, box[3] * s - off_y), s, off_x, off_y


def _draw(img_dp: np.ndarray, zs, face_dp, scale: float):
    ov = img_dp.copy()
    colors = {"pip": (0, 0, 255), "topBar": (0, 165, 255), "endButton": (255, 0, 0)}
    for name, c in colors.items():
        x0, y0, x1, y1 = [int(v * scale) for v in zs[name]]
        cv2.rectangle(ov, (x0, y0), (x1, y1), c, -1)
    img_dp = cv2.addWeighted(ov, 0.35, img_dp, 0.65, 0)
    # vùng cấm đề xuất: nét đứt vàng
    x0, y0, x1, y1 = [int(v * scale) for v in zs["pipZone"]]
    cv2.rectangle(img_dp, (x0, y0), (x1, y1), (0, 255, 255), 1)
    if face_dp is not None:
        fx0, fy0, fx1, fy1 = [int(v * scale) for v in face_dp]
        cv2.rectangle(img_dp, (fx0, fy0), (fx1, fy1), (0, 255, 0), 2)
    return img_dp


def check_video(video: Path, n_frames: int = 8, inset_top: float = 28.0, inset_bottom: float = 24.0,
                png_path: Path | None = None) -> dict:
    zs = zones(inset_top, inset_bottom)
    names = ["pip", "pipZone", "topBar", "endButton", "headBand", "bottomBand"]
    frames_out, tiles = [], []
    scale = 0.5
    with tempfile.TemporaryDirectory(prefix="pipchk-") as td:
        for t, p in extract_frames(video, n_frames, Path(td)):
            bgr = cv2.imread(str(p))
            h, w = bgr.shape[:2]
            face = detect_face(bgr)
            rec = {"t": round(t, 2), "face": None}
            face_dp = None
            s = H_DP / h if w * (H_DP / h) >= W_DP else W_DP / w
            ox, oy = (w * s - W_DP) / 2, (h * s - H_DP) / 2
            canvas = cv2.resize(bgr, (int(w * s), int(h * s)))
            canvas = canvas[int(oy):int(oy + H_DP), int(ox):int(ox + W_DP)]
            if face is not None:
                face_dp, _, _, _ = to_dp(face, w, h)
                rec["face"] = {"scoreYuNet": round(face[4], 3),
                               "bboxDp": [round(v, 1) for v in face_dp],
                               "heightFrac": round((face_dp[3] - face_dp[1]) / H_DP, 3),
                               "overlap": {k: round(_inter_frac(face_dp, zs[k]), 3) for k in names}}
            frames_out.append(rec)
            tile = _draw(cv2.resize(canvas, (int(W_DP * scale), int(H_DP * scale)), interpolation=cv2.INTER_AREA).copy(),
                         zs, face_dp, scale)
            cv2.putText(tile, f"{video.stem} t={t:.0f}s", (4, tile.shape[0] - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)
            tiles.append(tile)
    if png_path and tiles:
        cols = 4
        rows = [np.hstack(tiles[i:i + cols] + [np.zeros_like(tiles[0])] * (cols - len(tiles[i:i + cols]))) for i in range(0, len(tiles), cols)]
        png_path.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(png_path), np.vstack(rows))
    det = [f for f in frames_out if f["face"]]
    rate = len(det) / max(1, len(frames_out))
    mx = {k: max([f["face"]["overlap"][k] for f in det], default=0.0) for k in names}
    # faceClearOfPip: mặt không giao PiP/thanh trên/nút kết thúc ở khung nào (vùng đề xuất pipZone là tham khảo cứng hơn).
    clear = rate >= MIN_DETECT_RATE and all(mx[k] == 0.0 for k in ("pip", "topBar", "endButton"))
    return {"video": video.name, "frames": len(frames_out), "detectRate": round(rate, 2), "maxOverlap": mx,
            "faceClearOfPip": clear, "faceClearOfPipZone": rate >= MIN_DETECT_RATE and mx["pipZone"] == 0.0,
            "reliable": rate >= MIN_DETECT_RATE, "samples": frames_out,
            "png": str(png_path) if png_path else None}


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("videos", nargs="*", type=Path)
    ap.add_argument("--frames", type=int, default=8)
    ap.add_argument("--inset-top", type=float, default=28.0)
    ap.add_argument("--inset-bottom", type=float, default=24.0)
    ap.add_argument("--out", type=Path, default=OUT_DIR)
    a = ap.parse_args()
    vids = a.videos or sorted((ROOT / "assets" / "video" / "teacher-call").glob("*.mp4"))
    if not vids:
        print("Không có video", file=sys.stderr)
        return 1
    results = [check_video(v, a.frames, a.inset_top, a.inset_bottom, a.out / f"{v.stem}.png") for v in vids]
    a.out.mkdir(parents=True, exist_ok=True)
    zs = zones(a.inset_top, a.inset_bottom)
    (a.out / "report.json").write_text(json.dumps({"zonesDp": zs, "results": results}, ensure_ascii=False, indent=1), encoding="utf-8")
    lines = ["# Kiểm PiP không che mặt (T292)", "",
             f"Khung {W_DP:.0f}x{H_DP:.0f} dp, inset trên {a.inset_top}, dưới {a.inset_bottom}; {a.frames} khung/video.", "",
             "| video | dò mặt | giao PiP (max) | giao thanh trên | giao nút kết thúc | giao vùng cấm x>=62% y<=30% | faceClearOfPip |", "|---|---|---|---|---|---|---|"]
    for r in results:
        m = r["maxOverlap"]
        lines.append(f"| {r['video']} | {r['detectRate']:.0%} | {m['pip']:.0%} | {m['topBar']:.0%} | {m['endButton']:.0%} | {m['pipZone']:.0%} | {'ĐẠT' if r['faceClearOfPip'] else 'KHÔNG'} |")
    (a.out / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0 if all(r["faceClearOfPip"] for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
