"""Modal app `teacher-video`: chay InfiniteTalk (ComfyUI headless) tren GPU Modal. v3: DOC 9:16 + toi uu toc do.

Lenh (xem README.md):
  modal run app.py::download_models                       # tai model (ke ca fp8/bf16) vao Volume
  modal run app.py --gpu-check                            # kiem tra image/GPU/node
  modal run app.py --bench --image a.png --wavs a.wav --configs M0,M1,... --out-dir out/bench   # benchmark 1 container GPU
  modal run app.py --image a.png --wavs a.wav,b.wav --out-dir out         # chay that, song song

Bien moi truong (doc luc `modal run` o may local):
  TV_GPU = H100 | A100-80GB | L40S | A100-40GB      TV_CONFIG = ten cau hinh trong CONFIGS (mac dinh DEFAULT_CONFIG)
"""
import math
import os
import re
import subprocess
import sys
import threading
import time
import uuid
import wave
from pathlib import Path

import modal

HERE = Path(__file__).resolve().parent

# ---------------------------------------------------------------- cau hinh
GPU = os.environ.get("TV_GPU", "H100")
DEFAULT_CONFIG = os.environ.get("TV_CONFIG", "M8")
DEFAULT_W, DEFAULT_H = 480, 832  # DOC 9:16 (cung so diem anh voi 832x480)

# Don gia GPU theo giay (USD), lay tu https://modal.com/pricing (2026-11-20). CHI LA UOC TINH:
# chua gom CPU/RAM (nho), thoi gian image-load, 60 s scaledown. Doi chieu bang gia that.
PRICE_PER_SEC = {
    "A100-80GB": 0.000694,  # ~ $2.50/h
    "H100": 0.001097,  # ~ $3.95/h
    "L40S": 0.000542,  # ~ $1.95/h
    "A100-40GB": 0.000583,  # ~ $2.10/h
}


def price_per_sec(gpu: str) -> float:
    return PRICE_PER_SEC.get(gpu.rstrip("!"), PRICE_PER_SEC["A100-80GB"])


# Commit ghim (lay tu ban local luc thu nghiem)
REPOS = [
    ("https://github.com/Comfy-Org/ComfyUI.git", "4ee8e523ba01b0335a5cd20ce9c1e2b684f69521", "ComfyUI"),
    ("https://github.com/kijai/ComfyUI-WanVideoWrapper.git", "a7439db30bed0c5b5fa437d77ae8a7bb220dfd00", "ComfyUI/custom_nodes/ComfyUI-WanVideoWrapper"),
    ("https://github.com/kijai/ComfyUI-KJNodes.git", "aa2b5ea5e7f61b51f5d26d726f23c1d74e951016", "ComfyUI/custom_nodes/ComfyUI-KJNodes"),
    ("https://github.com/kijai/ComfyUI-MelBandRoFormer.git", "92c86854e6654f4aacc97484471af95c98ea16d4", "ComfyUI/custom_nodes/ComfyUI-MelBandRoFormer"),
    ("https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite.git", "4d907bee61e92c2e65af3bd6383a4e4d356126d1", "ComfyUI/custom_nodes/ComfyUI-VideoHelperSuite"),
    ("https://github.com/city96/ComfyUI-GGUF.git", "6ea2651e7df66d7585f6ffee804b20e92fb38b8a", "ComfyUI/custom_nodes/ComfyUI-GGUF"),
]
ROOT = "/root/tv"  # run_workflow.py dung HERE/ComfyUI va HERE/workflows
COMFY = f"{ROOT}/ComfyUI"
MODEL_SUBDIRS = ["diffusion_models", "text_encoders", "vae", "clip_vision", "wav2vec2", "loras"]

# (repo, file trong repo, thu muc volume, kich thuoc byte)
MODELS = [
    ("city96/Wan2.1-I2V-14B-480P-gguf", "wan2.1-i2v-14b-480p-Q5_K_M.gguf", "diffusion_models", 12743654784),
    ("Kijai/WanVideo_comfy_GGUF", "InfiniteTalk/Wan2_1-InfiniteTalk_Single_Q8.gguf", "diffusion_models", 2646330016),
    ("Kijai/MelBandRoFormer_comfy", "MelBandRoformer_fp16.safetensors", "diffusion_models", 456479072),
    ("Kijai/WanVideo_comfy", "umt5-xxl-enc-fp8_e4m3fn.safetensors", "text_encoders", 6731333792),
    ("Kijai/WanVideo_comfy", "Wan2_1_VAE_bf16.safetensors", "vae", 253806278),
    ("Comfy-Org/Wan_2.1_ComfyUI_repackaged", "split_files/clip_vision/clip_vision_h.safetensors", "clip_vision", 1264219396),
    ("Kijai/wav2vec2_safetensors", "wav2vec2-chinese-base_fp16.safetensors", "wav2vec2", 190115368),
    ("Kijai/WanVideo_comfy", "Lightx2v/lightx2v_I2V_14B_480p_cfg_step_distill_rank64_bf16.safetensors", "loras", 738005744),
]
# Them o v3 (kich thuoc xac minh qua HF API 2026-11-20)
MODELS_EXTRA = [
    ("Kijai/WanVideo_comfy_fp8_scaled", "I2V/Wan2_1-I2V-14B-480p_fp8_e4m3fn_scaled_KJ.safetensors", "diffusion_models", 16643349018),
    ("Kijai/WanVideo_comfy_fp8_scaled", "InfiniteTalk/Wan2_1-InfiniteTalk-Single_fp8_e4m3fn_scaled_KJ.safetensors", "diffusion_models", 2713548210),
    ("Comfy-Org/Wan_2.1_ComfyUI_repackaged", "split_files/diffusion_models/wan2.1_i2v_480p_14B_bf16.safetensors", "diffusion_models", 32789894024),
    ("Kijai/WanVideo_comfy", "InfiniteTalk/Wan2_1-InfiniTetalk-Single_fp16.safetensors", "diffusion_models", 5125258232),
]

GGUF_MAIN, GGUF_MT = "wan2.1-i2v-14b-480p-Q5_K_M.gguf", "Wan2_1-InfiniteTalk_Single_Q8.gguf"
FP8_MAIN, FP8_MT = "Wan2_1-I2V-14B-480p_fp8_e4m3fn_scaled_KJ.safetensors", "Wan2_1-InfiniteTalk-Single_fp8_e4m3fn_scaled_KJ.safetensors"
BF16_MAIN, BF16_MT = "wan2.1_i2v_480p_14B_bf16.safetensors", "Wan2_1-InfiniTetalk-Single_fp16.safetensors"

# Cau hinh. "base": None | "best" (cau hinh nhanh nhat da chay trong benchmark nay) | "best_quant" | ten co dinh.
# Cac khoa trong "set" ghi de len base. Khoa cau hinh: model multitalk quant base_prec load fo attn compile merge blocks
_GGUF = dict(model=GGUF_MAIN, multitalk=GGUF_MT, quant="disabled", base_prec="fp16_fast", load="offload_device",
             fo=1, attn="sdpa", compile=0, merge=None, blocks=0)
_FP8 = dict(model=FP8_MAIN, multitalk=FP8_MT, quant="fp8_e4m3fn_scaled", base_prec="fp16_fast", load="main_device",
            fo=0, attn="sdpa", compile=0, merge=None, blocks=-1)
CONFIGS = {
    "M0": dict(desc="baseline cu: GGUF Q5, sdpa, force_offload=True, BlockSwap(0), load offload", set=_GGUF),
    "M1": dict(desc="M0 + force_offload=False, bo BlockSwap, load main_device", set=dict(
        _GGUF, fo=0, blocks=-1, load="main_device")),
    "M2": dict(desc="fp8 scaled (upcast) + sdpa", set=_FP8),
    "M2f": dict(desc="fp8 scaled _fast (fp8 matmul, can sm89+) + sdpa", set=dict(_FP8, quant="fp8_e4m3fn_scaled_fast")),
    "M3s": dict(desc="best_quant + sageattn", base="best_quant", set=dict(attn="sageattn")),
    "M3f": dict(desc="best_quant + flash_attn_2", base="best_quant", set=dict(attn="flash_attn_2")),
    "M5": dict(desc="best fp8 + merge LoRA vao trong so", base="best_fp8", set=dict(merge=1)),
    "M4": dict(desc="best + torch.compile", base="best", set=dict(compile=1)),
    "M6": dict(desc="fp8 scaled _fast + merge LoRA + sdpa (can sm89+)", set=dict(_FP8, quant="fp8_e4m3fn_scaled_fast", merge=1)),
    "M7": dict(desc="M6 + sageattn", set=dict(_FP8, quant="fp8_e4m3fn_scaled_fast", merge=1, attn="sageattn")),
    "M8": dict(desc="M7 + torch.compile", set=dict(_FP8, quant="fp8_e4m3fn_scaled_fast", merge=1, attn="sageattn", compile=1)),
    "A1": dict(desc="fp8 scaled (upcast) + merge + sageattn", set=dict(_FP8, merge=1, attn="sageattn")),
    "A2": dict(desc="A1 + torch.compile", set=dict(_FP8, merge=1, attn="sageattn", compile=1)),
    "B16m": dict(desc="bf16 + merge + sageattn + compile", set=dict(
        model=BF16_MAIN, multitalk=BF16_MT, quant="disabled", base_prec="bf16", load="main_device",
        fo=0, attn="sageattn", compile=1, merge=1, blocks=-1)),
    "B16": dict(desc="bf16 main + fp16 InfiniteTalk (A100), sdpa", set=dict(
        model=BF16_MAIN, multitalk=BF16_MT, quant="disabled", base_prec="bf16", load="main_device",
        fo=0, attn="sdpa", compile=0, merge=None, blocks=-1)),
}

app = modal.App("teacher-video")
volume = modal.Volume.from_name("teacher-video-models", create_if_missing=True)
# Chuyen TV_GPU/TV_CONFIG vao container (module duoc import lai o do) ma khong doi hash image
gpu_env = modal.Secret.from_dict({"TV_GPU": GPU, "TV_CONFIG": DEFAULT_CONFIG})

# ---------------------------------------------------------------- image
CUDA_BASE = "nvidia/cuda:12.8.1-devel-ubuntu22.04"  # co nvcc de build SageAttention 2.x + gcc cho triton/inductor
SAGE_SHA = "d1a57a546c3d395b1ffcbeecc66d81db76f3b4b5"
FLASH_WHL = ("https://github.com/Dao-AILab/flash-attention/releases/download/v2.8.3.post2/"
             "flash_attn-2.8.3.post2+cu12torch2.8cxx11abiFALSE-cp312-cp312-linux_x86_64.whl")

_setup = [f"mkdir -p {ROOT}"]
for url, sha, dest in REPOS:
    _setup.append(f"git clone --filter=blob:none {url} {ROOT}/{dest} && git -C {ROOT}/{dest} checkout {sha}")
_pip = ["python -m pip install -c /root/constraints.txt -r %s/requirements.txt" % COMFY]
for _, _, dest in REPOS[1:]:
    _pip.append(f"python -m pip install -c /root/constraints.txt -r {ROOT}/{dest}/requirements.txt")
_links = [f"rm -rf {COMFY}/models/{s} && ln -s /models/{s} {COMFY}/models/{s}" for s in MODEL_SUBDIRS]
_fast = [
    "python -m pip install ninja packaging wheel setuptools",
    f"(python -m pip install '{FLASH_WHL}' || echo FLASH_ATTN_INSTALL_FAILED)",
    f"git clone https://github.com/thu-ml/SageAttention.git /root/sage && git -C /root/sage checkout {SAGE_SHA}",
    "python /root/sage_patch.py",
    # build 2.x (CUDA kernel) cho A100 (sm80) + H100 (sm90); loi => lui ve ban 1.0.6 (triton thuan)
    "(cd /root/sage && CC=gcc CXX=g++ LDSHARED='g++ -shared' MAX_JOBS=4 EXT_PARALLEL=4 TORCH_CUDA_ARCH_LIST='8.0;9.0' "
    "python -m pip install --no-build-isolation . ) || (echo SAGE2_BUILD_FAILED; python -m pip install sageattention==1.0.6)",
]

image = (
    modal.Image.from_registry(CUDA_BASE, add_python="3.12")
    .apt_install("git", "ffmpeg", "libgl1", "libglib2.0-0", "build-essential", "ninja-build")
    .pip_install(
        "torch==2.8.0",
        "torchvision==0.23.0",
        "torchaudio==2.8.0",
        index_url="https://download.pytorch.org/whl/cu128",
    )
    .add_local_file(str(HERE / "constraints.txt"), "/root/constraints.txt", copy=True)
    .run_commands(*_setup)
    .run_commands(*_pip)
    .pip_install("huggingface_hub[hf_transfer]==0.36.2")
    .run_commands(*_links)
    .add_local_file(str(HERE / "sage_patch.py"), "/root/sage_patch.py", copy=True)
    .run_commands(*_fast)
    .env({"HF_HUB_ENABLE_HF_TRANSFER": "1", "PYTHONUNBUFFERED": "1"})
    # cac file hay sua nam cuoi, copy=False => khong phai build lai image khi sua
    .add_local_file(str(HERE / "run_workflow.py"), f"{ROOT}/run_workflow.py")
    .add_local_dir(str(HERE / "workflows"), f"{ROOT}/workflows")
)

# Image nhe, chi de tai model (CPU)
dl_image = modal.Image.debian_slim(python_version="3.12").pip_install(
    "huggingface_hub[hf_transfer]==0.36.2"
).env({"HF_HUB_ENABLE_HF_TRANSFER": "1"})


# ---------------------------------------------------------------- tai model
@app.function(image=dl_image, volumes={"/models": volume}, timeout=3600, cpu=4, memory=8192)
def download_models(extra: bool = True):
    """Tai model tu HuggingFace vao Volume (extra=True: them fp8 scaled + bf16, ~57 GB); bo qua file da du kich thuoc."""
    import shutil

    from huggingface_hub import hf_hub_download

    tmp = "/models/_tmp"
    t_all = time.time()
    for repo, fn, sub, size in MODELS + (MODELS_EXTRA if extra else []):
        dst = f"/models/{sub}/{os.path.basename(fn)}"
        if os.path.exists(dst) and os.path.getsize(dst) == size:
            print(f"SKIP  {dst} ({size} B)")
            continue
        os.makedirs(f"/models/{sub}", exist_ok=True)
        t0 = time.time()
        p = hf_hub_download(repo, fn, local_dir=tmp)
        got = os.path.getsize(p)
        if got != size:
            raise RuntimeError(f"Sai kich thuoc {fn}: {got} != {size} (HF co the da doi file)")
        os.replace(p, dst)  # cung Volume => doi ten, khong chep lai
        volume.commit()
        print(f"OK    {dst} {got} B in {time.time()-t0:.0f}s", flush=True)
    shutil.rmtree(tmp, ignore_errors=True)
    volume.commit()
    print(f"DONE tai model, tong {time.time()-t_all:.0f}s")


# ---------------------------------------------------------------- ComfyUI helpers (chay trong container)
def _http_json(url, timeout=30, data=None):
    import json
    import urllib.request

    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"} if data is not None else {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        body = r.read()
        return json.loads(body) if body else None


def start_comfy(max_wait=300):
    """Khoi dong ComfyUI headless 127.0.0.1:8188, cho /object_info san sang (tran max_wait giay)."""
    log = open("/tmp/comfy.log", "wb")
    proc = subprocess.Popen(
        [sys.executable, "main.py", "--listen", "127.0.0.1", "--port", "8188", "--disable-auto-launch"],
        cwd=COMFY,
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    t0 = time.time()
    while time.time() - t0 < max_wait:
        if proc.poll() is not None:
            raise RuntimeError(f"ComfyUI thoat som (rc={proc.returncode}):\n{_tail('/tmp/comfy.log', 4000)}")
        try:
            oi = _http_json("http://127.0.0.1:8188/object_info", timeout=10)
            print(f"[comfy] san sang sau {time.time()-t0:.0f}s, {len(oi)} node class", flush=True)
            return proc, oi
        except Exception:
            time.sleep(1)
    proc.kill()
    raise RuntimeError(f"ComfyUI khong san sang sau {max_wait}s:\n{_tail('/tmp/comfy.log', 4000)}")


def _tail(path, n):
    try:
        with open(path, "rb") as f:
            return f.read()[-n:].decode("utf8", "replace")
    except Exception:
        return ""


def _vram_total_mib():
    try:
        out = subprocess.check_output(
            ["nvidia-smi", "--query-gpu=memory.total", "--format=csv,noheader,nounits"], text=True
        )
        return int(out.strip().splitlines()[0])
    except Exception:
        return 0


def _pct(v, p):
    v = sorted(v)
    return v[min(len(v) - 1, int(round(p / 100 * (len(v) - 1))))] if v else None


class GpuSampler(threading.Thread):
    """nvidia-smi -l 1: util.gpu, util.memory, clocks.sm, power.draw, memory.used moi 1 s."""

    Q = "utilization.gpu,utilization.memory,clocks.sm,power.draw,memory.used"

    def __init__(self):
        super().__init__(daemon=True)
        self.rows = []  # (t, util, mutil, clk, power, mem_mib)
        self.proc = None

    def run(self):
        self.proc = subprocess.Popen(
            ["nvidia-smi", f"--query-gpu={self.Q}", "--format=csv,noheader,nounits", "-l", "1"],
            stdout=subprocess.PIPE, text=True)
        for line in self.proc.stdout:
            try:
                v = [float(x) for x in line.strip().split(",")]
                if len(v) == 5:
                    self.rows.append((time.time(), *v))
            except ValueError:
                pass

    def stop(self):
        try:
            self.proc.terminate()
        except Exception:
            pass

    def peak_mem(self):
        return max((r[5] for r in self.rows), default=0)

    def stats(self, intervals):
        """Thong ke tren cac khoang [(t0,t1),...]; tra dict hoac None."""
        rows = [r for r in self.rows if any(a <= r[0] <= b for a, b in intervals)]
        if not rows:
            return None
        col = lambda i: [r[i] for r in rows]  # noqa: E731
        return {"n": len(rows), "util_avg": round(sum(col(1)) / len(rows), 1), "util_p95": _pct(col(1), 95),
                "mem_util_avg": round(sum(col(2)) / len(rows), 1), "clk_avg": round(sum(col(3)) / len(rows)),
                "pwr_avg": round(sum(col(4)) / len(rows)), "pwr_p95": _pct(col(4), 95), "mem_max": max(col(5))}


class LogTail(threading.Thread):
    """Doc /tmp/comfy.log lien tuc, tach theo \\r/\\n, gan moi dong voi thoi diem nhan duoc (stream log ComfyUI)."""

    def __init__(self, path="/tmp/comfy.log"):
        super().__init__(daemon=True)
        self.path, self.lines, self.halt = path, [], threading.Event()

    def run(self):
        pos, buf = 0, b""
        while not self.halt.is_set():
            try:
                with open(self.path, "rb") as f:
                    f.seek(pos)
                    chunk = f.read()
                pos += len(chunk)
                buf += chunk
                parts = re.split(rb"[\r\n]", buf)
                buf = parts.pop()
                now = time.time()
                for p in parts:
                    if p.strip():
                        self.lines.append((now, p.decode("utf8", "replace")))
            except FileNotFoundError:
                pass
            self.halt.wait(0.1)


_TQ = re.compile(r"(\d+)/(\d+) \[[\d:]+<")


def parse_bars(lines, t0, t1):
    """Gom cac dong tqdm thanh 'thanh tien do' hoan chinh: [{desc,N,t0,t1}] trong [t0,t1]."""
    bars, cur = [], None
    for t, text in lines:
        if t < t0 or t > t1:
            continue
        m = _TQ.search(text)
        if not m:
            continue
        n, N = int(m.group(1)), int(m.group(2))
        if cur is None or N != cur["N"] or n < cur["n"]:
            if cur and cur["n"] == cur["N"]:
                bars.append(cur)
            cur = {"desc": re.sub(r"\s*\d+%.*$", "", text[: m.start()]).strip(), "N": N, "n": n, "t0": t, "t1": t}
        cur["n"], cur["t1"] = n, t
    if cur and cur["n"] == cur["N"]:
        bars.append(cur)
    return bars


NODE_NAMES = {"122": "model_loader", "120": "infinitetalk_loader", "241": "t5_encode", "194": "wav2vec_embeds",
              "237": "clip_vision", "129": "vae_loader", "128": "sampler", "131": "video_combine",
              "301": "melband_loader", "302": "melband", "300": "wav2vec_loader", "281": "img_resize",
              "238": "clip_loader", "138": "lora_select"}


def analyze(trace, tail, gpu, steps):
    """Gop trace websocket (thoi gian node) + log tqdm + nvidia-smi => dict cac giai doan."""
    ev = trace["events"]
    segs, cur, t_cur = {}, None, None
    for t, ty, d in ev:
        if ty == "executing":
            if cur is not None:
                segs.setdefault(cur, []).append((t_cur, t))
            cur, t_cur = d.get("node"), t
        elif ty in ("execution_success", "execution_error") and cur is not None:
            segs.setdefault(cur, []).append((t_cur, t))
            cur = None
    nodes = {NODE_NAMES.get(k, k): round(sum(b - a for a, b in v), 2) for k, v in segs.items()}
    sampler = segs.get("128", [(trace["t_submit"], trace["t_done"])])
    s0, s1 = sampler[0][0], sampler[-1][1]
    bars = [b for b in parse_bars(tail.lines, s0 - 1, s1 + 1) if b["N"] == steps]
    win_dur = [round(b["t1"] - b["t0"], 2) for b in bars]
    starts = [b["t0"] for b in bars] + [s1]
    win_period = [round(starts[i + 1] - starts[i], 2) for i in range(len(bars))]
    inbar = [(b["t0"], b["t1"]) for b in bars]
    other = []  # phan sampler khong nam trong thanh tien do (VAE decode, nap/offload model, ...)
    t = s0
    for a, b in sorted(inbar) + [(s1, s1)]:
        if a > t:
            other.append((t, a))
        t = max(t, b)
    g = {"all": gpu.stats([(trace["t_submit"], trace["t_done"])]), "sampler": gpu.stats([(s0, s1)]),
         "sampling_steps": gpu.stats(inbar) if inbar else None, "sampler_other": gpu.stats(other) if other else None}
    return {"total_s": round(trace["t_done"] - trace["t_submit"], 2), "nodes": nodes, "windows": len(bars),
            "win_sample_s": win_dur, "win_period_s": win_period,
            "step_s": round(sum(win_dur) / (len(win_dur) * steps), 2) if win_dur else None, "gpu": g,
            "errors": [e for e in ev if e[1] in ("trace_error", "execution_error")][:2]}


def prefetch_files(paths, threads=16, chunk=64 << 20):
    """Doc song song cac file model tu Volume de nap vao page cache; tra (bytes, giay)."""
    from concurrent.futures import ThreadPoolExecutor

    jobs = []
    for p in paths:
        try:
            sz = os.path.getsize(p)
        except OSError:
            continue
        jobs += [(p, off, min(chunk, sz - off)) for off in range(0, sz, chunk)]

    def rd(j):
        p, off, n = j
        with open(p, "rb", buffering=0) as f:
            f.seek(off)
            left = n
            while left > 0:
                b = f.read(min(left, 8 << 20))
                if not b:
                    break
                left -= len(b)
        return n

    t0 = time.time()
    with ThreadPoolExecutor(threads) as ex:
        total = sum(ex.map(rd, jobs))
    return total, time.time() - t0


def model_paths(cfg):
    files = [f"/models/{sub}/{os.path.basename(fn)}" for _, fn, sub, _ in MODELS
             if not fn.endswith((".gguf",)) or os.path.basename(fn) in (cfg["model"], cfg["multitalk"])]
    files += [f"/models/diffusion_models/{cfg['model']}", f"/models/diffusion_models/{cfg['multitalk']}"]
    return sorted(set(files))


def resolve_cfg(name, results):
    """Gop base + set => dict day du. results: {ten: {'ok':bool,'t2':float,'cfg':dict}}."""
    spec = CONFIGS[name]
    base = spec.get("base")
    ok = {k: v for k, v in results.items() if v.get("ok")}
    cfg = {}
    if base == "best_quant":
        cand = [k for k in ("M2", "M2f") if k in ok]
        if not cand:
            raise RuntimeError("chua co ket qua M2/M2f de chon best_quant")
        cfg = dict(ok[min(cand, key=lambda k: ok[k]["t2"])]["cfg"])
    elif base == "best_fp8":
        cand = [k for k in ok if ok[k]["cfg"]["quant"].startswith("fp8") and not ok[k]["cfg"].get("compile")]
        if not cand:
            raise RuntimeError("chua co ket qua fp8 de chon best_fp8")
        cfg = dict(ok[min(cand, key=lambda k: ok[k]["t2"])]["cfg"])
    elif base == "best":
        cand = [k for k in ok if not ok[k]["cfg"].get("compile")]
        if not cand:
            raise RuntimeError("chua co ket qua nao de chon best")
        cfg = dict(ok[min(cand, key=lambda k: ok[k]["t2"])]["cfg"])
    elif base:
        cfg = dict(CONFIGS[base]["set"])
    cfg.update(spec["set"] if not base else spec["set"])
    return cfg


def build_cmd(cfg, img_p, wav_p, out_p, frames, width, height, seed, steps, trace_p, prompt=None, timeout=900):
    cmd = [
        sys.executable, f"{ROOT}/run_workflow.py",
        "--image", img_p, "--wav", wav_p, "--frames", str(frames),
        "--width", str(width), "--height", str(height), "--seed", str(seed), "--steps", str(steps),
        "--scheduler", "euler", "--attention", cfg["attn"], "--blocks", str(cfg["blocks"]),
        "--shift", "11", "--cfg", "1", "--window", "81",
        "--model", cfg["model"], "--multitalk", cfg["multitalk"], "--quant", cfg["quant"],
        "--base-precision", cfg["base_prec"], "--load-device", cfg["load"],
        "--force-offload", str(cfg["fo"]), "--compile", str(cfg["compile"]),
        "--out", out_p, "--trace", trace_p, "--timeout", str(timeout),
    ]
    if cfg.get("merge") is not None:
        cmd += ["--merge-lora", str(cfg["merge"])]
    if prompt:
        cmd += ["--prompt", prompt]
    return cmd


class Rig:
    """ComfyUI + lay mau GPU + tail log, dung chung cho benchmark va generate."""

    def __init__(self):
        self.t0 = time.time()
        self.gpu = GpuSampler()
        self.gpu.start()
        self.proc = None
        self.tail = None
        self.boot_s = 0.0

    def start(self):
        t = time.time()
        self.proc, _ = start_comfy(300)
        self.tail = LogTail()
        self.tail.start()
        self.boot_s = time.time() - t

    def alive(self):
        return self.proc is not None and self.proc.poll() is None

    def restart(self):
        if self.tail:
            self.tail.halt.set()
        try:
            self.proc.kill()
        except Exception:
            pass
        self.start()

    def free(self):
        try:
            _http_json("http://127.0.0.1:8188/free", data={"unload_models": True, "free_memory": True})
        except Exception as e:
            print("[rig] /free loi:", e)
        time.sleep(2.0)

    def run_once(self, cfg, img_p, wav_p, out_p, frames, width, height, seed, steps, prompt=None, timeout=900):
        """Chay 1 prompt; tra dict gom stats phan tich (hoac nem RuntimeError kem log)."""
        import json

        trace_p = out_p + ".trace.json"
        cmd = build_cmd(cfg, img_p, wav_p, out_p, frames, width, height, seed, steps, trace_p, prompt, timeout)
        t = time.time()
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout + 60)
        wall = time.time() - t
        if r.returncode != 0:
            raise RuntimeError(f"run_workflow rc={r.returncode}\nSTDOUT:{r.stdout[-1800:]}\nSTDERR:{r.stderr[-800:]}\n"
                               f"COMFY:{_tail('/tmp/comfy.log', 2500)}")
        tr = json.load(open(trace_p))
        an = analyze(tr, self.tail, self.gpu, steps)
        an["wall_s"] = round(wall, 2)
        return an


def _fmt_stats(g):
    if not g:
        return "n/a"
    return (f"util {g['util_avg']}% (p95 {g['util_p95']}) memutil {g['mem_util_avg']}% sm {g['clk_avg']}MHz "
            f"P {g['pwr_avg']}W (p95 {g['pwr_p95']}) mem<= {g['mem_max']:.0f}MiB n={g['n']}")


def print_run(tag, an, video_s):
    print(f"--- {tag}: total {an['total_s']}s  (video {video_s:.1f}s)  nodes: {an['nodes']}", flush=True)
    print(f"    windows={an['windows']} sampling_bar_s={an['win_sample_s']} window_period_s={an['win_period_s']} "
          f"s/step={an['step_s']}", flush=True)
    for k, g in an["gpu"].items():
        print(f"    GPU[{k}] {_fmt_stats(g)}", flush=True)


def _wav_seconds(path):
    with wave.open(path, "rb") as w:
        return w.getnframes() / float(w.getframerate())


# ---------------------------------------------------------------- build image / kiem tra goi (CPU, re)
@app.function(image=image, timeout=600)
def image_info():
    """Chi build image tren CPU roi in phien ban sageattention/flash-attn/triton va co import duoc khong."""
    out = subprocess.run([sys.executable, "-m", "pip", "list", "--format=freeze"], capture_output=True, text=True).stdout
    print([l for l in out.splitlines() if l.split("==")[0].lower() in ("torch", "triton", "sageattention", "flash-attn", "flash_attn", "aiohttp")])
    for m in ("sageattention", "flash_attn", "triton"):
        try:
            __import__(m)
            print("import", m, "OK")
        except Exception as e:
            print("import", m, "LOI", repr(e)[:300])
    print(subprocess.run("gcc --version | head -1; nvcc --version | tail -2", shell=True, capture_output=True, text=True).stdout)


# ---------------------------------------------------------------- GPU check (re)
@app.function(image=image, gpu=GPU, volumes={"/models": volume}, timeout=900, max_containers=1, retries=0, secrets=[gpu_env])
def check_gpu():
    """Khong nap model: kiem tra GPU, torch, sage/flash, danh sach file Volume, ComfyUI + node custom."""
    import json

    import torch

    t0 = time.time()
    print(subprocess.run(["nvidia-smi"], capture_output=True, text=True).stdout)
    print("torch", torch.__version__, "cuda", torch.cuda.is_available(), torch.cuda.get_device_name(0))
    q = torch.randn(1, 8, 256, 64, device="cuda", dtype=torch.bfloat16)
    torch.nn.functional.scaled_dot_product_attention(q, q, q)
    print("sdpa OK")
    try:
        from sageattention import sageattn

        o = sageattn(q, q, q, tensor_layout="HND", is_causal=False)
        torch.cuda.synchronize()
        out = subprocess.run([sys.executable, "-m", "pip", "show", "sageattention"], capture_output=True, text=True).stdout
        print("sageattn OK", [l for l in out.splitlines() if l.startswith("Version")], tuple(o.shape))
    except Exception as e:
        print("sageattn LOI", repr(e)[:300])
    try:
        import flash_attn

        print("flash_attn", flash_attn.__version__)
    except Exception as e:
        print("flash_attn LOI", repr(e)[:300])
    try:
        import triton

        print("triton", triton.__version__, "gcc:", subprocess.run(["gcc", "--version"], capture_output=True, text=True).stdout.splitlines()[:1])
    except Exception as e:
        print("triton LOI", repr(e)[:200])
    missing = []
    for repo, fn, sub, size in MODELS + MODELS_EXTRA:
        p = f"/models/{sub}/{os.path.basename(fn)}"
        ok = os.path.exists(p) and os.path.getsize(p) == size
        print(("OK      " if ok else "THIEU   ") + p)
        if not ok:
            missing.append(p)
    proc, oi = start_comfy()
    try:
        wf = json.load(open(f"{ROOT}/workflows/infinitetalk_local_ui.json", encoding="utf8"))
        skip = {"Note", "MarkdownNote", "SetNode", "GetNode"}
        need = sorted({n["type"] for n in wf["nodes"] if n["type"] not in skip})
        absent = [c for c in need if c not in oi]
        print("node class thieu:", absent or "khong")
    finally:
        proc.terminate()
    print(f"check_gpu xong {time.time()-t0:.0f}s; thieu model: {len(missing)}; thieu node: {len(absent)}")
    print(f"~ chi phi check_gpu ≈ ${(time.time()-t0)*price_per_sec(GPU):.3f} (uoc tinh)")
    return {"missing_models": missing, "missing_nodes": absent}


# ---------------------------------------------------------------- benchmark (1 container GPU, nhieu cau hinh)
@app.function(image=image, gpu=GPU, volumes={"/models": volume},
              timeout=int(os.environ.get("TV_BENCH_TIMEOUT", "2400")), max_containers=1, secrets=[gpu_env])
def benchmark(image_bytes: bytes, wav_bytes: bytes, names: list, budget_usd: float = 3.0, frames: int = 153,
              width: int = DEFAULT_W, height: int = DEFAULT_H, steps: int = 4):
    """Chay lan luot cac cau hinh tren cung ComfyUI. Moi cau hinh: run1 (nap model/lam nong/compile) + run2
    (doi seed => chi sampler chay lai; day la so do on dinh). Generator: yield tung ket qua de khong mat khi loi."""
    t_c = time.time()
    price = price_per_sec(GPU)
    d = "/tmp/bench"
    os.makedirs(d, exist_ok=True)
    img_p, wav_p = f"{d}/img.png", f"{d}/a.wav"
    open(img_p, "wb").write(image_bytes)
    open(wav_p, "wb").write(wav_bytes)
    video_s = frames / 25.0
    rig = Rig()
    rig.start()
    ver = subprocess.run([sys.executable, "-m", "pip", "list", "--format=freeze"], capture_output=True, text=True).stdout
    pk = {l.split("==")[0].lower(): l.split("==")[1] for l in ver.splitlines() if "==" in l}
    gname = subprocess.run(["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"], capture_output=True, text=True).stdout.strip()
    yield {"kind": "boot", "gpu": GPU, "gpu_name": gname, "vram": _vram_total_mib(), "boot_comfy_s": round(rig.boot_s, 1),
           "versions": {k: pk.get(k) for k in ("torch", "triton", "sageattention", "flash-attn", "flash_attn")}}
    results, est_next = {}, 150.0
    for name in names:
        spent = (time.time() - t_c) * price
        if spent + est_next * price > budget_usd:
            yield {"kind": "skip", "name": name, "reason": f"ngan sach: da {spent:.2f}$ + uoc {est_next*price:.2f}$ > {budget_usd}$"}
            continue
        t_cfg = time.time()
        try:
            cfg = resolve_cfg(name, results)
        except Exception as e:
            yield {"kind": "skip", "name": name, "reason": f"khong resolve: {e}"}
            continue
        item = {"kind": "config", "name": name, "desc": CONFIGS[name]["desc"], "cfg": cfg, "gpu": GPU}
        mp4 = None
        try:
            if not rig.alive():
                rig.restart()
            rig.free()
            pf_b, pf_s = prefetch_files(model_paths(cfg))
            item["prefetch"] = {"gb": round(pf_b / 1e9, 1), "s": round(pf_s, 1), "gbps": round(pf_b / 1e9 / max(pf_s, 1e-3), 2)}
            print(f"[{name}] prefetch {item['prefetch']}", flush=True)
            out1, out2 = f"{d}/{name}_r1.mp4", f"{d}/{name}_r2.mp4"
            a1 = rig.run_once(cfg, img_p, wav_p, out1, frames, width, height, 42, steps, timeout=900 if cfg["compile"] else 600)
            print_run(f"{name} run1", a1, video_s)
            item["run1"] = a1
            mp4 = open(out1, "rb").read()
            a2 = rig.run_once(cfg, img_p, wav_p, out2, frames, width, height, 43, steps, timeout=600)
            print_run(f"{name} run2", a2, video_s)
            item["run2"] = a2
            mp4 = open(out2, "rb").read()
            t2 = a2["total_s"]
            item["steady"] = {
                "s_per_window": round(sum(a2["win_period_s"]) / len(a2["win_period_s"]), 2) if a2["win_period_s"] else None,
                "step_s": a2["step_s"], "run2_s": t2,
                "gpu_s_per_video_s": round(t2 / video_s, 3), "usd_per_video_s": round(t2 / video_s * price, 6),
                "setup_s": round(a1["total_s"] - t2, 1),
                "util_sampler": (a2["gpu"]["sampler"] or {}).get("util_avg"),
            }
            results[name] = {"ok": True, "t2": t2, "cfg": cfg}
            item["status"] = "ok"
            mem = subprocess.run(["free", "-m"], capture_output=True, text=True).stdout
            print(f"[{name}] RESULT {item['steady']}\n{mem}", flush=True)
        except Exception as e:
            item["status"] = "fail"
            item["error"] = str(e)[-3500:]
            results[name] = {"ok": False}
            print(f"[{name}] FAIL {str(e)[-1500:]}", flush=True)
        item["cfg_elapsed_s"] = round(time.time() - t_cfg, 1)
        est_next = max(est_next * 0.5, item["cfg_elapsed_s"])
        item["container_elapsed_s"] = round(time.time() - t_c, 1)
        item["cost_so_far_usd"] = round((time.time() - t_c) * price, 3)
        item["mp4"] = mp4
        yield item
    yield {"kind": "end", "container_s": round(time.time() - t_c, 1), "est_usd": round((time.time() - t_c) * price, 3)}
    rig.gpu.stop()
    rig.proc.terminate()


# ---------------------------------------------------------------- generate
@app.cls(
    image=image,
    gpu=GPU,
    volumes={"/models": volume},
    timeout=3000,
    max_containers=6,
    scaledown_window=int(os.environ.get("TV_SCALEDOWN", "10")),  # v4: 60 -> 10 s (moi container ban 50 s GPU nhan roi o cuoi)
    retries=0,
    secrets=[gpu_env],
)
class TeacherVideo:
    @modal.enter()
    def boot(self):
        t0 = time.time()
        self.cfg_name = DEFAULT_CONFIG
        self.rig = Rig()
        # nap model tu Volume song song voi luc ComfyUI khoi dong
        th_cfg = dict(CONFIGS[self.cfg_name]["set"])
        self.pf = {}

        def pf():
            b, s = prefetch_files(model_paths(th_cfg))
            self.pf = {"gb": round(b / 1e9, 1), "s": round(s, 1)}

        t = threading.Thread(target=pf)
        t.start()
        self.rig.start()
        t.join()
        self.boot_s = time.time() - t0
        print(f"[boot] {self.boot_s:.1f}s (comfy {self.rig.boot_s:.1f}s, prefetch {self.pf})", flush=True)
        self.boot_billed = False

    @modal.exit()
    def shutdown(self):
        try:
            self.rig.gpu.stop()
            self.rig.proc.terminate()
        except Exception:
            pass

    @modal.method()
    def generate(self, image_bytes: bytes, wav_bytes: bytes, params: dict) -> dict:
        """Tra {'mp4': bytes, 'stats': {...}}."""
        t_start = time.time()
        gpu = params.get("gpu", GPU)
        job = uuid.uuid4().hex[:8]
        d = f"/tmp/job_{job}"
        os.makedirs(d, exist_ok=True)
        img_p, wav_p, out_p = f"{d}/{job}_img.png", f"{d}/{job}_a.wav", f"{d}/out.mp4"
        open(img_p, "wb").write(image_bytes)
        open(wav_p, "wb").write(wav_bytes)
        dur = _wav_seconds(wav_p)
        frames = int(params.get("frames") or 0) or math.ceil(dur * 25) + 1  # giong run_full2.sh
        width, height = params.get("width", DEFAULT_W), params.get("height", DEFAULT_H)
        cfg = dict(CONFIGS[params.get("config") or self.cfg_name]["set"])
        print(f"[{job}] wav={dur:.1f}s frames={frames} {width}x{height} gpu={gpu} config={params.get('config') or self.cfg_name} {cfg}",
              flush=True)
        if not self.rig.alive():
            self.rig.restart()
        t_run = time.time()
        an = self.rig.run_once(cfg, img_p, wav_p, out_p, frames, width, height, params.get("seed", 42),
                               params.get("steps", 4), prompt=params.get("prompt") or None, timeout=2800)
        run_s = time.time() - t_run
        print_run(f"[{job}] run", an, dur)
        mp4 = open(out_p, "rb").read()

        boot_s = 0.0
        if not self.boot_billed:  # tinh thoi gian khoi dong vao job dau cua container nay
            boot_s, self.boot_billed = self.boot_s, True
        total_s = time.time() - t_start
        gpu_s = total_s + boot_s
        stats = {
            "job": job, "gpu": gpu, "config": params.get("config") or self.cfg_name, "audio_s": round(dur, 2),
            "frames": frames, "run_s": round(run_s, 1), "total_s": round(total_s, 1), "boot_s": round(boot_s, 1),
            "gpu_s": round(gpu_s, 1), "vram_peak_mib": self.rig.gpu.peak_mem(), "vram_total_mib": _vram_total_mib(),
            "sec_per_video_sec": round(run_s / dur, 2) if dur else None,
            "est_cost_usd": round(gpu_s * price_per_sec(gpu), 4),
            "nodes": an["nodes"], "windows": an["windows"], "win_period_s": an["win_period_s"], "step_s": an["step_s"],
            "util_sampler": (an["gpu"]["sampler"] or {}).get("util_avg"), "util_all": (an["gpu"]["all"] or {}).get("util_avg"),
        }
        print(f"[{job}] STATS {stats}", flush=True)
        print(f"[{job}] UOC TINH chi phi {gpu}: {gpu_s:.0f}s x ${price_per_sec(gpu):.6f}/s = ${stats['est_cost_usd']:.3f} "
              "(uoc tinh, doi chieu https://modal.com/pricing)", flush=True)
        return {"mp4": mp4, "stats": stats}


    @modal.method()
    def resbench(self, image_bytes: bytes, full_wav: bytes, short_wav: bytes, params: dict, ress: list, budget_usd: float = 0.7):
        """Cung 1 container: 1 lan chay day du (params) roi, cho moi do phan giai, warm (81 khung, compile) + meas (153 khung)."""
        t_c = time.time()
        price = price_per_sec(GPU)
        res = {"full": self.generate.local(image_bytes, full_wav, dict(params)), "rows": [], "boot_s": round(self.boot_s, 1)}
        d = "/tmp/rb"
        os.makedirs(d, exist_ok=True)
        img_p, wav_p = f"{d}/img.png", f"{d}/a.wav"
        open(img_p, "wb").write(image_bytes)
        open(wav_p, "wb").write(short_wav)
        cfg = dict(CONFIGS[self.cfg_name]["set"])
        done = {(params.get("width"), params.get("height"))}  # da compile boi lan chay day du
        for (w, h) in ress:
            if (time.time() - t_c + self.boot_s) * price > budget_usd:
                res["rows"].append({"w": w, "h": h, "skipped": "budget"})
                continue
            row = {"w": w, "h": h}
            t1 = time.time()
            if (w, h) not in done:
                a = self.rig.run_once(cfg, img_p, wav_p, f"{d}/{w}_warm.mp4", 81, w, h, 101, 4, timeout=900)
                row["warm"] = {"total_s": a["total_s"], "bar": a["win_sample_s"], "nodes_sampler": a["nodes"].get("sampler")}
                row["warm_wall_s"] = round(time.time() - t1, 1)
            a = self.rig.run_once(cfg, img_p, wav_p, f"{d}/{w}_meas.mp4", 153, w, h, 102, 4, timeout=900)
            row["meas"] = {"total_s": a["total_s"], "bar": a["win_sample_s"], "period": a["win_period_s"], "step_s": a["step_s"],
                           "nodes": a["nodes"], "util": (a["gpu"]["sampler"] or {}).get("util_avg")}
            res["rows"].append(row)
            print(f"[resbench] {w}x{h} {row}", flush=True)
        res["container_s"] = round(time.time() - t_c + self.boot_s, 1)
        res["est_usd"] = round(res["container_s"] * price, 3)
        return res


# ---------------------------------------------------------------- entrypoint (chay o may local)
def _read_wav(src: bytes):
    import io

    with wave.open(io.BytesIO(src), "rb") as w:
        return w.getparams(), w.readframes(w.getnframes())


def _write_wav(params, data: bytes) -> bytes:
    import io

    buf = io.BytesIO()
    with wave.open(buf, "wb") as o:
        o.setparams(params)
        o.writeframes(data)
    return buf.getvalue()


def _cut_wav(src: bytes, seconds: float) -> bytes:
    params, data = _read_wav(src)
    fs = params.sampwidth * params.nchannels
    return _write_wav(params, data[: int(seconds * params.framerate) * fs])


def _split_wav(src: bytes, n: int) -> list:
    """Chia n doan gan bang nhau; diem cat chon o cho nang luong nho nhat trong +-1.2 s (tranh cat giua tu)."""
    import array

    params, data = _read_wav(src)
    if n <= 1 or params.sampwidth != 2:
        return [src]
    ch, fr = params.nchannels, params.framerate
    a = array.array("h", data)
    total = len(a) // ch
    win = int(0.02 * fr)
    cuts = [0]
    for k in range(1, n):
        c = total * k // n
        lo, hi = max(c - int(1.2 * fr), cuts[-1] + fr), min(c + int(1.2 * fr), total - win)
        best, bi = None, c
        for i in range(lo, hi, win):
            e = sum(abs(x) for x in a[i * ch:(i + win) * ch:ch])
            if best is None or e < best:
                best, bi = e, i
        cuts.append(bi)
    cuts.append(total)
    return [_write_wav(params, data[cuts[i] * ch * 2:cuts[i + 1] * ch * 2]) for i in range(n)]


def _ledger(entry: dict, cap: float = 8.0):
    """Ghi so chi phi uoc tinh cua nhiem vu; in tong tich luy; dung neu vuot tran."""
    import json

    p = HERE / "cost_ledger.jsonl"
    entry = dict(entry, ts=time.strftime("%Y-%m-%d %H:%M:%S"))
    with open(p, "a", encoding="utf8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    tot = sum(json.loads(l).get("usd", 0) for l in open(p, encoding="utf8") if l.strip())
    print(f"[LEDGER] +${entry.get('usd', 0):.3f} ({entry.get('what')}) => TICH LUY ${tot:.2f} / tran ${cap}", flush=True)
    return tot


def _ledger_total() -> float:
    import json

    p = HERE / "cost_ledger.jsonl"
    return sum(json.loads(l).get("usd", 0) for l in open(p, encoding="utf8") if l.strip()) if p.exists() else 0.0


def _bench(image, wav, out_dir, configs, budget, seconds, frames, cap):
    """Benchmark tren 1 container GPU (TV_GPU). wav cat `seconds` giay dau; frames=153 => 2 cua so."""
    import json

    img = Path(image).read_bytes()
    wb = _cut_wav(Path(wav).read_bytes(), seconds)
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    names = [n.strip() for n in configs.split(",") if n.strip()]
    t0 = time.time()
    rows, end_usd = [], None
    try:
        for it in benchmark.remote_gen(img, wb, names, budget, frames):
            k = it["kind"]
            if k == "config":
                if it.get("mp4"):
                    (out / f"{it['gpu']}_{it['name']}.mp4").write_bytes(it.pop("mp4"))
                it.pop("mp4", None)
                (out / f"{it['gpu']}_{it['name']}.json").write_text(json.dumps(it, indent=1, ensure_ascii=False), encoding="utf8")
                rows.append(it)
                print(f"[{it['name']}] {it['status']} {it.get('steady') or it.get('error', '')[-300:]} "
                      f"cum=${it['cost_so_far_usd']}", flush=True)
            else:
                print(f"[{k}] {it}", flush=True)
                if k == "end":
                    end_usd = it["est_usd"]
    finally:
        wall = time.time() - t0
        usd = end_usd if end_usd is not None else wall * price_per_sec(GPU)
        _ledger({"what": f"bench {GPU} {configs}", "usd": usd, "wall_s": round(wall)}, cap)
    pr = price_per_sec(GPU)
    print("\n| cau hinh | GPU | s/buoc | s/cua so | GPU util TB (sampler) | giay GPU/giay video | USD/giay video | setup(s) | trang thai |")
    print("|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        s = r.get("steady") or {}
        print(f"| {r['name']} | {GPU} | {s.get('step_s')} | {s.get('s_per_window')} | {s.get('util_sampler')} | "
              f"{s.get('gpu_s_per_video_s')} | {s.get('usd_per_video_s')} | {s.get('setup_s')} | {r['status']} |")


@app.local_entrypoint()
def main(
    image: str = "",
    wavs: str = "",
    out_dir: str = "out",
    gpu_check: bool = False,
    smoke: bool = False,
    seed: int = 42,
    steps: int = 4,
    width: int = DEFAULT_W,
    height: int = DEFAULT_H,
    prompt: str = "",
    config: str = "",
    split: int = 1,
    cap: float = 8.0,
    bench: bool = False,
    configs: str = "M0,M1,M2,M2f,M3s,M3f,M5,M4",
    budget: float = 3.0,
    bench_wav_seconds: float = 6.2,
    bench_frames: int = 153,
    resbench: bool = False,
    res_list: str = "540x960,720x1280,480x832",
    res_budget: float = 0.7,
):
    """--gpu-check: chi kiem tra GPU/image/node. --smoke: chi wav dau cat 3 s. --split N: chia moi wav thanh N doan."""
    if _ledger_total() >= cap:
        raise SystemExit(f"Da vuot tran chi phi ${cap}; dung.")
    if bench:
        _bench(image, wavs.split(',')[0], out_dir, configs, budget, bench_wav_seconds, bench_frames, cap)
        return
    if gpu_check:
        t0 = time.time()
        print(check_gpu.remote())
        _ledger({"what": f"gpu-check {GPU}", "usd": (time.time() - t0) * price_per_sec(GPU), "wall_s": round(time.time() - t0)}, cap)
        return
    if resbench:
        import json

        img = Path(image).read_bytes()
        full = Path(wavs.split(",")[0]).read_bytes()
        ress = [tuple(int(x) for x in r.split("x")) for r in res_list.split(",")]
        t0 = time.time()
        r = None
        try:
            r = TeacherVideo().resbench.remote(img, full, _cut_wav(full, 6.3), {
                "seed": seed, "steps": steps, "width": width, "height": height, "prompt": prompt, "gpu": GPU,
                "config": config or DEFAULT_CONFIG}, ress, res_budget)
        finally:
            usd = r["est_usd"] if r else (time.time() - t0) * price_per_sec(GPU)
            _ledger({"what": f"spike540 resbench {GPU} {width}x{height} {res_list}", "usd": usd, "wall_s": round(time.time() - t0)}, cap)
        out = Path(out_dir)
        out.mkdir(parents=True, exist_ok=True)
        (out / "part_1.mp4").write_bytes(r["full"].pop("mp4"))
        (out / "resbench.json").write_text(json.dumps(r, indent=1, ensure_ascii=False), encoding="utf8")
        print(json.dumps(r, ensure_ascii=False))
        return
    if not image or not wavs:
        raise SystemExit("Can --image <png> --wavs a.wav[,b.wav...] (hoac --gpu-check)")
    img = Path(image).read_bytes()
    wav_paths = [w.strip() for w in wavs.split(",") if w.strip()]
    wav_data = [Path(p).read_bytes() for p in wav_paths]
    p0 = {"seed": seed, "steps": steps, "width": width, "height": height, "prompt": prompt, "gpu": GPU,
          "config": config or DEFAULT_CONFIG}
    if smoke:
        wav_data = [_cut_wav(wav_data[0], 3.0)]
        p0["frames"] = 81
        print("SMOKE: 1 phan, wav 3 s, 81 khung")
    if split > 1:
        wav_data = [c for w in wav_data for c in _split_wav(w, split)]
        print(f"CHIA NHO: {len(wav_data)} phan")
    params = [dict(p0) for _ in wav_data]

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    total_gpu_s = total_cost = 0.0
    fail = 0
    results = TeacherVideo().generate.map(
        [img] * len(wav_data), wav_data, params, order_outputs=True, return_exceptions=True
    )
    for i, res in enumerate(results, 1):
        if isinstance(res, BaseException):
            fail += 1
            print(f"part_{i}: LOI {res!r}")
            continue
        f = out / f"part_{i}.mp4"
        f.write_bytes(res["mp4"])
        s = res["stats"]
        total_gpu_s += s["gpu_s"]
        total_cost += s["est_cost_usd"]
        print(f"part_{i}: {f} ({len(res['mp4'])/1e6:.1f} MB) audio={s['audio_s']}s run={s['run_s']}s "
              f"x{s['sec_per_video_sec']} vram_peak={s['vram_peak_mib']}MiB gpu_s={s['gpu_s']} ~${s['est_cost_usd']} "
              f"util={s['util_sampler']}% step={s['step_s']}s win={s['win_period_s']}")
    wall = time.time() - t0
    print(f"TONG: wall={wall:.0f}s, GPU-giay={total_gpu_s:.0f}, UOC TINH chi phi=${total_cost:.2f} "
          f"({GPU}; chua gom 60 s scaledown/CPU/RAM; doi chieu dashboard modal.com), loi={fail}")
    _ledger({"what": f"generate {GPU} {p0['config']} parts={len(wav_data)}", "usd": total_cost or wall * price_per_sec(GPU), "wall_s": round(wall)}, cap)
    if fail:
        raise SystemExit(1)
