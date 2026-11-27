"""assets-src/images/**.png -> assets/images/**.webp RGBA: tách nền, khử viền sáng, tràn màu mép, căn khung 5% padding.
Dùng:
  python transparent.py [tol] [chuỗi-lọc-tên]
  python transparent.py --src <dir> --dst <dir> [--tol 10] [--only substr] [--size 1024] [--pad 0.05] [--quality 90] [--stale]
  python transparent.py --reoptimize-rgba <dir> [--skip-src <src_dir>] [--size 1024] [--pad 0.05] [--quality 90] [--force]
"""
import argparse
import pathlib
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC_DEFAULT = ROOT / "assets-src/images"
DST_DEFAULT = ROOT / "assets/images"
TOL_DEFAULT = 10.0
# Ảnh có bóng đổ sáng lớn cần ngưỡng cao hơn (vật màu đậm, không lo xoá nhầm phần trắng).
OVERRIDES = {"fruits-food/banana": 55.0, "fruits-food/grapes": 55.0, "fruits-food/bread": 55.0}


def extract_alpha(rgb: np.ndarray, tol: float) -> tuple[np.ndarray, np.ndarray]:
    """Tách nền bằng flood-fill từ viền và trả về (alpha [0..1], bg_rgb)."""
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    dist = np.abs(rgb - bg).max(axis=2)
    near = dist <= tol
    # Bịt khe hở của nét viền để nền không "chảy" vào phần lông/thân màu trắng bên trong vật
    seal = ndi.binary_dilation(~near, iterations=4)
    lab, _ = ndi.label(near & ~seal)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(edge))
    # Nới lại phần vừa bịt (tối đa 5px) trong vùng gần màu nền
    bgmask = ndi.binary_dilation(bgmask, iterations=5, mask=near) | bgmask
    alpha = 1.0 - ndi.gaussian_filter(bgmask.astype(np.float32), 0.8)
    alpha = np.clip((alpha - 0.05) / 0.9, 0.0, 1.0)
    # Bỏ các mảnh rời nhỏ (vệt bóng/nét thừa)
    solid = alpha > 0.5
    lab2, n2 = ndi.label(ndi.binary_dilation(solid, iterations=8))
    if n2:
        areas = ndi.sum(solid, lab2, range(1, n2 + 1))
        small = [i + 1 for i, ar in enumerate(areas) if ar < 0.004 * solid.size and ar < 0.1 * areas.max()]
        if small:
            alpha[np.isin(lab2, small)] = 0.0
    return alpha, bg


def decontaminate_and_bleed(
    rgb: np.ndarray,
    alpha: np.ndarray,
    bg: np.ndarray | None = None,
    bleed_px: int = 6,
) -> np.ndarray:
    """Khử màu nền dính trên mép bán trong suốt và tràn màu tiền cảnh ra vùng alpha=0 lân cận."""
    out_rgb = rgb.astype(np.float32).copy()
    a = np.clip(alpha.astype(np.float32), 0.0, 1.0)
    fg_mask = a >= 0.85
    if not fg_mask.any():
        fg_mask = a > 0.5
    if not fg_mask.any():
        return np.zeros((*a.shape, 4), dtype=np.uint8)

    dist_px, idx = ndi.distance_transform_edt(~fg_mask, return_indices=True)
    nearest_rgb = out_rgb[idx[0], idx[1]]

    semi = (a > 0.0) & (a < 1.0)
    if semi.any():
        aa = a[semi][..., None]
        if bg is not None:
            unmatted = np.clip((out_rgb[semi] - (1.0 - aa) * bg) / np.maximum(aa, 0.25), 0.0, 255.0)
            w = np.clip((aa - 0.25) / 0.6, 0.0, 1.0)
            out_rgb[semi] = w * unmatted + (1.0 - w) * nearest_rgb[semi]
        else:
            w = np.clip((aa - 0.35) / 0.55, 0.0, 1.0)
            out_rgb[semi] = w * out_rgb[semi] + (1.0 - w) * nearest_rgb[semi]

    trans = a == 0.0
    bleed = trans & (dist_px <= bleed_px)
    out_rgb[bleed] = nearest_rgb[bleed]
    out_rgb[trans & ~bleed] = 0.0
    return np.dstack([np.clip(np.rint(out_rgb), 0, 255), np.clip(np.rint(a * 255.0), 0, 255)]).astype(np.uint8)


def resize_premul(rgba_arr: np.ndarray, size: tuple[int, int]) -> tuple[np.ndarray, np.ndarray]:
    """Đổi kích thước RGBA theo alpha tiền nhân (premultiplied) để tránh loang viền đen/trắng."""
    f = rgba_arr.astype(np.float32)
    a = f[:, :, 3:4] / 255.0
    pm = f[:, :, :3] * a
    a_im = Image.fromarray(a[:, :, 0] * 255.0, mode="F").resize(size, Image.LANCZOS)
    a_rs = np.clip(np.asarray(a_im, dtype=np.float32) / 255.0, 0.0, 1.0)
    rgb_rs = np.zeros((size[1], size[0], 3), dtype=np.float32)
    for c in range(3):
        ch = Image.fromarray(pm[:, :, c], mode="F").resize(size, Image.LANCZOS)
        rgb_rs[:, :, c] = np.asarray(ch, dtype=np.float32)
    nz = a_rs > 1e-4
    rgb_rs[nz] = np.clip(rgb_rs[nz] / a_rs[nz, None], 0.0, 255.0)
    rgb_rs[~nz] = 0.0
    return rgb_rs, a_rs


def frame_square(
    rgb: np.ndarray,
    alpha: np.ndarray,
    target_size: int = 1024,
    pad_ratio: float = 0.05,
    bg: np.ndarray | None = None,
    bleed_px: int = 6,
) -> Image.Image:
    """Cắt sát đối tượng, căn giữa khung vuông với lề an toàn ~5%, khử viền và tràn màu mép."""
    mask = alpha > (8.0 / 255.0)
    ys, xs = np.where(mask)
    if len(xs) > 0:
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        rgb = rgb[y0:y1, x0:x1]
        alpha = alpha[y0:y1, x0:x1]
    h, w = alpha.shape
    s = max(h, w, 1)
    inner = max(1, round(target_size * (1.0 - 2.0 * pad_ratio)))
    scale = inner / s
    nw = max(1, round(w * scale))
    nh = max(1, round(h * scale))

    rgba_crop = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha * 255.0, 0, 255)]).astype(np.uint8)
    rgb_rs, a_rs = resize_premul(rgba_crop, (nw, nh))
    a_rs[a_rs < (3.0 / 255.0)] = 0.0

    canvas_rgb = np.zeros((target_size, target_size, 3), dtype=np.float32)
    canvas_a = np.zeros((target_size, target_size), dtype=np.float32)
    ox = (target_size - nw) // 2
    oy = (target_size - nh) // 2
    canvas_rgb[oy : oy + nh, ox : ox + nw] = rgb_rs
    canvas_a[oy : oy + nh, ox : ox + nw] = a_rs

    out_arr = decontaminate_and_bleed(canvas_rgb, canvas_a, bg=bg, bleed_px=bleed_px)
    return Image.fromarray(out_arr, "RGBA")


def save_webp(img: Image.Image, dst: pathlib.Path, quality: int = 90, alpha_quality: int = 95) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, "WEBP", quality=quality, alpha_quality=alpha_quality, method=6, exact=False)


def process(
    src: pathlib.Path,
    dst: pathlib.Path,
    tol: float,
    target_size: int = 1024,
    pad_ratio: float = 0.05,
    quality: int = 90,
    alpha_quality: int = 95,
) -> None:
    im = Image.open(src)
    if im.mode == "RGBA":
        arr = np.asarray(im, dtype=np.float32)
        if (arr[:, :, 3] < 250).any():
            alpha = arr[:, :, 3] / 255.0
            out = frame_square(arr[:, :, :3], alpha, target_size=target_size, pad_ratio=pad_ratio, bg=None)
            save_webp(out, dst, quality=quality, alpha_quality=alpha_quality)
            return
    rgb = np.asarray(im.convert("RGB"), dtype=np.float32)
    alpha, bg = extract_alpha(rgb, tol)
    pre = decontaminate_and_bleed(rgb, alpha, bg=bg, bleed_px=6)
    out = frame_square(
        pre[:, :, :3].astype(np.float32),
        pre[:, :, 3].astype(np.float32) / 255.0,
        target_size=target_size,
        pad_ratio=pad_ratio,
        bg=None,
    )
    save_webp(out, dst, quality=quality, alpha_quality=alpha_quality)


def needs_rgba_reoptimize(path: pathlib.Path, target_size: int, pad_ratio: float) -> bool:
    """Kiểm tra WebP RGBA đã tối ưu chuẩn chưa để tránh nén lại mất chất khi chạy lặp."""
    im = Image.open(path)
    if im.size != (target_size, target_size) or "A" not in im.mode:
        return True
    arr = np.asarray(im.convert("RGBA"))
    a = arr[:, :, 3]
    if any(int(a[y, x]) != 0 for x, y in ((0, 0), (-1, 0), (0, -1), (-1, -1))):
        return True
    ys, xs = np.where(a > 8)
    if len(xs) == 0:
        return True
    min_pad = min(xs.min(), target_size - 1 - xs.max(), ys.min(), target_size - 1 - ys.max()) / target_size
    if min_pad < max(0.01, pad_ratio - 0.015):
        return True
    # Nếu góc/vùng xa đối tượng vẫn giữ RGB trắng (255,255,255) từ exact=True cũ -> cần tối ưu lại
    dist_px = ndi.distance_transform_edt(a == 0)
    far_zero = (a == 0) & (dist_px > 10)
    if far_zero.any() and int(arr[far_zero][:, :3].max()) > 12:
        return True
    return False


def reoptimize_rgba_dir(
    target_dir: pathlib.Path,
    skip_src_dir: pathlib.Path | None,
    only: str | None,
    target_size: int,
    pad_ratio: float,
    quality: int,
    alpha_quality: int,
    force: bool,
) -> int:
    src_stems: set[str] = set()
    if skip_src_dir and skip_src_dir.exists():
        src_stems = {p.relative_to(skip_src_dir).with_suffix("").as_posix() for p in skip_src_dir.rglob("*") if p.is_file()}
    n = 0
    for f in sorted(target_dir.rglob("*.webp")):
        rel = f.relative_to(target_dir).with_suffix("").as_posix()
        if only and only not in f.as_posix():
            continue
        if rel in src_stems:
            continue
        if not force and not needs_rgba_reoptimize(f, target_size, pad_ratio):
            continue
        arr = np.asarray(Image.open(f).convert("RGBA"), dtype=np.float32)
        out = frame_square(arr[:, :, :3], arr[:, :, 3] / 255.0, target_size=target_size, pad_ratio=pad_ratio, bg=None)
        save_webp(out, f, quality=quality, alpha_quality=alpha_quality)
        n += 1
    return n


def parse_args(argv: list[str]) -> argparse.Namespace:
    # Hỗ trợ cú pháp cũ: transparent.py [tol] [chuỗi-lọc]
    if argv and not argv[0].startswith("-"):
        ns = argparse.Namespace(
            src=SRC_DEFAULT, dst=DST_DEFAULT, tol=float(argv[0]),
            only=argv[1] if len(argv) > 1 else None,
            size=1024, pad=0.05, quality=90, alpha_quality=95,
            stale=False, reoptimize_rgba=None, skip_src=None, force=False,
        )
        return ns
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=pathlib.Path, default=SRC_DEFAULT)
    ap.add_argument("--dst", type=pathlib.Path, default=DST_DEFAULT)
    ap.add_argument("--tol", type=float, default=None)
    ap.add_argument("--only", type=str, default=None)
    ap.add_argument("--size", type=int, default=1024)
    ap.add_argument("--pad", type=float, default=0.05)
    ap.add_argument("--quality", type=int, default=90)
    ap.add_argument("--alpha-quality", type=int, default=95)
    ap.add_argument("--stale", action="store_true")
    ap.add_argument("--reoptimize-rgba", type=pathlib.Path, default=None)
    ap.add_argument("--skip-src", type=pathlib.Path, default=None)
    ap.add_argument("--force", action="store_true")
    return ap.parse_args(argv)


def main() -> None:
    args = parse_args(sys.argv[1:])
    if args.reoptimize_rgba is not None:
        n = reoptimize_rgba_dir(
            args.reoptimize_rgba, args.skip_src, args.only,
            args.size, args.pad, args.quality, args.alpha_quality, args.force,
        )
        print("done reoptimize", n)
        return
    n = 0
    for f in sorted(args.src.rglob("*.png")):
        if args.only and args.only not in f.as_posix():
            continue
        rel = f.relative_to(args.src).with_suffix("")
        dst = args.dst / rel.with_suffix(".webp")
        if args.stale and dst.exists() and dst.stat().st_mtime > f.stat().st_mtime:
            continue
        tol = args.tol if args.tol is not None else OVERRIDES.get(rel.as_posix(), TOL_DEFAULT)
        process(
            f, dst, tol,
            target_size=args.size, pad_ratio=args.pad,
            quality=args.quality, alpha_quality=args.alpha_quality,
        )
        n += 1
    print("done", n)


if __name__ == "__main__":
    main()
