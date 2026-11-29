# Implementation Plan: Học cùng Bánh Bao — Phase 2 (Cuộc gọi video giả lập với cô giáo)

> **Cập nhật 2026-11-26 (constitution 2.0.0)**: bỏ linh vật khỏi toàn app. Mọi chỗ trong tài liệu này nhắc linh vật Bánh Bao trên màn
> cuộc gọi (cuộc gọi đến, kết thúc) được thay bằng ảnh cô giáo có vòng sáng nhịp nhàng và nền tranh `play`.

**Branch**: `002-teacher-video-call` | **Date**: 2026-11-20 | **Spec**: [spec.md](spec.md) | **Nghiên cứu**: [research.md](research.md)

**Input**: Feature specification from `/specs/002-teacher-video-call/spec.md` (Status: Draft — đã chốt QĐ-1, QĐ-5, QĐ-7 ngày 2026-11-20 (QĐ-7 sửa: dùng Modal credit free $30; vượt thì hỏi lại); còn chờ QĐ-2, QĐ-3, QĐ-6, QĐ-8; **QĐ-4 ĐÃ CHỐT 2026-11-20 (Azure Ava, rate -10%)**; **sản xuất 528×960 ĐÃ CHỐT**; **QĐ-9 ĐÃ CHỐT 2026-11-20**: app xoay DỌC khi gọi, không cue chạm, giao diện giống video call thật). **Gate A đã ĐẠT cho phương án Modal** (video mẫu hello được người dùng duyệt 2026-11-20) — xem "Kết quả spike Gate A").

> **Cổng bắt đầu (constitution IX) — ĐÃ MỞ 2026-11-20**: Phase 1 của spec 001 ĐÓNG ngày 2026-11-20 (theo xác nhận của người dùng đã chơi thử trên thiết bị thật) và constitution 1.8.0 đã được người dùng duyệt/áp dụng cùng ngày. (Nội dung gốc, giữ để tham chiếu:) code trong `src/` (và mọi thay đổi `app.config.ts`, `package.json` phục vụ app) **KHÔNG bắt đầu trước khi
> Phase 1 của spec 001 đóng** (hiện còn 5/162 task mở). **Spike công cụ sản xuất ngoài `src/`** (`tools/teacher-video/`, `assets-src/`) được phép
> (**QĐ-1 đã chốt = có**, ngầm qua yêu cầu xuất video mẫu, 2026-11-20); việc ghi nhận chính thức trong constitution 1.8.0 vẫn do người dùng duyệt (T202). Spike B (camera + video trên
> A22) phải ở **nhánh prototype bỏ đi** hoặc sau khi Phase 1 đóng. Nếu việc 002 làm trễ 5 task Phase 1 còn lại → tạm dừng 002 (R9).

## Summary

Thêm "cuộc gọi video giả lập" vào CUỐI MỖI CHỦ ĐỀ như một **bài thưởng** (không phải game thứ 4, không sao): sau màn ăn mừng của bài review, màn "cuộc gọi đến" không chữ
→ bé chạm nhận → app XOAY DỌC (QĐ-9) → phát MỘT file MP4 offline **DỌC 9:16** (528×960; cô giáo người thật do AI/avatar sinh hoặc quay thật, 2,5–4 phút) PHỦ TOÀN MÀN như video call thật (thanh trên tên + đồng hồ, nút kết thúc đỏ duy nhất, KHÔNG có cue/ảnh chọn đáp án; khoảng dừng sau câu hỏi nằm sẵn trong video) → cô vẫy tay → "Cuộc gọi đã kết thúc" 2 s → xoay NGANG → về bản đồ chủ đề; xem lại
qua ô "gọi cô". Camera trước PiP (thu nhỏ ~96×128 dp, góc phải-trên dưới thanh trên, không che mặt cô) **mặc định BẬT** (QĐ-5) nhưng chỉ có hiệu lực sau khi phụ huynh đồng ý + cấp quyền CAMERA lần đầu qua Parent Gate (chưa cấp → video phát không camera, không làm phiền bé); phụ huynh có công tắc tắt trong khu phụ huynh; chỉ xem trước, không ghi/lưu/gửi. Hai nửa độc lập:

1. **Công cụ sản xuất** (`tools/teacher-video/`, build-time; bước sinh video chạy trên **Cloud Modal H100 bằng credit free $30** — QĐ-7 sửa; máy local RTX 5060 Ti lỗi GPU treo nên không dùng làm đường chính): kịch bản → TTS Azure `en-US-AvaMultilingualNeural` rate -10% (QĐ-4; Kokoro chỉ dùng ở video mẫu cũ) → đoạn ≤ 40 s → InfiniteTalk (Wan2.1 I2V 14B fp8) trên Modal → ffmpeg → QC → duyệt tay → manifest. Video mẫu ~60 s (hello, 55,6 s) **đã xuất và được người dùng duyệt (2026-11-20)**. Script Modal hiện ở `D:\teacher-video-lab\modal\app.py` (ngoài repo), chuyển vào `tools/teacher-video/modal/` ở Phase 2.
2. **App** (`src/features/teacher-call/` + `src/core/teacher-call/`): đăng ký `LessonEndExtension`, màn cuộc gọi đến (ngang), xoay màn hình + màn gọi dọc (trình phát, thanh trên/dưới, nút kết thúc), màn kết thúc, camera PiP, khu phụ huynh.

Hai nửa chỉ gặp nhau ở **hợp đồng manifest** ([contracts/teacher-call-manifest.md](contracts/teacher-call-manifest.md)) + file MP4/poster.

## Technical Context

**Language/Version**: TypeScript 5.x strict (app); Python 3.x (pipeline, venv riêng `tools/teacher-video/.venv`) + ffmpeg + Node (validator, build-content)

**Primary Dependencies (mới)**: (pipeline: Modal Python SDK, app Modal `teacher-video`, GPU H100, credit free $30 — QĐ-7 sửa; TTS Azure (cloud, build-time); các thư viện này chỉ ở công cụ sản xuất, không vào app) `expo-camera` (SDK 58; chỉ `CameraView`, `useCameraPermissions`; không dùng API chụp/quay) — **phụ thuộc mới DUY NHẤT của app**; `expo-video`, `expo-screen-orientation`, `expo-keep-awake`, `expo-navigation-bar` (**đã có** trong `package.json` từ spec 001 — `App.tsx` đã dùng `lockAsync(LANDSCAPE)`, `useKeepAwake`, ẩn thanh điều hướng; nay thêm khoá dọc tạm thời + trình phát cuộc gọi). Tuỳ kết quả Spike B: một module native Expo cục bộ nhỏ `modules/thermal-status` (Kotlin, `PowerManager.getCurrentThermalStatus`/`addThermalStatusListener`, API 29+) để tắt PiP khi nóng — nếu không có thì giữ phương án "không đọc được nhiệt → cho phép PiP, giới hạn bằng thời lượng" (xem Rủi ro). Pipeline: InfiniteTalk (Apache 2.0; đã dùng, LongCat-Video-Avatar không còn cần thiết), Wan2.1 I2V 14B fp8 scaled + LoRA lightx2v, sageattn 2.2.0, SyncNet, ArcFace (insightface), Kokoro TTS (Apache 2.0; Azure Neural TTS là phương án thay — QĐ-4).

**Storage**: MMKV cục bộ — khoá mới `teacherCallPrefs` (CameraConsent) và `teacherCallState` (trạng thái xem), cùng mẫu `loadVersioned` + zustand như `src/core/storage/settings.ts` (xem [data-model.md](data-model.md)); nội dung tĩnh: `content/teacher-call/manifest.json` + `assets/video/teacher-call/**`.

**Testing**: Jest + RNTL (unit: eligibility, máy trạng thái xoay/kết thúc với mock `expo-screen-orientation`, consent, schema, extension), `content:validate` (luật teacherCall), Maestro (flow `tests/qa/flows/teacher-call/`), `qa:parallel` 3 AVD với `TEACHER_CALL_ASSETS=stub` (lưu ý: công cụ QA hiện giả định màn ngang 2400×1080 — màn gọi là dọc 1080×2400, xem T295), script quyền `adb pm grant/revoke`, đo nhiệt/pin/giật trên Galaxy A22 thật; pipeline Python có test riêng (`tools/teacher-video/tests/`).

**Target Platform**: như spec 001 (Android 9+, mục tiêu Galaxy A22 landscape ~753×339dp). Màn bé NGANG; riêng màn gọi cô giáo xoay DỌC tạm thời (~339×753 dp, video 9:16 phủ toàn màn — QĐ-9 đã chốt). `uses-feature` camera và autofocus `required=false`.

**Performance Goals**: giật ≤ 0,5 s trong 5 phút video + PiP; thermal < severe; xoay sang dọc + video phát ≤ 1,5 s kể từ lúc chạm nhận, xoay lại ngang ≤ 1,5 s, 0 trường hợp kẹt dọc; vào màn gọi ≤ 1 s sau khi xoay xong (preload poster + player).

**Constraints**: offline 100%, không `INTERNET`, không `RECORD_AUDIO`; chỉ quyền `CAMERA`; ngân sách base ≤ 450 MB; màn bé không chữ (trừ thanh trên trang trí của màn gọi); màn gọi đúng 1 vùng chạm (nút kết thúc), các màn khác ≤ 4; trần build e2e/release 7 phút (CLAUDE.md); `qa:parallel` luôn dùng stub.

**Scale/Scope**: 1 video mẫu ~60 s (hello 55,6 s, **đã duyệt**), 6 cuộc gọi (6 MP4 dọc 528×960 ≈ 24 phút video ≈ 115–150 MB ước tính (cần đo) + 6 poster dọc + 6 clip stub 10 s), 1 cô giáo, ~8 màn/thành phần UI mới (màn chuông, màn gọi dọc, thanh trên/dưới, màn kết thúc, xoay màn hình, PiP, khu phụ huynh, ô "gọi cô"), ~97 task (T201–T287 + T288–T297; T243 đã hủy).

## Constitution Check

*GATE: Constitution hiện hành v1.8.0 (người dùng duyệt và áp dụng 2026-11-20, task T202). Các dòng từng ghi "⏳ chờ sửa" nay là "✅ đã áp dụng 1.8.0".*

| # | Nguyên tắc | Cách plan đáp ứng | Trạng thái |
|---|---|---|---|
| I | Trẻ 4 tuổi là người dùng duy nhất | Màn cuộc gọi đến/kết thúc/ô "gọi cô" không chữ (FR-016); màn gọi dọc chỉ có MỘT vùng chạm: nút kết thúc đỏ (hiển thị 72dp, vùng chạm ≥ 120dp; FR-006), PiP/video/thanh trên không nhận chạm; không cue/ảnh chọn. Cần ghi ở 1.8.0: ngoại lệ chữ trang trí HẸP (tên người gọi + đồng hồ, spec Xung đột 8b), nút kết thúc chạm đơn thay nút phụ (8c), video/PiP chiếm toàn màn không phải "vùng chạm" | ✅ nội dung / ✅ đã áp dụng 1.8.0 (ngoại lệ chữ trang trí + nút kết thúc) |
| II | Học qua chơi, không có thất bại | Không thua/điểm trừ/đồng hồ đếm ngược (đồng hồ cuộc gọi chỉ tăng dần, trang trí); không có "sai"; bỏ qua cuộc gọi không phạt (FR-002/FR-005). Cuộc gọi không phải game (không còn tương tác chạm): hệ thống gợi ý 5s/8s/20s và "lượt ≤ 1 phút" không áp dụng, bất biến "3 game/bài" giữ nguyên (FR-001) — cần ghi rõ ngoại lệ ở 1.8.0 | ✅ đã áp dụng 1.8.0 (làm rõ ngoại lệ) |
| III | Giọng nói là giao diện | Lời mời/chuyển cảnh VI do giọng cô Việt duy nhất (QĐ-8); giọng cô tiếng Anh là file dựng sẵn lúc build (giọng nữ người lớn cố định, QĐ-4) — vi phạm "một giọng nữ duy nhất"/`AnaNeural` nên cần ngoại lệ; mọi audio đóng gói, không TTS runtime; kênh giọng độc quyền (FR-015); không còn "ting"/đọc từ trong cuộc gọi; tiếng "tút" kết thúc (tuỳ chọn) chỉ phát sau khi giọng cô dứt | ✅ đã áp dụng 1.8.0 (ngoại lệ giọng cô giáo EN) |
| IV | Offline & riêng tư | Không `INTERNET`, không tải video; thêm DUY NHẤT quyền `CAMERA` cho xem trước tại chỗ; cấm `RECORD_AUDIO`, cấm chụp/ghi/lưu/gửi (FR-010); không SDK telemetry; kiểm tự động trong `qa:leak` + lint | ✅ đã áp dụng 1.8.0 (cho phép quyền CAMERA + nguyên tắc Riêng tư cảm biến: camera "bật mặc định khi đã được phụ huynh cấp quyền lần đầu", QĐ-5) |
| V | Chống thoát & thời gian | Đồng ý + cấp quyền camera lần đầu chỉ trong khu phụ huynh sau Parent Gate (bé không bao giờ thấy hộp thoại quyền); có công tắc tắt trong khu phụ huynh; nhãn "video do AI tạo" sau gate (FR-009/FR-017); hết giờ → tua `goodbye` (≤ 15 s) rồi Rest (FR-014); Back phần cứng vẫn chặn | ✅ cơ chế / ✅ đã áp dụng 1.8.0 (ghi đồng ý camera vào V) |
| VI | Nội dung là dữ liệu | `topics.json.teacherCall` + `manifest.json` + zod + validator (FR-018); thêm cuộc gọi chủ đề mới chỉ cần dữ liệu + asset | ✅ |
| VII | Kiến trúc module rõ ràng | `features/teacher-call` → `core/teacher-call`/`core/*`; không import `games/*` chéo; `core/teacher-call` không import `features`; đăng ký extension ở `app-shell`; UI khu phụ huynh/bản đồ chỉ import `core/teacher-call` (không import chéo feature); ESLint `import/no-restricted-paths` cập nhật | ✅ |
| VIII | Tài nguyên dễ thương nhưng đủ chân thật | Cô giáo người thật (photoreal) không phải linh vật: rủi ro uncanny/rợn với bé (Spike A + tiêu chí dừng R9); poster đặt ở `assets/video/teacher-call/posters/` (ngoài `assets/images/**` để không vướng quy tắc RGBA trong suốt); credits + `aiGenerated` cho mỗi video; giữ phong cách linh vật cho màn cuộc gọi đến | ⚠ rủi ro chất lượng, chưa vi phạm |
| IX | Giao từng phần | Phase 2 không bắt đầu code `src/` trước khi Phase 1 đóng; spike công cụ ngoài `src/` đã được phép (QĐ-1 chốt = có); mô tả Phase 2 (micro, áo dài) trong IX mâu thuẫn QĐ-2/QĐ-3 | ✅ đã áp dụng 1.8.0 (IX) |
| RB | Ràng buộc kỹ thuật (chỉ landscape) | Màn gọi xoay DỌC tạm thời bằng `lockAsync(PORTRAIT_UP)` và LUÔN khoá lại ngang ở mọi đường kết thúc (FR-022); mọi màn khác vẫn ngang; bố cục dọc vừa ~339×753 dp, tôn trọng vùng an toàn | ✅ đã áp dụng 1.8.0 (ngoại lệ hướng màn hình, spec Xung đột 8a) |
| QT | Quy trình & cổng chất lượng (R8 ghi "VIII (QA)") | Mọi task UI có kịch bản `tests/qa/scenarios.yaml` + flow + baseline (DoD của 001); kịch bản quyền cho phép/từ chối/thu hồi; đo nhiệt/pin trên thiết bị mục tiêu | ✅ đã áp dụng 1.8.0 (bổ sung quy tắc cho tính năng camera) |

**Kết luận gate**: không có nguyên tắc nào bị vi phạm ở mức thiết kế; 8/12 dòng (I, II, III, IV, V, IX, RB, QT) từng "chờ sửa" nay đã được constitution 1.8.0 bao phủ (T202 xong 2026-11-20) và Phase 1 đã đóng (T205) — cổng code `src/` đã mở.

## Project Structure

### Documentation (this feature)

```text
specs/002-teacher-video-call/
├── plan.md                         # File này
├── research.md                     # R1–R12 (đã có)
├── spec.md
├── data-model.md
├── contracts/
│   └── teacher-call-manifest.md
├── checklists/
│   └── requirements.md
└── tasks.md                        # T201–T297 (T284–T287 bổ sung 2026-11-20; T288–T296 bổ sung sau QĐ-9 chốt; T297 spike 528×960; T243 hủy)
```

### Source Code (dự kiến — ĐẦY ĐỦ chỉ sau khi Phase 1 đóng + gate)

```text
app.config.ts                       # + plugin expo-camera { recordAudioAndroid:false }, extra.teacherCallAssets (TEACHER_CALL_ASSETS)
plugins/
└── withTeacherCameraManifest.js    # uses-feature camera/autofocus required=false; bảo đảm không RECORD_AUDIO

src/
├── core/
│   └── teacher-call/               # KHÔNG import features/games
│       ├── schema.ts               # zod TeacherCallManifest (không còn Cue; dùng chung với tools/validate-content)
│       ├── manifest.ts             # loader (chọn stub|full theo extra), getCall(topicId)
│       ├── eligibility.ts          # hàm thuần: có mời gọi không? (giờ chơi, asset, trạng thái)
│       ├── callClock.ts            # hàm thuần: positionMs → "mm:ss" cho đồng hồ trang trí
│       ├── prefs.ts                # store CameraConsent (MMKV `teacherCallPrefs`)
│       ├── state.ts                # store trạng thái xem (MMKV `teacherCallState`)
│       └── index.ts
├── features/
│   ├── teacher-call/
│   │   ├── extension.tsx           # LessonEndExtension: teacherCallExtension
│   │   ├── IncomingCallScreen.tsx  # NGANG: chuông, ảnh cô trong khung tròn, linh vật cầm điện thoại, nút xanh, timeout 10 s
│   │   ├── CallScreen.tsx          # DỌC toàn màn: ghép CallPlayer + CallTopBar + CameraPip + CallBottomBar (QĐ-9)
│   │   ├── CallPlayer.tsx          # expo-video `cover`, state machine, wrap-up khi hết giờ
│   │   ├── CallTopBar.tsx          # tên "Teacher Anna" + đồng hồ mm:ss (trang trí, không chạm)
│   │   ├── CallBottomBar.tsx       # nút KẾT THÚC đỏ (hiển thị 72dp, vùng chạm 120dp) + biểu tượng camera trạng thái
│   │   ├── CallEndedScreen.tsx     # "Cuộc gọi đã kết thúc" 2 s / 1 s, biểu tượng + tuỳ chọn tiếng tút
│   │   ├── CameraPip.tsx           # CameraView front/mirror ~96×128dp, góc phải-trên dưới thanh trên (QĐ-9)
│   │   ├── hooks/                  # useCallMachine, useCallOrientation (xoay dọc/ngang + immersive + keep-awake + bố cục theo cửa sổ), useCameraGate (consent+quyền+nền+nhiệt)
│   │   └── index.ts
│   ├── child-zone/topic/           # + CallTile (ô "gọi cô") — chỉ import core/teacher-call
│   └── parent-zone/teacher-call/   # CameraSettings, ConsentScreen, AiNotice — chỉ import core/teacher-call
├── extensions/lessonEnd.ts         # mở rộng chữ ký (context giờ chơi) — xem "Tích hợp LessonEndExtension"
└── app-shell/                      # đăng ký teacherCallExtension + route "TeacherCall"
modules/
└── thermal-status/                 # (tuỳ chọn, theo Gate B) Expo module cục bộ đọc nhiệt

content/
└── teacher-call/
    └── manifest.json               # sinh bởi tools/teacher-video/06_manifest.py, commit vào git

assets/video/teacher-call/
├── <topicId>.mp4                   # 6 file (full)
├── stub/<topicId>.mp4              # 6 file ~10 s (stub, nhỏ)
└── posters/<topicId>.webp          # poster khung đầu (không phải RGBA — ngoài assets/images)

tools/teacher-video/                # KHÔNG bundle; chạy ngoài app
├── scripts/<topic>.json            # CallScript nguồn
├── ref/teacher_ref.png             # ảnh tham chiếu dọc 1080×1920 (nguồn gốc: assets-src/images/teacher-ref.png)
├── modal/app.py                    # Modal app `teacher-video` (chuyển từ D:\teacher-video-lab\modal\ ở Phase 2)
├── LICENSES/                       # bản sao LICENSE các model dùng
├── 01_tts.py  02_segment.py  03_generate.py  04_post.py  05_qc.py  06_manifest.py
├── make_stub.py                    # sinh clip stub 10 s
├── review/                         # trang HTML duyệt tay (mở rộng tools/review)
├── tests/                          # pytest
└── out/<topic>/                    # seg_XX.wav|mp4, plan.json, qc_report.json, approval.json (gitignore)

tests/
├── unit/teacher-call/              # eligibility, callClock, callMachine/orientation (mock), prefs, schema, extension
└── qa/flows/teacher-call/          # flow Maestro (stub), quyền, giờ chơi
```

**Structure Decision**: Giữ một project mobile. Logic thuần (eligibility, callClock, schema) đặt ở `core/teacher-call` để dùng chung cho `features/teacher-call`, bản đồ chủ đề, khu phụ huynh và công cụ validate mà **không phải import chéo giữa các feature**. `features/teacher-call` là module UI/trình phát duy nhất. Công cụ sản xuất sống ngoài `src/` và chỉ giao tiếp qua file.

## Giao diện & xoay màn hình khi gọi (QĐ-9 — ĐÃ CHỐT 2026-11-20)

> **Chốt giao diện 2026-11-21 (người dùng, T284)**: tên "Teacher Anna"; PiP góc phải-trên; nút KẾT THÚC đỏ HIỂN THỊ 72dp (nhỏ lại 40% so với 120dp) nhưng VÙNG CHẠM giữ 120dp (Pressable bọc 120dp, cách đáy ≥ 24dp, không chồng PiP/thanh trên); áp cho mọi hình dạng cửa sổ vì dùng chung CallBottomBar; có tiếng "tút" (sfx/call-end, chỉ khi không có giọng); màn kết thúc không chữ.

Người dùng chốt: khi bé nhận cuộc gọi app **xoay DỌC**, **không có chọn đáp án**, giao diện **giống video call thật nhất**. Video cô là **dọc 9:16** (528×960; ảnh tham chiếu 1080×1920). Bố cục cũ "khung dọc trong màn ngang + cue ở vùng bên" BỊ BỎ (từ 2026-11-26: cửa sổ không dọc hẹp thì vẽ theo hình dạng cửa sổ, FR-022).

**Luồng màn hình**: `IncomingCall` (NGANG, màn chuông: ảnh cô trong khung tròn cắt từ poster dọc + linh vật cầm điện thoại + nút nhận xanh + hình điện thoại xoay gợi ý) → bé chạm nhận → mờ sang đen (~250 ms) → `lockAsync(PORTRAIT_UP)` → immersive + giữ sáng → mờ vào `CallScreen` DỌC → video → (hết video: cô vẫy tay) `CallEndedScreen` 2 s (1 s nếu bé bấm kết thúc) → mờ sang đen → `lockAsync(LANDSCAPE)` → Topic (hoặc Rest). Màn chuông giữ ngang, KHÔNG xoay ngay từ màn chuông.

```text
 Màn dọc A22 ~339 × 753 dp (immersive, ẩn thanh trạng thái/điều hướng)
┌───────────────────────────────┐
│▒ Teacher Anna          00:12 ▒│ ← thanh trên mờ (gradient đen 40% → trong suốt), chỉ trang trí
│                    ┌────────┐ │
│   VIDEO CÔ         │  PiP   │ │ ← PiP ~96×128 dp, mirror, bo 12–16 dp, viền trắng mảnh,
│   9:16 `cover`     │ (bé)   │ │   góc phải-trên cách mép phải 12 dp, dưới thanh trên;
│   phủ toàn màn     └────────┘ │   KHÔNG kéo thả, KHÔNG nhận chạm (pointerEvents="none")
│   (cắt đều ~10% mỗi biên)     │
│                               │
│   mặt cô ở giữa-trên,         │
│   ngoài vùng cấm PiP          │
│                               │
│▒        [cam]  (END)         ▒│ ← thanh dưới mờ: nút KẾT THÚC đỏ tròn hiển thị 72dp, vùng chạm 120dp (QĐ người dùng 2026-11-21) căn giữa,
└───────────────────────────────┘   biểu tượng camera nhỏ (chỉ khi PiP bật, trang trí)
```

- **Video**: `expo-video` `nativeControls={false}`, `contentFit="cover"` căn giữa; không viền đen, không nền mờ. A22 dọc ~9:20 hẹp hơn 9:16 nên cắt đều hai biên (~42 dp ≈ 10% mỗi bên); mặt/tay cô phải nằm trong 80% giữa (QC). Video 528×960 phóng ~1,25× lên ~720×1600 px (rủi ro độ nét cũ ~1,9× của 480×832 ĐÃ XỬ LÝ): vẫn kiểm độ nét trên A22; giá: dung lượng ~1,25× so với 540×960 và chi phí sinh ~2,3× so với 480×832 (ước tính, CHƯA ĐO — T297).
- **PiP**: góc phải-trên dưới thanh trên, kích thước ~96×128 dp (≈ 28% chiều rộng; trong khoảng 25–30%), cách mép phải 12 dp, đáy PiP ≈ 28% chiều cao màn dọc (~214 dp). Vùng cấm PiP cho mặt cô: x ≥ 62% và y ≤ 30% chiều cao khung (QC TR-004; hiệu chỉnh trên A22). Tay cô vẫy/chỉ có thể thoáng qua vùng này; chấp nhận.
- **Thanh trên**: tên người gọi "Teacher Anna" (hằng số trong app, không trong manifest; tiếng Anh để khỏi vi phạm "không chữ Việt") + đồng hồ mm:ss theo `positionMs` (dừng khi video dừng). Chữ nhỏ (~14–16sp), chỉ trang trí — ngoại lệ HẸP của nguyên tắc I, ghi vào 1.8.0 (spec Xung đột mục 8).
- **Thanh dưới**: đúng MỘT nút KẾT THÚC đỏ tròn hiển thị 72dp, vùng chạm 120dp (QĐ người dùng 2026-11-21) (nút chính theo nguyên tắc I; biểu tượng điện thoại gác máy), `testID="call-end"`, chạm đơn, cách đáy ≥ 24dp + vùng an toàn; + biểu tượng camera 24–32dp (trang trí, không chạm) chỉ khi PiP đang bật. KHÔNG có nút/biểu tượng mic, loa, lật camera, chat. Nút phụ (nhà/Back/phụ huynh) KHÔNG hiện; Back phần cứng bị chặn.
- **CallEndedScreen** (dọc, không chữ): khung hình cuối làm mờ + biểu tượng gác máy đỏ; tuỳ chọn tiếng "tút" ngắn (sfx ≤ 0,5 s, chỉ phát sau khi giọng cô dứt — nguyên tắc III); 2 s (hết video) hoặc 1 s (bé bấm kết thúc).
- **Xoay (`useCallOrientation`)**: `expo-screen-orientation` `lockAsync(PORTRAIT_UP)` rồi chờ cửa sổ thật sự dọc (`addOrientationChangeListener`/`Dimensions` height > width, trần 1,5 s); áp lại immersive sau mỗi lần xoay (`NavigationBar.setVisibilityAsync('hidden')` + ẩn thanh trạng thái) vì hệ thống có thể hiện lại thanh khi đổi hướng; giữ sáng bằng `expo-keep-awake` (đã dùng toàn app ở `App.tsx`; thêm `useKeepAwake` có tag cho màn gọi để không phụ thuộc). Khôi phục `lockAsync(LANDSCAPE)` ở MỘT điểm duy nhất (try/finally) cho mọi nhánh kết thúc; `App.tsx` đã khoá ngang lúc khởi động nên lần mở sau luôn ngang. Bố cục không phụ thuộc kết quả xoay mà theo **hình dạng cửa sổ** (`callFrame` trong `CallScreen`): dọc có rộng/cao ≤ 0,75 → `cover`; còn lại (xoay thất bại, màn lớn bỏ khoá hướng, gần vuông) → khung 9:16 `contain` giữa nền mờ, vẫn đủ thanh trên/PiP/thẻ; một cây view duy nhất nên trình phát không dựng lại. Màn gọi và màn kết thúc tắt phóng của sân khấu ảo (`useStageNativeMode`) để giữ nguyên chất lượng video (2026-11-26).
- **Cấu hình**: `app.config.ts` có `orientation: 'landscape'` (manifest Android `screenOrientation=landscape`); lệnh `lockAsync` lúc chạy ghi đè `requestedOrientation` nên KHÔNG cần đổi `orientation` sang `default` — phải XÁC NHẬN bằng spike trên A22 thật (T293) vì có máy/ROM giữ giá trị manifest; nếu không hiệu lực thì đổi `orientation` thành `default` và để `App.tsx` khoá ngang lúc chạy (cần cổng IX/T202 vì đụng `app.config.ts`). Phụ thuộc mới chỉ có `expo-camera`; `expo-screen-orientation`, `expo-keep-awake`, `expo-navigation-bar` đã có.
- **Rủi ro UX đã biết**: khoá `PORTRAIT_UP` chỉ xoay giao diện; bé đang cầm máy NGANG sẽ thấy video nghiêng 90° tới khi tự xoay máy. **ĐÃ CHỐT 2026-11-20**: chỉ xoay giao diện trong app (`expo-screen-orientation` `lockAsync(PORTRAIT_UP)` / trả `LANDSCAPE`); KHÔNG dùng gia tốc kế/`expo-sensors`; KHÔNG yêu cầu cầm máy dọc → coi là rủi ro chấp nhận được, giảm nhẹ bằng hình điện thoại xoay trên màn chuông; theo dõi khi thử với bé (SC-009, T293/T294).
- Poster (màn chuông, ô "gọi cô", nền màn kết thúc) dọc 9:16; ô "gọi cô" dùng poster dọc cắt giữa mặt. Spike B (T214–T219) và QC khuôn mặt (≥ 18% chiều cao khung, TR-004) dùng bố cục này. CH-1 đã đóng: không làm video ngang cho tablet.

## Kiến trúc chính

```text
Celebration(review) ─▶ [lessonEndExtensions: teacherCall.isAvailable?]
        │ không (giờ chơi/asset/đã bỏ) ─▶ Topic
        ▼ có
IncomingCall (NGANG, ≤10 s) ──không chạm──▶ Topic (chưa đánh dấu xem)
        │ chạm nút xanh
        ▼
useCallOrientation.enterPortrait(): mờ đen ─▶ lockAsync(PORTRAIT_UP) ─▶ immersive + keep-awake ─▶ mờ vào   (lỗi/quá 1,5 s ─▶ vẫn phát, bố cục theo cửa sổ)
        ▼
CallScreen (DỌC): CallPlayer (expo-video, cover, toàn màn) + CallTopBar (tên + đồng hồ) + CameraPip ◀ useCameraGate(consent ∧ permission ∧ foreground ∧ ¬thermal) + CallBottomBar (nút KẾT THÚC)
        │ Session.ending ──▶ seek(goodbyeAtMs) ──▶ phát ≤ 15 s
        ▼ hết video (sau cô vẫy tay) / chạm KẾT THÚC
CallEndedScreen (2 s | 1 s) ─▶ useCallOrientation.restoreLandscape(): mờ đen ─▶ lockAsync(LANDSCAPE) ─▶ immersive ngang
        ▼
Topic (hoặc Rest nếu Session đã khoá)      [mọi nhánh kết thúc/lỗi/nền > 30 s đều đi qua restoreLandscape]

Parent Gate ─▶ ParentZone ─▶ [Cuộc gọi cô giáo]: công tắc camera ─▶ ConsentScreen ─▶ xin CAMERA (OS) ; AiNotice
Topic map ─▶ CallTile ("gọi cô", cuối bản đồ, mở sẵn) ─▶ IncomingCall
```

**State machine cuộc gọi** (`useCallMachine`; chi tiết data-model.md): `idle → incoming → rotatingIn → playing → wrapUp → endScreen → rotatingOut → ended(outcome)`; `outcome ∈ { completed, skipped, aborted, failed }`.
- `incoming`: timeout 10 s → `ended(skipped)` (chưa xoay).
- `rotatingIn`: mờ đen + khoá dọc + chờ đổi hướng (trần 1,5 s); quá hạn/lỗi → vẫn vào `playing`; bố cục đi theo hình dạng cửa sổ.
- `playing`: lỗi player/thiếu asset → `rotatingOut` → `ended(failed)` (log cục bộ, về Topic).
- `wrapUp`: do Session `ending` (tua tới `goodbyeAtMs`) hoặc video đã qua `goodbyeAtMs`; hết video → `endScreen` 2 s → `rotatingOut` → `ended(completed)`.
- Chạm KẾT THÚC → `endScreen` 1 s → `rotatingOut` → `ended(aborted)`; ra nền/cuộc gọi thật chen vào: tạm dừng + tắt camera; về trước 30 s → tiếp tục (vẫn dọc), sau 30 s → `rotatingOut` → `ended(aborted)` về Topic.
- `completed` ghi `teacherCallState.calls[topic]`; `skipped/aborted/failed` không ghi "đã xem trọn".

### Tích hợp `LessonEndExtension`

`src/extensions/lessonEnd.ts` hiện: `isAvailable(lesson)` + `Component({ lesson, onDone })`. `teacherCallExtension.isAvailable` cần `lesson.kind === 'review'`, manifest có cuộc gọi cho `lesson.topicId`, asset tồn tại ở chế độ build hiện tại, và đủ giờ chơi (`eligibility.ts`). Thay đổi tối thiểu: cho `isAvailable(lesson, ctx)` nhận `ctx = { sessionRemainingMs, sessionState }` (lấy từ `core/session-timer`) — hoặc extension tự đọc store; chọn phương án đọc store từ core để KHÔNG đổi chữ ký trừ khi test khó (task T239 quyết định). Celebration đã gọi `lessonEndExtensions`; đăng ký thực hiện ở `app-shell` (không phải `extensions/` import features).

### Giờ chơi 30 phút

`eligibility({ sessionState, remainingMs, call.durationMs })`: mời khi `sessionState ∈ {active, warning}` và `remainingMs ≥ durationMs + 60 000`. `warning` (còn ≤ 2 phút) luôn không đủ nếu video > 1 phút → thực tế không mời. Khi đang gọi mà Session chuyển `ending`: `wrapUp` → `player.currentTime = goodbyeAtMs/1000` (nếu chưa qua), phát hết đoạn tạm biệt (≤ 15 s) → `CallEndedScreen` → `restoreLandscape()` → `onDone()` → luồng Rest sẵn có (Rest là màn ngang). Thời gian xem tính vào `usedMs` như foreground thường (không thêm cơ chế riêng); `AppState` nền không tính.

### Parent Gate & đồng ý camera

**Camera mặc định BẬT (QĐ-5)** nhưng chỉ hiệu lực khi đã đồng ý + đã cấp quyền OS. Công tắc nằm trong ParentZone (`features/parent-zone/teacher-call/CameraSettings.tsx`), ParentZone chỉ vào được qua `ParentGate`; `defaultPrefs.cameraEnabled = true`. Lần đầu có cuộc gọi (hoặc khi `consentVersion` cũ) mà chưa đồng ý: cuộc gọi phát KHÔNG camera, không hộp thoại, không nhắc bé; `CameraSettings` hiện trạng thái "chờ xác nhận" cho phụ huynh; phụ huynh (sau Parent Gate) bấm cho phép → `ConsentScreen` (tiếng Việt, người lớn): nội dung "Camera chỉ hiện hình bé trên màn hình, không ghi, không lưu, không gửi"; nhãn AI; nút Đồng ý/Không. Chỉ khi Đồng ý → ghi `prefs` (`consentVersion`, `consentedAt`) rồi mới gọi `requestPermission()` của `expo-camera` (một lần; hộp thoại OS chỉ từ màn này). Phụ huynh bấm Không → `cameraEnabled = false` (không nhắc lại). Sau khi đủ điều kiện, mọi cuộc gọi sau tự bật PiP. Trạng thái quyền luôn đọc từ OS (`useCameraPermissions`), không lưu. `useCameraGate` trong cuộc gọi: `cameraEnabled && consentOk && permission.granted && hasFrontCamera && appActive && !thermalSevere` (thiếu một điều kiện → im lặng không PiP). **Cập nhật 2026-11-22 (người dùng yêu cầu)**: xin quyền TẠI LÚC GỌI lần đầu: bé bấm nhận (màn gọi đến) mà `needsCameraDecision(prefs)` (chưa `consentVersion` hiện hành và chưa `declinedVersion` hiện hành) → `TeacherCallFlow` hiện `CameraDecision` (`features/teacher-call/CameraDecision.tsx`) phủ lên, `useCallMachine` nhận `holdIncoming` để hoãn timeout 10 s: `ParentGate` (timeout 8 s) → `ConsentScreen` (đồng ý + nhãn AI; trần 45 s) → `requestPermission()` (bỏ qua nếu OS đã cấp hoặc `canAskAgain=false`) → `accept()` (xoay dọc, video). Bỏ qua (nút icon "để sau" không chữ, sai/hết giờ cổng, hết trần màn đồng ý, bấm Không) = `prefs.decline()` ghi `declinedVersion`, cuộc gọi vẫn diễn ra không camera, không hỏi lại tới khi tăng `CURRENT_CONSENT_VERSION`; phụ huynh bật lại trong CameraSettings → `consent()`. Giữ CameraSettings trong khu phụ huynh để đổi sau.

### Cờ `TEACHER_CALL_ASSETS=stub|full` và ảnh hưởng build/QA

- `app.config.ts` đọc env → `extra.teacherCallAssets`; `tools/build-content` sinh `src/core/content/generated/teacherCallAssets.generated.ts` (map tĩnh `require()` theo cờ; Metro không `require` động được). Mặc định `stub` cho dev/e2e; `tools/qa/build.mjs --flavor release` ép `full` và FAIL nếu `stub`.
- `sync-bb.ps1`: nhớ đồng bộ `content/teacher-call/` và `assets/video/teacher-call/` sang `C:\bb`; khi đổi video phải xoá cache Gradle như quy trình đổi asset (CLAUDE.md: xoá `generated/res`, `outputs`, `intermediates\{merged_res,packaged_res,res}`). Build `e2e` chỉ cần stub (≈ 6 × <1 MB) để giữ **trần 7 phút**; chỉ build `full` cho QA riêng của tính năng + release. Nếu `full` vượt 7 phút → DỪNG, điều tra gốc rễ (không nâng trần).
- `qa:parallel` (3 AVD QA_A/B/C) chạy flow `teacher-call/*` với stub; `qa:final` trên e2e stub; thao tác quyền bằng `adb shell pm grant|revoke com.banhbao.hoccung android.permission.CAMERA`; AVD cần camera trước ảo (`hw.camera.front=emulated|virtualscene`) và một AVD cấu hình không camera trước để thử "máy không có camera". Các lượt QA dài tuân thủ checkpoint 5 phút + `--resume` (CLAUDE.md).
- `qa:leak`: mở rộng kiểm manifest release chỉ thêm `CAMERA`, không `RECORD_AUDIO`/`INTERNET`, `uses-feature` required=false; grep mã nguồn cấm `takePictureAsync|recordAsync` (và rule ESLint).

### Phụ thuộc mới & phiên bản

`npx expo install expo-camera` (đúng SDK 58) — chỉ khi cổng IX mở. `expo-video` đã có (`^58.0.14`). Không thêm thư viện UI/lottie (dùng `Mascot`, `BigTouchable`, Reanimated hiện có). Ảnh linh vật cầm điện thoại + biểu tượng điện thoại + sfx chuông: sinh bằng `codex-image` (CLAUDE.md), qua pipeline `content:optimize` (RGBA trong suốt).

## Lộ trình (R10)

| Phase | Nội dung | Công | Phụ thuộc | Tasks |
|---|---|---|---|---|
| P0 | Chốt 8 quyết định, sửa constitution 1.8.0, spec/plan/tasks | 1–2 ngày | Người dùng | T201–T205 |
| P1 | Spike A (sản xuất trên Modal, ngoài `src/`; video mẫu ~60 s **ĐÃ XONG và được duyệt 2026-11-20**, Gate A đạt) ‖ Spike B (CameraView + expo-video dọc 528×960 trên A22) + cổng quyết định B | Spike A xong; Spike B 2 ngày | P0 (QĐ-1 đã chốt); Spike B trên nhánh prototype bỏ đi hoặc sau khi Phase 1 đóng | T206–T220, T284–T287, T293, T296 |
| P2 | Pipeline `tools/teacher-video` (chuyển Modal vào repo) + QC | 4–6 ngày | Gate A đạt (đã đạt) | T221–T233 |
| P3 | App: extension, màn chuông ngang, xoay màn hình, màn gọi dọc (player, thanh trên/dưới, nút kết thúc), màn kết thúc, camera, khu phụ huynh, validator, cờ stub | 6–8 ngày | Phase 1 (001) đóng + Gate B + constitution 1.8.0 | T234–T253 (T243 hủy), T288–T292 |
| P4 | QA: unit, flow e2e 3 AVD stub (gồm xoay màn hình, nền/ngắt), quyền, đo nhiệt/pin A22 thật | 3–5 ngày | P3 | T254–T264, T294, T295 |
| P5 | Sản xuất 6 video trên Modal (ước tính ~$21 ở 528×960, chưa đo — đo spike T297 trước; +20–40% sinh lại; 2 phần song song, ~3,8 phút/55 s video ≈ vài giờ cho cả đợt) + duyệt tay; video mẫu đã duyệt (T212 xong) | 2–4 ngày (chủ yếu viết kịch bản + duyệt tay, không còn nghẽn GPU) | P2 + kịch bản T265 | T265–T275 |
| P6 | Hậu kiểm: build full, dung lượng, AAB thử, thử với bé, pháp lý | 2–3 ngày | P4 + P5 | T276–T283 |

Tổng ước lượng khoảng 3–5 tuần (Gate A đã đạt, sản xuất trên Modal nhanh hơn nhiều so với kế hoạch local); P2/P5 chạy song song với P3/P4 (Modal và phiên dev khác nhau).

## Cổng spike & tiêu chí dừng (R9)

**Cổng A (sản xuất) — ĐÃ ĐẠT cho phương án Modal (2026-11-20)** — QĐ-7 (sửa): sinh video trên Cloud Modal bằng credit free $30; máy local RTX 5060 Ti không khuyến nghị (GPU treo). Đầu vào của cổng là MỘT video mẫu ~60 s (hello 55,6 s): người dùng xem và duyệt chất lượng; chi phí/thời gian đo thật 5,15 s GPU/s video, ~$0,00565/s video (cổng cũ "≤ 90 s/s ở 720p" không còn áp dụng: nghẽn nay là chi phí, không phải thời gian). QC tự động (SyncNet/ArcFace) chưa chạy trên video mẫu — làm ở T211/T227; kết quả QC xấu mở lại cổng. Nếu chất lượng/chi phí không đạt trên đợt 6 video (> ~$15 cho cả đợt, hoặc > 30% đoạn tay hỏng, uncanny) → lai (quay thật 60 s, người được trả công có giấy đồng ý + dubbing) hoặc quay thật hoàn toàn; vượt credit/GPU trả phí/thuê người: **phải hỏi lại người dùng trước khi chi tiền**.

**Cổng B (app)**: giật ≤ 0,5 s **và** thermal < severe trong 5 phút trên A22 thật → làm US4 (camera). Không đạt → phát hành **không camera** (US1/US2/US3 vẫn đủ giá trị), US4 hoãn; thử 540p/`textureView` một vòng trước khi bỏ.

| Rủi ro | Giảm thiểu | Tiêu chí dừng |
|---|---|---|
| Uncanny hoặc bé sợ | Thử với bé ngay ở spike; góc máy nửa thân, cử chỉ vừa phải | ≥ 2/4 bé sợ/né → dừng hướng AI, chuyển lai hoặc quay thật |
| Tay, răng, trôi danh tính | Đoạn ≤ 40 s neo ảnh tham chiếu, QC ArcFace, sinh lại | Tỉ lệ làm lại > 50% sau 2 vòng → đổi model/tham số; vẫn không đạt → lai/quay thật (hỏi lại người dùng trước khi chi tiền) |
| Tốc độ/chi phí sinh video (ĐÃ GIẢM RỦI RO #1: Gate A đạt trên Modal H100, 5,15 s GPU/s video, ~$0,00565/s) | Credit free $30 (đã dùng ≈ $1,93 cho benchmark + mẫu, chưa đối chiếu dashboard); chạy 2 phần song song; theo dõi chi phí mỗi lượt (TR-008) | Chi phí cả đợt thực tế > ~$15 hoặc credit sắp hết → DỪNG, HỎI LẠI người dùng (không tự trả phí); lai/quay thật nếu không đạt |
| Máy local RTX 5060 Ti: GPU treo ("GPU is lost", LiveKernelEvent 0x141/0x1B8) khi chạy attention sageattn/compile nặng | Không dùng làm đường chính; local chỉ cho công cụ nhẹ (TTS nay là Azure); điều tra driver/nhiệt/nguồn khi rảnh (không chặn) | — |
| ~~Độ nét: video bị phóng ~1,9× lên màn dọc A22~~ — **ĐÃ XỬ LÝ bằng sản xuất 528×960** (còn phóng ~1,25×); rủi ro còn lại: chi phí/giờ sinh ~2,3× và dung lượng ~1,25× (ước tính, chưa đo) | Đo spike 1 phần 528×960 trên Modal trước khi sinh 6 video (T297); xem thử trên A22 dọc (T293) | Mờ rõ ở 528×960 vẫn không đạt → báo người dùng (đổi model/độ phân giải sản xuất) |
| Xoay màn hình (QĐ-9): A22 xoay chậm/nhấp nháy; `lockAsync` không hiệu lực do `orientation:'landscape'` ở manifest; hệ thống hiện lại thanh điều hướng; kẹt ở dọc sau lỗi/nền; bé cầm máy ngang thấy video nghiêng (rủi ro chấp nhận được) | Mờ-đen che xoay; trần 1,5 s + vẫn phát theo hình dạng cửa sổ; một điểm khôi phục ngang (try/finally) cho mọi nhánh; áp lại immersive sau xoay; màn chuông có hình xoay máy; spike xoay trên A22 thật (T293), test nền/ngắt (T294) | Xoay > 1,5 s hoặc nhấp nháy rõ trên A22, hoặc kẹt dọc → sửa gốc rễ trước khi tiếp tục; bé thường cầm ngang → chấp nhận, chỉ làm hình xoay máy rõ hơn (không cảm biến/`expo-sensors`) |
| Self-view (camera mặc định BẬT, QĐ-5) làm bé xao nhãng — không có bằng chứng sư phạm ở 4 tuổi | Chỉ xem trước nhỏ ~96×128 dp; thử A/B có/không PiP với bé (T281, SC-008); công tắc tắt cho phụ huynh; nhạy nhiệt → tắt PiP | Thử với bé thấy xao nhãng (≥ 2/4 bé hoặc tỉ lệ xem trọn giảm > 20 điểm % so với không PiP, ngưỡng dự kiến) → ĐỔI LẠI mặc định TẮT |
| Giấy phép model (LongCat 1.6 mâu thuẫn MIT/"academic use only") | Đọc LICENSE gốc, lưu bản sao vào repo | Không rõ cho thương mại → loại model |
| Camera + video trên A22 (z-order SurfaceView, giật, nóng) | `textureView`, video dọc 528×960, unmount khi nóng (đo lại giật/nhiệt ở 528×960 — T216) | Giật > 0,5 s hoặc thermal ≥ severe trong 5 phút → phát hành không camera |
| Không đọc được nhiệt từ JS | Module native `thermal-status` (API 29+) hoặc bỏ nếu máy không nóng ở Spike B | Không có cách đo → cân nhắc bỏ US4 |
| Pháp lý quyền camera/nhãn AI (camera mặc định bật: càng cần đồng ý rõ ràng) | Đồng ý phụ huynh + cấp quyền lần đầu qua Parent Gate (chưa có = không mở camera), công bố AI, privacy policy, hỏi luật sư (chỉ khi phát hành công khai; dùng riêng: R14) | Luật sư/Play reviewer phản đối camera → bỏ US4 |
| Dung lượng/giới hạn Play (nếu lên Play) | Video dọc 528×960 (~4,7–6,3 MB/phút ước tính, 6 video ≈ 115–150 MB, cần đo), upload AAB thử sớm | Base > giới hạn thực và PAD không chạy với expo-video → rút ngắn video |
| Ảnh hưởng Phase 1/QA | Cờ stub, spike tách khỏi app, không chạm `src/` trước cổng IX | Việc 002 làm trễ 5 task Phase 1 → tạm dừng 002 |
| PiP/thanh trên che mặt cô | Video dọc `cover`: PiP góc phải-trên ~96×128 dp, mặt cô ngoài vùng cấm PiP (x ≥ 62%, y ≤ 30%) và ngoài 12% đầu/20% đáy, kiểm bằng QC (TR-004) + overlay thử (T292) | Che mặt cô khi xem thử (R16) → chỉnh ảnh tham chiếu/vị trí PiP |

## Kết quả spike Gate A (2026-11-20)

Chạy trên Cloud Modal (app `teacher-video`, `D:\teacher-video-lab\modal\app.py`), H100, 480×832 @ 25 fps; TTS Kokoro local (`af_heart`, speed 0,9) CHỈ ở video mẫu cũ — sản xuất đổi sang Azure Ava rate -10% và 528×960 (QĐ-4 + độ phân giải đã chốt; chi phí ~2,3× ước tính, chưa đo, T297). Video mẫu hello 55,6 s — **người dùng duyệt chất lượng**. Chi tiết số đo: [research.md](research.md) R13.

| Mốc | Giây GPU / giây video | $ / giây video | Ghi chú |
|---|---|---|---|
| M0 baseline | 9,76 | $0,0107 | cấu hình ban đầu |
| M4 | 6,04 | $0,0066 | sau các tối ưu giữa chừng |
| **M8 (chốt)** | **5,15** | **$0,00565** | sageattn 2.2.0 + fp8 scaled + `torch.compile`, euler 4 bước, shift 11, cfg 1, LoRA lightx2v gộp, cửa sổ 81 khung |

- **Nghẽn thật là tính toán GPU** (bão hoà 80–95% util); offload RAM chỉ chiếm ~3% thời gian. **Bài học**: sageattn + fp8 + compile là bộ ba hiệu quả nhất.
- Sản xuất mẫu: 2 phần chạy song song hết ~3,8 phút, ~$0,45 cho 55,6 s. Tổng chi phí cả nhiệm vụ benchmark + mẫu ≈ **$1,93** (chưa đối chiếu dashboard Modal). Ước tính 6 chủ đề × ~3,5 phút ≈ 21 phút video ≈ **$7** (+20–40% sinh lại → ~$8,5–10).
- **Lỗi đã gặp**: (1) máy local RTX 5060 Ti treo GPU ("GPU is lost", LiveKernelEvent 0x141/0x1B8) lúc chạy attention sageattn/compile nặng → không dùng local làm đường chính; (2) build image Modal phải build 5 lần trước khi ổn định (mất thời gian, tốn credit nhỏ).
- **Rủi ro còn lại**: (a) chưa chạy thử A100/L40S (có thể rẻ hơn $/s); (b) chất lượng chỉ so bằng mắt (người dùng duyệt), QC tự động SyncNet/ArcFace chưa chạy, chưa thử với bé; (c) chi phí là ước tính từ MỘT video mẫu, chưa đối chiếu dashboard Modal; (d) giao diện dọc toàn màn + xoay màn hình chưa thử trên A22 (QĐ-9, T293); (e) quy mô 3,5 phút/video có thể dài hơn mẫu nên trôi danh tính/màu cần QC.
- **Kết luận**: Gate A đạt cho phương án Modal; hạ rủi ro #1 (tốc độ/chi phí sinh video). Việc chuyển script vào repo là T221/T225/TR-008.

## Complexity Tracking

Không có vi phạm cần biện minh ở mức thiết kế (các điểm "chờ sửa" ở bảng trên là thay đổi constitution có chủ đích, không phải vi phạm âm thầm). Điểm tăng độ phức tạp có chủ đích:

| Điểm | Lý do | Phương án đơn giản hơn bị loại |
|---|---|---|
| `core/teacher-call` tách khỏi `features/teacher-call` | Bản đồ chủ đề, khu phụ huynh, validator cần chung logic mà không import chéo feature | Để hết trong feature: vi phạm ranh giới/ import chéo |
| Cờ `stub|full` + asset map sinh | Giữ trần build 7 phút và `qa:parallel` nhanh; release phải full | Luôn bundle full: build/QA chậm, ảnh hưởng 001 |
| Xoay màn hình tạm thời + điểm khôi phục ngang duy nhất | Giống video call thật (QĐ-9), video 9:16 dọc phủ toàn màn, không phải thu nhỏ/làm mờ | Bố cục dọc trong màn ngang: mặt nhỏ ~191×339 dp, không giống gọi thật (người dùng đã bỏ) |
| Một MP4 tuyến tính, không cue | Giữ MỘT MP4, không rẽ nhánh, errorless, không tương tác chạm (QĐ-9) | Nhiều clip nối theo lựa chọn / cue chạm: nhiều file, ghép khung phức tạp, trái yêu cầu "không chọn đáp án" |
| Module native `thermal-status` (có điều kiện) | Không có API JS cho thermal status | Đoán theo thời gian/khung rơi: kém tin cậy |
| Poster ngoài `assets/images/` | Poster là khung hình đầy đủ nền, không thể RGBA trong suốt | Để trong `assets/images/**`: vi phạm quy tắc RGBA của dự án |
