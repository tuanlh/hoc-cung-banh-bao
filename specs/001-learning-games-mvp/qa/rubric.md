# Rubric QA giao diện — Học cùng Bánh Bao

> **Cập nhật 2026-11-26 (constitution 2.0.0)** — thay thế mọi mô tả cũ trái ngược trong tài liệu này: không linh vật (nền tranh
> `assets/backgrounds/`); không lời giới thiệu, tutorial, lời chuyển cảnh, lời gọi khi chờ (`script.intro` tuỳ chọn và không phát;
> `seenTutorials` chỉ còn để đọc dữ liệu cũ); gợi ý 5s (một lời nhắc mỗi màn chơi) + 8s (mũi tên im lặng); app không tự làm hộ;
> giữa hai game phát `sfx/round-win`; `feed-mascot` là trò "bỏ vào giỏ". Chi tiết: spec.md FR-035…FR-040.

Dùng cho `tools/qa/` và `tests/qa/` (T140–T162). Kịch bản lấy từ catalog `tests/qa/scenarios.yaml`, mỗi kịch bản khai báo tiêu chí R áp dụng; Maestro lo thao tác, node analyzers chấm. R1–R15 do máy chấm; agent chỉ nhìn R16 và các màn có diff (R15). Quy đổi dp = px × 160 / density. Chạy ở 2 profile: emulator mặc định (2400×1080) và profile A22 (`wm size 720x1600` + `wm density 320` → 800×360dp ngang; không bắt buộc khôi phục cuối phiên).

## Bảng tiêu chí

| ID | Tiêu chí | Cách đo | Ngưỡng / ghi chú |
|---|---|---|---|
| R1 | Kích thước vùng chạm | `maestro hierarchy` JSON (bounds; không dùng uiautomator dump), testID `target-*` | Vùng chạm game ≥ 96×96dp. Nút phụ (Back/Home/phụ huynh) ≥ 48dp theo constitution nguyên tắc I (hitSlop 12dp, giữ ~1s); đề xuất 64dp đã bỏ (E2 đóng) |
| R2 | Số vùng chạm | đếm testID tiền tố `target-` | ≤ 4 vùng chạm game/màn (không tính Back/Home) |
| R3 | Không chồng lấn | bounds từ dump, 2 profile | Khe giữa các vùng ≥ 16dp; mọi vùng nằm trong màn |
| R4 | Không chữ ngoài allowlist | text/content-desc trong dump so với allowlist nhãn `ContentLabel` sinh từ content | 0 chữ ngoài allowlist; 0 ký tự tiếng Việt |
| R5 | Số nhãn | đếm testID `label-*` | ≤ 4 nhãn/màn; riêng màn game count ≤ 10 |
| R6 | Cỡ chữ | lint T100 + `QA_EVT label{fontSize}` | Chữ/số đơn ≥ 160sp; nhãn ≥ 48sp. **Ngoại lệ (người dùng 2026-11-20)**: `memory-match` miễn sàn cỡ chữ — nhãn rộng đúng bằng ô thẻ, chữ co vừa một dòng (kiểm: nhãn không vượt ô, thẻ không lẹm ra rìa) |
| R7 | Tương phản | cắt vùng chữ từ screenshot, tính WCAG | ≥ 3:1 chữ lớn; ≥ 4.5:1 chữ thường |
| R8 | Ảnh trong suốt | `tools/qa/check-assets.mjs` (T146) | Alpha 4 góc = 0; không halo viền 2px |
| R9 | Highlight đồng bộ giọng | log `QA_EVT` | `voice_start`→`highlight_on` (src voice, cùng ref; bỏ qua highlight src hint) ≤ 100ms; `highlight_off` ≤ 200ms sau `voice_end` |
| R10 | Thời điểm gợi ý | log `hint_level`, `time=10` | Đến ở 0.5 / 0.8 / 2.0s (±10%) khi tăng tốc ×10; thêm 1 lượt thời gian thật ở gate cuối |
| R11 | Màn chuyển | `transition_start`/`transition_end` | 1.8–2.4s. **Trạng thái `pending-W3`** (chờ có chủ đích, không FAIL) tới khi TransitionScreen được mount trong App (W3) |
| R12 | Bé luôn thắng | bot kiểu "đập loạn"/"bỏ trống" | Chạm sai không mất lượt; bài luôn tới `lesson_end`; shadow-match chạm sai không đọc từ |
| R13 | Mượt | `gfxinfo` framestats | Emulator: so TƯƠNG ĐỐI với `tools/qa/baseline-gfx.json`, WARN khi janky%/p90 xấu đi > 25% (không chặn). Ngưỡng tuyệt đối janky < 5%; p90 frame < 20ms chỉ kiểm trên Galaxy A22 thật (hậu kiểm H6). Chỉ đo trên release-E2E |
| R14 | Ổn định | logcat + bot + monkey | 0 FATAL/ANR; không kẹt > 30s không có sự kiện |
| R15 | Hồi quy pixel | pixelmatch vs baseline (anim=off, seed cố định) | Diff > 0.5% → agent xem lại màn đó |
| R16 | Thị giác | agent đọc contact sheet theo checklist có/không | Xem bên dưới. Gồm: nút phụ (Back/Home/phụ huynh) nhỏ và mờ, không thu hút ánh nhìn của bé |

**Tri-state R2/R3/R5/R7 (đo theo mục tiêu/nhãn/chữ):** PASS = đo được > 0 và đạt; N/A = đo 0 và kịch bản khai không có (`expect: none`, mặc định cho màn chúc mừng/nghỉ/gallery); FAIL = kịch bản khai có (`expect: some`, mặc định cho game/lesson/lobby/review) nhưng mọi phép đo (cuối + `mid-*`) đều 0, hoặc vi phạm ngưỡng. Khai báo: trường `expect` trong `scenarios.yaml`.

## R16 — checklist thị giác (có/không)

Chung cho mọi màn: không cắt ảnh; bố cục cân; không chữ nằm trong ảnh; màu dịu; mascot/cúp đúng trạng thái; **nút phụ (Back/Home/phụ huynh) nhỏ và mờ, không thu hút ánh nhìn, không làm bé phân tâm khỏi nội dung chính**.

| Loại màn | Câu hỏi kiểm |
|---|---|
| Game | Vật chơi đủ lớn, không tràn 360dp cao; không chồng nhau; feedback ✓/✗ đúng vị trí; không chữ chỉ dẫn |
| Transition | Mascot đúng biểu cảm; không chữ; nền dịu |
| Celebration | Mascot vui; có/không cúp đúng với tiến độ (`trophy-3`); sao hiển thị đúng số |
| Lobby + cúp | Cúp mờ (chưa đạt) vs sáng (đạt) đúng với 0/3/6 cúp; ô review xếp chung liền sau các bài thường (không trang riêng) |
| Review | Bố cục vừa màn; ảnh rõ, không cắt |
| Rest | Linh vật ngủ; không nút gây nhầm |

Agent chỉ ghi `pass`/`fail` kèm lý do ngắn. Thẩm mỹ mơ hồ không có tiêu chí → agent theo rubric, ghi đề xuất, người dùng chốt ở H4 (E5 đã chốt).

## Đồng bộ rubric ↔ catalog

Mỗi tiêu chí R trong bảng phải được ít nhất một kịch bản trong `tests/qa/scenarios.yaml` tham chiếu; bước "rà catalog" cuối mỗi gate (T162) đối chiếu ma trận FR/R ↔ kịch bản, cập nhật và ghi `tests/qa/CHANGELOG.md`. Baseline ảnh (R15) chỉ đổi có chủ ý bằng `qa:baseline --scenario <id>` kèm lý do.

## Vòng lặp & điều kiện dừng

1. coder sửa → JS: fast refresh dev-client; native/asset: `sync-bb` + build.
2. `npm run qa:snap -- --only <màn ảnh hưởng>` hoặc `qa:scenario <id>` / `qa:smoke` (kiểm nhanh, < 1 phút, cùng jest liên quan).
3. Máy chấm R1–R15 → agent Read contact sheet chấm R16 → sửa.
4. **Dừng** khi đạt R1–R15 và R16 không fail. Tối đa **3 vòng/màn**; quá thì ghi "Cần người dùng quyết" và làm tiếp.
5. Chỉ hỏi người dùng khi: thẩm mỹ mơ hồ không tiêu chí, xung đột constitution, hoặc cần asset/quyết định ngoài. Gom câu hỏi lại hỏi một lần.
6. Kiểm sâu cuối đợt: video + bot + gfxinfo + profile A22 + native.

## Ghi nhận

| Mục | Vị trí |
|---|---|
| Báo cáo đợt | `.qa-out/<đợt>/report.md` + `sheets/` + `videos/` + `summary.json` (gitignore) |
| Âm thanh | `.qa-out/voice/review.mp3` (H2) |
| QA-FINAL | chép `report.md` + sheets nén (≤ ~5MB) vào `specs/001-learning-games-mvp/qa/final/` |
| Thông báo | `PushNotification` khi xong mỗi đợt |

## Cuộc gọi cô giáo (002, T259) — bảng đối chiếu màn x tiêu chí x kịch bản

Màn: IN = cuộc gọi đến (ngang, `incoming-call`); PL = màn gọi dọc (`call-screen`, 1 vùng chạm `call-end`); EN = màn kết thúc (`call-ended`); TP = Topic sau cuộc gọi.

| Tiêu chí | Màn | Cách đo / kịch bản | Ghi chú |
|---|---|---|---|
| R1 | IN, PL | `call-accept` >= 120dp; `call-end` VÙNG CHẠM (bounds của `call-end`) >= 120dp, hình tròn hiển thị 72dp (`call-end-visual`, QĐ 2026-11-21), cách đáy >= 24dp: máy CHƯA đo (checks chỉ đọc `target-*`) -> đo tay từ `maestro hierarchy` bounds trong `call-incoming`, `call-end-tap`; khai R1 ở `call-incoming` | Muốn tự động: mở rộng `tools/qa/checks/touch.mjs` nhận `call-*` (chưa làm) |
| R2, R3 | IN, PL, EN | mọi kịch bản `call-*` khai `expect: {targets: none}` (không `target-*`) ; "màn gọi chỉ 1 vùng chạm" kiểm bằng `call-touch-ignored` (chạm ngoài `call-end` không đổi màn) | N/A theo tri-state |
| R4, R5 | IN, EN, TP | `call-incoming`, `call-incoming-timeout`, `call-ended-screen` (0 chữ ngoài allowlist, 0 ký tự VI, <= 4 nhãn) | PL: thanh trên trang trí (`call-topbar`: "Teacher Anna" + `call-clock`) là ngoại lệ có chủ ý, chỉ hiệu lực khi 1.8.0 duyệt; không khai R4/R5 ở kịch bản phát. `call-parent-toggle` không áp |
| R6, R7, R8 | tất cả | không có chữ/nhãn cần đo; ảnh gương mặt cô qua `qa:assets` (R8) | không khai |
| R9-R12 | PL | sự kiện `QA_EVT`: `call_incoming`, `call_rotate_portrait`, `call_start`, `call_end_tap`, `call_ended_screen`, `call_rotate_landscape`, `call_end` -> trình tự + hướng cuối ngang trong `call-play-stub`, `call-end-tap`, `call-ended-screen`, `call-session-ending` | máy chấm R9-R12 hiện dành cho game, trình tự QA_EVT cuộc gọi cần checker riêng/đọc log (T295) |
| R13 | PL | gfxinfo tương đối khi phát stub (`call-play-stub`) | WARN, không chặn |
| R14 | tất cả | FATAL/ANR/kẹt > 30s: mọi kịch bản `call-*` khai R14; `call-perm-revoked` (quyền thu hồi), `call-no-front-camera` (AVD đặc biệt) | |
| R15 | IN | baseline ngang `call-incoming` chỉ khai sau khi chụp bằng `qa:baseline`; màn dọc cần baseline kích thước 1080x2400 (pixel check FAIL khi khác kích thước) | hiện `baseline: []` |
| R16 | IN, PL, EN | contact sheet `.qa-out/teacher-call/sheets/` cho người dùng duyệt: `call-incoming`, `call-play-stub`, `call-end-tap`, `call-ended-screen`, `call-perm-granted/denied` | Checklist: gương mặt cô không cắt, PiP không che mặt, nút kết thúc nhỏ-rõ không quá nổi, nền dịu, không chữ chỉ dẫn |
