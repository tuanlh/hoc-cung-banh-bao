# Thư viện kịch bản QA (`tests/qa/`)

Khung kịch bản UI/QA tự động cho app. Công cụ chính: Maestro 2.x (xem spike T140 trong `specs/001-learning-games-mvp/quickstart.md`). Catalog `scenarios.yaml` độc lập công cụ; phần đo (R1–R15) do node trong `tools/qa/`.

## QA nhanh hằng ngày — `npm run qa` (dùng cái này trước tiên)

Một lệnh, hai lớp chạy song song, mọi việc kết thúc bằng PASS hoặc FAIL (không có "chưa đo/bỏ qua").

1. **Không cần máy**: `tsc`, `lint`, `jest`, `content:validate`, `qa:unit`. Trong jest có `tests/unit/sim/` giả lập chơi **hết mọi game của
   mọi bài** bằng component và nội dung thật: chạm sai không thua, chơi được tới hết, đủ ảnh/âm thanh, không lời giới thiệu, để yên
   nhắc tối đa một lần và app không tự làm hộ (~20–40 giây). Chỉ chạy lớp này: `npm run qa:headless`.
2. **Trên emulator** (`tools/qa/fast/`, không dùng Maestro): build e2e `--fast` (chỉ khi mã nguồn/asset đổi), mở QA_A/B/C
   (`-no-snapshot -no-boot-anim -no-audio -read-only`, dùng lại máy đang chạy), cài APK khi md5 khác, rồi chia việc qua hàng đợi chung:
   chơi mỗi loại game bằng `input tap/swipe/motionevent` thật (thử một lần chạm sai trước), trọn một bài 3 game, để yên đúng 1 lời nhắc
   (R10), và chụp sảnh/chủ đề/album/ăn mừng/nghỉ/gọi cô/video. Mỗi thao tác kiểm R1–R3; cả lượt bắt crash, ANR, lỗi JS, thiếu asset.
   Toạ độ do app tự báo: deep link có `report=1` thì mỗi `QaTarget` in vị trí pixel ra logcat (`QA_EVT targets`).

| Cờ | Việc |
|---|---|
| `--headless` / `--device-only` | chỉ chạy một lớp |
| `--only play-jigsaw,screen-lobby` | chỉ các việc này trên máy |
| `--failed` | chạy lại đúng các việc trên máy đã FAIL ở lượt trước |
| `--variant 1` | đổi bài đại diện cho mỗi loại game (xoay vòng phủ nội dung) |
| `--avds QA_A` / `--keep-emulators` / `--rebuild` | chọn máy / không đóng emulator do lượt này mở / ép build lại |
| `--sizes all` hoặc `--sizes small,tab10` | thay lượt thường bằng lượt **nhiều cỡ màn** (xem dưới) |

### Nhiều cỡ màn — `npm run qa -- --sizes all` (chạy khi đổi bố cục, toạ độ chạm hoặc màn hình)

Lượt thường chỉ chạy ở cỡ tham chiếu A22 (800×360dp). `--sizes` chạy lại bộ việc nhạy bố cục (`SIZE_SWEEP_IDS` trong
`tools/qa/fast/plan.mjs`) ở: `small` 640×360, `tab10` 1280×800, `tab43` 1024×768, `fold` 840×700, `port` 800×1280 dọc
(`PROFILES` trong `tools/qa/env.mjs`), cộng các việc `@resize` (bắt đầu dọc, xoay ngang sau thao tác đúng đầu tiên app đã nhận rồi chơi tới hết).
Ngưỡng 96dp/24dp tính theo dp logic của sân khấu ảo (app báo hệ số `k`), kèm sàn **72dp vật lý**. Trần cả lượt 20 phút.
Sau `--sizes`, chạy lại phần lỗi bằng `npm run qa -- --device-only --sizes all --failed`.

Lưu ý khi soi ảnh: `screencap` trên máy ảo có thể chụp thiếu một mảng nền vẽ GPU khi màn đang đứng yên, hoặc chụp khung
hình cũ ngay sau khi xoay. Nghi ngờ thì đối chiếu bằng `adb shell screenrecord` (đúng cái màn hình đang hiện).

Kết quả: `.qa-out/fast/<giờ>/{report.md,report.json,sheets/*.jpg,logcat-*.log}`. **Phải mở `sheets/` xem bằng mắt** khi thay đổi giao diện:
máy không chấm được "đẹp hay xấu". Trần: mỗi việc có hạn riêng + dừng sau 30 giây đứng im, cả lượt 12 phút (`QA_FAST_CAP_MIN`).

**Bộ Maestro đầy đủ bên dưới** (`qa:parallel`, `qa:final`, baseline pixel, video, bot) chỉ chạy trước đợt phát hành. APK `--fast` không bật
R8, nên bản release phải build và mở thử riêng. Baseline pixel cũ đã lỗi thời sau đợt đổi giao diện 2026-11-26: chạy `qa:baseline` lại
trước lượt phát hành kế tiếp.

Spec 003 (2026-11-26): `scenarios.yaml` và `flows/` đã được ánh xạ lại theo ma trận game mới (mới kiểm tĩnh bằng `qa:unit`, **chưa chạy lại trên máy**).
Các game kéo-thả mới (catch-gift, drive-path, train-load, sort-baskets, phonics-pair, stack-tower) chưa có hook `after` cho Maestro; `npm run qa` chạm/kéo được tất cả.

## Môi trường
- `tools/qa/env.mjs` đặt `JAVA_HOME` (jbr Android Studio), `ANDROID_HOME`, PATH (jbr\bin, platform-tools, `C:\tools\maestro\bin`). Trong shell tay: thêm các đường dẫn này vào PATH.
- Build: `node tools/qa/build.mjs --flavor dev|e2e|release` (tự chạy `tools/qa/sync-bb.ps1` đồng bộ sang `C:\bb`). Flavor `e2e` đặt `EXPO_PUBLIC_E2E=1` (bật deep link QA + testID ngữ nghĩa).
- Mỗi lượt cần `adb shell pm clear com.banhbao.hoccung` (xoá tiến độ/cài đặt để lặp lại được). `snap.mjs` làm sẵn (tắt bằng `--no-clear`, mặc định vẫn clear). Hết giờ chơi 30 phút -> màn Rest: flow qua `_lib/open-qa.yaml` mặc định gửi `limit=off` nên KHÔNG bị khoá (chỉ `system/session-lock.yaml` dùng giới hạn thật vì không đi qua open-qa).

## Cách chạy
| Lệnh | Việc |
|---|---|
| `npm run qa:smoke` | Tag `smoke`, ~1–2 phút |
| `npm run qa:wave -- --wave W3` | Tag `per-wave` cho đợt W3, ra `.qa-out/W3/` |
| `npm run qa:final` | Tag `final` (đầy đủ) |
| `npm run qa:collect` | QA-FINAL: GOM kết quả nhiều wave thành báo cáo cuối, không cần thiết bị (xem "QA-FINAL: gom kết quả") |
| `npm run qa:scenario <id> [id...]` | Theo id kịch bản |
| `npm run qa:snap -- --only <chuỗi> --list` | Lọc theo id; `--list` chỉ liệt kê, không cần thiết bị |
| `npm run qa:video -- --by-id <id>` | Quay video (screenrecord cắt 170s) + contact sheet ffmpeg + gfxinfo (R13) |
| `npm run qa:bot -- stress`, `monkey`, hoặc `all` | Bot đập loạn ~10 chạm/giây + monkey + quét FATAL/ANR (R14). Tuỳ chọn: `--multi 2..3` (stress đa điểm chạm song song), `--pinch <pct>` (monkey 2 ngón), `--seeds 1,2,3` (nhiều seed tuần tự, mỗi seed một pha), `--out <file>` (ghi thêm JSON UTF-8) |
| `npm run qa:validate` | Kiểm schema catalog (`tools/qa/validate-scenarios.mjs`; `tests/qa/validate-scenarios.mjs` là shim) |
| `npm run qa:coverage` | `tools/qa/coverage.mjs`: gameType↔flow, bài↔kịch bản, testID flow↔src, catalog↔flow |
| `npm run qa:assets` | `tools/qa/check-assets.mjs` (R8: ảnh trong suốt, không halo viền) |
| `npm run qa:gate` | jest + validate + coverage + smoke |

Kết quả: `.qa-out/<wave>/{report.md,summary.json,results/,infra/,sheets/,runs/}` (gitignore). Chạy tay một flow: `maestro test -e scenarioId=x -e game=count --test-output-dir=.qa-out/tmp tests/qa/flows/<...>.yaml`.

## Độ tin cậy, timeout, thời gian
- **Gộp kết quả:** `results/<id>.json` của lần chạy trước trong CÙNG thư mục wave được giữ; `report.md`/`summary.json` luôn tính trên mọi `results/*.json` (cột "Lần chạy": `lần này` hoặc thời điểm cũ). Chạy một phần (`--by-id`) không làm mất kết quả khác. Muốn báo cáo sạch: đổi `--wave`/`--out` hoặc xoá `results/`.
- **Thời gian:** mỗi `results/<id>.json` có `timing {startedAt, totalMs, steps}` (`pmClearMs, maestroMs, midMs, midMaestroMs, midMeasureMs, hierarchyMs, screencapMs, densityMs, logcatMs, checksMs, dragHookMs, profileMs`; các bước cộng dồn, `midMs` bao gồm `midMaestroMs`+`midMeasureMs`). Console in `[t=+12.3s] bước`; `report.md` có mục "Thời gian" (bảng, tổng, top chậm). `video.mjs`/`bot.mjs` in `timing`/`elapsedMs` từng pha.
- **Timeout** (hết giờ -> lỗi rõ ràng kèm lệnh, không nuốt): adb 30s; `maestro hierarchy` 60s; ffmpeg 120s; `maestro test` timeout động (xem "Kiểm soát treo"; trần 15 phút, `--scenario-timeout <phút>`/`QA_SCENARIO_TIMEOUT_MIN` ghi đè); monkey 10 phút; dừng screenrecord 15s rồi kill; build TỐI ĐA 7 phút cho cả build (`QA_BUILD_TIMEOUT_MIN`, mặc định 7; quá trần = bất thường, exit 7 + chẩn đoán, KHÔNG tăng trần cho qua).
- **Bảo vệ thiết bị:** trước mỗi kịch bản kiểm `adb get-state`; mất -> `adb wait-for-device` tối đa 60s; vẫn mất -> DỪNG wave (exit 4), kịch bản chưa chạy KHÔNG ghi kết quả, results cũ giữ nguyên. Kịch bản lỗi do thiết bị (maestro.log rỗng, `device not found`, `Device server died`, adb timeout) có status `infra-error` (không phải fail của game), thử lại 1 lần nếu thiết bị còn sống, hiển thị riêng trong report; nếu đã có kết quả thật cũ thì infra-error chỉ ghi vào `infra/<id>.json`, không đè. Exit code: 1 = có fail, 3 = chỉ có infra-error, 4 = wave bị dừng.

## Kiểm soát treo, ngân sách, tiến độ
- **Stall watchdog**: `maestro test` không ghi dòng log/ảnh mới (mtime/kích thước `maestro.log` + thư mục test-output) trong `QA_STALL_MS` (mặc định 180s; một lệnh Maestro chờ tối đa 15s nên rộng) -> thu bằng chứng, kill cây tiến trình, `failClass:'stall'`, retry 1 lần (theo ngân sách retry). Host ngủ không tính. Ngoại lệ: `session-lock` (chờ 300s im lặng) ngưỡng 420s. Bước chờ im lặng dài khác trong flow phải <= ngưỡng hoặc thêm ngoại lệ `stallMsFor` trong `snap.mjs`.
- **Timeout động**: `max(300s, 3 x trung vị lịch sử của chính kịch bản | 3 x ước lượng theo loại)`, trần 15 phút; `--scenario-timeout <phút>` / `QA_SCENARIO_TIMEOUT_MIN` ghi đè. Giá trị hiệu lực in ở đầu mỗi kịch bản và nằm trong `results/<id>.json` (`timeoutMs`, `timeoutSource`).
- **Ngân sách wave** (`qa:parallel --budget-min N`, `QA_WAVE_BUDGET_MIN`; mặc định max(20 phút, 1,5 x ETA); `0` = không giới hạn). Lúc bắt đầu in ETA (tổng ước lượng ÷ số máy + pha tuần tự) và ngân sách; sau đó in dòng tiến độ mỗi kịch bản xong và mỗi 2 phút (done/total, đã chạy, ETA còn, mỗi máy đang chạy gì bao lâu). Hết ngân sách: không bắt đầu kịch bản mới, chờ kịch bản đang chạy tối đa 2 phút rồi kill; phần còn lại ghi "CHƯA CHẠY" trong report (không PASS), exit code 5 (4 nếu máy mất, 1 nếu có fail). Chỉ áp cho hàng đợi động (không áp cho `--static`).
- **Tiến độ sống**: `.qa-out/<wave>/progress.json` (cập nhật mỗi 5s và mỗi sự kiện: trạng thái từng máy, kịch bản hiện tại, lần hoạt động cuối, cờ `stalled`, done/failed/pending, ETA). Xem bằng `npm run qa:status -- <wave> [--out dir] [--json]`; cảnh báo nếu file cũ >60s khi chưa kết thúc (tiến trình wave có thể đã chết).
- **Watchdog máy** (`parallel.mjs`): shard của một máy không có hoạt động (log/ảnh) > 2 x timeout hiệu lực -> kill shard, trả kịch bản về hàng đợi, dọn driver (`adb forward --remove-all` + force-stop), máy nghi hỏng; không hồi phục hoặc bị kill 2 lần -> bỏ máy khỏi wave (exit 4). Kịch bản bị watchdog kill 2 lần -> "chưa chạy".
- **Mọi lệnh đồng bộ có timeout**: `run()` mặc định adb 30s, maestro 120s, khác 10 phút; taskkill 15s; git 30s; check-voice 120s (ASR 90 phút, `QA_ASR_TIMEOUT_MIN`); leak-check 30 phút; build 7 phút (quá -> kill cây + chẩn đoán, exit 7).
- **Quy tắc 5 phút (checkpoint)** — mọi lượt `qa:parallel` (hàng đợi động) được giám sát: cứ `QA_CHECKPOINT_MS` (mặc định 300000 = 5 phút; hoặc `--checkpoint-min=<phút>`) kiểm tra MỘT lần xem trong cửa sổ đó có đạt tiến độ mong muốn không; chưa đạt hoặc có lỗi thì phải điều tra và sửa NGAY rồi mới chạy tiếp, không để chạy cả lượt vài tiếng mới điều tra.
  - **Đọc dòng `CHECKPOINT`** (lọc bằng `grep CHECKPOINT` / `Select-String CHECKPOINT`): `CHECKPOINT #n wave=W t=+5m00s xong 8/40 | tiến độ 420s/600s kỳ vọng (70% >= 60%) | sự cố 0 | OK | máy: A: <kịch bản> 2m10s; B: rảnh`. "Tiến độ" = tổng giây ước tính (số đo lịch sử hoặc ước lượng theo loại, `lib/schedule.mjs`) của kịch bản ĐÃ XONG so với `X% x (thời gian trôi qua x số máy làm việc)`; X = `QA_CHECKPOINT_MIN_RATIO` (mặc định 60; pha tuần tự tính 1 máy). Mỗi chu kỳ ghi thêm `.qa-out/<wave>/checkpoint-<n>.json` (thời điểm, xong/tổng, tiến độ, trạng thái từng máy gồm đang chạy gì/bao lâu/stall, sự cố trong cửa sổ). Wave ngắn hơn chu kỳ vẫn in 1 dòng `CHECKPOINT #1 (cuối)`.
  - **MISS** khi: (a) tiến độ < ngưỡng; hoặc (b) có sự cố trong cửa sổ: FAIL, timeout, stall (kể cả watchdog), infra-error, máy mất (retry chỉ ghi chú); hoặc (c) cả cửa sổ không kịch bản nào xong. Ngoại lệ của (c): mọi máy đang chạy kịch bản chưa vượt timeout động và chưa stall -> ghi "đang chạy hợp lệ", không MISS (trừ khi có sự cố loại (b)).
  - **`--on-miss=stop` (mặc định)**: ngừng phát kịch bản MỚI (kịch bản đang chạy tự kết thúc, vẫn có timeout/watchdog), in `CHECKPOINT-MISS wave=... <lý do> | chậm nhất: <id>@<máy> ...`, ghi `checkpoint-miss.json` (lý do, chẩn đoán sơ bộ: kịch bản chậm nhất, lỗi, thiết bị có vấn đề; sau khi wave dừng có thêm `notRun` và `rerunCommand`), gộp report (kịch bản chưa chạy = "CHƯA CHẠY") và thoát **exit 6**. `--on-miss=warn`: chỉ in cảnh báo, wave chạy tiếp. Chỉ tắt hẳn bằng `--no-checkpoint` (không nên).
  - **Điều tra rồi chạy tiếp (`--resume`, KHÔNG chạy lại từ đầu)**: quy trình `MISS -> điều tra -> sửa -> --resume`. (1) Đọc `checkpoint-miss.json` + `<out>/<wave>-<serial>.log` + `evidence/` của kịch bản lỗi, tìm nguyên nhân gốc. (2) Sửa (khung QA, flow, app hoặc thiết bị; đổi app thì build + cài lại). (3) Chạy đúng lệnh in ở dòng `CHECKPOINT-MISS` / trường `rerunCommand`: `npm run qa:parallel -- --devices A,B --wave <cùng wave> --resume` (kèm `--tag/--only/id` gốc; bỏ trống thì lấy từ `<out>/<wave>/run-args.json`).
    - **Ví dụ 9/10**: 10 kịch bản, đã chạy xong 9 (PASS) thì checkpoint bắt lỗi ở kịch bản thứ 10 -> wave dừng, exit 6. Sau khi sửa, `--resume` in `RESUME: giữ 9 PASS, chạy lại 1 (chưa chạy 0, lỗi 1)` và CHỈ chạy kịch bản thứ 10. Nếu lúc MISS mới xong 7 PASS + 1 FAIL + 2 chưa chạy thì resume chạy 3 (FAIL + 2 chưa chạy), giữ 7 PASS.
    - **Quy tắc**: kết quả hợp lệ = `pass` (kể cả PASS flaky) -> GIỮ NGUYÊN (không xoá/ghi đè, giữ `attempts[]` và bằng chứng; kịch bản được chạy lại thì bằng chứng cũ được cất sang `runs/<id>.run<n>`). Chạy lại: chưa chạy, `fail`, `review`, `infra-error`/timeout/stall chưa PASS. Kịch bản video không có `results/` nên PASS của nó ghi trong `runs.json`. Kịch bản đang chạy dở lúc MISS tự kết thúc như thường; bị kill thì là "chưa chạy", không bao giờ ghi PASS giả; `--rerun` bị kill được mang sang lượt sau.
    - **Gộp toàn wave**: `report.md`/`summary.json`/`progress.json` phản ánh cả cũ + mới (tổng đúng; trùng id lấy lượt chạy SAU; `waveMs` = thời gian tường CỘNG DỒN các lượt; mục "Các lượt chạy (resume)" liệt kê "đã chạy ở lượt 1/2/…"). `checkpoint-<n>.json` đánh số tiếp (không ghi đè), `checkpoint-miss.json` cũ được cất thành `checkpoint-miss.run<k>.json`. ETA, `--budget-min` và hàng đợi LPT chỉ tính cho PHẦN CÒN LẠI của lượt. Sổ cái lượt: `<out>/<wave>/runs.json` (lượt, dấu vân tay, id đã chạy/chưa chạy); tham số gốc: `run-args.json` (`--budget-min` không kế thừa).
    - **Đổi bản app giữa các lượt**: mỗi lượt ghi dấu vân tay bản app (md5 bundle của lượt build gần nhất thành công trong `.qa-out/build-log.jsonl`; thiếu thì size+mtime APK; thiếu nữa thì `adb dumpsys package` versionCode+lastUpdateTime máy chuẩn) và hash catalog, đóng dấu lên từng `results/<id>.json` (`runIndex`, `runFingerprint`). `--resume` thấy dấu vân tay khác lượt trước thì in CẢNH BÁO, vẫn GIỮ PASS (mặc định) và đánh dấu "PASS ở bản app cũ (fingerprint X)" trong report. Muốn chạy lại có chủ ý: `--rerun <id...>` hoặc `--rerun-pass-older-than-build` (mọi PASS chạy ở bản khác bản hiện tại). Không bao giờ tự chạy lại hàng loạt; vân tay không xác định/wave cũ không có dấu thì coi PASS là hợp lệ.
    - **An toàn**: từ chối (exit 2) nếu lượt trước còn sống (`progress.json` chưa `finished`, pid còn và cập nhật < 15 phút) hoặc còn tiến trình `snap.mjs` mồ côi của wave; `snap.mjs` chạy tay vào cùng tên wave đang chạy cũng bị từ chối. Wave không tồn tại -> exit 2. `--dry-run` in kế hoạch resume, không ghi gì và không gọi adb.
  - **`qa:status -- <wave>`** in thêm checkpoint gần nhất và MISS (kèm lệnh chạy lại).
  - **Chưa có checkpoint**: `snap.mjs` chạy tay (đơn máy, không qua `qa:parallel`) — muốn có checkpoint hãy chạy `qa:parallel --devices <1 serial>`; `bot.mjs`/`video.mjs` (chỉ có timeout từng lệnh, không có dòng tiến độ định kỳ); `qa:parallel --static` (không có tiến độ chi tiết).
- **Trần build 7 phút** (`tools/qa/build.mjs`, env `QA_BUILD_TIMEOUT_MIN`, mặc định 7, tính cho CẢ build gồm sync+gradle+cài): quá trần là bất thường -> kill cả cây tiến trình, in và ghi `.qa-out/build-diagnosis-<ts>.txt` (40 dòng cuối log, tiến trình java/node/ninja/cmake/gradle còn sống, đĩa trống, `adb devices`, đường dẫn dài nhất dưới `C:\bb\android` (cảnh báo >240), thời gian từng giai đoạn, gợi ý: Gradle daemon treo, thiết bị offline, đường dẫn dài, hết đĩa), exit **7**. Điều tra và sửa nguyên nhân, KHÔNG tăng trần cho qua. `build-log.jsonl` có thêm `phases {syncS, cleanS, gradleS}`, `timedOut`, `timeoutMin`; log đầy đủ ở `.qa-out/build-<ts>.log`.

## Chạy song song nhiều emulator (`qa:parallel`)
- **Tạo 2 AVD clone** (không đụng `Medium_Phone`): tạo thư mục `%USERPROFILE%\.android\avd\QA_A.avd\` chỉ chứa bản sao `config.ini` của `Medium_Phone.avd`, sửa `AvdId=QA_A`, `avd.ini.displayname=QA_A`, `hw.cpu.ncore=4`, `hw.ramSize=4096` (4 GB, gần máy thật hơn; giữ màn hình/gpu), và file `%USERPROFILE%\.android\avd\QA_A.ini` (`avd.ini.encoding=UTF-8`, `path=%USERPROFILE%\.android\avd\QA_A.avd`, `path.rel=avd\QA_A.avd`, `target=android-37.0`). Tương tự `QA_B`. `emulator -list-avds` phải thấy cả hai. Userdata trống nên lần đầu boot nguội.
- **Khởi động** (mỗi máy một cổng): `emulator -avd QA_A -port 5556 -no-snapshot -no-boot-anim -no-audio -read-only` và `-avd QA_B -port 5558 ...` (serial `emulator-5556`, `emulator-5558`). `-read-only` cho phép nhiều bản cùng AVD, không lưu trạng thái. Sau boot: `adb -s <serial> install -r app-release.apk` (e2e) cho từng máy; chạy `adb -s <serial> shell settings put secure immersive_mode_confirmations confirmed` để tắt hộp thoại "Viewing full screen" (AVD mới tạo hay hiện, làm R4 fail). Tắt: `adb -s <serial> emu kill` từng máy.
- **Lệnh:** `npm run qa:parallel -- --devices emulator-5556,emulator-5558 --wave <tên> <id> [id...]` (hoặc `--tag`/`--only`). Mỗi shard là một tiến trình `snap.mjs` detached (sống tiếp nếu tiến trình cha chết) với wave `<wave>-<serial>`, log `.qa-out/<wave>-<serial>.log`; xong thì gộp vào `.qa-out/<wave>/{report.md,summary.json}` (cột Máy, thời gian tường vs tổng tích luỹ). `--merge-only` gộp lại từ các thư mục đã có; `--dry-run` chỉ in kế hoạch. Nhóm video, `*-idle`, `lobby-hint-arrow` (đo thời điểm/độ mượt) mặc định chạy SAU CÙNG, tuần tự trên máy chuẩn (`--standard`, mặc định máy đầu); `--parallel-all` tắt tách nhóm. Máy mất trước khi chạy -> dừng (exit 4), không ghi kết quả.
- **Thủ công từng máy:** `snap.mjs --device <serial> --shard i/N` (i từ 1; LPT theo trung vị 3 lượt hợp lệ gần nhất trong `results/*.json`, thiếu số đo thì ước lượng theo loại (không còn round-robin)). Từ nay có ≥2 thiết bị adb mà không `--device`/`QA_DEVICE` thì snap/video/bot/drag báo lỗi (không tự chọn emulator-5554). File flow tạm là `.run-<serial>-<id>.yaml`.
- **Maestro song song:** 2 `maestro --device A/B test` cùng lúc chạy đúng từng máy, không thấy `adb forward`, không đụng cổng. Vẫn CẤM 2 maestro trên CÙNG một máy. Nếu driver chết (`Device server died` ngay `deviceInfo`), `adb shell am force-stop dev.mobile.maestro dev.mobile.maestro.test` rồi chạy lại.
- **Lưu ý:** `snap.mjs --help` in hướng dẫn; tham số đầu tiên không có cờ bị coi là tên wave và phải hợp lệ (chữ/số/._-); cờ lạ -> lỗi.

## Chạy wave dài: keep-awake, retry, bằng chứng
- **Host ngủ làm hỏng wave** (T127: Windows ngủ S3 ~21 phút làm 2 kịch bản FAIL "Hết thời gian 900000ms"). snap.mjs/parallel.mjs tự bật **keep-awake** (PowerShell con gọi `SetThreadExecutionState`; không đổi powercfg; tự tắt khi wave xong/tiến trình chết). Tắt: `--no-keep-awake` hoặc `QA_KEEP_AWAKE=0`. Vẫn nên cắm điện và tắt "ngủ" khi chạy qua đêm.
- **Phát hiện suspend**: heartbeat 5s; hai nhịp cách >60s coi là host ngủ (`QA_SUSPEND_GAP_MS`/`QA_HEARTBEAT_MS`). Lượt đó: `suspended: true`, `suspendedMs`; timeout 15 phút chỉ tính thời gian chạy thực; lượt lỗi trong lúc ngủ = `infra-error` và tự retry; thời lượng của lượt đó không dùng để chia việc.
- **Retry có giới hạn**: infra (gồm `DeviceServerDiedException`/`UNAVAILABLE` của driver Maestro, `maestro hierarchy` không ra JSON, app ở launcher trong 120s sau khi thức) và timeout thật được chạy lại; tối đa 2 lần chạy/kịch bản, tối đa max(3, 15%) số kịch bản/wave (wave nhỏ vẫn được tối thiểu 3 retry). Fail game KHÔNG retry. Trước retry: `adb forward --remove-all` + force-stop `dev.mobile.maestro(.test)`. Tắt `--no-retry`; trần tuyệt đối `--retry-budget <n>`. Pass sau retry hiện "PASS (flaky, attempt 2)".
- **Bằng chứng**: `.qa-out/<wave>/evidence/<id>/attempt-N/` (screen.png, ui.xml, logcat.txt, logcat-crash.txt, exit-info.txt, focus.txt, maestro.log); `results/<id>.attempt-N.json` từng lượt, `results/<id>.json` lượt cuối + `attempts[]`.
- **Chạy lại vào đúng wave**: `node tools/qa/snap.mjs --device <serial> --wave T127-emulator-5558 --only review-things-toys[,id2]` (hoặc `--by-id <id> --wave ...`; tên wave chỉ gồm chữ/số/._-, sai -> lỗi chứ không rơi vào `adhoc`).
- **Hàng đợi động**: `qa:parallel` mặc định để các máy rút kịch bản kế tiếp theo thứ tự LPT (thời lượng giảm dần); `--static` quay lại chia tĩnh. Video/`*-idle`/`lobby-hint-arrow` vẫn chạy tuần tự sau cùng trên máy chuẩn. Ngân sách retry max(3, 15%) áp cho cả wave (parallel cấp "giấy phép retry" cho từng tiến trình).
- **Rủi ro còn lại**: host ngủ trong đoạn đồng bộ (adb) ngoài runAsync chỉ được monitor toàn wave phát hiện (heartbeat), không dừng được; `--static` hoặc snap chạy tay mỗi tiến trình tự tính 15% theo số kịch bản của nó.

## R4/R5 trên mọi màn + chọn kịch bản chưa đo (T132, SC-005)
- R4 (chữ ngoài allowlist/tiếng Việt) và R5 (<= 4 nhãn) chỉ xét node thuộc app: node `com.android.systemui:`/launcher bị loại (package suy từ resource-id vì maestro hierarchy không có `package`). Dump lúc app không ở foreground => FAIL `app-not-foreground` (chạy lại, đừng coi là lỗi nội dung). 'A a' (chữ hoa + thường cùng chữ) hợp lệ.
- Vùng phụ huynh (system-parent-gate*) KHÔNG đo R4/R5 (chữ tiếng Việt hợp lệ).
- Chọn kịch bản chưa đo: `npm run qa:missing -- R4 R5 [--build-current] [--json]` (id/dòng ra stdout, tổng ra stderr; dùng `node tools/qa/missing-checks.mjs ...` nếu cần stdout sạch cho pipe). `--build-current`: lượt của bản app cũ cũng tính là chưa đo. Chạy lại đúng các id đó: `npm run qa:parallel -- --devices <serial,...> --wave <w> $(node tools/qa/missing-checks.mjs R4 R5 2>/dev/null)` (id là đối số vị trí của qa:parallel).

## Đo thời lượng bài "bé chậm" (T131, SC-013)
- Kịch bản `lesson-slow-{hello,animals,fruits-food,things-toys,numbers,alphabet,animals-video}` (tag `slow-kid`, KHÔNG thuộc per-wave/final/smoke): flow `flows/lessons/play-lesson-slow.yaml` chơi trọn 3 game + 2 màn chuyển, nghỉ `think` ms (mặc định 3000) trước MỖI lần chạm đúng (`_lib/finish-lesson.yaml`, env `think`/`wrong`; `think` vắng/0 = hành vi cũ). `wrong: 1` thêm 1 lần chạm `target-wrong-1` (nếu game có) mỗi màn — chưa bật ở kịch bản nào (chưa kiểm chứng trên emulator). Không resume, không chụp giữa bài (chỉ 1 ảnh ở celebration, sau khi bài xong).
- `snap.mjs` ghi sự kiện QA_EVT thô của lượt đầy đủ vào `.qa-out/<wave>/runs/<id>/qa-events.json` (`{scenarioId, events}`).
- Đo: `npm run qa:durations -- --wave <wave>[,w2] [--prefix lesson-slow-] [--soft-sec 90] [--out file.json]` (hoặc truyền đường dẫn `qa-events.json`). Mốc: game 1 = `qa_launch` -> `game_end[0]`; game k>1 = `transition_end[k-1]` -> `game_end[k-1]`; chuyển = `transition_end - transition_start`; bài = `game_end` cuối - `qa_launch`. In bảng + trung vị + tối đa; >90s/game chỉ là ghi chú (hướng dẫn mềm, không fail).
- Chạy: `npm run qa:parallel -- --devices <1 serial> --wave slow1 --tag slow-kid` (ưu tiên 1 máy: chạy song song làm CPU tranh nhau, số đo lệch). Kịch bản `lesson-slow-*` có ước lượng 300s => timeout động 3x chạm trần 15 phút.
- Đây là chỉ số thay thế do bot đo (gồm độ trễ Maestro mỗi lần chạm ~1–2s), KHÔNG phải thời gian bé thật (bé thật = H3).

## Việc tăng tốc sau (chưa làm)
- `finish-lesson` chờ hụt: tổng ~390s trên 41 kịch bản (các flow lesson-full hụt ~18 lần x 1,7s).
- `dragHook` ~95–111s mỗi review kéo thả vì mỗi vòng gọi `maestro hierarchy` 2 lần (~7s/lần).

## Đo đạc
**Đo giữa lúc chơi (`mid-*`):** flow game gọi `_lib/snap-mid.yaml` (chụp ảnh `<id>__mid-ready` sau khi game sẵn sàng, `mid-wrong` sau chạm sai; mỗi lần đứng yên ~6s). `snap.mjs` chạy `maestro test` bất đồng bộ, thấy ảnh `mid-*` mới là lấy ngay hierarchy + screencap rồi chạy R1–R5, R7 cho snapshot đó (kết quả `res.snapshots[] {step, checks}`; vi phạm có `step`; fail nếu bất kỳ snapshot nào fail; `report.md` hiển thị gộp). `--no-mid` tắt (nếu `maestro hierarchy` song song làm hỏng flow). Game không có chạm sai trong flow (drag-match) chỉ có `mid-ready`.

Bounds/text/resource-id trạng thái cuối đọc từ **`maestro hierarchy`** (JSON). Snapshot giữa lúc chơi (`mid-*`) đọc bằng `getHierarchyAdb` (`adb exec-out uiautomator dump /dev/tty`, thử lại 3 lần, XML -> node qua `hierarchy.cjs#parseUiautomatorXml`) vì `maestro hierarchy` chạy song song với `maestro test` không ra JSON. Lưu ý: trước đây `uiautomator dump` từng lỗi "could not get idle state" khi animation liên tục; nếu mid vẫn lỗi (`hierarchyError` trong snapshot) thì dự phòng là tách flow mid làm 2 lần `maestro test` tuần tự. dp = px × 160 / density. Ảnh `takeScreenshot` 2400x1080 (emulator ngang). Checks ở `tools/qa/checks/*.mjs` (R1–R3 `touch`, R4–R5 `text`, R7 `contrast`, R15 `pixel`, R9–R12 qua `lib/events.cjs`, R13/R14 qua `lib/perf.cjs`); phần thuần có jest ở `tests/unit/qa-tools/`.

## Viết kịch bản mới
1. Viết flow trong `flows/{smoke,games,lessons,review,lobby,system}/<tên>.yaml`: khai báo `env:` mặc định (= `params` của kịch bản, thêm `scenarioId`), mở đầu bằng `runFlow` tới `_lib/open-qa.yaml` (truyền lại env).
2. Thêm mục vào `scenarios.yaml` (id, title, flow, params, profile, type, links, rubric, baseline, tags, owner; tuỳ chọn `expect: { targets: some|none, R2|R3|R5|R7: some|none }` = kỳ vọng có/không có mục tiêu (mặc định theo `params.screen`; `some` mà đo 0 ở mọi phép đo => FAIL, `none` mà đo 0 => N/A, hiện `N/A` trong report; validator báo lỗi nếu rubric có R2/R3/R5/R7 mà không suy ra được), tuỳ chọn `after` = hook node: `drag-correct-all`, `drag-wrong` cho drag-match).
3. `npm run qa:validate && npm run qa:coverage`.
4. Ghi vào `CHANGELOG.md`.

Mẫu flow (xem `flows/games/find-it.yaml`):
```yaml
appId: com.banhbao.hoccung
env: { scenarioId: unknown, screen: game, game: find-it, lesson: fruits-find, seed: '1', tutorial: skip, anim: off }
---
- runFlow:
    file: ../_lib/open-qa.yaml
    env: { screen: "${screen}", game: "${game}", lesson: "${lesson}", seed: "${seed}", tutorial: "${tutorial}", anim: "${anim}" }
- runFlow: { file: ../_lib/tap-target.yaml, env: { target: target-correct } }
- runFlow: { file: ../_lib/shot.yaml, env: { scenarioId: "${scenarioId}", step: after-correct } }
```

## Quy ước tên
- Ảnh: `<scenarioId>__<step>.png`; baseline ở `tests/qa/baselines/<scenarioId>__<step>.png` (liệt kê `step` trong `baseline:` của catalog; chưa có file = R15 báo "no-baseline").
- id kịch bản: `[a-z0-9-]+`. Flow game: `flows/games/<gameType>.yaml` (đúng), `<gameType>-wrong`, `-idle`.
- Kịch bản game: `<gameType>-correct|wrong|idle`; bài: `lesson-<lessonId>`; sảnh: `lobby-<progress>`.

## Quy ước testID
Marker màn (chỉ ở chế độ QA, view 1x1, sau khi màn ổn định): `screen-lobby`, `screen-topic`, `screen-game`, `screen-celebration`, `screen-rest`, `screen-album`, `screen-parent`, `screen-gallery`, `screen-unsupported`; khi chuyển giữa các game: `screen-transition`. `open-qa` chờ `screen-<screen>`; với `screen=game` chờ thêm marker `game-ready` (QaMarker trong GameHost: vòng đầu đã render + hết thoại intro, ~0,4s sau `phase=playing`; chỉ QA) rồi mới chụp `start`; flow dùng `assertVisible`/`extendedWaitUntil` trên marker (không đọc QA_EVT). Lưu ý: deep link `screen=game` (kể cả khi có `lesson`/`game`) -> `screen-game`.

Vùng chạm ngữ nghĩa (CHỈ ở chế độ QA / build e2e; đo R1–R3; đáp án KHÔNG truyền từ node qua env):

| Game | testID ngữ nghĩa |
|---|---|
| find-it, pop-balloons | `target-correct`, `target-wrong-1`, `target-wrong-2`… (đánh số theo thứ tự hiển thị) |
| tap-to-hear, count, talk-scene | CHỈ `target-correct` (vật đang hoạt động) — KHÔNG có lựa chọn sai; "chạm sai" = `point:`/vùng trống (`_lib/empty-tap.yaml`) |
| drag-match | vật kéo `target-correct`; vùng thả `target-zone-correct` / `target-zone-wrong-N` (N theo vị trí, có thể nhảy cách); phải kéo (hook `tools/qa/drag.mjs`), không `tapOn` |
| video | không có vùng chạm |

testID gốc theo item (luôn có, mọi chế độ): `item-<id>` (tap-to-hear), `choice-<id>` (find-it), `balloon-<id>` (pop-balloons), `drag-<id>` (drag-match), `obj-<i>` (count), `talk-picture` (talk-scene); mỗi `BigTouchable` thêm hậu tố `-box` cho phần tử con. KHÔNG còn quy ước `target-<itemId>`. Khác: `label-<name>` (nhãn cần kiểm R4/R5), `icon-*`, `lobby`, `topic-<id>`, `topic-map`, `lesson-<id>`, `game-host`, `celebration-next`, `rest-screen`, `parent-gate`, `key-<k>`.

Selector: `id:` là chính -> `text:`/`point:` dự phòng -> adb thuần (`adb shell input tap`). Lobby gần như không có chữ nên `text:` hiếm dùng.

## Fixture / seed — tham số deep link `banhbao://qa?...`
(Nguồn: `src/core/qa/params.ts`; giá trị sai bị app bỏ qua.)

| Tham số | Giá trị |
|---|---|
| `screen` | `lobby`, `lesson`, `game`, `review`, `transition`, `celebration`, `rest`, `gallery` |
| `lesson` | id bài thật: `hello-talk`, `hello-morning`, `fruits-1`, `fruits-find`, `animals-pets`, `animals-match`, `animals-balloons`, `numbers-count`, `toys-find`, `alphabet-1`… (xem `content/lessons/*`) |
| `game` | gameType thật: `tap-to-hear`, `find-it`, `count`, `drag-match`, `pop-balloons`, `talk-scene`, `video` (không có `tap-listen`) |

**`params.game` phải nằm trong `games[]` của `params.lesson`** (validator + `qa-scenario-content.test.mjs` kiểm; app im lặng bắt đầu ở game đầu bài nếu không có). Bài animals-pets, numbers-count, alphabet-1 có G1 = `video` (không có tap-to-hear): kịch bản tap-to-hear dùng `animals-farm`. G1 `video` không có target/chạm: flow dùng `_lib/wait-video-end.yaml` (chờ `video-game` hiện, chụp `video-mid`, chờ biến mất, trần cứng 75000ms, ~45-50s/lần) rồi `finish-lesson`; `play-three-resume.yaml` nhận `g1Id: video-game` để dùng bước này (app bị dừng ở G2, vào lại chơi từ G1 nên chờ video lần nữa). Mẫu: `flows/lessons/play-lesson-video.yaml`. Với video: R2/R3/R5 đo 0 là đúng (mặc định expect của kịch bản lesson-* đã `none`).

| `round` | vòng bắt đầu (0-based, ép về vòng cuối nếu quá lớn) — chỉ `find-it` và `pop-balloons` hỗ trợ; `tap-to-hear`, `count`, `drag-match`, `talk-scene`, `video` bỏ qua |
| `seed` | SỐ nguyên (vd `1`) để thứ tự ngẫu nhiên lặp lại (không còn `fresh`/`fixed-1`) |
| `progress` | `empty`, `mid`, `all-done`, `trophy-3` (không còn `none`) |
| `anim` | `off` (mặc định), `fast`, `real` |
| `time` | hệ số tăng tốc đồng hồ gợi ý (vd `10` -> gợi ý 0.5/0.8/2.0s), tối đa 100 |
| `hints` | `on`, `off` |
| `tutorial` | còn nhận để tương thích kịch bản cũ; app không còn tutorial (2026-11-26) |
| `scenario` | nhãn tự do (log) |
| `persist` | `1` = cho ghi tiến độ fixture xuống bộ nhớ thật |
| `limit` | `off` (mặc định của `open-qa.yaml`) = không cộng giờ chơi và mở khoá phiên cũ còn trong MMKV; `on` = giới hạn thật. Chỉ có tác dụng ở bản dev/E2E (QA bật); bản phát hành bỏ qua. Deep link trần (không qua open-qa) mặc định `on` |

## Công cụ & dự phòng
`scenarios.yaml` không phụ thuộc Maestro. Nếu Maestro hỏng: selector `id:` -> `text:`/`point:` -> script adb thuần trong `tools/qa/`.
- `npm run qa:pixel` (`tools/qa/pixel-compare.mjs`): so pixel ảnh `__final.png` của hai lượt (mặc định `--a QA0 --b QA1`), ghi `.qa-out/<b>/pixel-diff.md` và `pixel-diff/<id>__diff.png` (pixel khác tô đỏ). Ngưỡng: pass <=0.5% (R15), warn <=5%, fail >5%/khác kích thước. Không ghi đè `baselines/`.

## Còn lại
- **Cổng phụ huynh có hạn 15s kể từ lúc mount** (không reset khi bấm): flow `parent-gate*` phải nhanh. Dùng `waitToSettleTimeoutMs` nhỏ cho `swipe`/`tapOn` và `tapOn point` (tapOn id tốn ~3,4s/lần). Ba kịch bản: `system-parent-gate` (sai -> về sảnh), `system-parent-gate-timeout` (không bấm -> tự đóng), `system-parent-gate-pass` (đúng -> vùng phụ huynh).
- 4 flow cũ đã chuyển bằng `git mv` từ `tests/e2e/maestro/` sang `flows/system/` (back-blocked, parent-gate, play-lesson, session-lock); đường dẫn cũ nhắc ở T036/T046/T052 không còn đúng. Chúng dùng id cũ (`lobby`, `topic-map`, `game-host`…) và `launchApp clearState`, chưa dùng deep link QA.
- Sự kiện `QA_EVT` app phát (qaEvent, chỉ dev/E2E): `nav_ready`, `qa_launch`, `ready`, `game_ready`, `round_start` (GameHost.setHintTarget), `tap_in` (reportInteraction), `feedback` (reportAnswer), `hint_level{level 1..4}` (HintMachine, chỉ mốc theo giờ 5/8/20/60s), `highlight_on/off` (hint flash/point; và kèm `voice` của sayItem), `voice_start/voice_end` (chỉ clip `track` = sayItem; AudioManager), `transition_start/end` (TransitionScreen — CHƯA được mount trong App nên R11 chưa có dữ liệu thật), `lesson_end` (Celebration).
- R9 hiện chỉ kiểm khoảng cách sự kiện: highlight đi kèm giọng được phát liền kề trong AudioManager, không đo hiệu ứng hình thật.

## Cập nhật baseline (`qa:baseline`)
`npm run qa:baseline -- --scenario <id> --reason "<lý do>"` — chạy lại kịch bản (cần emulator/thiết bị), nếu flow OK thì ghi đè `tests/qa/baselines/<id>__<step>.png` (các step khai ở `baseline:`, hoặc `final` nếu rubric có R15) và tự thêm mục vào `CHANGELOG.md` (ngày, lý do, hash catalog, file đã đổi). Bắt buộc có `--scenario` (đúng 1 id) và `--reason`, thiếu thì báo lỗi, thoát mã 2. Baseline CHỈ đổi bằng lệnh này, không copy tay. Kết quả ghi ở `.qa-out/baseline/`.

## Kiểm định giọng đọc (`qa:voice`, T147)
`npm run qa:voice -- [--lang vi|en|all] [--limit N] [--no-asr] [--out .qa-out/voice] [--seed 147] [--random 20] [--max-flagged 60]` (`tools/qa/check-voice.mjs` + `tools/qa/asr.py`; hàm thuần ở `tools/qa/lib/voicecheck.mjs`, test `tests/unit/qa/voicecheck.test.mjs` nằm trong `qa:unit`). Không cần emulator. Quét `assets/audio/vi` và `en` (không quét `sfx`/`music`); văn bản chuẩn lấy từ pipeline content (`collectVoiceNeeds` qua `tools/qa/voice-needs-dump.ts`, chạy bằng tsx).
- Tiêu chí (ngưỡng ở execution-plan.md): định dạng giải mã được; 0,18–0,45 s/âm tiết (vi = số tiếng, en = heuristic nguyên âm); im lặng đầu/cuối < 300 ms (silencedetect -40 dB); -16 LUFS ±2 và true peak <= -1 dBTP (ffmpeg ebur128); CER ASR > 15% thì cờ. Chữ cái (đọc chậm kiểu giáo viên) không chấm độ dài/CER.
- ASR: faster-whisper trong venv `tools/tts-local/.venv` (CPU int8; vi = `small`, en = `small.en`; tải mô hình từ Hugging Face lần đầu). Cài: `uv pip install --python tools/tts-local/.venv/Scripts/python.exe faster-whisper "av>=14,<17"` (đã ghi trong `tools/tts-local/pyproject.toml`; `av` >= 17 làm faster-whisper 1.2.x lỗi; `uv.lock` chưa được khoá lại). Kết quả cache theo hash file ở `.qa-out/voice/asr-cache.json` nên chạy lại nhanh. `--no-asr` bỏ ASR.
- Đầu ra `.qa-out/voice/`: `report.md` (tổng hợp, clip bị cờ, thứ tự/lý do trong review, số đo từng clip), `summary.json`, `results.json`, `review.mp3` (clip bị cờ nhiều cờ trước, tối đa `--max-flagged`, cộng 20 clip ngẫu nhiên seed cố định 147 để tái lập; cách nhau 0,5 s im lặng).
- Đây chỉ là sàng lọc tự động; **nghe thật `review.mp3` là việc H2 (phụ huynh)**. Whisper hay nhận sai tiếng Việt nên CER cao chưa chắc là giọng lỗi — dùng để ưu tiên nghe.

## Phiên bản catalog trong report
Mỗi `.qa-out/<wave>/report.md` ghi hash git của `scenarios.yaml` (`+dirty` nếu chưa commit) để biết report ứng với catalog nào.

## QA-FINAL: gom kết quả (`qa:collect`, T156/T162)
`npm run qa:collect -- [--waves a,b,c] [--out <dir>] [--qa-out <dir>] [--budget-mb 4.5] [--monkey f.json] [--stress f.json] [--leak f.log] [--no-sheets] [--no-catalog-check] [--strict]` (`tools/qa/final-collect.mjs`, test `tests/unit/qa/qa-final-collect.test.mjs` trong `qa:unit`). KHÔNG cần thiết bị, KHÔNG chạy lại kịch bản: lấy kết quả mới nhất của từng id trong catalog (`qa:final` chỉ chạy tag `final`, không gồm video).
- **Nguồn**: mặc định quét `.qa-out/*/results` (bỏ thư mục chạy từng máy `*-emulator-NNNN` đã gộp ở thư mục cha, và `excludeWaves` của `tests/qa/final-provenance.yaml`); gộp bằng `mergeWaveDirs` (`report.mjs`): lượt có `timing.startedAt` mới hơn thắng, `infra-error` không đè kết quả thật; khi không so được thì wave trong `priorityWaves` thắng. `--waves` chỉ định danh sách (đứng sau = ưu tiên hơn khi thiếu số đo thời gian). id không có trong catalog hiện tại: bỏ qua + cảnh báo.
- **Provenance** mỗi kịch bản: wave, thời điểm chạy, bản app = bundleMd5 từ `runs.json` (`runFingerprint`) của wave, hoặc build e2e (code 0) gần nhất TRƯỚC lúc chạy trong `.qa-out/build-log.jsonl`; nhãn "bản hiện tại" (bundleMd5 của build e2e cuối, hoặc `currentBundleMd5` trong cấu hình) hay "bản cũ (build <ngày>)".
- **PASS bản cũ**: chỉ id nằm trong `validOld` của `tests/qa/final-provenance.yaml` (mỗi nhóm có `reason` ghi căn cứ) được coi là còn hợp lệ. PASS cũ ngoài danh sách -> cảnh báo to, trạng thái "PASS bản cũ - CẦN CHẠY LẠI" (không giấu, không tính là PASS hiện tại). Thêm id vào `validOld` là quyết định có chủ đích; sau mỗi build mới phải xem lại căn cứ (thay đổi app giữa bản cũ và bản hiện tại).
- **Video** (5 kịch bản `type: video`, không có `results/`): trạng thái từ `runs.json[...].video` của wave, `recordMs` từ `.qa-out/<wave>-video.log`, janky%/p90/n từ `.qa-out/<wave>-video/videos/<id>/gfxinfo.json`, so với `tools/qa/baseline-gfx.json` (khoá riêng của id nếu có, không thì `default`). Script không bao giờ sửa baseline.
- **Contact sheet**: 1-2 ảnh/kịch bản (`__final`, `__mid-ready`) + 1 sheet giữa clip cho mỗi video; JPEG qua `makeSheets(..., {format:'jpeg'})` của `sheet.mjs`, hạ dần chất lượng/độ phân giải (q75/480px -> q45/200px) tới khi tổng <= `--budget-mb` (mặc định 4.5MB); chỉ xoá `sheet-*.jpg`/`video-*.jpg` cũ trong `<out>/sheets/`.
- **Đầu vào bot**: `monkey.json`, `stress.json`, `leak.log` đọc từ `.qa-out/final-inputs/` (hoặc cờ `--monkey/--stress/--leak`); thiếu thì ghi "CHƯA CÓ" + cảnh báo.
- **Đầu ra** (mặc định `specs/001-learning-games-mvp/qa/final/`): `report.md` (tóm tắt, cảnh báo, PASS bản cũ, bảng kịch bản kèm provenance, video/gfx, monkey/stress/leak, Rà catalog T162, contact sheet, "Cần người dùng quyết", "Chưa kiểm chứng"), `summary.json`, `sheets/`. Chạy lại nhiều lần được; không ghi ngoài `--out`. Thoát 0 kể cả có cảnh báo; `--strict` thoát 3 nếu còn FAIL/REVIEW/infra/chưa có/PASS cũ cần chạy lại.
- **Rà catalog (T162)** nằm trong report: (a) `qa:validate`, (b) `qa:coverage`, (c) mọi id có kết quả hoặc nằm trong danh sách "chưa có", (d) hash catalog/công cụ/HEAD.
- Việc hậu kiểm của người dùng: `specs/001-learning-games-mvp/qa/final/checklist-hau-kiem.md` (H1-H6).

## Quy trình "rà catalog" (cuối mỗi đợt / gate)
1. `npm run qa:validate` và `npm run qa:coverage`: schema + gameType↔flow, bài↔kịch bản, testID.
2. Đối chiếu ma trận FR/R-rubric ↔ kịch bản (`specs/001-learning-games-mvp/qa/rubric.md`): mỗi R trong bảng phải có kịch bản tham chiếu, trừ các R chạy ngoài catalog: R6 (lint T100), R8 (`qa:assets`), R11 (sự kiện, `pending-W3`), R13 (`qa:video`/gfxinfo).
3. Bài/game mới của đợt đã có kịch bản + baseline (đủ đúng/sai/bỏ trống); kịch bản thừa/lỗi thời thì xoá.
4. Cập nhật `scenarios.yaml`, ghi `CHANGELOG.md` (số kịch bản, thay đổi, lý do).
5. Chạy lại report của gate: hash catalog trong `report.md` phải khớp commit đã rà.

## Cuộc gọi cô giáo (002: T254/T257/T258/T295)
- Flows: `tests/qa/flows/teacher-call/*.yaml`; deep link `banhbao://qa?screen=teacher-call&progress=review-done&topic=<id>&camera=on|off&assets=stub`. Build e2e mặc định stub (~10s). Cuộc gọi KHÔNG tự bắt đầu: phải chạm `call-accept` (không chạm 10s -> bỏ qua, về Topic).
- Quyền CAMERA: Maestro mặc định cấp mọi quyền khi `launchApp`; flow `perm-*` truyền `camPerm=allow|deny` vào `_lib/open-qa.yaml` (launchApp `permissions: android.permission.CAMERA`). Cú pháp `permissions` CHƯA kiểm trên Maestro 2.12.1; nếu lỗi thì thay bằng `adb shell pm grant|revoke com.banhbao.hoccung android.permission.CAMERA` + mở lại app trong runner. Thu hồi giữa cuộc gọi làm Android kill app nên `perm-revoked` mô phỏng "thu hồi giữa hai cuộc gọi".
- `call-session-ending`: `banhbao://?sessionLimitMin=0` (chỉ e2e/dev) -> vào game (GameHost mới `start()` SessionTimer) -> mở teacher-call với `limit=on`. Chưa kiểm chứng applyLaunch có đặt lại timer không; dự phòng `time=100&limit=on` (~18s).
- `call-no-front-camera` (tag `avd-special`, chạy riêng `--tag avd-special`): cần AVD có `hw.camera.front=none` trong `config.ini` (AVD Manager > Advanced > Front camera: None, hoặc sửa `~/.android/avd/<ten>.avd/config.ini`). KHÔNG tạo sẵn; hiện yêu cầu 1 AVD riêng (clone QA_x rồi đặt front=none).
- `camera-busy`: KHÔNG khả thi qua Maestro/emulator (không giả lập app khác giữ camera ổn định); đường `mountError` của PiP đã có unit test (useCameraGate). Cần máy thật + app camera chạy nền; ghi vào kiểm tay.
- Chưa viết: `call-video-missing` (manifest lỗi `BAD_MANIFESTS` chỉ dùng ở unit test, chưa nối vào app chạy thật - T255 dở), `call-rotate-fallback` (cần ép xoay thất bại), `call-replay-from-topic` (chưa rõ đường chạm trong Topic), `call-parent-toggle` (qua cổng phụ huynh), `call-rotate-back-on-{background,error}` (chưa có cách kích hoạt trong flow).
- Công cụ T295 còn việc: `bot.mjs`/`bot-cmds.mjs` mặc định 2400x1080; `checks/pixel.mjs` FAIL khi ảnh khác kích thước baseline (ảnh dọc 1080x2400 cần baseline riêng); checker QA_EVT hướng cuộc gọi; R1 cho `call-*`. Flows Maestro tap theo `id` nên không phụ thuộc hướng.
