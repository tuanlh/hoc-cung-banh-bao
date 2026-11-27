# Học cùng Bánh Bao

App Android (React Native/Expo) cho bé 4 tuổi. Luôn tuân thủ `.specify/memory/constitution.md`.
Kế hoạch & tasks: `specs/001-learning-games-mvp/` (plan.md, tasks.md, contracts/).
Ranh giới module: features → games → core; games/* không import nhau (chỉ qua games/engine).
Trả lời người dùng bằng tiếng Việt.
Thông báo điện thoại: sau mỗi task hoàn thành, hoặc khi tác vụ dài/chạy nền đang chờ đã chạy xong (hoặc lỗi/cần quyết định), gọi tool `PushNotification` (tải qua ToolSearch nếu chưa có) với 1 dòng tiếng Việt ngắn nêu kết quả chính (<200 ký tự). Áp dụng mặc định cho mọi session trong project này.

## Lệnh chờ / tác vụ nền — BẮT BUỘC có trần thời gian (đã từng treo 1h45m)
- **CẤM** vòng lặp chờ không giới hạn (`until ...; do sleep N; done`, `while true`, poll file/log vô hạn). Mọi lệnh chờ phải có **trần thời gian cứng** (`timeout <giây> ...` hoặc đếm số lần lặp tối đa) và thoát với thông báo rõ ràng khi hết trần.
- Muốn chờ tác vụ nền xong: dùng `run_in_background` (hệ thống tự báo khi xong), không tự viết vòng lặp poll. Không chạy lệnh chờ trong tác vụ nền kéo dài mà không có trần.
- Khi phải grep log: nhớ log do PowerShell/`Tee-Object` thường là **UTF-16** — `grep` trực tiếp trả về 0 và vòng lặp chờ sẽ không bao giờ thoát. Ghi log UTF-8 hoặc đổi bằng `iconv -f UTF-16LE -t UTF-8` trước khi grep, và kiểm tra điều kiện thoát đúng với file thật trước khi dựa vào nó.
- Mọi tác vụ nền (kể cả của subagent) phải có điều kiện kết thúc và trần thời gian ghi rõ trong prompt; sau khi giao, kiểm tra thực tế tiến trình/thời gian, không chỉ tin báo cáo. Tiến trình nào chạy quá trần thì dừng và báo người dùng nguyên nhân đã kiểm chứng.
- Đọc log build/test phải đọc **mã thoát và dòng lỗi** (`exit`, `error`, `FAIL`) trước khi báo "xong"; không báo hoàn thành khi chưa kiểm chứng (ví dụ build e2e lỗi `exit 1` từng bị bỏ sót).

## QA hằng ngày: dùng `npm run qa` (~5 phút) — yêu cầu người dùng 2026-11-26
- Trước khi báo xong thay đổi: `npm run qa` (kiểm tĩnh + unit + giả lập mọi bài; rồi chạm/kéo thật trên QA_A/B/C). Chỉ sửa logic/nội dung và chưa cần máy: `npm run qa:headless` (dưới 1 phút).
- Có FAIL: đọc `.qa-out/fast/<giờ>/report.md` + ảnh trong `sheets/`, sửa, chạy lại phần lỗi bằng `npm run qa -- --device-only --failed`. Đổi giao diện thì PHẢI xem `sheets/`.
- `npm run qa` tự mở và tự đóng emulator do nó mở. Chi tiết: `tests/qa/README.md` mục đầu. Bộ Maestro (`qa:parallel`, `qa:final`) CHỈ chạy trước đợt phát hành hoặc khi người dùng yêu cầu.

## Trần build và giám sát chạy QA — BẮT BUỘC (yêu cầu người dùng 2026-11-19)
- **Build e2e/release: trần 7 phút** (`QA_BUILD_TIMEOUT_MIN`, mặc định 7; build thật chỉ ~1–2 phút, đã đo 45–117s). Quá 7 phút mà chưa xong = **bất thường**: dừng, ĐIỀU TRA nguyên nhân (log Gradle, tiến trình java/node/ninja còn sống, cache, đường dẫn dài, đĩa, emulator offline) và sửa gốc rễ rồi mới build lại; không tăng trần để "chờ thêm".
- **Mọi lượt chạy QA (qa:parallel, qa:final, snap, bot, video…) phải có checkpoint mỗi 5 phút**: so tiến độ thực tế với tiến độ mong muốn của 5 phút đó (theo ETA), kèm mọi FAIL/timeout/stall/retry/infra phát sinh. **Chưa đạt hoặc có lỗi ⇒ DỪNG phát kịch bản mới, điều tra và sửa ngay rồi mới chạy tiếp — và chạy TIẾP bằng `--resume` (giữ nguyên kết quả PASS đã có, chỉ chạy phần chưa chạy + phần FAIL/infra), KHÔNG chạy lại từ đầu** (đã chạy 9/10 thì chỉ làm nốt phần còn lại; chỉ chạy lại các kịch bản đã PASS khi bản app đã đổi theo cách ảnh hưởng chúng). CẤM chạy cả lượt vài tiếng rồi mới điều tra: lỗi gặp ở 5 phút đầu mà không xử lý sẽ làm hỏng cả các pha sau và phải chạy lại.
- Khi tôi (Claude) chạy QA dài: dùng công cụ Monitor/`run_in_background` để nhận dòng `CHECKPOINT` mỗi 5 phút và PHẢI đọc, đánh giá từng checkpoint; không chờ tới lúc lượt chạy kết thúc mới xem. Không dùng vòng lặp chờ vô hạn (xem mục lệnh chờ ở trên).

## Build Android trên Windows (QUAN TRỌNG)
- Build native (CMake/ninja của react-native-worklets) lỗi nếu đường dẫn quá dài (>260 ký tự). Vì vậy repo có một **bản sao build ở `C:\bb`** (đường dẫn ngắn). `C:\bb` là thư mục thật, KHÔNG phải junction/symlink tới repo; `subst` ổ đĩa cũng không dùng được (autolinking không tìm thấy package.json).
- Trước khi build, **đồng bộ thay đổi từ repo sang `C:\bb`** (ví dụ `cp -r assets/images/. /c/bb/assets/images/`, tương tự cho `src`, `content`...). Quên bước này = build ra app cũ.
- Gradle coi task bundle là up-to-date nên không chép lại asset: sau khi đổi ảnh/audio phải xoá `C:\bb\android\app\build\generated\res`, `outputs` và `intermediates\{merged_res,packaged_res,res}` rồi build lại.
- Môi trường: `JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"`, `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk` (thêm `jbr\bin` và `platform-tools` vào PATH). Lệnh (chạy trong `C:\bb`): `npx expo run:android --variant release --no-bundler`.
- **Bản QA phải build bằng** `node tools/qa/build.mjs --flavor e2e` (release + `EXPO_PUBLIC_E2E=1`, có marker `screen-*`). Lệnh `expo run:android --variant release` ở trên tạo bản KHÔNG có marker QA, mọi kịch bản QA sẽ FAIL ở bước `screen-lobby`.
- Emulator chạy bản **release** (bundle nhúng sẵn, không nhận Metro): phải build+cài lại mới thấy thay đổi. Màn hình emulator ở chế độ ngang (2400x1080) — toạ độ `adb shell input tap` theo hướng ngang.
- **Emulator do Claude tự khởi động thì phải tự đóng sau khi test xong** (`adb emu kill`, rồi kiểm tra `adb devices` không còn thiết bị). Nếu emulator đã chạy sẵn từ trước (do người dùng mở) thì để nguyên, không đóng.

## Ảnh nội dung
- **Sinh ảnh: ưu tiên dùng skill `codex-image`** (đẹp hơn); chỉ khi skill thất bại mới dùng công cụ khác. Lưu PNG nguồn vào `assets-src/images/`.
- Ảnh trong `assets/images/**` phải **trong suốt (RGBA)**, không có nền màu. Nguồn nằm ở `assets-src/images/*.png` (nền kem/trắng); `npm run content:optimize` gọi `tools/tts-local/transparent.py` (venv `tools/tts-local/.venv`) để tách nền. Ảnh có bóng đổ lớn thêm vào `OVERRIDES` trong script. Không nén PNG nguồn thẳng sang WebP.
- Test trên emulator: nếu app hiện màn nghỉ ban đêm (Rest) là do hết giới hạn giờ chơi, không phải lỗi hiển thị. Đặt lại bằng `adb shell pm clear com.banhbao.hoccung` (xoá tiến độ trên emulator).
## Cuộc gọi cô giáo (spec 002)
- Build: `node tools/qa/build.mjs --flavor <dev|e2e|release>`. Cờ env `TEACHER_CALL_ASSETS=stub|full` (`tools/qa/lib/teacher-call-flag.mjs`): dev/e2e mặc định `stub`, chỉ `full` khi đặt `TEACHER_CALL_ASSETS=full`; **release luôn `full`**, từ chối `stub` (FR-019) và chạy `validate-content` trước.
- Asset thật: `assets/video/teacher-call/*.mp4` (6 file: hello, animals, fruits-food, things-toys, numbers, alphabet; ~148MB). Phải đồng bộ sang `C:\bb` trước khi build `full`.
- Công cụ sản xuất video: `tools/teacher-video` (`README.md`, `pipeline/`, `scripts/`; `out/` bị gitignore).
- Quyền camera: chỉ `CAMERA`, KHÔNG `RECORD_AUDIO`, KHÔNG `INTERNET`. Kiểm bằng `npm run qa:leak` (manifest + bundle) và rule ESLint `banhbao/no-camera-capture-api`.
- Deep link QA `banhbao://qa?screen=teacher-call&topic=<id>&camera=<on|off>&assets=stub` chỉ có trong build e2e/dev.
- QA thủ công: cấp quyền camera bằng `adb shell pm grant com.banhbao.hoccung android.permission.CAMERA` (gợi ý, chỉ chạy khi cần).
