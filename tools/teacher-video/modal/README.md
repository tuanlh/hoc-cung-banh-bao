# InfiniteTalk tren Modal (app `teacher-video`) - v3: video DOC 9:16, nhanh ~4x

```powershell
cd tools\teacher-video\modal
$env:PYTHONUTF8 = "1"
# chay: .\venv\Scripts\modal.exe run app.py ...   (da dang nhap san; KHONG in/doc token)
```

## Mac dinh moi (v3)
- Kich thuoc **480x832 (doc 9:16)**, anh tham chieu doc `..\ref\teacher_ref.png` (crop giua, khong meo).
- GPU **H100** (`TV_GPU`), cau hinh **M8** (`TV_CONFIG`): fp8 scaled `_fast` (fp8 matmul) + merge LoRA lightx2v
  + `sageattn` (SageAttention 2.2.0, build CUDA sm80/sm90) + `torch.compile` (inductor), `force_offload=False`,
  model giu tren GPU, khong BlockSwap, euler 4 buoc, shift 11, cfg 1, cua so 81 khung.
- Do tren H100 (2 cua so, 480x832): baseline GGUF 4,56 s/buoc -> M8 2,38 s/buoc; ~9,8 -> ~5,1 giay GPU moi giay video.

## Lenh
```powershell
modal run app.py::download_models                 # tai model (GGUF + fp8 scaled + bf16, ~57 GB), chay lai an toan
modal run app.py --gpu-check                      # kiem tra GPU/sage/flash/triton/model/node
# chay that (moi wav = 1 phan, song song, toi da 6 container):
modal run app.py --image ..\ref\teacher_ref.png `
   --wavs ..\out\topics\hello\part_1.wav,..\out\topics\hello\part_2.wav --out-dir ..\out\modal
# benchmark 1 container (chay tuan tu cac cau hinh, 2 cua so/cau hinh; in bang):
$env:TV_GPU="H100"; $env:TV_BENCH_TIMEOUT="1200"
modal run app.py --bench --image ..\ref\teacher_ref.png --wavs ..\out\topics\hello\part_1.wav --configs M1,M2,M3s,M5,M4,M6,M7,M8 --budget 1.5 --out-dir ..\out\bench
```
Co: `--width 480 --height 832` (mac dinh), `--config M1` (chon cau hinh), `--split N` (chia moi wav thanh N doan, cat o cho yen lang),
`--seed --steps --prompt`, `--smoke` (3 s). GPU khac: `$env:TV_GPU="A100-80GB"|"L40S"|"A100-40GB"` (+ `TV_CONFIG=A2` cho A100/L40S).
Cau hinh co san (`CONFIGS` trong app.py): M0 baseline cu | M1 +force_offload off | M2 fp8 | M2f fp8 fast (loi: can merge LoRA) |
M3s +sage | M3f +flash_attn_2 | M5 +merge | M4 +compile | M6/M7/M8 = fp8 fast+merge (+sage, +compile) | A1/A2 (fp8 upcast, A100/L40S) | B16/B16m (bf16).

## So lieu / chi phi
- Moi lenh in `[LEDGER]` va ghi `cost_ledger.jsonl` (uoc tinh = giay GPU x don gia; tran nhiem vu $8, dung neu vuot).
- Don gia: A100-80GB $0.000694/s, H100 $0.001097/s, L40S $0.000542/s, A100-40GB $0.000583/s (uoc tinh, doi chieu dashboard).
- Moi job in bang giai doan: thoi gian node ComfyUI (T5, wav2vec, sampler, combine), cac thanh tien do tqdm (s/buoc, s/cua so),
  nvidia-smi moi 1 s (util, memutil, clock SM, cong suat, VRAM; TB/p95) theo giai doan.
- Image build **mat vai phut moi lan doi lop** (SageAttention build tu nguon ~2,5 phut tren CPU); khong tinh GPU. File `sage_patch.py`
  va `run_workflow.py` la mot phan cua image/app, giu cung thu muc.

## Gia dinh / rui ro
- fp8 `_fast` + merge LoRA nhin tuong duong GGUF/bf16 tren khung mau (chua so PSNR). `torch.compile` them ~30 s cho moi container moi.
- Volume doc ~2-5 GB/s khi am; nap lanh co the cham hon (chua thay > 25 s).
