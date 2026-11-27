# tools/song — 3 clip nhạc/hình (animals-song, numbers-song, alphabet-song)

Clip 1920x1080@30fps, H.264 yuv420p +faststart, AAC, -16 LUFS (TP <= -1.5), nhạc tự tổng hợp (không lời), ducking -8 dB khi có giọng.

## Chạy

```
PY=tools/tts-local/.venv/Scripts/python.exe
$PY tools/song/build_animals.py          # -> assets-src/video/animals-song.mp4 (45,0s) + .qa-out/song-pilot/
$PY tools/song/build_clip.py numbers     # -> assets-src/video/numbers-song.mp4 (47,1s)
$PY tools/song/build_clip.py alphabet    # -> assets-src/video/alphabet-song.mp4 (42,0s)
$PY tools/song/check_video.py [file.mp4] # kiểm tự động (exit != 0 nếu lỗi); chọn timeline theo tên file
```

Bản duyệt (preview mp4, audio mp3, contact sheet 6x6) nằm trong `.qa-out/song-pilot/`.

Chuyển sang `assets/video/` thủ công (không chạy `npm run content:optimize`):

```
ffmpeg -y -i assets-src/video/<clip>.mp4 -vf scale=-2:1080 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a copy -movflags +faststart assets/video/<clip>.mp4
```

(`-c:a copy` cho numbers/alphabet: encode AAC lần 2 làm true peak của alphabet vọt lên +2,9 dBTP.)
Sau đó chạy lại `check_video.py assets/video/<clip>.mp4`.

## Cấu trúc

- `timeline.py` — timeline/giai điệu clip animals + hằng số chung (SR, FPS, font, `Event`).
- `song_numbers.py`, `song_alphabet.py` — timeline, giai điệu, renderer của 2 clip còn lại (mỗi file là nguồn sự thật của clip đó).
- `synth.py` — tổng hợp nhạc (marimba, bass, hộp nhạc, lắc nhẹ); `render_notes()` dùng chung.
- `mix.py` — đặt giọng/sfx, ducking -8 dB, loudnorm 2 lượt; `build_mix(events=, duration=, music=)`.
- `render.py` — vẽ khung bằng PIL, pipe rawvideo vào ffmpeg; helper `pastel`, `smooth`, `text_layer`, `paste_scaled` dùng lại.
- `build_animals.py`, `build_clip.py` — script dựng.
- `check_video.py` — ffprobe, ebur128, YAVG (nhảy sáng/tối, chớp), khớp mốc âm thanh.

## animals-song

Intro + 8 con vật (đọc tên EN, tiếng kêu thật) + outro, nhạc Old MacDonald, 96 bpm.

## numbers-song (đếm 1→10)

112 bpm, mỗi số 8 phách (4,29s): chữ số lớn + tên số (EN) + số đồ vật tương ứng bật lên lần lượt (mỗi vật một tiếng "ting" đi lên
gam ngũ cung), đọc số lúc xuất hiện và đọc lại sau vật cuối. Đồ vật khác nhau mỗi số (táo, bóng, chuối, xe, cam, trứng, vịt, sách,
búp bê, gấu bông). Giai điệu 16 phách tự sáng tác (CREDITS: giai điệu tự sáng tác, tự tổng hợp). Giọng: `assets/audio/en/one..ten.m4a`.

## alphabet-song (A→Z)

Giai điệu Twinkle Twinkle / ABC song, chia cụm truyền thống: ABCD EFG | HIJK LMNOP | QRS TUV | WXY | Z.
Lựa chọn nhịp (ưu tiên nghe rõ từng chữ):
- 60 bpm, mỗi chữ đúng một phách (1,0s), chữ cuối cụm (G, P, S, V, Y, Z) giữ 2 phách.
- ĐÚNG nhịp truyền thống về cụm chữ và cao độ, NHƯNG đoạn LMNOP là 4 nốt đều (không phải nốt nhanh), vì giọng mỗi chữ dài 0,3-0,8s
  (W dài nhất ~0,8s). Không co giãn thời gian (không time-stretch, ×1,0): mọi chữ vừa trong 1 phách.
- Giọng bắt đầu sớm 0,12s (bù khoảng lặng đầu file) để âm chữ rơi đúng phách. Không đọc "and" trước Z.
- Hình: dải A–Z cố định phía trên, chữ đang đọc được tô ô đậm; giữa là chữ HOA+thường lớn, bên phải ảnh minh hoạ (A apple, B ball,
  C cat... mọi chữ đều có ảnh trong dự án) và tên đồ vật bằng chữ EN. Không đọc tên đồ vật (chưa có file giọng cho chữ-theo-từ).

## Thay giọng người thật sau này

Ghi giọng đọc thay cho `assets/audio/en/<id>.m4a` (cùng tên) rồi chạy lại script dựng. Thời điểm vào của mỗi giọng nằm ở
`build_events()` trong `timeline.py` / `song_numbers.py` / `song_alphabet.py`. Âm lượng tự chuẩn hoá theo RMS.
Với alphabet, nếu giọng mới dài hơn ~0,9s thì hạ bpm trong `song_alphabet.py`.
