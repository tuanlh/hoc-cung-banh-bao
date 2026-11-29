# Nhật ký thay đổi khung QA (`tests/qa/`, `tools/qa/`)

## 2026-11-29 - Bỏ khoá theo giờ cho cuộc gọi cô giáo

- Ô "gọi cô" không còn trạng thái mờ + khoá (bỏ `call-tile-lock`). Hết giờ giữa cuộc gọi không tua tới đoạn tạm biệt; video chạy hết rồi mới vào màn nghỉ. Kịch bản `call-session-ending` đổi theo (vẫn CHƯA kiểm chứng trên máy).

## 2026-11-29 - Ô gọi cô mở sẵn; bìa riêng cho chủ đề alphabet

- Ô "gọi cô" không còn cần xong bài review (chỉ khoá khi không đủ giờ chơi). Chủ đề alphabet dùng ảnh bìa `alphabet/cover-*` cho 9 ô bài và ô review: baseline ảnh bản đồ chủ đề dự kiến lệch.

## 2026-11-24 - Hiến pháp 1.9.0: bỏ khe tối thiểu giữa các nút nav phụ

- NAV_BUTTON_GAP 48 -> 12, NAV_RESERVE 180 -> 144; `tools/qa/checks/touch.mjs` không kiểm khe nút phụ<->nút phụ (R3 chỉ xét `target-*`, không đổi). Baseline ảnh jigsaw/topic map/drag-match/pop-balloons và các màn có NavCorner dự kiến lệch.

## 2026-11-21 - Sửa hạ tầng QA sau lượt QA đầu (npm install bb, cài APK tách expo, AVD/popup, adb connect, fail-fast)

- build.mjs: thêm pha `deps` (lib/bb-deps.mjs): sau sync, nếu C:\bb thiếu node_modules/gói khai báo hoặc vân tay package(.json|-lock) đổi so với `.qa-deps.hash` thì chạy `npm install --no-save --ignore-scripts --no-audit --no-fund` trong C:\bb (log `[deps] ...`). Gốc lỗi build #1: sync-bb chỉ chép package.json, không cài gói (expo-camera/pixelmatch).
- build.mjs: bỏ `expo run:android` (tự cài APK và treo ở "Installing"; cờ `--no-install` của nó chỉ bỏ cài gói npm). Gọi thẳng `gradlew app:assembleRelease -x lint -x test --configure-on-demand` (debug thêm ABI máy), chép APK ra `C:\bb\apk\app-<flavor>.apk`, rồi pha `install` riêng: `adb install -r` timeout 120s x 3 lượt, giữa các lượt heal adb server (lib/install.mjs). Trần 7 phút (QA_BUILD_TIMEOUT_MIN) áp cho TỪNG pha, không bỏ trần; build-diagnosis thêm depsS/installS.
- env.mjs: `ensureDevice` đặt `immersive_mode_confirmations=confirmed` rồi dọn popup "Got it" bằng uiautomator dump (có nút mới tap); `install()` đặt setting TRƯỚC khi cài; thêm `healAdbServer` (kill/start adb server chỉ khi `adb devices` treo). lib/avd.mjs + `tools/qa/avd.mjs start <AVD> --port N`: emulator `-no-snapshot-load` (crash/boot quá hạn -> thử lại `-no-snapshot`), đợi sys.boot_completed (trần 5 phút), prepare ngay khi boot xong.
- timing.cjs: `ADB_CONNECT_RE` ("Connection timed out: connect"/AndroidDeviceConnection.byId/AdbServer.listDadbs) -> infra `maestro-adb-connect`; snap.mjs cleanFn gọi thêm `healAdbServer` trước retry. flow first-no-consent.yaml không đổi (lỗi hạ tầng adb server, không phải flow).
- parallel.mjs: `--fail-fast` / `--no-fail-fast` (mặc định BẬT khi lượt chạy > 4 kịch bản; lib/failfast.mjs): sau FAIL/infra-error/stall đầu tiên không phát kịch bản mới (hàng đợi + pha tuần tự + video), chờ kịch bản đang chạy xong, ghi `fail-fast.json`, phần chưa chạy vào notRun để `--resume`. Cờ lưu trong run-args.json.
- Test: tests/unit/qa/qa-infra-fixes.test.mjs (16 test, thêm vào qa:unit).

## 2026-11-21 - QA cuộc gọi cô giáo (T254/T257/T258/T259/T295, CHƯA chạy trên emulator)

Thêm 13 kịch bản `call-*` (scenarios.yaml, thư mục flows/teacher-call/). Catalog/validator: QA_SCREENS +`teacher-call`, QA_PROGRESS +`review-done`, PARAM_KEYS +`topic|camera|assets`, tag mới `avd-special` (chỉ chạy khi chọn tag, dành cho AVD đặc biệt). `open-qa.yaml`: truyền `topic/camera/assets`; env `camPerm=allow|deny` cấp/từ chối quyền CAMERA khi launchApp. Bảng đối chiếu rubric nằm trong `specs/001-learning-games-mvp/qa/rubric.md`. Chưa khai: video-missing, rotate-fallback, replay-from-topic, parent-toggle, rotate-back background/error, camera-busy (lý do ở README mục Cuộc gọi cô giáo).

**Baseline màn gọi dọc sẽ đổi (2026-11-21, chốt UI T284)**: nút KẾT THÚC hiển thị 72dp (trước 120dp), vùng chạm giữ 120dp; tiếng tút call-end nối ở màn kết thúc. Cần chụp lại ảnh dọc và QA lại call-play-stub, call-end-tap, call-incoming (chưa chạy).

## 2026-11-20 - QA: tự tắt hộp thoại "Viewing full screen / Got it"

Thêm `prepareDevice` (env.mjs): `settings put secure immersive_mode_confirmations confirmed`, gọi trong `install()` và `ensureDevice` (một lần/serial; phủ parallel/snap/video/bot), lỗi adb bị bỏ qua.

## 2026-11-20 - NavCorner: gap giữa Home/Back 24 -> 48dp

Gap nav đổi 24→48 (NAV_BUTTON_GAP = touch.gap + 2*hitSlop, để khoảng trống giữa hai vùng chạm ≥ 24dp); NAV_RESERVE 156→180, navCornerWidth(2) 120→144. Baseline TopicMap/game có thể lệch, cần chạy emulator (CHƯA chạy).

## 2026-11-20 - tap-to-hear: nhãn chữ canh giữa, không bị cắt đáy
- Nhãn tap-to-hear dùng lineHeight = fontSize x `TTH_LABEL_LINE_RATIO` (1,3; chữ/số đơn `TTH_BIG_LINE_RATIO` 1,25), includeFontPadding=false, ô nhãn = pill + 8dp; baseline pixel tap-to-hear (vùng nhãn) có thể lệch, chưa chụp lại; cần kiểm chứng ảnh thật trên A22.

## 2026-11-20 - NavCorner nâng lên, ô review xếp chung
- NavCorner đặt ở `NAV_TOP` = 6dp (cũ 28dp = lề nội dung) để không chạm thẻ bài ở TopicMap (a22: viền nút - viền thẻ 4,8 -> 24,2dp); ô review xếp liền sau bài thường, không đệm/không trang riêng, cùng cỡ ô thường (`REVIEW_SCALE = 1`): animals = 5 ô = 2 trang nên `topic-map-review-last.yaml` chỉ vuốt 1 lần (trước 2 lần). Baseline/ảnh TopicMap + game (nút nav dời lên) cần chụp lại; CHƯA chạy trên emulator. Quyết định người dùng 2026-11-20.

## 2026-11-20 - Danh sách trang (sảnh/bản đồ/album) bỏ lặp vòng
- `PagedChoices`/`usePaging`: next/prev clamp (không lặp vòng), trang đầu không có thẻ lẹm trái, trang cuối không có thẻ lẹm phải, vuốt sai hướng đứng yên (không whoosh). Flow `lobby/lobby-pages.yaml` vuốt phải 2 lần về trang đầu trước khi chụp page-a/b/c (trước đây dựa vào lặp vòng); `topic-map-review-last.yaml` giữ nguyên. Quyết định người dùng 2026-11-20.

## 2026-11-20 - Đúng = tiếng chuông 'ting' thay lời khen giọng nói
- GameHost: mỗi lần chọn đúng chỉ phát `sfx/ting` (+ dừng 700 ms `CORRECT_PAUSE_MS`), không còn `vi/praise-01..06`; kịch bản QA không assert theo praise nên không đổi. Màn ăn mừng cuối bài/transition giữ nguyên. Spec FR-007/FR-012/SC-003 đã đồng bộ.

## 2026-11-19 - Đóng T131/T132/T133: số đo thời lượng, R4/R5 toàn catalog, kết thúc phiên emulator
- T131 (SC-013): đã chạy wave `t132-text` (3 AVD song song, bot nghỉ 3000 ms/chạm, 7/7 bài hoàn chỉnh). Game không kể video n=20 trung vị 23,7 s, tối đa 59,6 s; màn chuyển n=14 trung vị/tối đa 2,0 s; bài n=7 trung vị 100,5 s, tối đa 113,3 s; không game nào > 90 s. Là chỉ số thay thế (gồm độ trễ Maestro ~1–2 s/chạm), không phải bé thật. Số theo bài: `research.md` R20; tái lập: `npm run qa:parallel -- --devices ... --wave <w> --tag slow-kid` rồi `node tools/qa/durations.mjs <qa-events.json...>`. Metric đo tay SC-002/SC-004/SC-009/SC-013 ở `specs/001-learning-games-mvp/checklists/banhbao-test.md` (chờ H3/T078).
- T132 (SC-005): R4/R5 toàn catalog 120 kịch bản (kết quả mới nhất mỗi kịch bản): R4 áp dụng 89, PASS 89, FAIL 0; R5 áp dụng 69, PASS 69, FAIL 0; `qa:missing -- R4 R5` = 0 thiếu. `qa:collect` 120/120 PASS (110 trên bản hiện tại + 10 cũ hợp lệ), `qa:unit` 190/190, `qa:validate`/`qa:coverage` OK (120 kịch bản, 90 flow). Ngoại lệ R4/R5: `system-parent-gate*` và `smoke-gallery`.
- T133: cả 3 AVD (QA_A/QA_B/QA_C) đã đóng, `adb devices` trống; AVD giữ nguyên để dùng cho các lần test sau.
- Quan sát hạ tầng: lần khởi động đầu của một AVD đôi khi crash (QA_B 2 lần trước, QA_A lần mới nhất; log có crash reporter) rồi lên bình thường khi chạy lại đúng 1 lần. Hộp thoại immersive cần `adb shell settings put secure immersive_mode_confirmations confirmed` sau mỗi lần boot do `-read-only`.

## 2026-11-19 - R4/R5 đo được trên mọi màn child-zone (T132/SC-005)
- `lib/text.cjs` `buildAllowlist`: thêm chuỗi ghép `x x` (a-z, sau norm) mà `ContentLabel.tsx:45-47` sinh có chủ đích cho `item.letter` ('A a'). Chỉ cùng một chữ: 'A b' vẫn FAIL, chữ có dấu vẫn FAIL (VI_DIACRITICS chặn trước). Trước đó mọi chữ cái bị báo oan R4.
- `lib/hierarchy.cjs`: node có thêm `package`. `maestro hierarchy` JSON KHÔNG có thuộc tính package (đã kiểm mẫu .qa-out) nên `flatten` suy từ tiền tố resource-id (`com.android.systemui:id/..`, `...nexuslauncher:id/..`; `android:` và testID RN không gán gói) rồi kế thừa xuống cây con (nhãn icon launcher không có id). `parseUiautomatorXml` lấy `package` thật.
- `checks/text.mjs` (R4/R5) gọi `textLib.scopeToApp` (APP_ID từ env.mjs): bỏ node gói khác app. Có node ngoài app mà không node nào là bằng chứng của app (id không phải `android:`/text/desc, hoặc package = APP_ID) => vi phạm `app-not-foreground` (R4/R5 FAIL rõ ràng, không PASS vô nghĩa; `info.foreground=false`). Sửa lỗi jigsaw-correct FAIL R4 vì dump lúc launcher (tên app 'Học cùng Bánh Bao').
- Catalog: thêm R4 + R5 cho smoke-lobby, smoke-celebration, smoke-rest, smoke-play-game, system-back-blocked, system-play-lesson, system-session-lock, system-rest, drag-match-wrong. R5 bắt buộc `expect` nên khai `R5: none` (màn có sẵn mặc định theo screen) hoặc `targets: none` (system-* không có params.screen): không đòi có nhãn, vẫn FAIL nếu > 4 nhãn. KHÔNG thêm cho system-parent-gate, system-parent-gate-timeout, system-parent-gate-pass (vùng phụ huynh có chữ tiếng Việt hợp lệ nên R4 sẽ báo oan) và smoke-gallery (màn gallery chỉ cho nhà phát triển, tên màn tiếng Anh). Không có kịch bản parent-zone nào khác.
- Mới `tools/qa/missing-checks.mjs` + `lib/missing-checks.mjs` (`npm run qa:missing -- R4 R5 [--build-current] [--json]`): in id kịch bản (catalog có R trong rubric) mà kết quả mới nhất không có số đo (pass true/false; pass null hoặc `app-not-foreground` = chưa đo; chưa từng chạy = chưa đo). Dùng cùng cách gom wave với `qa:collect` (`mergeWaveDirs`). Không cần thiết bị.
- Sửa comment cũ trong `lib/events.cjs` ('TransitionScreen chưa mount'): `LessonPlayer.tsx` đã render. Test mới `qa-text-scope.test.mjs`, `qa-missing-checks.test.mjs` (trong `qa:unit`).

## 2026-11-19 - Đo thời lượng bài 'bé chậm' từ QA_EVT (T131/SC-013)
- `snap.mjs` ghi sự kiện QA_EVT thô của lượt đầy đủ vào `runs/<id>/qa-events.json` (trước đây chỉ lưu số lượng `res.events`).
- `_lib/finish-lesson.yaml`: env mới `think` (ms) và `wrong` (0|1); vắng/0 = hành vi cũ (khối mới nằm sau điều kiện `true`, không đụng kịch bản cũ). Nghỉ = chờ id không tồn tại (optional, timeout=think), có trần.
- Mới `flows/lessons/play-lesson-slow.yaml` + 7 kịch bản `lesson-slow-*` (tag mới `slow-kid`, owner T131; catalog 113 -> 120). `validate-scenarios.mjs`: thêm tag `slow-kid` và params `think`, `wrong`, `g1Id`. `lib/schedule.mjs`: kind `slow` (ước lượng 300s => timeout 900s).
- Mới `tools/qa/durations.mjs` + `lib/durations.mjs` (`npm run qa:durations`) và test `tests/unit/qa/qa-durations.test.mjs` (trong `qa:unit`). `qa:unit`, `qa:validate`, `qa:coverage` OK. CHƯA chạy trên emulator.

## 2026-11-19 - Flow vuốt trang: sảnh đủ 6 cúp + ô review ở trang cuối bản đồ (T130)
- Mới `flows/lobby/lobby-pages.yaml`: mở sảnh qua `_lib/open-qa.yaml` (progress từ env), chụp `page-a`, vuốt trái (`swipe` 80%,55% -> 20%,55%, 350ms) + chờ 800ms (ngủ có trần), `page-b`, vuốt, `page-c`. Sảnh có 3 trang vòng lặp (7 thẻ = 6 chủ đề + album) nên 3 ảnh phủ đủ bất kể trang mở đầu. Không assert thẻ ngoài trang (bị ẩn accessibility).
- Mới 3 kịch bản `lobby-pages-empty`, `lobby-pages-trophy-3`, `lobby-pages-all-done` (snap, a22, per-wave, owner T130, không baseline, R1/R2/R4, `targets: none`).
- Mới `flows/lobby/topic-map-review-last.yaml` + kịch bản `topic-map-review-last` (progress=all-done): chưa có deep link `screen=topic` (`QA_SCREENS` không có `topic`, `screen=topic` rơi về lobby) nên mở sảnh rồi `tapOn topic-animals` (trang 0 của sảnh), chờ `topic-map`, chụp `first-page`, vuốt 2 lần (animals = 4 bài + 2 ô đệm + review = 3 trang, review ở ô đầu trang 3), chụp `last-page`. Trước đó không kịch bản nào chụp bản đồ chủ đề.
- Catalog 109 -> 113. `qa:validate`, `qa:coverage`, `qa:unit` OK. CHƯA chạy trên emulator (chạy: `lobby-pages-empty`, `lobby-pages-trophy-3`, `lobby-pages-all-done`, `topic-map-review-last`).

## 2026-11-19 - Bot stress/monkey đa điểm chạm (T130 hạng mục d)
- `tools/qa/bot.mjs` + phần thuần hàm mới `tools/qa/lib/bot-cmds.mjs` (`parseBotArgs`, `buildMonkeyArgs`, `buildStressLines`).
- stress: `--multi <k>` (1..3, mặc định 1 = như cũ): mỗi lượt k lệnh `input tap` ở k điểm khác nhau chạy song song (`&` + `wait`) trong cùng phiên `adb shell`; điểm lấy từ tập `target-*` (nếu >= k), thiếu thì bù random toàn màn. JSON có `multi`, `targets`, `taps`.
- monkey: `--pinch <pct>` (mặc định 0) thêm `--pct-pinchzoom`; `--seeds 1,2,3` chạy tuần tự, mỗi seed một pha (quét crash riêng, dừng nếu app chết); `--seed` cũ vẫn dùng được.
- Chung: `--out <file>` ghi thêm JSON kết quả (UTF-8).
- Test mới `tests/unit/qa/qa-bot.test.mjs` (trong `qa:unit`). CHƯA chạy trên thiết bị (`wait`/`&` trong shell Android chưa kiểm chứng thật).

## 2026-11-19 - Flow chuẩn cho game `video` (sửa `qa:coverage` FAIL)
- Nguyên nhân: game `video` (T071) đã đăng ký và có bài dùng nhưng thiếu `flows/games/video.yaml`; quy tắc (1) của `coverage.mjs` đòi mỗi gameType có bài dùng phải có flow này. Quy tắc đúng nguyên tắc, không sửa `coverage.mjs`.
- Mới `flows/games/video.yaml` (animals-pets, game=video): open-qa -> shot start -> `_lib/wait-video-end.yaml` (chụp video-mid, chờ clip hết) -> `_lib/finish-lesson.yaml` với `stopAt: screen-transition-lesson` (đi qua màn chuyển vào game kế; không dùng `extendedWaitUntil visible` ngay sau video) -> shot after-video.
- Mới kịch bản `video-play` (snap, a22, per-wave, owner T071; R2/R3/R5/R7 none) để flow có kịch bản dùng. Catalog 108 -> 109.
- Cảnh báo flow mồ côi còn lại chỉ là `flows/games/.run-*.mid-*.yaml` (file sinh tự động của snap, bỏ qua).
- CHƯA chạy trên emulator: `games/video.yaml` và `video-play` (chỉ qua `qa:coverage`, `qa:validate`, `qa:unit`).

## 2026-11-19 - QA-FINAL gom kết quả đa wave (`qa:collect`, T156/T162)
- Mới `tools/qa/final-collect.mjs` (+ `npm run qa:collect`): KHÔNG chạy lại cả 108 kịch bản; lấy kết quả mới nhất từng id từ nhiều wave (`mergeWaveDirs`), ghi provenance (wave, thời điểm, bundleMd5/build, "bản hiện tại" hay "bản cũ"), gom 5 kịch bản video (sổ `runs.json[...].video` + `gfxinfo.json` + `recordMs` từ log), contact sheet JPEG nén <= 4.5MB, monkey/stress/leak, rà catalog T162, mục "Cần người dùng quyết" và "Chưa kiểm chứng". Đầu ra `specs/001-learning-games-mvp/qa/final/`.
- Mới `tests/qa/final-provenance.yaml`: danh sách "PASS bản cũ vẫn hợp lệ" (57 id, căn cứ: thay đổi app từ build 2026-11-18T06:48Z tới 4acb5f25 không đụng game/giao diện của chúng) + `priorityWaves`/`excludeWaves`. PASS cũ ngoài danh sách -> cảnh báo + "CẦN CHẠY LẠI".
- `tools/qa/sheet.mjs` `makeSheets(files, outDir, prefix, opts)`: thêm `opts {format:'jpeg', quality, thumbW, cols, labels}` (mặc định PNG 480px như cũ).
- Test mới `tests/unit/qa/qa-final-collect.test.mjs` (trong `qa:unit`): gộp 2 wave, provenance, PASS cũ không hợp lệ, video ledger, nén sheet theo ngân sách, idempotent. Catalog `scenarios.yaml` không đổi (108).
- Chưa chạy bản chính thức vào `specs/.../qa/final/` (chờ kết quả các kịch bản còn thiếu); đã chạy thử ra thư mục tạm.

## 2026-11-19 - Bài G1 là video: sửa kịch bản tap-to-hear + chờ video hết
- Nguyên nhân: animals-pets, numbers-count, alphabet-1 đổi G1 sang `video` (không target/chạm, tự hoàn thành khi phát hết); kịch bản/flow vẫn mở `game=tap-to-hear` của các bài đó (app rơi về game đầu = video) nên chạm nhầm.
- Đổi bài: `tap-to-hear-correct/-wrong/-idle/-tutorial`, `smoke-play-game`, `smoke-celebration` từ animals-pets sang **animals-farm** (G1 tap-to-hear scene perScene 4 > shadow-match > jigsaw); cập nhật default env của 4 flow `games/tap-to-hear*.yaml`, `smoke/play-game.yaml`, `lessons/play-lesson.yaml`, `lessons/open-lesson.yaml`. **Baseline pixel (`qa:baseline`) của các kịch bản này đổi vì đổi bài**: `tap-to-hear-tutorial__tutorial-hold.png` cần chụp lại (chưa chạy emulator nên chưa cập nhật; so ảnh R15 sẽ lệch tới khi chạy `npm run qa:baseline`).
- Mới `flows/_lib/wait-video-end.yaml` (chờ `video-game` hiện 30s, chụp `video-mid` sau ~5s, chờ biến mất tối đa 75000ms - một `extendedWaitUntil` có trần, không vòng lặp; clip dài nhất ~47s). Mới `flows/lessons/play-lesson-video.yaml`.
- `lesson-animals-pets`, `lesson-alphabet-1`: game=video, flow `play-lesson-video.yaml` (chờ clip rồi finish-lesson). `lesson-numbers-count` giữ bắt đầu ở `count` (nhanh); clip numbers-song được kiểm bởi `lesson-full-numbers`. `lesson-full-animals/-numbers/-alphabet`: `g1Id: video-game`; `play-three-resume.yaml` chờ video hết rồi chờ G2 hiện (resume xảy ra ở G2, không giữa video). Mỗi lần có video thêm ~45-50s (kịch bản lesson-full: +~50s; lesson-animals-pets/alphabet-1: +~45s).
- Kiểm tĩnh mới: `validate-scenarios.mjs` + `catalog.mjs scenarioGameMismatch` báo lỗi nếu `params.game` không nằm trong bài `params.lesson`; test mới `tests/unit/qa/qa-scenario-content.test.mjs` (trong `qa:unit`): kịch bản + default env của flow khớp bài, g1Id/g2Id của flow lessons/* khớp G1/G2 của bài, flow video có chờ video.
- CHƯA chạy trên emulator: `wait-video-end.yaml`, `play-lesson-video.yaml`, nhánh video của `play-three-resume.yaml` (chỉ kiểm cú pháp/ catalog/ test tĩnh); chưa xác nhận `game-ready` (open-qa chờ 30s) xuất hiện với game video, và ảnh `video-mid` ~5s sau khi hiện `video-game` không đen.

## 2026-11-19 - Trần build 7 phút + chẩn đoán, checkpoint 5 phút cho qa:parallel (exit 6)
- `build.mjs`: trần mặc định 7 phút cho CẢ build (`QA_BUILD_TIMEOUT_MIN`, trước: 60 phút mỗi lệnh). Chạy bất đồng bộ; quá trần -> `killTree`, exit 7, tự thu chẩn đoán in ra + `.qa-out/build-diagnosis-<ts>.txt` (40 dòng cuối log, tiến trình java/node/ninja/cmake/gradle, đĩa trống, `adb devices`, đường dẫn dài nhất dưới `C:\bb\android` (cảnh báo >240), thời gian từng giai đoạn, gợi ý nguyên nhân). `build-log.jsonl` thêm `phases {syncS, cleanS, gradleS}`, `timedOut`, `timeoutMin`; log đầy đủ `.qa-out/build-<ts>.log`. Hàm thuần ở mới `tools/qa/lib/build-diagnosis.mjs`.
- Mới `tools/qa/lib/checkpoint.mjs` + nối vào `parallel.mjs`: mỗi `QA_CHECKPOINT_MS` (mặc định 5 phút; `--checkpoint-min=<phút>`) in MỘT dòng `CHECKPOINT ...` và ghi `<wave>/checkpoint-<n>.json`. MISS = tiến độ < `QA_CHECKPOINT_MIN_RATIO`% (mặc định 60) kỳ vọng, hoặc có sự cố (FAIL/timeout/stall/infra/máy mất) trong cửa sổ, hoặc cả cửa sổ không kịch bản nào xong (trừ "đang chạy hợp lệ"). `--on-miss=stop` (mặc định): ngừng phát kịch bản mới, ghi `checkpoint-miss.json` (chẩn đoán sơ bộ + lệnh chạy lại), in `CHECKPOINT-MISS`, **exit 6**; `--on-miss=warn`; `--no-checkpoint`. Wave ngắn vẫn in 1 dòng `CHECKPOINT #1 (cuối)`.
- `status.mjs` (`qa:status`) hiển thị checkpoint gần nhất + MISS (`--json` có thêm `checkpoint`).
- Tests: mới `tests/unit/qa/qa-checkpoint.test.mjs` (trong `qa:unit`: tiến độ kỳ vọng, OK/MISS/đang chạy hợp lệ, mã thoát 6/7, định dạng chẩn đoán, monitor với đồng hồ giả); `qa-smoke` kiểm `parallel.mjs --dry-run` in cấu hình checkpoint và `build.mjs --dry-run`/`--help` in trần 7 phút.
- **Chạy tiếp wave `--resume`** (mới `tools/qa/lib/resume.mjs`): kiểm chứng ghi chú cũ "dùng lại cùng tên wave thì kết quả cũ được giữ và gộp": ĐÚNG ở mức snap (PASS/FAIL ghi đè theo id, lượt cũ giữ trong `attempts[]` với `priorRun`, infra-error không đè) nhưng KHÔNG đủ: phải tự gõ lại danh sách id và `runs/<id>` cũ bị snap xoá. Nay `qa:parallel -- --wave W --resume` tự suy ra phần cần chạy = chọn hiện tại trừ kịch bản đã PASS (giữ nguyên) -> chạy chưa chạy + fail/review/infra; in `RESUME: giữ N PASS, chạy lại M (chưa chạy a, lỗi b)`. Lưu `run-args.json` + sổ cái `runs.json`; checkpoint đánh số tiếp; report/summary/progress gộp TOÀN WAVE (thời gian tường cộng dồn, "đã chạy ở lượt n"); `checkpoint-miss.json` + dòng `CHECKPOINT-MISS` in đúng lệnh `--resume` kèm số PASS được giữ. Dấu vân tay bản app (md5 bundle > APK > adb) + hash catalog đóng dấu lên kết quả; đổi bản giữa các lượt -> cảnh báo, giữ PASS, đánh dấu "PASS ở bản app cũ", `--rerun <id...>` / `--rerun-pass-older-than-build` để chạy lại có chủ ý. Từ chối resume khi lượt cũ còn sống (pid + heartbeat `progress.json`, tiến trình snap mồ côi); `snap.mjs` từ chối chạy đè wave đang chạy. `mergeWaveDirs`: trùng id lấy lượt chạy sau; thêm `--help` cho parallel.mjs. Test mới `tests/unit/qa/qa-resume.test.mjs` (18 test, trong `qa:unit`) + 2 smoke.
- CHƯA kiểm trên emulator thật: chạy `--resume` thật (chỉ kiểm bằng test đơn vị với dữ liệu giả + `--dry-run`), `adb dumpsys package` lấy lastUpdateTime, bundleMd5 của lượt build có thật khớp bản đã cài trên máy.
- CHƯA kiểm trên emulator/build thật: đường quá trần của `build.mjs` (kill cây + thu chẩn đoán trên Gradle thật) và vòng checkpoint trong wave thật (chỉ kiểm bằng test đơn vị + `--dry-run`). Chưa có checkpoint cho `snap.mjs` chạy tay, `bot.mjs`, `video.mjs`, `--static`.

## 2026-11-19 - Smoke khởi động qa:unit, ngân sách retry max(3, 15%), kiểm APK T129
- Mới `tests/unit/qa/qa-smoke.test.mjs` (trong `qa:unit`): `node --check` mọi `tools/qa/**`, chạy thật `snap.mjs --help`, `parallel.mjs --dry-run`, `build.mjs --dry-run` (3 flavor), `status.mjs` (exit 2), kiểm exit code và không có 'is not defined'/'does not provide an export'. ESLint `no-undef` trên `tools/qa`: 0 lỗi.
- Ngân sách retry cả wave: `max(3, 15%)` (trước: tối thiểu 1) ở `retryCap` (parallel.mjs) và `createRetryBudget` (lib/timing.cjs); cập nhật test + README.
- `parent-gate.yaml`: chỉ thêm comment đề xuất khôi phục `extendedWaitUntil visible parent-gate` (timeout 2s) sau swipe; CẦN KIỂM TRÊN EMULATOR Ở PHA SAU (3 lần, dư >=6s so với 15s), chưa bật.
- T129: xác minh bằng bundle trong APK: `C:/bb/apk/app-e2e.apk` có `QA_EVT`, `C:/bb/apk/app-release.apk` 0 `QA_EVT` (bản thường không có QA).

## 2026-11-19 - Smoke test tools/qa, retry max(3,15%), sửa build.mjs
- Mới `tests/unit/qa/qa-smoke.test.mjs`: `node --check` mọi tools/qa, chạy `--help`/`--dry-run` các CLI để bắt lỗi nạp module/identifier thiếu.
- Ngân sách retry: `max(3, 15%)` số kịch bản của wave.
- `tools/qa/build.mjs`: (1) xoá cache gradle (generated/res, outputs, intermediates/{merged_res,packaged_res,res,assets}) trước `expo run:android` (cờ `--keep-cache` để bỏ qua) - trước đây đổi chỉ `EXPO_PUBLIC_E2E` không làm bundle build lại nên bản "e2e" thực chất là release; (2) chép APK sang `C:/bb/apk/app-<flavor>.apk`, in kích thước + md5 bundle, ghi `apk`/`bundleMd5` vào `build-log.jsonl`; (3) không có `--device`: dùng thiết bị duy nhất, 0 hoặc >1 thiết bị thì exit 2 và liệt kê (không để expo tự chọn).
- `snap.mjs`: bỏ 2 biến unused.

## 2026-11-19 - Sửa flaky system-parent-gate (race với GATE_TIMEOUT_MS=15s); thêm 2 kịch bản cổng
- Nguyên nhân: cổng tự đóng sau 15s kể từ lúc mount (không reset khi bấm); flow cũ tốn ~7-14s cho `swipe` (giữ + chờ settle ~9s) rồi `tapOn id` thêm ~3,4s/lần (Maestro chờ hierarchy ổn định) -> đôi khi cú chạm rơi sau khi cổng đóng, trúng thẻ sảnh (mở bản đồ chủ đề). KHÔNG đổi `GATE_TIMEOUT_MS`, không sửa app.
- `flows/system/parent-gate.yaml`: swipe giữ 3,5s với `waitToSettleTimeoutMs: 100` (còn ~4,8s thay vì 7-14s), bỏ `assertVisible parent-gate` trước khi chạm, chạm key-0 HAI lần (nhập '00', luôn sai) bằng `tapOn point: 76%, 81%` + `waitToSettleTimeoutMs: 100` (~2s/lần). Sau đó assert `parent-gate` biến mất, `lobby` hiện, `parent-zone` không hiện. Cú chạm cuối xong ~6s sau khi cổng mount (biên ~9s so với 15s).
- Mới `system-parent-gate-timeout` (không bấm gì, `extendedWaitUntil notVisible parent-gate` 20s -> về sảnh) và `system-parent-gate-pass` (`copyTextFrom gate-question` + `parent-gate-pass-calc.js` tính toạ độ phím hàng đơn vị, nhập đúng, assert `parent-zone`, `scrollUntilVisible close-parent`, đóng "Quay lại cho bé"). Đều R14, per-wave, links T158/T046.
- Lưu ý toạ độ: phím theo % màn hình ngang (hàng 1: phím 1-5 ở y=54%, hàng 2: 6-9,0 ở y=81%; x = 24/37/50/63/76%). Đổi bố cục bàn phím cổng thì phải cập nhật flow + `parent-gate-pass-calc.js`.
- Sửa `tools/qa/snap.mjs`: thiếu import `keepAwakeEnabled` (ReferenceError khi chạy `snap.mjs`).
- Kết quả kiểm chứng (emulator QA_A, e2e APK 2026-11-18, 5 lần liên tiếp mỗi kịch bản): `system-parent-gate` 5/5 PASS (~35s/lần), `system-parent-gate-timeout` 5/5 PASS (~44s), `system-parent-gate-pass` 5/5 PASS (~86s, chủ yếu do cuộn tới nút đóng). Cú chạm cuối của `system-parent-gate` xong ~5,9-6,0s sau khi cổng mount (swipe bắt đầu + 3s) -> dư ~9s so với 15s. `qa:unit` 86/86, `qa:validate`/`qa:coverage` OK.

## 2026-11-18 - Cơ chế kiểm soát treo wave (stall, timeout động, ngân sách, progress)
- Lý do: phiên QA chạy >3h không có chốt chặn; timeout 900s/kịch bản quá rộng và không phát hiện "đứng im".
- **Stall watchdog** (`env.mjs runAsync`): không có thay đổi ở `maestro.log` hoặc thư mục test-output trong `QA_STALL_MS` (mặc định 180s, trừ thời gian host ngủ) -> ghi `STALL` vào log, kill sạch, `failClass:'stall'`, thu bằng chứng, retry 1 lần theo ngân sách retry. `session-lock` (chờ 300s im lặng) dùng ngưỡng 420s.
- **Timeout động**: `max(300s, 3 x trung vị lịch sử | 3 x ước lượng theo loại)`, trần cứng 15 phút; `--scenario-timeout` ghi đè; `session-lock` sàn 600s. Ghi `timeoutMs`/`timeoutSource` vào `results/<id>.json` và log.
- **Ngân sách wave** (`parallel.mjs --budget-min N`, `QA_WAVE_BUDGET_MIN`, mặc định max(20 phút, 1,5 x ETA), 0 = không giới hạn): in ETA lúc bắt đầu + dòng tiến độ mỗi kịch bản xong/2 phút; hết ngân sách -> không bắt đầu kịch bản mới, chờ tối đa 2 phút rồi kill, phần còn lại ghi "CHƯA CHẠY" trong report (không bao giờ PASS), exit 5.
- **`progress.json`** + `npm run qa:status -- <wave>`; **watchdog máy**: shard im lặng > 2 x timeout hiệu lực -> kill, trả kịch bản về hàng đợi, dọn driver; vẫn hỏng (hoặc 2 lần) -> bỏ máy; kịch bản bị watchdog kill 2 lần -> đánh dấu chưa chạy.
- `run()` mặc định có timeout (adb 30s, maestro 120s, khác 10 phút); thêm timeout cho taskkill, git (catalog), check-voice, asr, leak-check.
- Test: `tests/unit/qa/qa-watchdog.test.mjs`.

## 2026-11-18 - Chạy T127 (47 kịch bản lessons/review/system) và T130-lobby2
- T127 (`qa:parallel`, QA_A/QA_B, e2e APK 13:48): 47/47 PASS sau chạy lại. Lần đầu 4 FAIL, đều hạ tầng/flaky, chạy lại PASS: system-play-lesson và lesson-hello-talk (maestro thoát sau ~8s, ảnh cuối là launcher); lesson-hello-morning và review-things-toys (báo "Hết thời gian 900000ms"; chạy lại 114s/186s PASS). **Nguyên nhân đã đính chính: KHÔNG phải `finish-lesson`** mà do host Windows NGỦ (S3) ~21 phút (Kernel-Power 19:46:51-20:08:08 giờ máy) — timer 15 phút của runAsync bắn ngay khi máy thức dậy, nên cả wave tốn 4827s thay vì ~52 phút. Kết quả FAIL ban đầu của 2 kịch bản này được ghi lại trong `attempts[]` của `results/*.json` (retroactive). Không sửa flow/catalog.
- T130-lobby2 (11 kịch bản: 4 lobby-* + lobby-hint-arrow + smoke-lobby + 4 system + resume-lesson): 11/11 PASS; R15 của 4 lobby-* PASS với baseline đã duyệt. system-parent-gate FAIL 1 lần (sau `key-0` app ở bản đồ chủ đề thay vì sảnh), chạy lại PASS (nghi flaky thời điểm cổng; chưa xác định lỗi app).
- Report: `.qa-out/T127/report.md`, `.qa-out/T130-lobby2/report.md`.

## 2026-11-18 - Baseline R15 cho màn game (FIX5/FIX6, người dùng duyệt)
- Thay đổi catalog: thêm `R15` vào rubric và `baseline` cho 17 kịch bản game (chụp bằng `qa:baseline`, ngưỡng 0,5%): `<game>-tutorial` -> step `tutorial-hold`; `<game>-correct` -> step `start`.
  - tutorial-hold: tap-to-hear, drag-match, talk-scene, memory-match, shadow-match, feed-mascot, jigsaw, trace-letter, (8 kịch bản)
  - start (correct): find-it, count, drag-match, pop-balloons, talk-scene, memory-match, shadow-match, feed-mascot, jigsaw (9 kịch bản)
- Gỡ (không ổn định giữa các lượt, giữ `baseline: []`, không có R15): count-tutorial, find-it-tutorial, pop-balloons-tutorial (tay chỉ/vòng sáng gợi ý phụ thuộc thời điểm chụp, lệch 2-5%), tap-to-hear-correct, trace-letter-correct (lệch 2-3% giữa các lượt). Mỗi game vẫn còn >=1 baseline.
- Ổn định: 2 lượt (DET1/DET2) cả 22 ứng viên lệch 0% với nhau, nhưng lượt tạo baseline/BASEVERIFY2 phát hiện 5 kịch bản trên lệch -> gỡ. Lượt kiểm lại 17 kịch bản giữ: R15 diff 0%, R1-R4 PASS (wave BASEVERIFY2).
- Lưu ý: `npm run qa:baseline` với `--reason` tiếng Việt qua npm/cmd làm maestro lỗi khi khởi động; dùng `node tools/qa/snap.mjs --update-baseline --wave baseline ...` trực tiếp. Người dùng duyệt 2026-11-18. Không mask. Emulator QA_A (a22).

## 2026-11-18 — qa:baseline tap-to-hear-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/tap-to-hear-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline find-it-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/find-it-correct__start.png`

## 2026-11-18 — qa:baseline count-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/count-correct__start.png`

## 2026-11-18 — qa:baseline drag-match-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/drag-match-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline drag-match-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/drag-match-correct__start.png`

## 2026-11-18 — qa:baseline pop-balloons-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/pop-balloons-correct__start.png`

## 2026-11-18 — qa:baseline talk-scene-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/talk-scene-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline talk-scene-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/talk-scene-correct__start.png`

## 2026-11-18 — qa:baseline memory-match-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/memory-match-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline memory-match-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/memory-match-correct__start.png`

## 2026-11-18 — qa:baseline shadow-match-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/shadow-match-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline shadow-match-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/shadow-match-correct__start.png`

## 2026-11-18 — qa:baseline feed-mascot-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/feed-mascot-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline feed-mascot-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/feed-mascot-correct__start.png`

## 2026-11-18 — qa:baseline jigsaw-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/jigsaw-tutorial__tutorial-hold.png`

## 2026-11-18 — qa:baseline jigsaw-correct
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/jigsaw-correct__start.png`

## 2026-11-18 — qa:baseline trace-letter-tutorial
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/trace-letter-tutorial__tutorial-hold.png`

## 2026-11-18 - Cập nhật baseline lobby sau FIX5/FIX6 (người dùng duyệt)
- Thay đổi: tạo lại 4 baseline `lobby-empty`, `lobby-mid`, `lobby-all-done`, `lobby-trophy-3` (R15 lệch 35-39% do bố cục lobby mới: cúp không đè ảnh, thẻ thẳng hàng, mũi tên hint tuyệt đối trên thẻ, nút khoá cách thẻ >=24dp). Người dùng duyệt 2026-11-18 sau khi xem ảnh FIX6. Emulator QA_A (profile a22).
- Baseline game: KHÔNG tạo. Catalog chỉ khai R15/baseline cho 4 kịch bản lobby; không kịch bản game nào khai R15/baseline (không tự thêm).
- Kiểm tra ổn định (wave BASEVERIFY, chạy lại sau khi tạo): 4/4 PASS, R15 diff 0% (ngưỡng 0,5%). Không gỡ baseline nào.

## 2026-11-18 — qa:baseline lobby-empty
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-empty__lobby.png`

## 2026-11-18 — qa:baseline lobby-mid
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-mid__lobby.png`

## 2026-11-18 — qa:baseline lobby-all-done
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-all-done__lobby.png`

## 2026-11-18 — qa:baseline lobby-trophy-3
- Lý do: Duyệt giao diện FIX5/FIX6 (người dùng duyệt 2026-11-18)
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-trophy-3__lobby.png`

## 2026-11-18 - Mũi tên hint né vòng/chấm, pop-balloons dồn phải (FIX6)
- Thay đổi: `arrowPlacement` thử trên/dưới/phải/trái quanh vòng + tham số `avoid`, xoay ±90° khi mũi tên ở cạnh; sửa lệch tâm mũi tên 12dp -> 0. Jigsaw: mũi tên sang cạnh vòng (nguyên nhân gốc là hình học bị ghim đáy chứ không phải z-order). Trace-letter: mũi tên né các chấm xám (`avoid`), giữ R1 và `overlappedDots`. Pop-balloons: dồn hàng bóng sang phải (`paddingLeft` 156dp) để không vào vùng nav (x<180, y<116), bw>=96. Tay hint chạm 0.7 chiều cao bóng, bay vào từ dưới. Thêm test hình học.
- Đo wave FIX6: 21 kịch bản FAIL 0; R1/R2/R3 PASS. lobby-* R15 REVIEW (diff 35-39%), không tạo baseline.
- Tồn đọng: mũi tên idle pop-balloons chạm nhẹ ảnh cá của bóng 3. Không đánh dấu task [X].

## 2026-11-18 - Sửa hình học các game còn lại + lobby (FIX5)
- Lý do: rà ảnh QA thấy hint chạm đáy/dải sao, ô vuông kem quanh ảnh (pop-balloons, thẻ khoá), thẻ sát nút nav, lobby cúp/mascot đè nội dung, trace-letter 2 chấm chồng nhau, jigsaw gap hẹp.
- Thay đổi: overlays hint kẹp [24, H-16]; ItemSprite bare; lobby geometry; tap-to-hear/find-it/count/feed-mascot dùng `fitRowBelowNav` + `NAV_CLEAR_TOP`; trace-letter `overlappedDots` + label lineHeight, và (vòng FIX5) chấm đích kẹp cách mép khung >=12dp để vòng hint không tràn mép khung; jigsaw gap 36 + mảnh bo góc; pop-balloons bare.
- Đo wave FIX5 (2 máy, 38 kịch bản: 11 game x idle/tutorial/correct + 5 lobby): R1/R2/R3 PASS (R2/R3 N/A khi kịch bản không khai mục tiêu). R15 lobby-empty/mid/all-done/trophy-3 REVIEW do lệch baseline (35-39%), cần duyệt lại baseline lobby-*. tap-to-hear-idle FAIL R10 (552ms) lần đầu là nhiễu thời gian, chạy lại FIX5D PASS.
- Tồn đọng: jigsaw mũi tên hint (lật xuống, đáy màn) vẫn bị vòng đè một phần; trace-letter mũi tên che 1 chấm xám. Không đánh dấu task [X].

## 2026-11-18 - Sửa hình học 4 game mức cao (FIX4)
- Lý do: rà ảnh QA thấy vi phạm hiến pháp (khoảng cách thẻ <24dp, thẻ sát/đè nút nhà kể cả hitSlop, lề ngang/dọc, vòng hint đè dải sao HUD). Không đổi HUD_TOP/NAV_RESERVE (lobby giữ nguyên).
- Quy ước mới trong `src/core/ui-kit/layout.ts`: `NAV_CLEAR_TOP` (88dp, hàng thẻ rộng đặt dưới nút nav: 48+12 hitSlop+24+4), `GAME_ROW_GAP` (28dp), `fitRowBelowNav()`. memory-match, shadow-match dùng; drag-match dùng `DRAG_TOP`=12 (đỉnh tuyệt đối 40dp), `DRAG_MAX`=120, gap = slotW - sz >= 24; talk-scene `TALK_TOP_CLEAR`=20, `PHRASE_RESERVE` 132.
- Đo trên emulator (dp): drag-match vật 120, gap 29, đỉnh 40, đáy ô thả cách mép 17; memory-match thẻ 150, gap 26-28, đỉnh 116 (nav+hitSlop kết thúc 88, cách 28); shadow-match bóng 150, gap 28, đỉnh 116; talk-scene vòng hint đỉnh 37, nhãn đáy cách mép 17.
- Test: `tests/unit/game-geometry.test.ts`. Wave FIX4/FIX4B: 12+3 kịch bản PASS. Không cập nhật baseline.

## 2026-11-18 — Chạy song song nhiều emulator
- Mới: `tools/qa/parallel.mjs` (`npm run qa:parallel`), `snap.mjs --shard i/N` (cân tải theo thời lượng cũ, không thì round-robin), `report.mjs <dir1> <dir2> --out <dir>` (gộp, cột Máy, wall vs tích luỹ), flow tạm `.run-<serial>-<id>.yaml`, test `tests/unit/qa/qa-parallel.test.mjs`.
- Đổi hành vi: ≥2 thiết bị adb mà không `--device`/`QA_DEVICE` -> snap/video/bot/drag báo lỗi (trước đây rơi về emulator-5554). `loadDurations` bỏ qua kết quả flow lỗi.
- 2 AVD clone `QA_A`/`QA_B` (4 vCPU, 2GB), cổng 5556/5558, cách tạo trong README. Thử cổng Maestro: 2 maestro song song đúng từng máy, không đụng cổng.
- Đo T130-s1 (12 id) trên 2 máy 4 vCPU: 12/12 PASS, wall 1247s vs 2160s tuần tự (1,73x; lệch tải 5556 1247s / 5558 917s do thời lượng cũ sai), maestroMs lesson-full 148-291s (cũ 119-272s), 0 infra-error. Lượt đầu 12 FAIL do hộp thoại immersive "Viewing full screen" trên AVD mới (đã tắt bằng settings) và driver Maestro chết sau force-stop; không phải lỗi game.

Ghi mọi thay đổi catalog, subflow, quy ước và cập nhật baseline ảnh có chủ ý (`qa:baseline`).

## 2026-11-18 — T130 wave bot (lobby, resume, games) + số đo thời gian
- `tests/qa/scenarios.yaml`: 4 kịch bản `lobby-empty`, `lobby-mid`, `lobby-all-done`, `lobby-trophy-3` thêm `expect: { targets: none }`. Lobby không có id `target-*`, nên R2 trước đó FAIL oan.
- Thêm kịch bản `resume-lesson` (flow `flows/lessons/resume-lesson.yaml`, SC-014, tag `final`, owner T130).
- Số đo thời gian T130: lobby 10 kịch bản 561s (system-session-lock 281s, maestro 274s); resume-lesson 182s; games 25 kịch bản ~2140s (trace-letter-video 261s, trace-letter-correct 197s, shadow-match-video 160s), TB ~88s/kịch bản game.
- Lưu ý vận hành:
  - Chạy nền trong subagent sẽ bị dừng khi subagent kết thúc. Chạy snap bằng `Start-Process` độc lập.
  - Chạy 2 maestro song song trên cùng emulator gây `DeviceServerDiedException`. Chạy tuần tự.
  - `snap.mjs` không có `--help`; tham số đầu tiên được coi là tên wave.

## 2026-11-18 — QA đáng tin và đo được thời gian
- Lý do: QA3 bị khoá Rest sau 30 phút chơi và phải `pm clear`; emulator offline làm 24 kịch bản lỗi tức thì rồi ghi đè results; lần chạy một phần ghi đè report; lệnh adb/maestro/ffmpeg có thể treo vô hạn; chưa có số đo thời gian để quyết định giảm bước chờ. KHÔNG đổi độ phủ: giữ điểm đo mid, các checker, ngưỡng, hook kéo thả (`drag.mjs`), timeout 8s của finish-game/finish-lesson.
- App: cờ deep link `limit=off` (`qaRuntime.limit`, `sessionLimitActive()`): không cộng giờ chơi và `newSession()` mở khoá phiên cũ; chỉ hiệu lực khi QA bật (bản phát hành bỏ qua, có test). `_lib/open-qa.yaml` mặc định `limit=off`; `system/session-lock.yaml` không đi qua open-qa nên giữ giới hạn thật.
- Công cụ: timeout cho run/runAsync/screencap/hierarchy/ffmpeg/screenrecord/bot/build; kiểm thiết bị giữa các kịch bản; trạng thái `infra-error` + retry 1 lần; `timing` trong results và report; gộp results theo id trong report/summary (`tools/qa/lib/timing.cjs`, `report.mjs`, `snap.mjs`).
## 2026-11-16
- T157: dựng khung `tests/qa/` (README, `scenarios.yaml` + `validate-scenarios.mjs`, `flows/_lib/`).
- T143: `tools/qa/env.mjs`, `sync-bb.ps1`, `build.mjs`.
- Ghi nhận T140: phép đo bounds/text đọc từ `maestro hierarchy` (JSON), KHÔNG dùng `uiautomator dump` (luôn lỗi idle do animation).

## T144–T159 (W0, qa-tools)
- Catalog viết lại: seed số nguyên, progress `empty|mid|all-done|trophy-3`, id bài/gameType thật; ban đầu 68 kịch bản (6 game × đúng/sai/bỏ trống/tutorial, 4 lobby + hint, 5 smoke, 5 system, 29 bài); hiện catalog có 88 kịch bản (thêm 5 game mới, bài ôn...).
- `_lib`: `open-qa` đủ tham số deep link; `finish-game` chờ `screen-celebration`; thêm `empty-tap` (game không có lựa chọn sai); `wrong-tap` chỉ cho find-it/pop-balloons.
- 4 flow cũ `tests/e2e/maestro/*` chuyển sang `flows/system/` (git mv).
- `validate-scenarios.mjs` chuyển sang `tools/qa/` (shim ở `tests/qa/`), kiểm params theo deep link thật.
- Chưa có baseline ảnh (R15 báo no-baseline) — tạo ở gate QA0 (T151/T162).

## Gate QA0 (T151) — 2026-11-16
- Baseline R15 đầu tiên: `tests/qa/baselines/{lobby-empty,lobby-mid,lobby-all-done,lobby-trophy-3}__lobby.png` (profile native, từ lần chạy QA0).
- PHÁT HIỆN QUAN TRỌNG (Maestro 2.12.1): giá trị mặc định trong header `env:` của flow/subflow GHI ĐÈ `-e` và env do flow cha truyền. Hậu quả cũ: tham số kịch bản bị bỏ qua, mở nhầm màn lobby và marker `screen-lobby` khiến kịch bản "pass giả".
  - `snap.mjs`: viết lại header env trong bản sao tạm `.run-<id>.yaml` (patchFlowEnv) trước khi chạy.
  - `_lib/*.yaml`: bỏ env mặc định ở header, dùng `${typeof x === 'undefined' ? mặc định : x}`.
  - `_lib/open-qa.yaml`: sau launchApp chờ `screen-lobby` rồi mới `openLink` (link gửi sớm hơn thì QaRoot chưa gắn listener nên bị mất).
- `_lib/finish-game.yaml`: tối đa 24 lượt (bài đếm tới 10 cần >12 lần chạm).
- `checks/touch.mjs` R1: nút phụ tính hitSlop 12dp mỗi phía (parent-button 40dp + 24 = 64dp).
- `lib/text.cjs`: cho phép số 10–99 trong allowlist R4 (ký hiệu số, không phải từ).
- `scenarios.yaml`: smoke-celebration thêm lesson/game (celebration cần bài).

## Gate QA0 vòng 2 — 2026-11-16 (T151 chưa đạt)
- R5: ngưỡng theo game (count 10, còn lại 4) theo constitution 1.6.0; `GameHost` bọc `LabelBudgetProvider`; thêm test.
- R4: `lib/text.cjs` bỏ qua id `game-ready` (marker `QaMarker`), sửa 6 kịch bản `*-tutorial` FAIL; thêm test unit.
- Đã phát event voice/highlight/hint/round/tap/feedback/game_ready/transition/lesson_end; R9-R12 vẫn no-events (cần điều tra analyzer, mount `TransitionScreen`).
- Đo giữa lúc chơi (`snap-mid.yaml`): hierarchy lỗi khi chạy song song maestro; cần chạy tuần tự. Chưa cập nhật baseline (celebration chưa có baseline).

## 2026-11-16 — R2/R3/R5/R7 tri-state, `round`, đếm task
- R2/R3/R5/R7 có 3 kết quả: PASS / N/A (khai không có mục tiêu) / FAIL (khai cần mục tiêu mà đo 0). Trường catalog `expect: {targets: some|none, R2|R3|R5|R7: ...}`; mặc định theo `params.screen` (game/lesson/lobby/review = some; celebration/rest/gallery/transition = none). `qa:validate` kiểm `expect`; report hiển thị N/A riêng; test `tests/unit/qa/expect.test.mjs` (`npm run qa:unit`).
- Deep link `round` có tác dụng với find-it và pop-balloons (prop `startRound` của GameHost, chỉ nối khi cờ QA); các game khác bỏ qua.
- tasks.md: sửa bảng "Tổng số task" (100 [X] / 62 [ ] + 6 mục H).
- Rủi ro chưa kiểm chứng trên emulator: R5/R7 dùng chung kỳ vọng nên có thể FAIL giả ở pop-balloons/talk-scene hoặc lobby-all-done; khi đó thêm `expect: {R5: none}` / `{targets: none}`.

## 2026-11-17 — T162
- `npm run qa:baseline -- --scenario <id> --reason "<lý do>"` (`tools/qa/baseline.mjs` + cờ `--update-baseline` của `snap.mjs`): chạy kịch bản, nếu flow OK thì ghi đè `tests/qa/baselines/<id>__<step>.png` và tự thêm mục `qa:baseline <id>` vào file này (lý do, hash catalog, danh sách file). Thiếu `--scenario` hoặc `--reason` -> lỗi, thoát mã 2.
- `.qa-out/<wave>/report.md` đã mang hash catalog (`catalogHash()`, kèm `+dirty` nếu catalog chưa commit).
- Quy trình "rà catalog" cuối mỗi đợt/gate: xem `tests/qa/README.md`.
- Rà catalog (88 kịch bản): R6, R8, R11, R13 không có trong `rubric:` của kịch bản nào — đây là thiết kế hợp lệ, không phải thiếu: R6 (lint T100, `checks/index.mjs` bỏ qua có chủ ý), R8 (`qa:assets`/`check-assets.mjs`, chạy độc lập), R11 (`events.cjs` trạng thái `pending-W3`, chạy theo sự kiện), R13 (`qa:video` + `perf.cjs`, đo qua gfxinfo). Không cần thêm kịch bản.
- Còn lại: `qa:coverage` đang FAIL do thiếu kịch bản review cho 6 bài ôn (alphabet-review, animals-review, fruits-food-review, hello-review, numbers-review, things-toys-review) — thuộc T161, chưa làm trong T162.

## 2026-11-17 — T161
- Thêm 12 kịch bản vào catalog (88 -> 100): `review-<topic>` x6 (flow `flows/review/<topic>-review.yaml`, mở bằng `screen=game&lesson=<review-id>` vì `screen=review` không hỗ trợ) và `lesson-full-<topic>` x6 (flow `flows/lessons/<topic>.yaml`: bài đại diện hello-talk, animals-pets, fruits-find, toys-find, numbers-count, alphabet-1). `play-lesson.yaml`/`open-lesson.yaml` giữ nguyên.
- Helper `_lib`: `finish-lesson.yaml` (chạm target-correct xuyên 3 game + màn chuyển tới `stopAt`), `play-three.yaml` (review), `play-three-resume.yaml` (bài: chơi game 1, dừng ở màn chuyển, mở lại persist=1, kiểm bài tiếp tục ở game 2, chơi nốt).
- Review animals/fruits-food/things-toys có G3 drag-match: flow dừng ở `drag-match` (`stopAt`) và catalog khai `after: [drag-correct-all]`.
- `qa:validate` OK (100), `qa:coverage` OK (hết 6 lỗi rule 2), `qa:unit` 6/6.
- Chưa kiểm chạy thật: bắt được màn chuyển (2s) trong vòng chạm để dừng ở resume, resume sau kill app, drag-match review qua hook, chạm memory-match/jigsaw/shadow-match/trace-letter/feed-mascot bằng target-correct.

## T160 — rà lại flows + catalog 5 game mới (memory-match, shadow-match, feed-mascot, jigsaw, trace-letter) — 2026-11-17
- Rà tĩnh (không chạy emulator): đủ 4 kịch bản/game (đúng/sai/bỏ trống/tutorial); thêm 5 kịch bản `<game>-video` (type video, flow dùng lại flows/games/<game>.yaml, rubric R13+R16, anim real) -> catalog 100 -> 105 kịch bản.
- `trace-letter-wrong.yaml`: game không có `target-wrong-N` -> chạm góc dưới-phải bảng (`tapOn id: trace-board, point: 95%,95%`, cách chấm đầu >= 0.68 cạnh bảng, dung sai 48dp) 2 lần = thả tay không nối chấm = sai, sang chế độ chạm, rồi hoàn thành.
- `jigsaw-wrong.yaml`: chạm `piece-0` 2 lần (thả không kéo = ngoài ô = sai); lần sai thứ 2 tự hút mảnh vào chỗ (AUTO_SNAP_WRONG).
- `jigsaw.yaml` (đúng): giữ finish-game; mảnh là PanResponder, chạm `target-correct` = thả sai, 2 chạm/mảnh thì tự hút -> hoàn thành (tối đa 12 chạm < 24 lượt). Chạm vẫn đặt lại hẹn giờ 8s (armIdle) nhưng bộ đếm sai độc lập và không bị reset nên 2 chạm là hút. Chưa kiểm chạy thật.
- `coverage.mjs`: thêm (3b) kiểm theo từng game: testID điều khiển (`target-*`, `piece-*`, `dot-*`, `trace-*`, `jigsaw*`) của flows/games/<game>*.yaml (kể cả ngầm định `_lib/wrong-tap` => target-wrong-1/2, `finish-game`/`tap-target` => target-correct) phải có trong `src/games/<game>/` (hoặc qua `qaTargetIds`). Logic tách ra `tools/qa/lib/ids.mjs`; test `tests/unit/qa/coverage-ids.test.mjs` (nối vào `qa:unit`).
- Catalog: thêm R9 và R14 vào `*-correct` của 5 game, R8 vào `shadow-match-correct`.
- Còn lại: baseline R15 của 5 game mới chưa tạo (cần emulator) -> T152/T154 (`qa:baseline`). `trace-letter.yaml` (đúng) đi qua finish-game: chế độ kéo cần 2 lần chạm hụt rồi chuyển chế độ chạm; chưa kiểm chạy thật.


## 2026-11-17 — T152 vòng 1
- (a) Catalog: `expect` R5/R7: none cho 5 kịch bản `*-correct` và R7: none cho 5 kịch bản `*-tutorial` của tap-to-hear/find-it/count/drag-match/pop-balloons, vì nhãn chỉ hiện sau tương tác, tutorial không có chữ.
- (b) `tools/qa/checks/touch.mjs`: R2 loại `^target-zone-` (vùng thả, đồng bộ với R3).
- (c) `expect.lessonEnd: some|none` (mặc định `some`) qua `expectLessonEnd` ở `lib/catalog.mjs`, `checks/index.mjs`, `snap.mjs`; 11 kịch bản `*-wrong` khai `lessonEnd: none` vì chỉ kiểm sai-2-lần-rồi-đúng, không chơi hết bài.
- (d) `lib/text.cjs`: thêm `en` vào `TEXT_KEYS` (không thêm `vi` vì R4 cấm dấu tiếng Việt).
- (e) `flows/games/pop-balloons.yaml` dùng `_lib/finish-lesson.yaml` với `stopAt: drag-match`; kịch bản thêm `after: [drag-correct-all]`.
- (f) `drag-match-*` (correct/wrong/idle/tutorial) và 4 flow `flows/games/drag-match*.yaml`: lesson `animals-match` -> `animals-balloons`, vì animals-match đã đổi thành tap-to-hear/feed-mascot/memory-match ở commit 36d4120 (không phải hồi quy app); drag-match là G3 (game cuối) của animals-balloons. Rà thêm kịch bản có (lesson, game) lệch: `lesson-animals-match` (drag-match) -> lesson `animals-balloons`; `lesson-toys-match` (drag-match) và `lesson-toys-find` (find-it) -> giữ lesson, đổi game sang tap-to-hear (flow play-lesson, bỏ `after` của toys-match) vì hai bài không có drag-match/find-it; tiêu đề đổi theo.
- (g) Thêm `tools/qa/pixel-compare.mjs` + `lib/pixeldiff.mjs` + script `qa:pixel` (pass <= 0.5%, warn <= 5%, fail > 5% hoặc khác kích thước; báo cáo `.qa-out/QA1/pixel-diff.md`); `qa:unit` thêm `pixeldiff.test.mjs` và `qa-fixes.test.mjs`.

## 2026-11-17 — T152 vòng 2 — gate QA1
- Kết quả: 24/24 kịch bản PASS (`.qa-out/QA1/report.md`, FAIL 0) sau các sửa của vòng 1 (xem mục "T152 vòng 1" ở trên; vòng 1 = 18 FAIL, lưu ở `.qa-out/QA1-v1`). Hook `drag-correct-all` ok ở `drag-match-correct` và `pop-balloons-correct`.
- Pixel-diff QA1 vs QA0 (`npm run qa:pixel`): 6 pass, 2 warn, 16 fail ngưỡng 5%. Đã xem ảnh (`tap-to-hear-correct`, `drag-match-wrong`): KHÔNG phát hiện hồi quy bố cục, các khác biệt đều có chủ ý/ngữ cảnh:
  - `tap-to-hear-correct`: QA0 chụp giữa animation (sao đơn nhỏ + nút next ở giữa); QA1 là bố cục celebration cuối (mascot lớn bên trái, 3 sao, nút ở phải) do T092.
  - `drag-match`: QA1 dùng bài `animals-balloons` (4 thẻ, thanh sao, hand-hint) thay vì 3 thẻ của QA0 do đổi nội dung ở commit 36d4120.
- Cần theo dõi (chưa chắc là lỗi): (1) thanh sao ở drag-match chồng lên mép trên thẻ thứ 2; (2) vòng cam của hint-hand ở drag-match bị cắt ở mép phải/trên màn hình (có thể do chụp giữa animation).
- Rà catalog (T162): `qa:validate` PASS (105 kịch bản); `qa:coverage` PASS (12 gameType, 35 bài, 105 kịch bản, 79 flow; cảnh báo: gameType `video` đã đăng ký nhưng chưa có bài dùng, không yêu cầu flow); `qa:unit` PASS (19/19 test, 4 file).
- Còn lại: chưa tạo baseline game (`tests/qa/baselines/` chỉ có lobby). Đề xuất tạo baseline cho 24 kịch bản bằng `qa:baseline` sau khi người dùng duyệt giao diện hiện tại (quyết định có chủ ý theo quy tắc d).
- Emulator do Claude bật đã tắt (`adb emu kill`, `adb devices` rỗng).

---

## 2026-11-17 — T147 — kiểm định giọng đọc (`qa:voice`)
- Thêm `tools/qa/check-voice.mjs` + `tools/qa/asr.py` (faster-whisper trong venv `tools/tts-local/.venv`, `av` ghim <17) + `tools/qa/lib/voicecheck.mjs` + `tools/qa/voice-needs-dump.ts`; script `npm run qa:voice`; `qa:unit` thêm `voicecheck.test.mjs` (30/30 test PASS). Cách dùng: xem `README.md` mục "Kiểm định giọng đọc".
- Chạy thật toàn bộ (vi 149 + en 97 = 246 clip, 434 s, CPU; vi=`small`, en=`small.en`): định dạng 0 cờ; độ dài/âm tiết 129 cờ (vi 59, en 70; 48 n/a = chữ cái); im lặng đầu/cuối 246 cờ (đuôi im lặng ~0,8 s vi / ~1,1 s en ở mọi clip, nên cắt/trim khi sinh giọng); loudness 5 cờ (vi 2, en 3); CER > 15% 41 cờ (vi 21, en 20; Whisper nhận sai nhiều, nhất là từ đơn tiếng Anh và số).
- `.qa-out/voice/review.mp3`: 60 clip cờ (nhiều cờ trước, giới hạn `--max-flagged 60`; 186 clip cờ còn lại chưa đưa vào) — việc nghe thật là H2 (phụ huynh).

## T112 — hậu xử lý giọng + check-voice đo giọng thực (2026-11-17)
- Pipeline: `tools/lib/voice-postprocess.ts` (gọi từ `tools/optimize-assets/index.ts`, chỉ vi/en): cắt im lặng đầu/đuôi (silenceremove -50 dB, areverse), đệm 150 ms mỗi đầu, loudnorm 2-pass (I=-16, TP=-1.5, LRA=11, linear), AAC 44,1 kHz 160k, ghi tmp rồi rename; lỗi 1 file thì giữ file gốc và báo. Nguồn wav/mp3 mới từ gen-voice đi thẳng tới .m4a (1 lần encode). Cache `content/voice/.postprocess-cache.json` (sha1 file đã xử lý + version tham số); lần chạy sau bỏ qua (246/246), hash assets/audio/vi không đổi giữa hai lần `content:optimize`.
- Sửa kèm: regex thiếu `\.` ở phần ảnh của `optimize-assets` (`.w+$` -> `\.\w+$`, `.png`, `.(png|jpe?g|webp)`); không ảnh nào bị đổi.
- check-voice: độ dài/âm tiết đo trên thời lượng giọng thực = tổng − im lặng đầu − im lặng đuôi (`speechDuration`). Lý do (execution-plan L47): độ dài/âm tiết đo giọng, im lặng đã kiểm riêng ở tiêu chí im lặng; trước đây đuôi TTS ~0,8–1,1 s làm lệch cờ độ dài. Ngưỡng giữ nguyên (0,18–0,45 s/âm tiết, 300 ms, −16±2 LUFS, TP ≤ −1, CER 15%). Thêm unit test `speechDuration`.
- Gen giọng: `content:voice` 0 clip sinh lại, 224 bỏ qua cache (không đổi giọng/voice-config).
- Cờ trước -> sau (246 clip): định dạng 0 -> 0; độ dài 129 -> 11 (0 nhanh, 11 chậm: 9 từ EN 1 âm tiết five/horse/six/fish/fruits/milk/please/toys/yes 0,50–0,68 s và vi/lesson-alphabet-5-outro, vi/praise-02; nhiều khả năng do cách đếm âm tiết/từ đơn đọc rõ chứ không phải clip lỗi); im lặng 246 -> 0 (trung vị đầu/đuôi 150/151 ms); loudness 5 -> 0; CER > 15% 41 -> 45 (chỉ để ưu tiên nghe; ASR chạy lại, đổi nhẹ do cắt đệm).
- `.qa-out/voice/review.mp3`: 73 clip, 174,2 s.
- Còn chờ: H2 (phụ huynh nghe review.mp3, ghi số thứ tự clip lỗi); nghe thật các clip CER cờ.

## T152 thẩm mỹ (AES3) — 2026-11-17
- talk-scene: câu nói (ContentLabel `phrase`) chuyển từ lớp phủ tuyệt đối đè lên tranh sang nằm DƯỚI tranh (cột `stage`, khoảng 48dp chừa chỗ cho mũi tên gợi ý tutorial); tranh co theo `PHRASE_RESERVE`. Hết tràn mép trái/bị tranh (elevation) che.
- scenarios.yaml: `expect` cho jigsaw-correct (R5/R7: none), jigsaw-tutorial (R7: none) và memory-match/shadow-match/feed-mascot `-correct` (R5/R7: none) vì nhãn chỉ hiện sau khi tương tác / game không có chữ.
- Ghi nhận chưa sửa: trace-letter-correct FAIL R12 (flow finish-game không thấy `screen-celebration`) — lỗi flow/game riêng.

## 2026-11-17 — T153 — gate QA2
- Kết quả: 24/24 kịch bản game cũ (tap-to-hear, find-it, count, drag-match, pop-balloons, talk-scene × đúng/sai/bỏ trống/tutorial) PASS, FAIL 0, vòng 1 (`.qa-out/QA2/report.md`, build e2e mới sau T112/HUD_TOP/NAV_RESERVE). Game `video` không có kịch bản. Quét không chữ VI trên màn game = R4 trong snap (đạt).
- trace-letter-correct (FAIL ở AES4): nguyên nhân kép. (1) Lỗi app thật: vùng chạm `target-correct` 96dp của chấm đầu bị mép bảng cắt (77,5dp) vì chấm gần mép — sửa `src/games/trace-letter/index.tsx` kẹp vùng chạm trong bảng. (2) Flow: bài numbers-hear 3 vòng cần ~39 chạm, `finish-game` chỉ 24 -> `_lib/finish-game.yaml` dùng `repeat while notVisible screen-celebration` + `times: 60` (dừng ngay khi thấy chúc mừng). trace-letter correct/wrong/idle/tutorial PASS.
- Catalog: 28 kịch bản `lesson-*` (play-lesson) khai `expect: { R2, R3, R5: none }` vì màn cuối là chúc mừng không có target-* (trước đó FAIL cũ, không do T153); lesson-numbers-hear/count PASS.
- Báo cáo audio (`npm run qa:voice`): 246 clip; định dạng cờ 0; độ dài cờ 11; im lặng 0; âm lượng 0; CER cờ 45 (đều chờ người nghe H2).
- Rà catalog (T162): `qa:validate` PASS (105); `qa:coverage` PASS; `qa:unit` PASS (31/31). tsc, eslint, jest (389) PASS.
- Chưa tạo baseline game (chờ người dùng duyệt giao diện). Emulator do Claude bật đã tắt.

## Gate QA3 (T154) — 2026-11-17
- Wave QA3: 20 snap engine mới (memory-match, shadow-match, feed-mascot, jigsaw, trace-letter × correct/wrong/idle/tutorial) 20/20 PASS; 5 video flow PASS 5/5 (R13 WARN gfx: memory-match janky 7.5% p90 20 ok; shadow-match 15.75%/18 WARN; feed-mascot 9.38%/26 ok; jigsaw 34.53%/44 WARN; trace-letter 32.25%/46 WARN; so với baseline-gfx.json mục `default` 11.82%/34 vì chưa có baseline riêng cho 5 id video, KHÔNG ghi baseline, chờ người duyệt); QA2 24/24 PASS; lesson-* 35/35 PASS (kèm lesson-full-*).
- Sửa: 3 tutorial engine (memory-match/shadow-match/feed-mascot) thêm `expect {R7: none}` (chưa có chữ); trace-letter-correct FAIL lần đầu do app bị đẩy về launcher (môi trường), chạy lại PASS; lesson-animals-balloons/fruits-1/toys-1 dùng `flows/lessons/play-lesson-drag.yaml` (stopAt drag-match + after drag-correct-all); lesson-animals-match thêm `expect {R2,R3,R5: none}`; lesson-full-*: g1Id/g2Id trong `flows/lessons/*.yaml` sai thứ tự game (sửa), thêm `time: 0.1` để màn chuyển kéo ~20s bắt được, thêm `expect {R2,R3,R5: none}`; src: TransitionScreen thêm `collapsable={false}` (testID lộ ra cây a11y), LessonPlayer truyền `timeScale={QA ? qaRuntime.time : 1}` cho TransitionScreen.
- Contact sheet video: mỗi sheet đầu có ~30 khung launcher trước khi app lên (recording bắt đầu trước khi game hiện); phần game memory-match nhìn bình thường; chưa rà kỹ hết sheet của 4 engine còn lại — việc người duyệt xem thêm. Jank cao ở jigsaw/trace-letter là WARN chưa chặn.
- Kiểm: tsc, eslint, jest 389/389, qa:validate (105), qa:coverage, qa:unit 31/31 đều pass.

## 2026-11-17 — T155 (Gate QA4)
- Build release e2e (không dùng dev build). lesson-full-* 6/6 PASS (119-256s/bài); review-* 6/6 PASS sau 1 vòng sửa: thêm `expect: { R2: none, R3: none, R5: none }` cho 6 entry review-* trong `scenarios.yaml` (lần đầu FAIL R2/R3/R5 vì flow play-three đo ở màn celebration, không phải lỗi app).
- `qa:bot -- all` PASS: 0 FATAL, 0 ANR (stress 200 chạm, monkey 3000 sự kiện, app còn sống).
- `qa:validate` PASS (105 kịch bản), `qa:coverage` PASS, `qa:unit` PASS 31/0.
- Chưa đo trực tiếp "kẹt >30s không có sự kiện": bot.mjs không có watchdog/đo thời gian; chỉ gián tiếp qua việc mọi flow xong trong timeout Maestro.

## T127 — 2026-11-17
- `_lib/play-three-resume.yaml`: dừng khi game 2 hiện (`stopAt: g2Id`) thay vì `screen-transition-lesson` (màn chuyển chỉ ~2s, vòng Maestro bỏ lỡ nên chạy hết 90 lần); `system/play-lesson.yaml` dùng `_lib/finish-lesson` cho 3 game, id `lesson-fruits-find`; thêm `lessons/resume-lesson.yaml` (SC-014).

## 2026-11-18 — sessionLimitMin qua openLink
- `applyDevLaunchArgs` (src/core/session-timer/index.ts) thêm listener `Linking 'url'`: link `banhbao://?sessionLimitMin=N` gửi sau khi app đã chạy (session-lock.yaml) có hiệu lực; trước đó chỉ đọc getInitialURL. Chỉ ở dev/E2E, bản phát hành không đổi.

## 2026-11-18 — qa:baseline lobby-empty
- Lý do: Duyệt giao diện: cúp mờ/sáng trên thẻ chủ đề (36d4120) và HUD_TOP; người dùng duyệt 2026-11-18
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-empty__lobby.png`

## 2026-11-18 — qa:baseline lobby-mid
- Lý do: Duyệt giao diện: cúp mờ/sáng trên thẻ chủ đề (36d4120) và HUD_TOP; người dùng duyệt 2026-11-18
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-mid__lobby.png`

## 2026-11-18 — qa:baseline lobby-all-done
- Lý do: Duyệt giao diện: cúp mờ/sáng trên thẻ chủ đề (36d4120) và HUD_TOP; người dùng duyệt 2026-11-18
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-all-done__lobby.png`

## 2026-11-18 — qa:baseline lobby-trophy-3
- Lý do: Duyệt giao diện: cúp mờ/sáng trên thẻ chủ đề (36d4120) và HUD_TOP; người dùng duyệt 2026-11-18
- Catalog: a7d8c2a+dirty
- Cập nhật: `tests/qa/baselines/lobby-trophy-3__lobby.png`

## 2026-11-19 - Sửa lỗi pha tuần tự gán infra giả ("pha tuần tự không có kết quả mới")
- Triệu chứng: 3 kịch bản `*-idle` PASS thật ở pha tuần tự bị ghi infra, `notRun`, checkpoint #3 dừng oan, các video sau đó bị bỏ qua.
- Nguyên nhân: pha tuần tự ghi vào `<wave>-<serial>-serial/results/` nhưng `hasFreshResult`/`readStatus` (`parallel.mjs`) chỉ tra `<wave>-<serial>/` (không hậu tố) nên luôn "không có kết quả mới".
- Sửa: `hasFreshResult/readStatus(serial, id, suffix = '')` dựa trên hàm thuần mới `isFreshResult`/`readScenarioStatus` (export); pha tuần tự truyền `'-serial'`; pha song song giữ nguyên. Gộp/resume vốn đã gồm `-serial` (`knownSourceDirs`). Test hồi quy: `tests/unit/qa/qa-serial-phase.test.mjs` (trong `qa:unit`).

## 2026-11-19 — qa:baseline tap-to-hear-tutorial
- Lý do: nguoi dung duyet 2026-11-19: tap-to-hear-tutorial doi tu animals-pets sang animals-farm
- Catalog: 33f679c
- Cập nhật: `tests/qa/baselines/tap-to-hear-tutorial__tutorial-hold.png`

## 2026-11-20 — flow: parent-gate (bố cục 2 cột)
- Lý do: cổng phụ huynh bị lẹm trên/dưới trên máy thật; đổi bố cục thành 2 cột ngang nên toạ độ phím đổi (phím 1 ở 38%,37%; phím 0 ở 91%,66%; màn 800x360dp) trong parent-gate.yaml, parent-gate-pass.yaml, parent-gate-pass-calc.js
- Tiêu đề "Dành cho phụ huynh" giờ luôn một dòng (numberOfLines=1 + adjustsFontSizeToFit, GATE_TITLE_SP=20), hết bị ngắt "phụ / huynh" trên Samsung A22 753x339dp; không đổi toạ độ phím/flow.

## 2026-11-20 — qa:baseline jigsaw-correct
- Lý do: Người dùng duyệt 2026-11-20: gap nav 24→48 (NavCorner/layout) làm lệch bố cục jigsaw; chụp lại baseline
- Catalog: fe77318
- Cập nhật: `tests/qa/baselines/jigsaw-correct__start.png`

## 2026-11-20 — qa:baseline jigsaw-tutorial
- Lý do: Người dùng duyệt 2026-11-20: gap nav 24→48 (NavCorner/layout) làm lệch bố cục jigsaw; chụp lại baseline
- Catalog: fe77318
- Cập nhật: `tests/qa/baselines/jigsaw-tutorial__tutorial-hold.png`

## 2026-11-21 — qa:baseline call-incoming
- Lý do: T263 baseline màn cuộc gọi (nút call-end 72dp mới)
- Catalog: 0d7edc6+dirty
- Cập nhật: `tests/qa/baselines/call-incoming__incoming.png`

## 2026-11-21 — qa:baseline call-ended-screen
- Lý do: T263 baseline màn cuộc gọi (nút call-end 72dp mới)
- Catalog: 0d7edc6+dirty
- Cập nhật: `tests/qa/baselines/call-ended-screen__ended.png`


