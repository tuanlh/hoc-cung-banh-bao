# Ghi công video

| File | Thành phần | Nguồn / giấy phép |
|---|---|---|
| animals-song | Giai điệu "Old MacDonald Had a Farm" | Public domain; nhạc tự tổng hợp bằng numpy (tools/song/synth.py), không lời, không lấy mẫu từ bản thu nào |
| animals-song | Giọng đọc từ tiếng Anh | assets/audio/en (nguồn như phần còn lại của dự án) |
| animals-song | Tiếng kêu con vật (dog, cat, bird, cow, duck, pig, horse) | assets/audio/sfx; BigSoundBank CC0, chi tiết ở assets/audio/sfx/CREDITS.md. cat-meow do người dùng cung cấp, người dùng xác nhận không có vấn đề bản quyền. Cá không có tiếng kêu |
| animals-song | Ảnh con vật | assets/images/animals (tự sinh trong dự án) |
| animals-song | Font chữ Baloo 2 | assets/fonts (font của app) |
| numbers-song | Giai điệu | Giai điệu tự sáng tác, tự tổng hợp bằng numpy (tools/song/synth.py), không lời, không lấy mẫu từ bản thu nào |
| numbers-song | Giọng đọc từ tiếng Anh | assets/audio/en (nguồn như phần còn lại của dự án) |
| numbers-song | Ảnh đồ vật (táo, bóng, chuối, xe, cam, trứng, vịt, sách, búp bê, gấu bông) | assets/images (tự sinh trong dự án) |
| numbers-song | Font chữ Baloo 2 | assets/fonts (font của app) |
| alphabet-song | Giai điệu "Twinkle, Twinkle, Little Star" / bài ABC | Public domain; nhạc tự tổng hợp bằng numpy (tools/song/synth.py), không lời, không lấy mẫu từ bản thu nào |
| alphabet-song | Giọng đọc từng chữ cái | assets/audio/en (letter-a ... letter-z) |
| alphabet-song | Ảnh minh hoạ chữ cái | assets/images (alphabet, animals, fruits-food, things-toys; tự sinh trong dự án) |
| alphabet-song | Font chữ Baloo 2 | assets/fonts (font của app) |

Dựng bằng tools/song (xem tools/song/README.md).

## teacher-call (cuộc gọi cô giáo, nội dung do AI tạo)

| File | Thành phần | Nguồn / giấy phép |
|---|---|---|
| teacher-call/*.mp4, stub/*.mp4, posters/*.webp | Hình ảnh/video cô giáo "Teacher Anna" (nhân vật do AI tạo, không phải người thật) | Sinh bằng InfiniteTalk (Wan2.1-I2V-14B-480P, lightx2v LoRA) qua ComfyUI-WanVideoWrapper chạy trên Modal; giấy phép Apache-2.0 theo upstream (chưa đối chiếu bản phát hành); ngày sinh 2026-11-20; `aiGenerated: true` |
| teacher-call/* | Giọng đọc tiếng Anh | Azure Neural TTS `en-US-AvaMultilingualNeural` (rate -10%), dùng theo điều khoản Azure Speech |
| teacher-call/* | Ảnh tham chiếu cô giáo | Do AI tạo (tools/teacher-video/ref/teacher_ref.png); nguồn công cụ sinh ảnh ghi bổ sung ở T208 |
| teacher-call/stub/* | Clip dev ~10 s | Cắt từ video full cùng chủ đề, mã hoá lại |

Công cụ dựng: tools/teacher-video (xem README).
