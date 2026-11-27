# tools/teacher-video

Sản xuất 6 video cuộc gọi cô giáo (Teacher Anna, AI): kịch bản JSON -> TTS Azure -> chia phần <= 33 s -> InfiniteTalk trên Modal -> ghép -> `content/teacher-call/manifest.json`.

## Cấu trúc
- `scripts/<topic>.json` kịch bản đã duyệt (+ `SCRIPTS_REVIEW.md`); `ref/teacher_ref.png` ảnh tham chiếu dọc.
- `pipeline/` `content.py` (sinh kịch bản), `build.py` (TTS + chia phần + `cues.json`), `check.py`, `gen_review.py`, `azure_tts.py`, `06_manifest.py`.
- `modal/` app Modal `teacher-video` (xem `modal/README.md`), `cost_ledger.jsonl` (chi phí từng lượt).
- `voice-config.json`: Azure `en-US-AvaMultilingualNeural`, rate -10%. Khoá chỉ đọc từ `.env.tools` ở gốc repo (hoặc `TV_ENV_FILE`); không commit, không in.
- `out/` (bị .gitignore): `out/topics/<topic>/` (wav, `parts.json`, `cues.json`), `out/modal/` (clip sinh). Đổi bằng `TV_OUT_TOPICS`.

## Chạy (từ gốc repo, Python có numpy, soundfile)
1. `python tools/teacher-video/pipeline/build.py [topic ...]` -> TTS Azure (cache `pipeline/_azure_cache`) + `cues.json`.
2. `python tools/teacher-video/pipeline/check.py` kiểm kịch bản.
3. Sinh video: `modal run tools/teacher-video/modal/app.py ...` (xem `modal/README.md`; GPU H100, cấu hình M8, 480x832 -> bản cuối 528x960).
4. Ghép/encode H.264 yuv420p 25 fps + AAC, đặt vào `assets/video/teacher-call/<topic>.mp4`.
5. `python tools/teacher-video/pipeline/06_manifest.py --cues-root <thư mục chứa <topic>/cues.json>` -> ghi manifest (ffprobe + mốc goodbye).

## Chi phí Modal
Ghi mỗi lượt vào `modal/cost_ledger.jsonl`. Đo: ~5,15 s GPU/s video (H100, M8), ~$0,001097/s GPU. Trần ngân sách: credit free $30; vượt thì dừng và hỏi người dùng. Lượt không chạy theo `--resume`/cache là bất thường, điều tra trước khi chạy lại.

## Giấy phép model
Nội dung do AI sinh. Model: InfiniteTalk (Single) + Wan2.1-I2V-14B-480P (+ LoRA lightx2v), nút ComfyUI-WanVideoWrapper (Apache-2.0). Giấy phép trọng số: ghi Apache-2.0 theo upstream nhưng **chưa đối chiếu bản phát hành** (unverified) - cần lưu LICENSE vào `LICENSES/` (T274 còn lại). Giọng: Azure Neural TTS (Ava).
