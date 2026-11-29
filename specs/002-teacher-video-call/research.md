# Nghiên cứu: Cuộc gọi video giả lập với cô giáo (spec 002)

**Trạng thái**: Bản nghiên cứu khả thi — chờ người dùng chốt các quyết định ở mục R11. **Ngày**: 2026-11-20.

> **Cập nhật 2026-11-20 (sau spike)**: (1) video cô giáo là **DỌC 9:16** (480×832; ref 1080×1920) trong màn ngang — mọi chỗ ghi "720p/540p ngang", "PiP 150×112 dp", "nửa dưới màn hình" bên dưới là bản gốc, nay thay bằng bố cục QĐ-9 (R7, R11.9); (2) sản xuất chạy trên **Cloud Modal (H100, credit free $30)**, không còn "local RTX 5060 Ti" (máy local lỗi GPU treo) — các ước tính local 12–40+ giờ, "90 s/s", "$5–30 thuê GPU" ở R1/R2/R3/R9 được thay bằng số đo thật ở **R13**; Gate A đã đạt cho phương án Modal. Phần còn lại giữ nguyên làm lịch sử nghiên cứu.
>
> **Cập nhật 2026-11-20 (QĐ-9 ĐÃ CHỐT, người dùng)**: (3) khi bé nhận cuộc gọi app **XOAY DỌC** toàn màn hình và làm giao diện **giống video call thật nhất** (video cô phủ toàn màn `cover`, PiP bé thu nhỏ góc phải-trên, thanh trên tên + đồng hồ, nút KẾT THÚC đỏ, màn "cuộc gọi đã kết thúc" rồi xoay ngang); **KHÔNG còn cue chạm/ảnh chọn đáp án/"ting"** — video một chiều hoàn toàn, khoảng dừng sau câu hỏi vẫn là cơ sở sư phạm pseudo-contingent (Gaudreau 2020). Mọi chỗ ghi "cue `tapChoices`", "khung dọc trong màn ngang", "nửa dưới màn hình", "ảnh chọn" ở R3/R7/R11.9/R9 bên dưới là bản gốc, nay thay bằng spec.md FR-005/FR-006/FR-021/FR-022/FR-023. Kỹ thuật xoay: `expo-screen-orientation` `lockAsync(PORTRAIT_UP)` rồi `lockAsync(LANDSCAPE)` lúc chạy (package đã có trong dự án; `App.tsx` đã khoá ngang lúc khởi động), cần xác nhận trên A22 thật vì manifest đang `orientation: 'landscape'` (T293).
**Nguồn yêu cầu**: người dùng (2026-11-20). Liên quan: constitution IX (Phase 2), `specs/001-learning-games-mvp/research.md` R14 (điểm mở rộng `LessonEndExtension`), `plan.md` (001) mục "Phase 2 ngoài phạm vi".
**Ký hiệu độ tin cậy**: [N] nguồn chính thức/đã đọc; [B] blog hoặc bên thứ ba; [S] suy luận (chưa kiểm chứng).

## Yêu cầu của người dùng

- Thêm màn "video call" vào CUỐI MỖI CHỦ ĐỀ (6 chủ đề: hello, animals, fruits-food, things-toys, numbers, alphabet).
- Video LÀM SẴN: giáo viên tiếng Anh đeo micro trò chuyện (chào hỏi, hỏi thăm chuyện thường ngày, nói tự nhiên về chủ đề đang học, chào tạm biệt). Giao tiếp MỘT CHIỀU.
- Mở CAMERA TRƯỚC chồng lên lớp video để giả lập video call thật.
- Người trong video là NGƯỜI THẬT (photoreal), chuyển động tự nhiên, không robot/hoạt hoạ; xem xét viết script chạy model local sinh video; độ dài không giới hạn miễn đủ nội dung.

## R1. Kết luận khả thi: CÓ, CÓ ĐIỀU KIỆN

| Trụ | Kết luận | Rủi ro | Chưa kiểm chứng |
|---|---|---|---|
| (a) Sinh video người thật bằng model local trên RTX 5060 Ti 16 GB | Có điều kiện; dùng avatar điều khiển bằng audio, không dùng text-to-video | **Cao** (chất lượng, uncanny); trung bình (tốc độ) | Tốc độ thật trên 16 GB; trôi danh tính/màu sau 3–4 phút ghép; tay, răng; giấy phép LongCat; phản ứng của bé 4 tuổi với mặt AI |
| (b) Phát video + camera trước PiP, offline trên A22 | Khả thi; cần spike 1–2 ngày | Trung bình | Z-order SurfaceView giữa CameraView và expo-video; bo góc; nhiệt/pin Helio G80 trong 3–5 phút; tắt RECORD_AUDIO qua config plugin |
| (c) Pháp lý, chính sách, sư phạm | Khả thi nếu trung thực và có phụ huynh đồng ý | Trung bình | Luật VN về nhãn AI và quyền camera (luật sư chỉ cần nếu phát hành công khai; xem R14); hiệu ứng self-view ở trẻ 4 tuổi |

**Ba xung đột cần chốt trước**
1. Constitution IX cấm code Phase 2 khi Phase 1 chưa xong (còn 5/162 task mở): spec 002 được viết ngay; spike công cụ sản xuất ngoài `src/` cần người dùng cho phép; code trong app chờ Phase 1 đóng.
2. IX mô tả Phase 2 có micro ("dừng nói, đưa tay lên tai khi bé nói vào micro"); yêu cầu mới là MỘT CHIỀU → khuyến nghị bản 002 KHÔNG dùng micro, cử chỉ "đưa tay lên tai" chèn sẵn trong video (pseudo-contingent).
3. Giọng Azure `en-US-AnaNeural` đang dùng trong app là giọng TRẺ EM → không hợp cô giáo người lớn; cần chọn giọng nữ người lớn khác.

## R2. Model tạo video: dùng audio-driven avatar

Text/image-to-video tổng quát (Wan, HunyuanVideo, LTX, Mochi, FramePack…) không lip-sync theo audio → chỉ hợp cảnh minh hoạ, loại. Hướng khả thi: **1 ảnh + audio → video người nói nửa thân trên**.

| Model | Ghi chú chính | VRAM / tốc độ | Giấy phép |
|---|---|---|---|
| **LongCat-Video-Avatar 1.6** (Meituan, 13/11/2026) | Cử chỉ đầu/thân/tay tốt nhất nhóm mở, >10 phút, 480p/720p 25 fps; lệch môi nếu có nhạc nền | int8 ~15 GB, w6a8 12,3 GB, w4a8 8,8 GB; số đo duy nhất (node cộng đồng, RTX 4090): ~16 s tạo/1 s video ở 768×512, ~45 s/s ở 720p [B]; fork 5090 ~9,4 s/s [B]; chưa có số trên 5060 Ti (ước chậm 2–4 lần vì băng thông) [S] | MIT trọng số, NHƯNG trang dự án 1.5 ghi "academic use only" — MÂU THUẪN, phải đọc LICENSE gốc |
| **InfiniteTalk** (MeiGen, 8/2025) | Ảnh+audio hoặc video+audio (dubbing); ecosystem chín (kijai ComfyUI, Wan2GP, GGUF/fp8); thân vai hơi cứng; trôi màu sau ~1 phút → đoạn ≤40–60 s | Chạy được trên 16 GB (fp8/GGUF) [S]; chưa có số trên 5060 Ti | Apache 2.0 |
| EchoMimicV3 (1.3B) | 12–16 GB, ít cử chỉ, sạch | — | Apache 2.0 |
| Kandinsky S2V, Wan2.2-S2V, SkyReels V3 A2V, StableAvatar | Cần ≥24–58 GB hoặc license chưa rõ → loại khỏi phạm vi (QĐ-7: không thuê GPU, chỉ model chạy được trên 16 GB) | — | MIT/Apache/chưa rõ |
| OmniHuman 2.0 (ByteDance) | Tự nhiên nhất, nhưng đóng, API ~$0,07–0,12/giây video (≈$100–175 cho 24 phút) | — | Độc quyền |
| MuseTalk, LatentSync | Chỉ đổi môi trên video quay thật → dùng cho phương án lai | — | Chưa kiểm chứng |

> **Thay bằng số đo thật (2026-11-20, R13)**: InfiniteTalk (Wan2.1 I2V 14B fp8) trên Modal H100, 480×832: 5,15 giây GPU/giây video, ~$0,00565/giây video; 6 chủ đề × ~3,5 phút ≈ 21 phút ≈ $7 (+20–40% sinh lại). Các ước tính local bên dưới là lịch sử.

**Khối lượng & thời gian** (6 chủ đề × 3–5 phút ≈ 20–30 phút video): 4090 ≈ 8–12 giờ ở 512p, ~28 giờ ở 720p; máy 16 GB ước 12–40+ giờ (CHƯA đo) [S]; 20–40% đoạn phải làm lại [S]. Thuê GPU 4090/5090/A100/H100 ≈ $5–30 cho cả đợt [B]. Công duyệt/ghép thủ công lớn hơn chi phí GPU. Điểm yếu chung mọi model: tay/ngón, răng/miệng, trôi màu/danh tính, ánh mắt, nhạc nền làm lệch môi; uncanny valley với trẻ nhỏ: rủi ro trung bình–cao [S].

**Xếp hạng**: (1) InfiniteTalk fp8/GGUF chạy local 16 GB + LongCat int8/w4a8 làm ứng viên chất lượng (chỉ nếu LICENSE cho thương mại; chỉ chạy bản lượng tử vừa 16 GB — không thuê GPU 24 GB, QĐ-7); (2) phương án lai: quay/thuê người thật 30–60 s cử chỉ rồi dubbing (InfiniteTalk v2v/MuseTalk/LatentSync); (3) quay thật hoàn toàn (an toàn nhất với trẻ 4 tuổi).

## R3. Quy trình sản xuất (`tools/teacher-video/`)

```
scripts/<topic>.json   ref/teacher_ref.png   01_tts.py  02_segment.py  03_generate.py  04_post.py  05_qc.py  06_manifest.py
out/<topic>/seg_XX.wav|mp4, qc_report.json   →  assets/video/teacher-call/<topic>.mp4 + content/teacher-call/manifest.json
```
- **Kịch bản JSON**: `{topic, version, voice, segments:[{id, kind: greet|chat|teach|ask|review|bye|listen, lines:[{text, pauseAfterMs}], cue?:{type:"tapChoices", items:[...]}}]}` [**thay 2026-11-20: bỏ `cue`** — xem data-model.md CallScript].
- **TTS (chỉ lúc build, app vẫn offline)**: khuyến nghị Azure giọng nữ người lớn (Ava/Jenny; chọn bằng nghe thử; cùng nhà cung cấp với dự án, prosody tự nhiên giúp khớp môi); dự phòng Kokoro (Apache 2.0), Chatterbox (MIT), Orpheus (Apache 2.0). Loại: F5-TTS, XTTS-v2, Higgs (non-commercial). Sinh từng câu, chèn khoảng lặng đúng `pauseAfterMs`; audio đưa vào model KHÔNG có nhạc.
- **Ảnh tham chiếu**: một ảnh cố định nửa thân trên, nhìn thẳng ống kính, mic cài áo/tai nghe có sẵn trong ảnh, nền phòng học sáng đơn giản, hai tay thấy rõ; sinh bằng `codex-image` (ưu tiên theo CLAUDE.md) hoặc FLUX/Qwen-Image-Edit-2511 (Apache 2.0); kiểm tra không giống người thật (tìm ảnh ngược).
- **Sinh theo đoạn ≤40 s**, mỗi đoạn neo lại ảnh tham chiếu gốc (không nối tiếp khung cuối đoạn trước, tránh trôi màu/danh tính). Đoạn "listen" 4 s (gật đầu, mỉm cười, đưa tay lên tai) dùng lại nhiều lần, nhiều biến thể.
- **Hậu kỳ ffmpeg**: 25 fps, khớp màu theo đoạn 1, crossfade 0,25 s ở chỗ im lặng, loudness −16 LUFS, encode (R6).
- **QC tự động** (`05_qc.py`): khớp môi SyncNet LSE-D ≤ 8,5 & LSE-C ≥ 6; danh tính ArcFace cosine ≥ 0,6 mỗi giây; ΔE giữa các đoạn < 5; không khung đen/đứng hình; lệch thời lượng ≤ 0,1 s. Đoạn trượt → sinh lại với seed khác. **Duyệt tay** theo checklist (tay/ngón, răng, mắt, giật); chỉ đoạn `approved` được đóng gói.
- **Spike rẻ nhất (2–3 ngày, máy 16 GB)**: kịch bản 60 s chủ đề hello → TTS + ảnh tham chiếu → InfiniteTalk 480p/720p (và LongCat nếu license cho) → đo s/s, VRAM/RAM đỉnh, chạy QC → người dùng xem mù; nếu được cho 1–2 bé xem thử có phụ huynh.
- **Cổng quyết định** (ĐÃ ĐẠT cho phương án Modal 2026-11-20, xem R13; cổng cũ "≤90 s/s ở 720p, local" không còn áp dụng; QC thêm: khuôn mặt chiếm 18–35% chiều cao khung dọc): ≤90 s/s ở 720p **và** QC đạt **và** điểm tự nhiên ≥4/5, không rợn → sản xuất local; chất lượng đạt nhưng chậm → tối ưu local (QĐ-7 ngày 2026-11-20: không thuê GPU; xem R11.7); chất lượng không đạt (uncanny, >30% đoạn tay hỏng) → lai (quay thật 60 s, người được trả công có giấy đồng ý + dubbing); lai vẫn không đạt → quay thật hoàn toàn.

## R4. Camera + phát video trên Android (kỹ thuật)

- `expo-camera` (SDK 58): `<CameraView facing="front" mirror />` (Android hỗ trợ mirror), `useCameraPermissions()`; chỉ 1 preview một lúc; Android phải UNMOUNT khi rời màn (prop `active` chỉ iOS); không gọi `takePictureAsync`/`recordAsync` → không ghi file nào [N: docs.expo.dev/versions/latest/sdk/camera].
- Config plugin mặc định `recordAudioAndroid: true` → PHẢI tắt (`false`) để không xin RECORD_AUDIO [N].
- Quyền CAMERA khiến Play ngầm coi cần camera sau → máy chỉ có camera trước bị lọc → khai `<uses-feature android:name="android.hardware.camera" android:required="false"/>` và `camera.autofocus` required=false [N: developer.android.com/guide/topics/manifest/uses-feature-element].
- `expo-video`: nguồn local `require()`, `nativeControls={false}`, `surfaceType` mặc định `surfaceView` (có thể đổi `textureView` nếu lỗi z-order/bo góc) [N]. Chưa có tài liệu/issue về chạy đồng thời CameraView + expo-video → **spike bắt buộc** [S].
- Hiệu năng A22 (Helio G80): decode H.264 720p phần cứng + 1 preview nhỏ trong 3–5 phút thường chấp nhận được [S]; đo bằng `adb shell dumpsys thermalservice` và `batterystats`. Fallback: không camera khi máy nóng (thermal ≥ severe) hoặc từ chối quyền/không có camera.

## R5. Chính sách, pháp lý, sư phạm

**Chính sách/pháp lý**
- Google Play Families: không cấm app trẻ em xin quyền camera; dữ liệu cảm biến camera/mic là nhạy cảm nếu THU THẬP; chỉ hiển thị tại chỗ, không lưu/không gửi thì không phải khai "collected", nhưng vẫn nêu trong privacy policy và màn giới thiệu cho phụ huynh; reviewer có thể hỏi lý do dùng camera [N: support.google.com/googleplay/android-developer/answer/9893335, /10787469].
- COPPA sửa đổi (hạn tuân thủ 2026-04-22): không lưu/không gửi → không phát sinh thu thập [S]. Việt Nam: Luật BVDLCN 91/2025/QH15 (hiệu lực 2026-01-01) + NĐ 356/2025/NĐ-CP: trẻ <7 tuổi cần đồng ý của người đại diện → màn đồng ý của phụ huynh trước khi bật camera [N yếu]. Mọi kết luận on-device là suy luận → cần luật sư xác nhận NẾU phát hành công khai (dùng riêng: xem R14).
- Nội dung AI: chính sách Google Play AI-Generated Content chỉ áp cho app TẠO nội dung; không nêu nhãn cho nội dung dựng sẵn [N]. EU AI Act Điều 50 (nhãn deepfake từ 2026-08-02) [N yếu]; Luật AI VN 134/2025/QH15 (hiệu lực 2026-03-01), Điều 11 yêu cầu thông báo nội dung dễ gây nhầm lẫn về tính xác thực, chi tiết ở NĐ 142/2026 [N yếu]. → Gắn nhãn "video do AI tạo, nhân vật không phải người thật" trong khu phụ huynh; không giả danh người có thật; lời lẽ trung thực ("Cô gửi video cho con nè!", không nói "cô đang gọi trực tiếp").

**Sư phạm**
- Roseberry 2014, Myers 2017, Troseth 2018: bé <3 tuổi học từ video chat contingent; kết quả chưa nhất quán. **Gaudreau 2020 (58 bé 4 tuổi)**: video ghi sẵn pseudo-contingent (hỏi rồi dừng ~6,3 s, phản hồi chung chung) học tương đương đọc sách live và video chat → ở 4 tuổi video một chiều có thiết kế tốt vẫn hiệu quả. Kirkorian 2016: phản hồi cảm ứng giúp. Blue's Clues: xem lại nhiều lần tăng tương tác.
- Self-view (thấy mặt mình) ở trẻ 4 tuổi: KHÔNG có bằng chứng → có thể gây xao nhãng [S] → camera tuỳ chọn mặc định TẮT [đã đổi thành mặc định BẬT theo QĐ-5 ngày 2026-11-20, xem ghi chú ở R7], A/B thử, có nút tắt cho phụ huynh. Thời lượng 2–4 phút/video: suy luận [S]; AAP 2026 chuyển sang chất lượng/xem cùng.
- Kịch bản: chào tên bé + vẫy tay → hỏi thăm (chờ 5–6 s, cử chỉ lắng nghe, phản hồi chung tích cực) → nội dung chủ đề (4–6 từ khoá, mỗi từ lặp 3–4 lần, giọng chậm, chỉ vào vật) → 2–3 câu hỏi (chờ 5–6 s, phản hồi tích cực) → ôn nhanh → tạm biệt vẫy tay.

## R6. Dung lượng & phân phối

- Encode (bản gốc ngang): H.264 High, 1280×720 (hoặc 960×540), 25 fps, `-crf 23 -maxrate 1.5M -bufsize 3M`, GOP 2 s, `+faststart`, `yuv420p`; AAC-LC mono 64 kbps; ≈ 8 MB/phút. KHÔNG dùng H.265 (rủi ro decoder máy rẻ). **Cập nhật video DỌC 480×832** (≈ 43% số điểm ảnh của 720p): ước tính ~3–4 MB/phút (suy từ tỉ lệ điểm ảnh, **cần đo thật**), `-maxrate 1M -bufsize 2M`.
- Ngân sách: bản gốc 6 chủ đề × 3,5 phút ≈ 21 phút ≈ ~170 MB (APK 133 MB → ~300 MB). **Video dọc 528×960 (chốt 2026-11-20): ≈ 115–150 MB → APK ~250–285 MB (ước tính, cần đo; bản 480×832 cũ: 65–85 MB)**. Mở rộng lên ~20 chủ đề: ~220–280 MB (dọc) / 300–540 MB (ngang cũ).
- Giới hạn Google Play: hai trang chính thức ghi base module 500 MB, asset pack 1,5 GB, tổng 4 GB; nguồn cũ ghi 200 MB (mâu thuẫn) → xác nhận khi upload AAB thử [N]. Phương án: nhét thẳng AAB nếu ≤450 MB; vượt thì Play Asset Delivery install-time (vẫn offline sau khi cài; Expo chỉ có gói cộng đồng `expo-play-asset-delivery`, chưa rõ expo-video đọc từ asset pack → spike riêng). KHÔNG tải từ server (vi phạm nguyên tắc IV).
- QA/sideload: cờ build `TEACHER_CALL_ASSETS=stub|full`; `stub` = clip 10 s/chủ đề cho `qa:parallel` (giữ trần build 7 phút), `full` cho QA riêng tính năng + release.

## R7. Thiết kế khuyến nghị (luồng học)

- Cuộc gọi là **bài thưởng cuối chủ đề**, KHÔNG phải game thứ 4 (giữ bất biến 3 game/bài), đăng ký qua `LessonEndExtension` (R14 của 001): khi hoàn thành bài review cuối chủ đề có `teacherCall` → màn "cuộc gọi đến" (linh vật cầm điện thoại đổ chuông, ảnh cô, nút xanh to icon điện thoại, KHÔNG chữ); quá 10 s không chạm → bỏ qua nhẹ nhàng, không phạt. Bản đồ chủ đề có ô "gọi cô" để xem lại.
- Video luôn xem được, không cần quyền. Camera tuỳ chọn, mặc định TẮT: phụ huynh bật trong khu phụ huynh qua Parent Gate + màn đồng ý ("Camera chỉ hiện hình bé trên màn hình, không ghi, không lưu, không gửi") rồi mới xin quyền CAMERA. Từ chối/không có camera/camera lỗi → chỉ phát video, không báo gì cho bé.
- Độ dài 2,5–4 phút: chào (~20 s) → hỏi thăm + lắng nghe (~40 s) → chủ đề (~90–120 s) → 2–3 câu hỏi (~45 s) → ôn (~15 s) → tạm biệt (~15 s).
- Tương tác errorless: MVP là MỘT file MP4 tuyến tính (khoảng dừng nằm sẵn trong video); ~~manifest có **cue** theo mốc thời gian: đến cue câu hỏi, app hiện 2–3 ảnh vật (không chữ); chạm ảnh nào cũng được "ting" + sao~~ **[BỎ 2026-11-20, QĐ-9: không còn cue/ảnh chọn/ting; bé nói/làm động tác thật trong khoảng dừng, cô phản hồi chung chung; manifest chỉ còn `goodbyeAtMs`]**.
- PiP self-view (bản gốc cho video ngang): ~150×112 dp (~33% chiều cao a22 753×339 dp), góc trên bên phải, bo 16 dp, mirror, viền trắng; không cho kéo thả; unmount khi rời màn/nền/kết thúc. **Cập nhật video DỌC (QĐ-9 ĐÃ CHỐT 2026-11-20)**: app xoay DỌC; video 9:16 phủ toàn màn (`cover`, A22 dọc ~339×753 dp, cắt ~10% mỗi biên); PiP ~96×128 dp (≈ 28% chiều rộng) góc phải-trên dưới thanh trên (kiểu FaceTime/Zalo), không che mặt cô; thanh trên "Teacher Anna" + đồng hồ (chỉ trang trí); nút KẾT THÚC đỏ ≥ 120dp ở dưới; không cue; các thuộc tính mirror/viền/không kéo thả/unmount giữ nguyên. [Bố cục "khung dọc ~191×339 dp giữa màn ngang + cue ở vùng bên" đã bỏ; từ 2026-11-26: cửa sổ không dọc hẹp thì vẽ theo hình dạng cửa sổ, spec FR-022.]
- Giờ chơi 30 phút: nếu thời gian còn lại < độ dài + 60 s thì không mời gọi (chuyển sang phiên sau, ô "gọi cô" vẫn còn); hết giờ giữa chừng → tua tới cue `goodbye` (≤15 s) rồi vào màn Rest. **[BỎ 2026-11-29: video chạy hết rồi mới vào Rest; ô "gọi cô" không xét giờ]**
- Lời giới thiệu bằng tiếng Việt của linh vật (giọng cô Việt duy nhất, 1 câu) — tuỳ quyết định R12.8.

> **Cập nhật 2026-11-20 (QĐ-5)**: người dùng chốt camera trước **mặc định BẬT** (thay cho "mặc định TẮT" ở trên). Vẫn chỉ xem trước (không ghi/lưu/gửi); quyền CAMERA và màn đồng ý xin MỘT lần đầu, qua Parent Gate trong khu phụ huynh (chưa cấp → video phát không camera, không làm phiền bé; sau khi cấp, các cuộc gọi sau tự bật); phụ huynh có công tắc tắt; từ chối/không camera/máy nóng → chỉ video. Rủi ro self-view gây xao nhãng (R5, không có bằng chứng ở 4 tuổi) vẫn còn → thử A/B với bé, nếu xao nhãng thì đổi lại mặc định tắt (spec SC-008).

## R8. Sửa constitution (ĐÃ ÁP DỤNG 2026-11-20, người dùng duyệt — task T202): v1.7.1 → 1.8.0 (MINOR)

- **IV**: cho phép quyền CAMERA duy nhất cho tính năng gọi cô, chỉ xem trước tại chỗ: không chụp/ghi/lưu/truyền; cấm RECORD_AUDIO; `uses-feature camera` required=false; video đóng gói sẵn, không INTERNET.
- **Nguyên tắc mới (hoặc gộp IV) — Riêng tư cảm biến**: camera mặc định tắt; bật sau khi phụ huynh đồng ý qua Parent Gate; tắt được bất cứ lúc nào; luôn có chế độ không camera tương đương. **[Cập nhật 2026-11-20, QĐ-5]**: sửa thành "camera bật mặc định khi đã được phụ huynh đồng ý và cấp quyền lần đầu qua Parent Gate (chưa cấp = không mở camera)"; vẫn chỉ xem trước, tắt được bất cứ lúc nào, luôn có chế độ không camera tương đương; nên cho phép đổi lại mặc định tắt nếu thử với bé thấy xao nhãng.
- **III**: ngoại lệ video cô giáo tiếng Anh dùng một giọng nữ người lớn tiếng Anh cố định, dựng sẵn lúc build; lời mời/chuyển cảnh tiếng Việt vẫn do giọng cô Việt duy nhất.
- **IX**: sửa mô tả Phase 2 thành "cuộc gọi video mô phỏng một chiều, video dựng sẵn (có thể do AI tạo), giả tương tác bằng khoảng dừng và chạm; không micro" (áo dài → tuỳ chọn); spike công cụ sản xuất ngoài `src/` được phép trước khi Phase 1 xong, code app thì không.
- **I**: màn gọi cô không chữ; vùng chạm cue ≥ chuẩn hiện hành; mọi chạm đều đúng. **[Cập nhật 2026-11-20, QĐ-9]**: không còn cue; màn gọi dọc chỉ có một vùng chạm là nút KẾT THÚC đỏ ≥ 120dp; ngoại lệ chữ trang trí HẸP (tên người gọi + đồng hồ); ràng buộc "chỉ landscape" thêm ngoại lệ xoay dọc tạm thời (chi tiết spec.md Xung đột mục 8).
- **V**: đồng ý camera và công bố "video do AI tạo" nằm sau Parent Gate.
- **VIII (QA)**: tính năng có camera phải có kịch bản QA quyền (cho phép/từ chối/thu hồi) và đo nhiệt trên thiết bị mục tiêu.

## R9. Rủi ro và tiêu chí dừng

| Rủi ro | Giảm thiểu | Tiêu chí dừng |
|---|---|---|
| Uncanny hoặc bé sợ | Thử với bé ngay ở spike; góc máy nửa thân, cử chỉ vừa phải | ≥2/4 bé sợ/né → dừng hướng AI, chuyển lai hoặc quay thật |
| Tay, răng, trôi danh tính | Đoạn ≤40 s neo ảnh tham chiếu, QC ArcFace, sinh lại | Tỉ lệ làm lại >50% sau 2 vòng → đổi model/tối ưu local (QĐ-7: không thuê GPU) |
| Tốc độ/chi phí sinh video | **Đã giảm rủi ro (2026-11-20)**: Modal H100, 5,15 s GPU/s video, ~$0,00565/s video, credit free $30 (bản gốc: "tối ưu local trên 16 GB", máy local lỗi GPU treo nên bỏ) | Chi phí cả đợt > ~$15 hoặc hết credit → hỏi lại người dùng, không tự trả phí; lai/quay thật nếu không đạt |
| Giấy phép model | Đọc LICENSE gốc, lưu bản sao vào repo | Không rõ cho thương mại → loại model |
| Camera + video trên A22 (z-order, giật, nóng) | textureView, 540p, unmount khi nóng | Giật >0,5 s hoặc thermal ≥ severe trong 5 phút → phát hành không camera (US1/US3 vẫn đủ giá trị) |
| Pháp lý quyền camera/nhãn AI | Đồng ý phụ huynh, công bố AI, privacy policy, hỏi luật sư (chỉ khi phát hành công khai; dùng riêng: R14) | Luật sư/Play reviewer phản đối camera → bỏ US4 |
| Dung lượng/giới hạn Play | Encode 720p/540p, upload AAB thử sớm | Base > giới hạn thực và PAD không chạy với expo-video → hạ 540p hoặc rút ngắn |
| Ảnh hưởng Phase 1/QA | Cờ stub, spike tách khỏi app | Việc 002 làm trễ 5 task Phase 1 còn lại → tạm dừng 002 |

## R10. Lộ trình & ước lượng (khoảng 4–6 tuần; P2/P5 song song P3/P4)

| Phase | Nội dung | Công | Phụ thuộc |
|---|---|---|---|
| P0 | Chốt quyết định (R11), sửa constitution 1.8.0, spec/plan/tasks | 1–2 ngày | Người dùng |
| P1 | Spike A sản xuất (R3) ‖ Spike B app: CameraView + expo-video trên A22 | 3 + 2 ngày | P0; Spike B làm trong nhánh prototype bỏ đi hoặc sau khi Phase 1 đóng |
| P2 | Pipeline `tools/teacher-video` + QC | 4–6 ngày | Spike A đạt |
| P3 | App: extension, màn gọi, cue, camera, khu phụ huynh, validator, cờ stub | 5–7 ngày | Phase 1 xong, Spike B đạt |
| P4 | QA: unit, flow e2e 3 AVD (stub), kịch bản quyền, đo nhiệt/pin trên A22 thật | 3–4 ngày | P3 |
| P5 | Sản xuất 6 video trên Modal (~$7 ở 480×832; ước tính ~$21 ở 528×960, chưa đo — T297) + duyệt tay | 2–4 ngày (bản gốc: 1–2 tuần GPU chạy đêm) | P2 |
| P6 | Hậu kiểm: build full, dung lượng, upload AAB nội bộ, thử với bé | 2–3 ngày | P4 + P5 |

## R11. Quyết định người dùng cần chốt (kèm mặc định khuyến nghị)

1. Cho phép spike công cụ sản xuất (ngoài `src/`) trước khi Phase 1 xong? **Mặc định: có.** → **[ĐÃ CHỐT 2026-11-20 (ngầm qua yêu cầu xuất video mẫu)] = có.**
2. Bỏ micro, chỉ một chiều? **Mặc định: có.**
3. Hình tượng cô: áo dài (theo IX) hay trang phục giáo viên thường; người Việt hay bản ngữ? **Mặc định: cô người Việt mặc áo dài, nói tiếng Anh chuẩn Mỹ.** [CHỜ CHỐT; hiện tại: cô người Việt mặc áo blouse xanh nhạt trong lớp mẫu giáo — mẫu đã duyệt, áo dài chưa dùng]
4. Giọng tiếng Anh: Azure nữ người lớn (Ava/Jenny) thay Ana (giọng trẻ em)? **Mặc định: có, chọn bằng nghe thử.** [ĐÃ CHỐT 2026-11-20: Azure `en-US-AvaMultilingualNeural`, rate -10% thay Kokoro; Kokoro chỉ ở video mẫu cũ để duyệt hình ảnh]
5. Camera mặc định TẮT, phụ huynh bật? **Mặc định: tắt.** → **[ĐÃ CHỐT 2026-11-20] = mặc định BẬT** (chỉ xem trước; cần phụ huynh đồng ý + cấp quyền lần đầu qua Parent Gate; có công tắc tắt; đo xao nhãng, nếu xao nhãng thì đổi lại tắt).
6. Độ dài video 3–3,5 phút? **Mặc định: có.**
7. Ngân sách: được thuê GPU (≤$30) hoặc thuê người quay khi spike không đạt? **Mặc định: cho GPU; hỏi lại trước khi thuê người.** → **[ĐÃ CHỐT 2026-11-20] = KHÔNG thuê GPU**: mọi sinh video chạy local trên RTX 5060 Ti 16 GB (tối ưu: 480p rồi upscale, chạy đêm, fp8/GGUF, đoạn ngắn hơn); không đạt → lai/quay thật và hỏi lại người dùng trước khi chi tiền/thuê người; xuất 1 video mẫu ~60 s để người dùng duyệt trước khi sản xuất 6 video. Các chỗ nhắc "thuê GPU" ở R2/R3/R9 được thay bằng phương án này. **→ SỬA 2026-11-20 (sau spike)**: máy local RTX 5060 Ti bị lỗi GPU treo ("GPU is lost") nên **dùng Cloud Modal bằng credit free $30 (Starter, không thẻ); vượt thì hỏi lại**; vẫn không thuê GPU trả phí khi chưa hỏi (xem R13).
8. Thêm 1 câu tiếng Việt của linh vật giới thiệu cuộc gọi? **Mặc định: có.**
9. (Mới 2026-11-20) Bố cục video DỌC 9:16 trong màn ngang ~753×339 dp: **Mặc định đề xuất**: khung video dọc giữa/trái theo chiều cao đầy đủ (~191×339 dp), nền lớp học mờ/hình nền tĩnh hai bên (không viền đen), PiP camera thu nhỏ cạnh/trên khung (không che mặt cô), 2–3 ảnh cue ở vùng bên cạnh. ~~[CHỜ CHỐT — QĐ-9]~~. Câu hỏi mở CH-1: cần video ngang cho tablet không? Mặc định: không. **→ [ĐÃ CHỐT 2026-11-20] QĐ-9 = app XOAY DỌC khi gọi, video phủ toàn màn, giao diện giống video call thật, KHÔNG cue chọn đáp án; CH-1 đóng: không cần video ngang.**

## R12. Nguồn chính

- LongCat: github.com/meituan-longcat/LongCat-Video ; huggingface.co/meituan-longcat/LongCat-Video-Avatar-1.5 và -1.6 ; comfyui-wiki.com/en/news/2026-11-13-longcat-avatar-1-6 ; github.com/PedroMarinhoDev/ComfyUI-LongCat-Avatar ; github.com/ckinpdx/longcat-avatar-fast
- InfiniteTalk: github.com/MeiGen-AI/InfiniteTalk ; Kandinsky S2V: arxiv.org/html/2610.19290v1 ; SkyReels V3: huggingface.co/Skywork/SkyReels-V3-A2V-19B ; Wan2.2: github.com/Wan-Video/Wan2.2 ; EchoMimicV3, StableAvatar, SoulX-FlashHead (GitHub) ; so sánh độc lập: tight.studio/blog/open-source-talking-avatar-models
- Giá GPU: runpod.io/gpu-pricing (tra 2026-11-20)
- Expo camera/video: docs.expo.dev/versions/latest/sdk/camera ; docs.expo.dev/versions/latest/sdk/video ; uses-feature: developer.android.com/guide/topics/manifest/uses-feature-element
- Google Play: support.google.com/googleplay/android-developer/answer/9859372 (giới hạn), developer.android.com/guide/app-bundle/faq, developer.android.com/guide/playcore/asset-delivery, support.google.com/googleplay/android-developer/answer/9893335 (Families), /10787469 (Data safety), /14094294 (AI content); npm `expo-play-asset-delivery`
- Pháp lý: federalregister.gov/documents/2025/04/22/2025-05904 (COPPA) ; thuvienphapluat.vn Luật 91/2025/QH15 ; aiactblog.nl/en/posts/deepfakes-transparency-ai-act-2026 ; luatminhkhue.vn (Luật AI 134/2025)
- Sư phạm: Roseberry et al. 2014 (pmc.ncbi.nlm.nih.gov/articles/PMC3962808) ; Troseth et al. 2018 (pmc.ncbi.nlm.nih.gov/articles/PMC6243085) ; Gaudreau et al. 2020 (frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2020.02158) ; Kirkorian, Choi & Pempek 2016 ; AAP 2026 (healthychildren.org)

## R13. Kết quả spike Gate A trên Cloud Modal (2026-11-20)

Nguồn số đo: lab ngoài repo `D:\teacher-video-lab\` (Modal app `teacher-video`, `modal/app.py`). Số đo là của MỘT video mẫu, chi phí là ước tính chưa đối chiếu dashboard Modal (T285). Các kết quả khác (Spike B, pháp lý, thử với bé, dung lượng thật) sẽ được bổ sung vào mục này theo các task T204, T215, T216, T218, T219, T262, T277, T287.

**Cấu hình chốt (M8)**: Wan2.1 I2V 14B fp8 scaled + InfiniteTalk single fp8; LoRA lightx2v gộp; sageattn 2.2.0; torch.compile; euler 4 bước, shift 11, cfg 1; cửa sổ 81 khung; 480×832 @ 25 fps; GPU H100. TTS Kokoro local (`af_heart`, speed 0,9), audio gửi lên Modal. Ảnh tham chiếu dọc 1080×1920 (cô người Việt, áo blouse xanh nhạt, lớp mẫu giáo).

| Mốc | Giây GPU / giây video | $ / giây video | Ghi chú |
|---|---|---|---|
| M0 baseline | 9,76 | $0,0107 | cấu hình ban đầu |
| M4 | 6,04 | $0,0066 | |
| **M8 (chốt)** | **5,15** | **$0,00565** | sageattn + fp8 + compile |

- **Nút thắt**: tính toán GPU bão hoà (80–95% util); offload RAM chỉ ~3% thời gian ⇒ tối ưu bộ nhớ không giúp, phải giảm tính toán. **Bài học**: sageattn + fp8 + torch.compile (+ 4 bước với LoRA lightx2v).
- **Video mẫu hello 55,6 s**: 2 phần chạy song song hết ~3,8 phút; ~$0,45; người dùng DUYỆT chất lượng (bằng mắt, 2026-11-20). Tổng chi phí cả nhiệm vụ benchmark + mẫu ≈ $1,93 (chưa đối chiếu dashboard).
- **Ước tính sản xuất**: 6 chủ đề × ~3,5 phút ≈ 21 phút ≈ 1 260 s video × $0,00565 ≈ $7; +20–40% sinh lại ⇒ ~$8,5–10; tổng GPU ≈ 6 500 s ≈ 1,8 giờ H100 (chạy song song nên thời gian thực ngắn hơn).
- **Lỗi đã gặp**: (1) máy local RTX 5060 Ti: "GPU is lost", LiveKernelEvent 0x141/0x1B8 khi chạy attention sageattn/compile nặng ⇒ không dùng làm đường chính; (2) build image Modal 5 lần mới ổn định.
- **Rủi ro còn lại**: chưa chạy A100/L40S (có thể rẻ hơn, T286); chất lượng chỉ so bằng mắt, QC tự động (SyncNet/ArcFace) và thử với bé chưa làm; chi phí là ước tính; trôi danh tính/màu ở video ~3,5 phút chưa kiểm; giao diện dọc toàn màn + xoay màn hình chưa thử trên A22 (QĐ-9, T293); độ nét 480×832 phóng ~1,9× trên màn dọc chưa kiểm — **ĐÃ XỬ LÝ 2026-11-20 bằng sản xuất 528×960** (phóng ~1,25×); chi phí ~2,3× và dung lượng ~1,25× là ước tính chưa đo (T297); giọng cô đã chốt Azure Ava rate -10% (QĐ-4).
- **Kết luận**: Gate A ĐẠT cho phương án Modal; tốc độ/chi phí không còn là rủi ro #1.

### Kiểm PiP không che mặt (T292)
Công cụ: `tools/teacher-video/check_pip_overlap.py` (venv lab). Ghép 8 khung đều/video (6 video thật `assets/video/teacher-call/*.mp4`, 48 khung) lên khung A22 dọc 339×753 dp (cover, cắt ~10% mỗi bên), vẽ PiP (top 96, right 12, 96×128 → x 231–327, y 96–224), thanh trên (inset 28 + ~63 ≈ 91 dp), nút kết thúc 120 dp (x 139–199, y 609–729; inset dưới 24), đo bbox mặt giao từng vùng. Ảnh minh hoạ + báo cáo: `tools/teacher-video/out/pip-overlap/` (gitignored). Dò mặt: **YuNet qua kornia** (opencv 5.1 không kèm Haar cascade, máy không có insightface/mediapipe; trọng số ~400KB tải 1 lần từ HuggingFace). Đã xem ảnh `hello` và `things-toys` bằng mắt: bbox khớp mặt (sau khi sửa lỗi đọc nhầm xywh thay vì xyxy); dò được mặt 100% khung ở cả 6 video, điểm tin cậy ≥ 0,6.
- **Kết quả**: mặt cao 17,4–19,9% khung (đúng cổng QC 18–35%); giao PiP **0%**, thanh trên **0%** (mặt bắt đầu y ≥ 99 dp, thanh trên kết thúc ~91 dp), nút kết thúc **0%** ở mọi video ⇒ `faceClearOfPip` ĐẠT 6/6.
- **Biên rất mỏng ở bên phải**: mép phải bbox mặt x_max = 229 (alphabet), 229 (animals), 230 (fruits-food), 230 (hello), 223 (numbers), 229 (things-toys) dp, trong khi PiP bắt đầu ở 231 dp ⇒ khoảng hở chỉ ~1–8 dp (numbers rộng nhất). Với vùng cấm đề xuất ban đầu (x ≥ 62% = 210 dp, y ≤ 30%) mặt giao 11–18% diện tích ⇒ đề xuất đó quá chặt, KHÔNG dùng làm cổng cứng. **Hiệu chỉnh**: vùng cấm = chính hình chữ nhật PiP (x ≥ 231 dp ≈ 68,1%, y ≤ 224 dp ≈ 29,7%) cộng đệm 0 dp; cảnh báo (không chặn) khi hở < 8 dp. Tóc và vai bên phải bị PiP che là chấp nhận được (chỉ mặt phải rõ).
- **Khuyến nghị**: (1) giữ PiP 96×128 right 12, không to hơn/không dịch sang trái; nếu muốn an toàn hơn thì thu PiP còn 88×117 hoặc right 8 để hở ≥ 16 dp; (2) bốn thanh trên/dưới không che mặt (mặt nằm ở 13–35% chiều cao, thanh trên ~12%, nút kết thúc ở 81–97%); (3) giới hạn: chỉ đo ở tỉ lệ A22 ~9:20; màn rộng hơn (vd 9:19,5 hoặc 9:16) cắt ít hơn nên mặt dịch sang phải/gần PiP hơn — cần đo lại khi đổi thiết bị mục tiêu; inset là ước tính (28/24 dp) nhưng không ảnh hưởng PiP (đặt tuyệt đối). Bbox chỉ là mặt, không gồm tóc.
- **Dở**: tích hợp vào `pipeline/05_qc.py` (tiêu chí `faceClearOfPip`) chờ T227 (chưa có `05_qc.py`); `check_video()` trong script đã trả sẵn `faceClearOfPip` để 05_qc import.


## R14. Rà pháp lý T204 (desk research, KHÔNG thay luật sư)

Ngày tra: 2026-11-21. Phạm vi: app sideload APK, cha mẹ tự làm cho con ruột dùng trên điện thoại của chính mình, KHÔNG phát hành công khai/Play (spec 001 Assumptions; constitution). Không có luật sư. Đây là tra cứu tài liệu công khai (đa số nguồn thứ cấp; không đọc được toàn văn chính thức một số điều), KHÔNG phải tư vấn pháp lý. (Mục R13 đã dùng cho spike Gate A nên kết luận T204 ghi ở R14.)

| Văn bản | Xác minh? | Nguồn | Áp dụng cho dùng riêng gia đình? | Chắc chắn |
|---|---|---|---|---|
| Luật BVDLCN 91/2025/QH15 | CÓ THẬT: thông qua 26/6/2025, hiệu lực 01/01/2026, 39 điều | thuvienphapluat.vn/van-ban/Cong-nghe-thong-tin/Luat-Bao-ve-du-lieu-ca-nhan-2025-91-2025-QH15-625628.aspx ; luatvietnam.vn | KHÔNG xác minh được điều khoản miễn trừ "mục đích cá nhân/gia đình" (Điều 1 khoản 2 chỉ liệt kê đối tượng, không thấy loại trừ; trang toàn văn trả 403). Lập luận thực tế: dữ liệu không rời máy, không có tổ chức nào kiểm soát/xử lý ngoài cha mẹ → không có chủ thể nghĩa vụ rõ ràng | Thấp-trung bình |
| NĐ 356/2025/NĐ-CP | CÓ THẬT: ban hành 31/12/2025, hiệu lực 01/01/2026, thay NĐ 13/2023 | ey.com (legal alert 03/2026), pwc.com/vn (20260128), thuvienphapluat.vn/van-ban/Quyen-dan-su/Nghi-dinh-356-2025-ND-CP-huong-dan-Luat-Bao-ve-du-lieu-ca-nhan-687428.aspx | KHÔNG xác minh được điều khoản "trẻ < 7 tuổi cần đồng ý của người đại diện" như R5 ghi (nguồn tra chỉ thấy quy định cho trẻ từ đủ 7 tuổi khi công khai thông tin đời tư) → mô tả ở R5 là CHƯA KIỂM CHỨNG | Thấp |
| NĐ 330/2026/NĐ-CP (xử phạt, hiệu lực 19/8/2026) | Chỉ thấy nhắc trong kết quả tra (EY), chưa đọc | ey.com | Chỉ liên quan tổ chức xử lý dữ liệu | Thấp |
| Luật AI 134/2025/QH15 | CÓ THẬT: thông qua 10/12/2025, hiệu lực 01/03/2026 (Điều 34) | english.luatvietnam.vn/law-no-134-2025-qh15-dated-december-10-2025-of-the-national-assembly-on-artificial-intelligence-422299-doc1.html | Điều 11(3)(4): thông báo/gắn nhãn đặt lên "bên triển khai"; Điều 3(5) định nghĩa bên triển khai LOẠI TRỪ "sử dụng cho mục đích cá nhân, phi thương mại" → nhiều khả năng không áp dụng. Điều 11(1)(2) đặt lên "nhà cung cấp" (đưa hệ thống ra thị trường/đưa vào sử dụng dưới tên mình); cha mẹ tự dùng cho con, không cung cấp cho bên thứ ba → khó coi là nhà cung cấp (cách đọc của nguồn tra cứu, không phải luật sư) | Trung bình |
| NĐ 142/2026/NĐ-CP | CÓ THẬT: ban hành 30/4/2026, hiệu lực 01/5/2026, hướng dẫn Luật AI | luatvietan.vn/nghi-dinh-142-2026-nd-cp-huong-dan-luat-tri-tue-nhan-tao.html ; vietnamplus.vn | Điều 18: bên triển khai gắn nhãn dễ nhận biết với âm thanh/hình ảnh/video AI mô phỏng người thật hoặc dựng lại sự kiện thật; cô giáo là nhân vật hư cấu. Không thấy miễn trừ cá nhân tường minh, nhưng không áp dụng cho bên không phải "bên triển khai" | Trung bình |
| EU AI Act Điều 50 (Reg. 2024/1689) | CÓ THẬT; Điều 50 áp dụng từ 2026-08-02; CHƯA kiểm tra có bị hoãn theo "Digital Omnibus" không | artificialintelligenceact.eu/article/50/ | Định nghĩa deployer loại trừ "hoạt động cá nhân phi chuyên nghiệp"; app không cung cấp tại EU | Trung bình-cao |
| COPPA Rule bản sửa đổi 2025 | CÓ THẬT (Federal Register 2025-05904, 2025-04-22; hạn tuân thủ 2026-04-22 theo R5; trang FR bị chặn nên chỉ xác minh gián tiếp) | federalregister.gov/documents/2025/04/22/2025-05904 | Áp dụng cho "operator" dịch vụ trực tuyến thương mại hướng tới trẻ <13 thu thập thông tin cá nhân; app riêng, không thu thập, không phát hành → không phải operator | Trung bình-cao |
| Google Play Families Policy | CÓ THẬT | support.google.com/googleplay/android-developer/answer/9893335 | Áp cho app TRÊN Google Play có trẻ em trong đối tượng (camera/micro của trẻ là dữ liệu nhạy cảm phải khai báo); trang không nói gì về app ngoài Play → không áp dụng khi sideload | Cao |

**Camera chỉ xem trước (không lưu/gửi/micro/mạng) có phải "xử lý dữ liệu cá nhân"?** Hình khuôn mặt bé là dữ liệu cá nhân; khung hình hiện tức thời lên màn hình là thao tác kỹ thuật trên thiết bị. Lập luận: (1) không thu thập về tổ chức nào, không rời máy, không ghi, nên không có bên thứ ba nhận dữ liệu; (2) theo thông lệ chung (miễn trừ hộ gia đình của GDPR, khái niệm "collect" của COPPA) việc xem trước tức thời tại chỗ không tạo nghĩa vụ cho người làm app không nhận dữ liệu. Với luật VN: định nghĩa "xử lý" rộng nên về câu chữ có thể coi là có xử lý, và KHÔNG xác minh được điều khoản miễn trừ; thực tế không có bên nào chịu nghĩa vụ. Độ chắc chắn: trung bình (thấp riêng phần luật VN).

**Kết luận**: với dùng riêng trong gia đình, không phát hành, các nghĩa vụ trên khả năng cao không phát sinh; không phát hiện lý do bỏ US4 hay chặn tính năng. Giữ các biện pháp tự nguyện đã có (màn đồng ý phụ huynh sau Parent Gate, camera chỉ xem trước, nhãn "video do AI tạo", cô giáo hư cấu không giả người thật).

**Điều kiện phải rà lại**: (a) chia sẻ APK cho người/trẻ khác, (b) phát hành Play/Store/web, (c) thêm ghi/lưu/gửi/micro/mạng/analytics, (d) dùng ảnh/giọng người thật làm cô giáo, (e) thu phí/thương mại, (f) phát tại EU. Khi đó rà: Families + Data safety (camera = dữ liệu nhạy cảm), nhãn AI (Luật AI Điều 11, NĐ 142 Điều 18, đánh dấu máy đọc được, EU Điều 50), đồng ý của cha mẹ theo BVDLCN (kiểm chứng lại điều khoản trẻ <7 tuổi trong NĐ 356), COPPA, chính sách quyền riêng tư, và hỏi luật sư.

**Chưa xác minh/không chắc**: điều khoản miễn trừ cá nhân/gia đình của Luật 91/2025; điều khoản cụ thể về trẻ <7 tuổi; EU có hoãn Điều 50 không; nội dung NĐ 330/2026. Nguồn VN là trang tổng hợp, chưa đối chiếu Công báo.

**T282 hậu kiểm code** (`src/features/parent-zone/teacher-call/`): `ConsentScreen.tsx` có CONSENT_TEXT "Camera chỉ hiện hình bé trên màn hình, không ghi, không lưu, không gửi." và AI_TEXT "Video cuộc gọi do AI tạo ra; nhân vật cô giáo không phải người thật.", nút Đồng ý/Không, ghi prefs rồi mới xin quyền OS, chỉ trong khu phụ huynh; `CameraSettings.tsx` có trạng thái chờ xác nhận, bật/tắt, trạng thái quyền, nhúng `AiNotice`; `AiNotice.tsx` có nhãn AI + nguồn model/giấy phép. ĐỦ cho phạm vi dùng riêng. Chỉ khi phát hành công khai mới thiếu: chính sách quyền riêng tư, Data safety/Families, nhãn AI máy đọc được/trong chính video, luật sư.
