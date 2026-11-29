# Quickstart & Validation — Học cùng Bánh Bao Phase 1

> **Cập nhật 2026-11-26 (constitution 2.0.0)** — thay thế mọi mô tả cũ trái ngược trong tài liệu này: không linh vật (nền tranh
> `assets/backgrounds/`); không lời giới thiệu, tutorial, lời chuyển cảnh, lời gọi khi chờ (`script.intro` tuỳ chọn và không phát;
> `seenTutorials` chỉ còn để đọc dữ liệu cũ); gợi ý 5s (một lời nhắc mỗi màn chơi) + 8s (mũi tên im lặng); app không tự làm hộ;
> giữa hai game phát `sfx/round-win`; `feed-mascot` là trò "bỏ vào giỏ". Chi tiết: spec.md FR-035…FR-040.

## Yêu cầu

- Node LTS, JDK 17, Android SDK (API 34+), một điện thoại Android (mục tiêu: Samsung Galaxy A22) bật USB debugging (hoặc emulator phone 720×1600, 20:9, ~270dpi, landscape)
- ffmpeg trong PATH (cho tools)
- (Chỉ khi sinh asset) khoá API của TTS / image provider đặt trong `.env.tools` — **không** được bundle vào app
- Maestro CLI cho kịch bản UI/E2E (cần JDK ≥ 17 với `JAVA_HOME` = `C:\Program Files\Android\Android Studio\jbr`; flow ở `tests/qa/flows/`, catalog `tests/qa/scenarios.yaml`, hướng dẫn ở `tests/qa/README.md`). Kết quả spike T140 (cài Maestro, `maestro --version`, flow thử, selector `id:` ↔ testID, `startRecording`): T140 XONG, xem bên dưới.
  **ĐÃ LÀM (2026-11-16, emulator-5554 Medium_Phone_API_37.0, 2400x1080 ngang, app release):**
  1. JDK: `"C:\Program Files\Android\Android Studio\jbr\bin\java" -version` = OpenJDK 25.0.4 (>= 17, ĐẠT). `java` không có sẵn trên PATH: phải đặt `JAVA_HOME` và thêm `%JAVA_HOME%\bin` vào PATH của phiên.
  2. Maestro CLI **2.12.1** (tag `cli-2.12.1`), tải từ `https://github.com/mobile-dev-inc/maestro/releases/latest/download/maestro.zip` (~350 MB), giải nén vào `C:\tools\maestro` (ngoài repo); PATH phiên thêm `C:\tools\maestro\bin`; `maestro --version` = 2.12.1 (có cảnh báo `sun.misc.Unsafe` của JDK 25, vô hại; lọc bằng `2>/dev/null`).
  3. **`uiautomator dump` KHÔNG dùng được trên app này**: luôn lỗi `ERROR: could not get idle state.` (animation chạy liên tục nên UiAutomator không bao giờ idle; thử 3 lần ở lobby và màn Rest). Thay bằng **`maestro hierarchy`** (driver riêng, không chờ idle; in JSON gồm `resource-id`, `bounds`, `text`, `accessibilityText`): đây là nguồn dump cho R1-R3/R4-R5/R7/R15 (T144 phải đọc JSON này, không phải XML uiautomator).
  4. **testID RN -> `resource-id` ĐẠT** (release, qua `maestro hierarchy`): thấy `lobby`, `topic-hello`, `topic-animals`, `topic-fruits-food`, `topic-things-toys` (mỗi cái có thêm `-box` do BigTouchable), `parent-button`, `parent-button-wrap`, `album-card`, `album-card-box`, `page-peek`, `page-peek-left`, `suggest-arrow`, `screen-transition`, `icon-lock`, `icon-album`, `icon-back`. `text`/`accessibilityText` ở lobby đều rỗng (UI toàn hình) nên `text:` chỉ dùng được ở màn có chữ.
  5. Flow thử `tests/qa/flows/_spike/hello.yaml` (launchApp, `extendedWaitUntil id: lobby`, `assertVisible id: topic-hello`, `takeScreenshot`, `startRecording`, `tapOn point: 50%,30%`, chờ `id: icon-back`, `takeScreenshot`, `stopRecording`): `maestro test --test-output-dir=<dir> <flow>` PASS ~23 giây. `tapOn id: topic-hello` cũng PASS. `takeScreenshot` ra `<dir>/<ngày>/<flow>/takeScreenshot/<tên>.png` (~0.4 MB, 2400x1080); `startRecording` ra `.../startRecording/<tên>.mp4` (~0.5 MB cho vài giây). `point:` theo % chạm trúng thẻ. Kết luận selector: **`id:` là chính; `point:` dự phòng; `text:` chỉ khi màn có chữ**; chưa cần script adb thuần. Lưu ý: `launchApp` không xoá dữ liệu; muốn sạch dùng `adb shell pm clear com.banhbao.hoccung` hoặc `launchApp: {clearState: true}`; màn linh vật ngủ (Rest) = hết giới hạn giờ chơi, phải `pm clear`.
  6. Reanimated **4.7.1**: có `ReducedMotionConfig` (`node_modules/react-native-reanimated/src/component/ReducedMotionConfig.tsx`, prop `mode`) và enum `ReduceMotion` {System, Always, Never} (`src/commonTypes.ts:444`, export ở `src/index.ts`). Dùng `<ReducedMotionConfig mode={ReduceMotion.Always}/>` ở gốc App khi cờ QA `anim=off`. Chỉ tác động animation Reanimated, KHÔNG tắt `Animated` của RN; `src` hiện chưa dùng (chỉ `AccessibilityInfo.isReduceMotionEnabled` ở `FeedbackMark.tsx:63`). Tuỳ chọn thêm: `adb shell settings put global animator_duration_scale 0`.
  7. Metro từ repo: `CI=1 npx expo start --port 8081` ở gốc repo OK (`/status` = packager-status:running; `GET /index.bundle?platform=android&dev=true` = 200, ~5 giây, 2033 module); `adb reverse tcp:8081 tcp:8081` OK. Repo KHÔNG có `expo-dev-client`: "dev-client" = bản **debug** của chính app (`android/app/src/debug/AndroidManifest.xml` bật cleartext). Chưa build debug (chỉ ghi nhận): `npx expo run:android --variant debug --no-bundler` trong `C:\bb`, ước lượng lần đầu 8-15 phút (CMake worklets), lần sau ~2-4 phút; không build trong spike.
  8. Chữ ký: `android/app/build.gradle` (repo và `C:\bb`) ký **release cũng bằng `signingConfigs.debug`** (`debug.keystore`) => debug và release cùng package `com.banhbao.hoccung` CÙNG CHỮ KÝ => `adb install -r` cài đè được, không mất dữ liệu (chưa thử thực tế vì chưa có APK debug).
  9. Rủi ro còn lại: (a) `uiautomator dump` hỏng nên mọi analyzer dùng `maestro hierarchy` (chậm hơn, cần JVM); (b) cảnh báo JDK 25 Unsafe; (c) Maestro ~350 MB, cần PATH/JAVA_HOME mỗi phiên; (d) `startRecording` dựa `screenrecord` (giới hạn ~3 phút/clip), chưa kiểm clip dài; (e) build debug lần đầu chưa đo; (f) màn Rest do hết giờ chơi phải `pm clear` trước mỗi lượt.; dự phòng nếu Maestro lỗi: script adb trong `tools/qa/`
- Emulator: được đổi thoải mái (wm size/density, dev-client đè release, `pm clear`, xoá app); không bắt buộc khôi phục; nên giữ chạy

## Lệnh chính (sẽ được tạo trong tasks)

| Lệnh | Mục đích |
|---|---|
| `npm install` | Cài phụ thuộc |
| `npm run content:validate` | Kiểm tra manifest + asset ([contracts/content-manifest.md](contracts/content-manifest.md)) |
| `npm run content:voice` | Sinh audio thoại VI/EN còn thiếu (cache theo hash) |
| `npm run content:images` | Sinh ảnh còn thiếu theo style guide |
| `npm run content:optimize` | Chuẩn hoá ảnh/audio/video vào `assets/` |
| `npm run content:build` | Sinh `src/core/content/generated/*` |
| `npm run content:review` | Mở trang HTML để phụ huynh duyệt ảnh/giọng |
| `npm run content:matrix` | Sinh/kiểm tra bảng bài → 3 game từ `content/` (research.md R18; `--check` trong `npm test`) |
| `npm run content:all` | Chạy lần lượt voice → images → optimize → build → validate |
| `npm run android` | Chạy dev build trên thiết bị |
| `npm test` | Unit + component + content:validate |
| `npm run e2e` | Maestro flows (nay trong `tests/qa/flows/`; 4 flow cũ ở `tests/e2e/maestro/` được dời/liên kết) |
| `npm run qa:smoke` / `qa:wave <W>` / `qa:final` / `qa:scenario <id>` | Chạy kịch bản từ catalog `tests/qa/scenarios.yaml` (smoke ~1–2 phút) |
| `npm run qa:baseline -- --scenario <id>` | Cập nhật baseline ảnh có chủ ý (ghi `tests/qa/CHANGELOG.md`) |
| `npm run build:apk` | Build APK release (không quyền INTERNET) |

## Kịch bản kiểm chứng

1. **Vòng lặp cốt lõi (US1)** — mở app → nghe lời chào → chạm chủ đề có mũi tên → chơi hết bài →
   thấy ăn mừng + sticker. Kỳ vọng: không có chữ hướng dẫn; mỗi lần chạm có âm thanh ngay.
2. **Gợi ý (US2)** — vào một game, không chạm: 5s có giọng nhắc, 8s có mũi tên chỉ đáp án đúng.
   Chạm sai 2 lần: đáp án đúng nổi bật (`shadow-match`: chạm sai chỉ bóng lắc + boing, không đọc từ bóng bị chạm; sau 2 lần sai bóng đúng nổi + đọc từ đích).
3. **Đa dạng game (US3)** — mỗi gameType (12 loại, gồm memory-match, shadow-match, feed-mascot, jigsaw, trace-letter) có một
   bài chạy qua đủ 3 game đến màn ăn mừng; lần đầu mỗi loại có bàn tay mẫu; giữa hai game có màn chuyển ~2 giây (không về sảnh).
   trace-letter: tô sai 2 lần → chuyển sang chạm từng chấm vẫn xong.
3b. **Bài 3 game & review (FR-030…034)** — chơi hết G1 rồi bấm Back/Home (hoặc dùng `sessionLimitMin=3` cho hết giờ giữa bài): vào
   lại bài thấy giữ 1 sao và chơi lại từ G1; chơi xong cả bài rồi vào lại → cũng chạy từ G1, sao không giảm. Chơi hết bài + ô review
   của một chủ đề → cúp trên thẻ chủ đề từ mờ thành sáng. Nâng cấp từ bản cũ có tiến độ: bài cũ giữ 1 sao (migration Progress v2).
3c. **Chữ nội dung (SC-005)** — duyệt từng màn: không chữ hướng dẫn/tiếng Việt; chữ chỉ là chữ của mục đang học, ≥ 48sp (chữ/số
   đơn ≥ 160sp, kể cả trên màn 360dp cao), ≤ 4 nhãn/màn, nhãn nổi lên khi giọng đọc từ đó; `find-it` với từ vựng chỉ hiện
   từ sau khi chọn đúng, còn với chữ cái/số thì chữ hiện sẵn trên các thẻ lựa chọn.
4. **Hẹn giờ (US4)** — build dev chạy với launch arg `sessionLimitMin=3` (vùng phụ huynh chỉ cho 10–60 phút):
   đến 0 phút còn lại → kết thúc lượt → màn nghỉ; force-stop & mở lại → vẫn màn nghỉ; qua Parent
   Gate → mở khoá.
5. **Chống thoát (US5)** — bấm Back ở mọi màn: không thoát. Chạm nhanh nút phụ huynh: không có gì.
   Giữ 3s + trả lời đúng: vào vùng phụ huynh; sai: về màn của bé.
6. **Tiến độ (US6)** — chơi 3 bài, đóng/mở app: sao và sticker còn nguyên; sảnh gợi ý bài kế.
7. **Offline** — bật chế độ máy bay, cài APK release, lặp lại kịch bản 1: hoạt động đầy đủ.
   `aapt dump permissions app-release.apk` không có `android.permission.INTERNET`.
8. **Bánh Bao test** — đưa bé chơi tự do 15 phút không hướng dẫn; ghi lại: số lần cần giúp, số lần
   thoát nhầm, bài bé thích nhất.
9. **Số liệu thành công (đo thủ công, ghi vào `checklists/banhbao-test.md`)** — SC-002: nhật ký 5 phiên đầu, số lần thoát ngoài ý
   muốn = 0; SC-004: sau 2 tuần, phụ huynh cho bé nghe và chỉ hình 20 từ, ghi số từ đúng; SC-009: nhật ký số ngày/tuần bé tự đòi
   chơi trong 2 tuần đầu (mục tiêu ≥ 3); SC-013: bấm giờ từng bài, ghi trung vị và tối đa (chỉ số tham khảo, không pass/fail).
10. **Test tự động bổ sung** — `HoldButton` Back giữ ~1s mới điều hướng (FR-020); thêm một bài mới chỉ bằng dữ liệu (SC-010/FR-028);
    không có trạng thái thua ở cả 12 loại game (FR-006).
