# Ghi công sfx tiếng kêu động vật

Nguồn: BigSoundBank (https://bigsoundbank.com), giấy phép CC0 (public domain, đã xác nhận trên từng trang). Cắt/mono/fade bằng ffmpeg.

| File đích | Tiêu đề gốc | Trang nguồn | Tác giả | Gốc | Đoạn đã cắt |
|---|---|---|---|---|---|
| dog-bark | Barking of a Spitz (s0682) | https://bigsoundbank.com/barking-of-a-spitz-s0682.html | Joseph Sardin | 1,35s | 0-1,35s |
| cat-meow | meow.mp3 do người dùng cung cấp (Downloads/meow.mp3; không phải BigSoundBank, giấy phép chưa rõ, người dùng tự đảm bảo quyền sử dụng) | (không có) | không rõ | 739,8s (lặp 3 kiểu) | kiểu B, 2,15-3,10s |
| bird-tweet | Robin #1 (s1667) | https://bigsoundbank.com/robin-1-s1667.html | Joseph Sardin | 2,28s | 0-2,28s |
| cow-moo | Moo (s0845) | https://bigsoundbank.com/cow-s0845.html | Joseph Sardin | 23,3s | 0,2-2,1s |
| duck-quack | Ducks (s0276) | https://bigsoundbank.com/ducks-s0276.html | DenisChardonnet (CC0) | 21,8s | 0,3-2,5s |
| pig-oink | Grumpy pig, with the mouth #1 (s1658) | https://bigsoundbank.com/grumpy-pig-1-s1658.html | Joseph Sardin | 3,43s | 0,5-2,5s |
| horse-neigh | Horse Neighing #3 (s0863) | https://bigsoundbank.com/horse-neighing-3-s0863.html | Joseph Sardin | 3,15s | 0,1-1,65s |

Cá (fish) không có sfx vì không có tiếng kêu thật.

ting (chuông báo bé chọn đúng) tự tổng hợp bằng sóng sin (E6 1318,5 Hz + hoạ âm), không dùng nguồn bên ngoài; tái sinh được qua `tools/gen-sfx/index.ts`. Âm "pop", "boing", "tap", "whoosh", "yay", "celebrate" (glockenspiel/harp/chime Đô trưởng kết thúc bài), và "trophy-fanfare" (fanfare nhận cúp hoàn thành chủ đề) cũng là âm tự tổng hợp trong `tools/gen-sfx/index.ts`, chuẩn hoá −16 LUFS, 44,1 kHz, AAC 160 kbps qua `ffmpeg`.
