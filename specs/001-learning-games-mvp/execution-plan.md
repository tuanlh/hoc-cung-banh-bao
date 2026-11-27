# Kế hoạch thực thi — Học cùng Bánh Bao (Phase 10 + hạ tầng QA)

Tham chiếu: `tasks.md` (T001–T162), `qa/rubric.md` (R1–R16), thư viện kịch bản `tests/qa/` (catalog `scenarios.yaml`).

## Tóm tắt quyết định

- **(a)** Làm hạ tầng QA tự động TRƯỚC (đợt W0): thiếu nó agent không tự mở màn để chụp.
- **(b)** Dùng **Maestro** làm khung kịch bản UI (người dùng xác nhận cài được: Java = jbr Android Studio + Maestro CLI; spike T140 là CỔNG CHẶN; dự phòng theo bậc: `id:` → `text:`/`point:` → script adb thuần; `scenarios.yaml` độc lập công cụ). Chọn đáp án: cách B cho kịch bản thường (ở chế độ QA app gắn testID `target-correct`, `target-wrong-N`, Maestro `tapOn id: target-correct`); cách C (node `adb input tap`) chỉ cho bot stress/monkey/chạm dồn ~10 lần/giây; không truyền đáp án từ node qua env. Phân vai: Maestro (flow YAML) lo thao tác; script node/adb trong `tools/qa/` lo phần đo (uiautomator dump, allowlist, tương phản, pixelmatch, logcat `QA_EVT`, gfxinfo, FATAL/ANR, ffmpeg).
- **(b2)** Thư viện kịch bản có sẵn `tests/qa/` (T157–T162) viết trước, lưu trong repo, đồng bộ qua Definition of Done + `coverage.mjs` + bước "rà catalog" cuối mỗi gate.
- **(c)** Vòng lặp nhanh dùng dev-client + Metro (từ repo, `adb reverse tcp:8081`). Bản release-E2E build từ `C:\bb` chỉ ở gate cuối đợt (đo jank, độ trễ, chơi trọn bài).
- **(d)** Đường găng: T084→T092→T093→T101 + nhánh giọng T136→T111→T112→T115–T120→T122→T123→T129→T130.
- **(e)** Task bắt buộc người/máy thật dời sang "Hậu kiểm của người dùng" (H1–H5).

## Nhóm file chỉ một chủ trong mỗi đợt

| File / nhóm | Chủ duy nhất |
|---|---|
| `src/games/engine/*` | T092 → T093 → T101 (nối tiếp) |
| File registry game | T110 |
| `content/topics.json` | T122 |
| `content/voice/vi.json` | T111 |
| `App.tsx` / navigation | T098 và T142 không chạy cùng lúc |

## Các đợt

| Đợt | Task | Song song / thứ tự | Agent | Gate |
|---|---|---|---|---|
| W0 (làm ngay) | **T140 đứng riêng trước (cổng chặn: spike + cài Maestro; làm một mình)**; sau khi T140 xong: T141–T150 (hạ tầng QA), **T157–T159** (khung `tests/qa/`, flow 7 game cũ + smoke/system/lobby, `coverage.mjs`), T084, T089, T094, T099, T100, T103, T107, T136 (Azure vi-VN-HoaiMyNeural đã xác nhận, key có sẵn), T023 (phần đo phía app, sau T141) | song song theo nhóm file | coder; quick-helper chạy test | **QA0** (T151): jest xanh; `coverage.mjs` xanh; `qa:smoke`; harness mở ≥ 3 màn hiện có bằng deep link; `qa:snap` ra contact sheet; chụp baseline màn cũ (T162); kiểm chống lọt (T149) |
| W1 | T085→T086; T087; T088; T090; T091; T092 (L; deep-thinker review thiết kế trước); T111 (sau T136) | T092 nối tiếp; còn lại song song | coder, deep-thinker (review) | **QA1** (T152): snap 7 game cũ; pixel diff phát hiện hồi quy do T092 — **QA1 đạt vòng 2 (24/24 PASS, không hồi quy bố cục)** |
| W2 | T093→T101 (nối tiếp, cùng engine); T095; T112 + T147 (kiểm audio); T113→T114 | song song giữa các nhánh | coder | **QA2** (T153): snap 7 game cũ ở profile A22 + quét allowlist không chữ VI + báo cáo audio — **QA2 đạt** |
| W3 | T096→T097, T098; T104, T105, T106 (cần T103), T108, T109 (cần T107) song song, mỗi engine một thư mục; T110 cuối cùng; T121 | engine song song, không chụp lẻ | coder | **QA3** (T154, nặng nhất): snap + video từng engine mới (chạm đúng/sai/bỏ trống để test gợi ý) + gfxinfo; flows 5 game mới (T160) viết cùng engine — **QA3 đạt** |
| W4 | T115–T120 song song (mỗi chủ đề một thư mục) → T122 → T123; T161 (flows lessons/review); T102; T124, T125, T126; T066; T071 chờ video | như ghi | coder | **QA4** (T155): kid-bot chơi trọn 6 bài + 6 review trên dev build — **QA4 đạt** (release e2e; lesson-full 6/6, review 6/6, qa:bot all PASS; "kẹt >30s" chưa đo trực tiếp) |
| W5 chốt | T137, T138, T139; T127 (định nghĩa lại); T128; T129 (sync + build release-E2E và release thường); T130; T132; T035/T059/T072 (định nghĩa lại); T023 kết luận; T133 | tuần tự theo Dependencies | coder, quick-helper | **QA-FINAL** (T156) trên release-E2E: toàn bộ kịch bản + video + gfxinfo + monkey; xuất báo cáo |
| W6 (người dùng) | Hậu kiểm H1–H6 | — | người dùng | — |

## Task cần người/máy thật → phương án

| Task | Phương án tự động | Phần còn lại cho người |
|---|---|---|
| T023 | Đo phía app `tap_in`→`sfx_playing`, 50 lần; p95 > 50ms thì đổi thư viện sfx | H1: đo phần cứng A22, quay slow-motion 240fps |
| T035 / T059 / T072 | kid-bot + monkey | H3: trải nghiệm của bé |
| T078 | Tự đo thời lượng / số gợi ý / số chạm sai | H3: bé thật là chỉ số con người |
| T131 | Bấm giờ tự động từ log chế độ "bé chậm" | H3: đo tay trên bé |
| T130 | Hoàn toàn tự động (bot trên release-E2E) | Trạng thái 2026-11-18 (partial): wave lobby (10 kịch bản: 6 PASS, 4 lobby-* chỉ còn R15 REVIEW do baseline cũ lệch ~7,3–7,8% — cần người duyệt baseline, không tự tạo), resume-lesson PASS, games 25/25 PASS (R13 no-gfxinfo ở 5 video), s1 (6 lesson-full + 6 review) đã chạy 12/12 PASS (xem `.qa-out/T130-s1/report.md`). |
| T132 | Allowlist từ uiautomator dump + agent xem contact sheet bắt chữ trong ảnh | — |
| T127 | e2e bằng flow Maestro (`tests/qa/flows/lessons|review|system`) + node analyzers | — |
| T136 / T111 / T112 (giọng) | T147: định dạng, độ dài/âm tiết 0.18–0.45s, im lặng đầu/cuối < 300ms, loudness −16 LUFS ±2 và true peak ≤ −1 dBTP (ffmpeg ebur128), ASR faster-whisper trong `tools/tts-local/.venv` (CER > 15% → đánh cờ); ghép `.qa-out/voice/review.mp3` = clip bị cờ + 20 clip ngẫu nhiên | H2: phụ huynh nghe ~5 phút |
| T071 | Player + test video giả | H5: video thật khi có (không chặn MVP) |
| Kích thước A22 | `adb shell wm size 720x1600` + `wm density 320` (800×360dp ngang); không bắt buộc khôi phục cuối phiên (có hàm `wm size reset; wm density reset` tuỳ chọn) | — |

## Quy trình tự kiểm giao diện

**Deep link:** `banhbao://qa?screen=<lobby|lesson|game|review|transition|celebration|rest|gallery>&lesson=&game=&round=&seed=&progress=<empty|mid|all-done|trophy-3>&anim=off|fast|real&time=<hệ số>&hints=off|on&tutorial=skip&scenario=` (`round` = vòng bắt đầu 0-based, chỉ find-it và pop-balloons hỗ trợ; game khác bỏ qua)

**QA Gallery:** 12 engine × fixture, 6 review, Transition, Celebration có/không cúp, Lobby 0/3/6 cúp, Rest.

**Tín hiệu & log:** `QA_EVT ready` qua `console.log` đọc logcat (không dùng sleep). Sự kiện: ready, tap_in, sfx_play_called, sfx_playing, voice_start/end, highlight_on/off, hint_level, feedback, round_end, transition_start/end, lesson_start/end, celebration_show, round_targets.

**Tính tất định:** RNG có seed `src/core/random.ts`; `anim=off` dùng `ReducedMotionConfig` của Reanimated (chưa xác minh → T140; dự phòng helper `qaDuration`); `time=10` tăng tốc gợi ý ×10.

**Cờ & chống lọt:** `const QA = __DEV__ || process.env.EXPO_PUBLIC_E2E==='1'`; code QA nằm sau `if (QA) require(...)`. T149: grep bundle release không có `__QA_HARNESS__` / `banhbao://qa`; manifest release không có INTERNET.

**Script `tools/qa/`:**

| Script | Vai trò |
|---|---|
| `env.mjs` | Môi trường (JAVA_HOME, ANDROID_HOME, PATH) |
| `sync-bb.ps1` | `robocopy /MIR` sang `C:\bb`; băm assets để xoá cache gradle |
| `build.mjs --flavor dev\|e2e\|release` | Build các biến thể |
| `snap.mjs` | Đọc catalog `tests/qa/scenarios.yaml` → `maestro test` flow (openLink deep link, chờ `ready`, `takeScreenshot`) → node: uiautomator dump → checks → so baseline |
| `video.mjs` | Maestro `startRecording`/`stopRecording` (hoặc screenrecord cắt 170s); ffmpeg fps=4 contact sheet; gfxinfo framestats |
| `bot.mjs` | kid-bot giải đúng / bé chậm / đập loạn / bỏ trống + monkey: kịch bản thường: flow Maestro `tapOn id: target-correct`/`target-wrong-N`; stress/monkey/chạm dồn ~10 lần/giây: node `adb input tap` (cách C); không truyền đáp án qua env |
| `checks/*.mjs`, `sheet.mjs`, `report.mjs` | Analyzers chấm tiêu chí (R1–R5, R7, R9–R15), contact sheet, báo cáo `.qa-out/<wave>/report.md` kèm git hash catalog |
| `coverage.mjs` | FAIL nếu gameType/lesson/review thiếu kịch bản, testID flow không còn trong `src/`, catalog trỏ flow không tồn tại (trong `npm run check`/`qa:gate`) |

**Thư viện kịch bản `tests/qa/`** (T157–T162): `flows/_lib/` (open-qa, wait-ready, shot, tap-target, wrong-tap, idle-hints, finish-game), `flows/{smoke,games,lessons,review,lobby,system}/`, `scenarios.yaml` (catalog — nguồn sự thật duy nhất: id, tiêu đề, flow, screen/params, profile a22|native, loại snap|video|bot, FR/SC/Txxx, tiêu chí R, baseline, tags smoke|per-wave|final, owner task), `README.md`, `CHANGELOG.md`. Lệnh: `qa:smoke` (~1–2 phút), `qa:wave <W>`, `qa:final`, `qa:scenario <id>`, `qa:baseline --scenario <id>`. Quy tắc đồng bộ: (a) Definition of Done mọi task UI/game/hiệu ứng thêm/cập nhật kịch bản + flow + baseline cùng task; (b) `coverage.mjs`; (c) "rà catalog" cuối mỗi đợt ghi `CHANGELOG.md`; (d) baseline chỉ đổi có chủ ý qua `qa:baseline`; (e) report có git hash catalog.

Artefact ở `.qa-out/` (gitignore); lệnh npm `qa:snap | qa:video | qa:bot | qa:gate`; devDeps `pixelmatch`, `pngjs`.

## Vòng lặp & ghi nhận

Chi tiết ở `qa/rubric.md`: coder sửa → (JS: fast refresh; native/asset: sync + build) → `qa:snap --only` → máy chấm R1–R15 (Maestro thao tác, node đo) → agent đọc contact sheet R16 → sửa. Tối đa 3 vòng/màn, quá thì ghi "Cần người dùng quyết". Ghi `.qa-out/<đợt>/report.md` + sheets + videos + `summary.json`; QA-FINAL chép report + sheets nén (≤ ~5MB) vào `specs/001-learning-games-mvp/qa/final/`; `PushNotification` khi xong đợt.

**Tối ưu thời gian:** hai tầng build; kiểm nhanh (< 1 phút: jest liên quan + `qa:snap --only`) vs kiểm sâu (cuối đợt: video + bot + gfxinfo + profile A22 và native); baseline diff chỉ nhìn màn đổi; một phiên emulator mỗi gate; engine song song trong W3 không chụp lẻ; không cần `pm clear` vì progress fixture nạp trong bộ nhớ.

## Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Audio emulator không đại diện độ trễ phần cứng | Chỉ đo phía app; phần cứng → H1 |
| Jank emulator tốt hơn A22 | Ngưỡng chặt; không đo R13 trên dev build |
| screenrecord ≤ 3 phút, không ghi âm | Tự cắt đoạn 170s; âm thanh kiểm bằng T147 |
| Emulator của người dùng | Được đổi thoải mái (`wm size`/`density`/animator scale, `pm clear`, xoá app; dữ liệu xoá được); không bắt buộc khôi phục cuối phiên; nên giữ emulator chạy (tắt/bật tuỳ ý nếu cần); chỉ đóng nếu Claude tự bật (CLAUDE.md repo) |
| Cài dev-client đè release có thể khác chữ ký | Kiểm ở T140; được phép gỡ/xoá app rồi cài lại |
| Maestro không chạy được trên Windows/emulator | T140 là cổng chặn (người dùng đã xác nhận cài được); dự phòng theo bậc: `id:` → `text:`/`point:` → script adb thuần; `scenarios.yaml` độc lập công cụ nên không phải viết lại |
| 4 flow Maestro cũ đổi chỗ làm lệch đường dẫn trong T036/T046/T052 [X] | T158 ghi chú; không sửa task [X] |
| Flow lệch pha với code (testID đổi, game mới) | DoD + `coverage.mjs` + "rà catalog" cuối đợt |
| testID có thể không thành resource-id | T140; dự phòng `accessibilityLabel` hoặc `QA_EVT` layout từ `onLayout` |

## Câu hỏi mở + mặc định

| # | Câu hỏi | Mặc định |
|---|---|---|
| E1 | Key Azure / giọng | [x] **Đã chốt**: Azure `vi-VN-HoaiMyNeural`, key đã có trong `.env.tools`; chỉ tool sinh audio gọi mạng |
| E2 | Giới hạn vùng chạm | [x] **Đã chốt**: ≤ 4 vùng chạm game không tính Back/Home. Nút Back/Home là ngoại lệ phụ, hiển thị nhỏ, mờ, không gây phân tâm; giữ theo constitution nguyên tắc I (48dp, hitSlop 12dp, giữ ~1s); bỏ đề xuất 64dp. R1 nút phụ ≥ 48dp; R16 thêm tiêu chí nút phụ nhỏ + mờ |
| E3 | Agent được đổi emulator đang mở | [x] **Đã chốt**: được đổi thoải mái, dữ liệu xoá được, không bắt buộc khôi phục cuối phiên; emulator nên giữ chạy; Claude tự bật thì đóng cuối việc |
| E4 | T071 (video) | [x] **Đã chốt**: không chặn MVP |
| E5 | Thẩm mỹ mơ hồ | [x] **Đã chốt**: agent theo rubric, ghi đề xuất; người dùng chốt ở H4 |
| E6 | Maestro + cách chọn đáp án | [x] **Đã chốt**: người dùng xác nhận cài được Maestro (JDK jbr); T140 cổng chặn làm đầu tiên; bot cách B (testID ngữ nghĩa `target-correct`/`target-wrong-N` ở chế độ QA) cho kịch bản thường, cách C (adb tap) chỉ cho stress/monkey; bỏ truyền đáp án qua env; flow 5 game mới nằm trong DoD của T104–T109 (T160 chỉ rà lại) |
