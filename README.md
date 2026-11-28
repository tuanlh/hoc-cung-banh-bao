<div align="center">

<img src="docs/images/logo.png" alt="Logo Học cùng Bánh Bao: ba khối gỗ A, 1, B có vòng sáng bao quanh" width="200">

# Học cùng Bánh Bao

**Vừa chơi vừa làm quen tiếng Anh, dành cho bé 4 tuổi chưa biết đọc**

![Android 9+](https://img.shields.io/badge/Android-9%2B-3DDC84?logo=android&logoColor=white)
![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Offline](https://img.shields.io/badge/Offline-100%25-orange)

[Triết lý](#triết-lý) · [Điểm khác biệt](#điểm-nổi-bật-và-khác-biệt) · [Giao diện](#giao-diện) · [Tính năng](#tính-năng) · [Build](#build-android) · [Kiểm thử](#kiểm-thử) · [Tài liệu](#tài-liệu)

</div>

App Android được làm cho một bé trong gia đình, nay chia sẻ công khai và phi thương mại. Viết bằng React Native (Expo SDK 58) và TypeScript. App chạy hoàn toàn offline.

## Vì sao tên là "Học cùng Bánh Bao"?

"Bánh Bao" là tên gọi của bé, người mà app này được làm cho. Tên app mang ý "cùng Bánh Bao học": bé vừa chơi vừa làm quen tiếng Anh.

## Triết lý

> **Làm cho một đứa trẻ cụ thể, như làm cho con em trong nhà.**

- **Bé luôn được là người chiến thắng.** Ở tuổi lên 4, chọn sai là một phần của việc làm quen, không phải lỗi. App không chê, không trừ điểm, không hối thúc.
- **Bé tự làm lấy.** Khi bé lúng túng, app gợi ý nhẹ rồi kiên nhẫn chờ, không làm hộ.
- **Chơi là chính, tiếng Anh đến tự nhiên.** Mục tiêu là để bé quen tai, quen mắt và thấy thích, không phải để kiểm tra hay đua thành tích.
- **Không tranh giành sự chú ý của bé.** Không quảng cáo chen ngang, không thông báo kéo bé quay lại. Đến giờ nghỉ thì nhẹ nhàng nhắc bé nghỉ ngơi và dừng.
- **Tôn trọng tuổi thơ và gia đình.** Bé không phải là khách hàng để bán quảng cáo, cũng không phải nguồn dữ liệu để thu thập.
- **Công nghệ hỗ trợ, không thay thế người lớn.** Những lúc ba mẹ cùng chơi, cùng nhắc lại một từ mới với bé là điều app không làm thay được.

## Điểm nổi bật và khác biệt

Bảng dưới so với những kiểu thiết kế hay gặp ở app cho trẻ em. Đây không phải khảo sát hay đánh giá một sản phẩm cụ thể nào; nhiều app khác cũng làm tốt một số điểm trong đó.

| Điều hay gặp | Ở Học cùng Bánh Bao |
|---|---|
| Quảng cáo, mua thêm trong app | **Không quảng cáo, không bán gì.** Mọi bài học đã có sẵn trong app |
| Đăng ký tài khoản, theo dõi hành vi | **Không tài khoản, không analytics.** Bản phát hành không khai báo quyền Internet |
| Cần mạng để tải bài | **Chạy hoàn toàn offline**, dùng được khi đi xa hoặc mất mạng |
| Sai thì bị trừ điểm, đếm ngược, thua cuộc | **Không có thua.** Chọn sai chỉ nhận phản hồi nhẹ; sai 2 lần liên tiếp thì đáp án được làm nổi |
| Nhắc liên tục để giữ bé trên màn hình | **Nhắc ít:** để yên 5 giây thì nhắc bằng giọng, mỗi màn chơi chỉ một lần; sau 8 giây gợi ý bằng hình, rồi im lặng chờ |
| Bé phải đọc chữ hoặc nhờ người lớn bấm hộ | **Thiết kế cho bé chưa biết đọc:** giọng cô tiếng Việt hướng dẫn, thao tác chỉ gồm chạm và kéo, nút chơi to, ít lựa chọn |
| Chơi không điểm dừng | **Hẹn giờ có sẵn**, mặc định 30 phút; hết giờ thì chuyển sang màn nghỉ |
| Thoát nhầm, bấm nhầm vào cài đặt | **Khu phụ huynh có cổng riêng:** giữ nút ở góc rồi giải một phép tính |

Ngoài ra:

- **Lộ trình lặp lại có chủ đích.** Mỗi bài gồm 3 game khác loại theo thứ tự làm quen, nhận diện, củng cố; mỗi chủ đề kết thúc bằng một bài ôn tập.
- **Ôn đúng chỗ bé còn lúng túng.** Nhiều game ưu tiên đưa lại những từ bé từng chọn nhầm hoặc lâu chưa gặp. Việc này diễn ra ngay trên máy.
- **Phụ huynh xem được mã nguồn.** Ai muốn kiểm chứng các cam kết về quyền riêng tư đều có thể đọc [mã nguồn](src) và [hiến chương dự án](.specify/memory/constitution.md).

**Nói thật về giới hạn:** đây là dự án gia đình, chỉ có bản Android, nội dung gói trong 6 chủ đề. Chưa có nghiên cứu nào đo hiệu quả học tập của app.

## Tải về

Tải file APK ở trang [Releases](https://github.com/tuanlh/hoc-cung-banh-bao/releases/latest) rồi cài lên máy Android 9 trở lên, chip ARM (cần cho phép cài ứng dụng từ nguồn ngoài). APK được GitHub Actions build tự động, kèm mã SHA-256 để đối chiếu.

> **Lưu ý trước khi cài**
> - Cô giáo trong cuộc gọi video là **nhân vật do AI tạo, không phải người thật**.
> - APK ký bằng **khoá debug công khai** của React Native, nên chữ ký không chứng minh được nguồn gốc. Chỉ cài file tải từ trang Releases này.
> - App chưa được rà soát pháp lý cho việc phát hành rộng rãi và không có trên Google Play. Phụ huynh tự cân nhắc khi dùng.

## Giao diện

<p align="center"><img src="docs/images/lobby.webp" alt="Sảnh chọn chủ đề" width="800"></p>

### Các màn chơi

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/fishing.webp" alt="Câu cá"><br><sub><b>Câu cá</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/explore-scene.webp" alt="Khám phá nông trại"><br><sub><b>Khám phá nông trại</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/pop-balloons.webp" alt="Bắn bong bóng"><br><sub><b>Bắn bong bóng</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><img src="docs/images/mole-peek.webp" alt="Chuột chũi ló đầu"><br><sub><b>Chuột chũi ló đầu</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/catch-gift.webp" alt="Hứng quà"><br><sub><b>Hứng quà</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/drive-path.webp" alt="Lái xe tìm đường"><br><sub><b>Lái xe tìm đường</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><img src="docs/images/train-load.webp" alt="Chất hàng lên tàu"><br><sub><b>Chất hàng lên tàu</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/rhythm-drum.webp" alt="Gõ trống đếm số"><br><sub><b>Gõ trống đếm số</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/shadow-match.webp" alt="Đoán bóng"><br><sub><b>Đoán bóng</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><img src="docs/images/trace-letter.webp" alt="Tập tô chữ"><br><sub><b>Tập tô chữ</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/drag-match.webp" alt="Kéo thả ghép hình"><br><sub><b>Kéo thả ghép hình</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/jigsaw.webp" alt="Xếp hình"><br><sub><b>Xếp hình</b></sub></td>
  </tr>
</table>

### Hành trình của bé

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/topic.webp" alt="Chọn bài học"><br><sub><b>Chọn bài học</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/celebration.webp" alt="Ăn mừng cuối bài"><br><sub><b>Ăn mừng cuối bài</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/album.webp" alt="Bộ sưu tập sticker"><br><sub><b>Bộ sưu tập sticker</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><img src="docs/images/teacher-call.webp" alt="Cô Anna gọi đến"><br><sub><b>Cô Anna gọi đến</b></sub></td>
    <td align="center" width="33%"><img src="docs/images/rest.webp" alt="Đến giờ nghỉ"><br><sub><b>Đến giờ nghỉ</b></sub></td>
  </tr>
</table>

<sub>Ảnh chụp từ bản QA của app trên emulator Android.</sub>

## Tính năng

- **6 chủ đề, 35 bài học** (gồm cả bài ôn tập):

  | Chủ đề | id | Số bài |
  |---|---|---|
  | Chào hỏi | `hello` | 6 |
  | Động vật | `animals` | 5 |
  | Trái cây & đồ ăn | `fruits-food` | 4 |
  | Đồ chơi & đồ vật | `things-toys` | 4 |
  | Số đếm | `numbers` | 6 |
  | Chữ cái | `alphabet` | 10 |

- **Mỗi bài gồm 3 game cố định**, lấy từ 23 loại game và 1 dạng bài video: chạm để nghe, tìm hình, ghép bóng, lật thẻ, câu cá, bắn bong bóng, tập tô chữ, xếp hình, nối điểm, chất hàng lên tàu…
- **Bé luôn thắng:** không điểm trừ, không đếm ngược. Khi bé để yên, app nhắc bằng giọng một lần rồi chỉ gợi ý bằng hình, không chơi hộ.
- **Giọng nói là giao diện:** cô giáo hướng dẫn bằng tiếng Việt, nội dung học bằng tiếng Anh. Màn hình của bé không có chữ hướng dẫn.
- **Cuộc gọi cô giáo:** video dựng sẵn (do AI tạo) của cô Anna, chỉ một chiều, không dùng micro. Camera trước chỉ để bé xem hình mình và phải được phụ huynh đồng ý.
- **Khu phụ huynh:** vào bằng cách giữ nút ở góc rồi giải một phép tính. Có cài đặt, xem tiến độ và hẹn giờ chơi (mặc định 30 phút).
- **Nhiều cỡ màn:** từ 640×360dp tới tablet, máy gập, màn dọc. Thiết bị mục tiêu chính là Samsung Galaxy A22.

## Quyền riêng tư

Không tài khoản, không quảng cáo, không analytics. Tiến độ lưu trên máy và app không gửi đi đâu; nếu máy bật tính năng sao lưu của Android, hệ điều hành có thể sao lưu dữ liệu app vào tài khoản Google của bạn. Bản phát hành không khai báo quyền `INTERNET` và `RECORD_AUDIO`; `CAMERA` chỉ dùng cho cuộc gọi cô giáo, không chụp, ghi hay gửi hình đi.

## Yêu cầu môi trường

Quy trình build và QA hiện viết cho **Windows**.

- Android 9 trở lên (API 28+) trên thiết bị hoặc emulator
- Node.js và npm (máy phát triển đang dùng Node 26)
- Android Studio (dùng JDK đi kèm trong `jbr`) và Android SDK
- Để chạy QA trên máy ảo: 3 AVD tên `QA_A`, `QA_B`, `QA_C`

Đặt biến môi trường:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
```

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
```

```powershell
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
```

Các script QA tự đặt những biến này (xem [tools/qa/env.mjs](tools/qa/env.mjs)). Nếu SDK không nằm ở đường dẫn mặc định ghi trong file đó, hãy đặt `ANDROID_HOME`; với JDK, đặt `QA_JAVA_HOME`.

## Bắt đầu

```powershell
npm install
```

Kiểm tra mã và nội dung, không cần thiết bị:

```powershell
npm run check
```

## Build Android

Build native trên Windows lỗi khi đường dẫn dài quá 260 ký tự (`react-native-worklets`). Vì vậy app được build trong một **thư mục đường dẫn ngắn `C:\bb`**. Đây phải là thư mục thật, không dùng junction, symlink hay `subst`.

Lần đầu, tạo thư mục này:

```powershell
New-Item -ItemType Directory -Force C:\bb
```

Sau đó mở emulator hoặc cắm thiết bị rồi build:

```powershell
node tools/qa/build.mjs --flavor e2e
```

Script tự sinh nội dung, đồng bộ mã sang `C:\bb`, cài gói, chạy `expo prebuild` khi cần, chạy Gradle và cài APK. File APK nằm ở `C:\bb\apk\app-<flavor>.apk`.

| Flavor | Dùng khi | Video cuộc gọi |
|---|---|---|
| `dev` | Phát triển; bản debug, nạp mã qua Metro (`npm start`) | `stub` |
| `e2e` | QA; bản release có deep link và marker kiểm thử | `stub` |
| `release` | Bản dùng thật | luôn `full` |

- Với `dev` và `e2e`, đặt `TEACHER_CALL_ASSETS=full` nếu cần video thật.
- Cần đúng một thiết bị trong `adb devices`. Nếu có nhiều thiết bị, thêm `--device <serial>`; nếu chỉ muốn build, thêm `--no-install`.
- Mỗi pha build tối đa 7 phút. Quá giờ là có lỗi cần điều tra; script ghi chẩn đoán vào `.qa-out/`.
- Không dùng `expo run:android` để tạo bản QA: bản đó thiếu marker nên mọi kịch bản đều FAIL.
- Bản release chạy bằng bundle nhúng sẵn, nên đổi mã xong phải build và cài lại.
- Xem đầy đủ cờ bằng `node tools/qa/build.mjs --help`.

## Kiểm thử

| Lệnh | Việc |
|---|---|
| `npm test` | Unit test (Jest), gồm giả lập chơi các game |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm run lint` | ESLint, gồm luật ranh giới module |
| `npm run check` | Kiểm nội dung, ma trận bài, lint, typecheck và test |
| `npm run qa:headless` | QA không cần thiết bị (dưới 1 phút) |
| `npm run qa` | **QA hằng ngày** (khoảng 5 phút): thêm chạm và kéo thật trên emulator |
| `npm run qa -- --sizes all` | Chạy khi đổi bố cục hoặc toạ độ chạm: thử nhiều cỡ màn |
| `npm run qa:leak` | Kiểm manifest và bundle: quyền, API chụp hoặc ghi hình |

`npm run qa` tự mở emulator và đóng những máy nó đã mở. Khi có lỗi, đọc `.qa-out/fast/<giờ>/report.md` rồi chạy lại phần lỗi:

```powershell
npm run qa -- --device-only --failed
```

Khi đổi giao diện, phải xem bằng mắt ảnh trong thư mục `sheets/` của lượt chạy. Bộ Maestro đầy đủ (`qa:parallel`, `qa:final`) chỉ chạy trước đợt phát hành. Chi tiết ở [tests/qa/README.md](tests/qa/README.md).

Git hook được cấu hình trong [lefthook.yml](lefthook.yml). Nếu hook chưa chạy, cài bằng `npx lefthook install`.

## Cấu trúc dự án

```
src/
  app-shell/    khởi động app, điều hướng
  features/     màn hình: vùng của bé, bài học, khu phụ huynh, cuộc gọi cô giáo
  games/        mỗi game một thư mục; engine/ là phần dùng chung
  core/         âm thanh, nội dung, gợi ý, tiến độ, lưu trữ, hẹn giờ, ui-kit
  extensions/   điểm mở rộng
content/        bài học, từ vựng, lời thoại (JSON)
assets/         ảnh, âm thanh, video, font đóng gói vào app
modules/        module native riêng
plugins/        Expo config plugin (quyền, manifest)
tools/          pipeline sinh nội dung và công cụ QA
tests/          unit test và kịch bản QA
specs/          tài liệu Spec Kit
docs/images/    logo và ảnh chụp dùng trong README
```

**Ranh giới module:** `features → games → core`. Các game không import lẫn nhau, chỉ dùng chung qua `games/engine`. ESLint kiểm tra luật này.

Trong giao diện, lấy cỡ màn bằng `useViewport()`, không dùng `Dimensions` hay `useWindowDimensions`.

## Nội dung và asset

Nội dung là dữ liệu: bài mới dùng game có sẵn thì chỉ cần sửa JSON.

1. Thêm từ vựng vào `content/items/`.
2. Khai báo bài trong `content/lessons/<chủ đề>/` và thêm id vào [content/topics.json](content/topics.json).
3. Chuẩn bị giọng đọc và ảnh bằng các lệnh bên dưới.
4. Chạy `npm run content:build`, rồi `npm run content:validate`.
5. Chạy `npm run content:matrix` để cập nhật ma trận bài, sau đó `npm run qa`.

| Lệnh | Việc |
|---|---|
| `npm run content:sfx` | Sinh hiệu ứng âm thanh |
| `npm run content:voice` | Sinh giọng đọc còn thiếu hoặc đã đổi lời |
| `npm run content:images` | Xử lý ảnh còn thiếu; mặc định chỉ in prompt (`IMAGE_PROVIDER=manual`) |
| `npm run content:optimize` | Tách nền, tối ưu và kiểm tra ảnh |
| `npm run content:review` | Tạo trang `dist/review/index.html` để phụ huynh xem ảnh, nghe giọng đọc và duyệt |
| `npm run content:all` | Chạy cả pipeline: sinh, tối ưu, build và validate |

Lưu ý:

- Khoá TTS Azure (`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`) đặt trong `.env.tools` ở gốc repo. **Không commit file này.**
- PNG nguồn nằm ở `assets-src/images/`. Thư mục `assets-src/` **không nằm trong git**, cần tự sao lưu.
- Ảnh trong `assets/images/` phải có nền trong suốt (RGBA).
- Tách nền và các công cụ TTS, sinh ảnh chạy cục bộ cần môi trường Python riêng (xem `tools/tts-local/`).
- Sản xuất video cô giáo: [tools/teacher-video/README.md](tools/teacher-video/README.md). Clip bài hát: [tools/song/README.md](tools/song/README.md).

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| App hiện màn nghỉ ban đêm khi test | Đã hết giờ chơi. Chạy `adb shell pm clear com.banhbao.hoccung` (**xoá toàn bộ tiến độ trên thiết bị đó**) |
| Đổi ảnh hoặc âm thanh nhưng app vẫn dùng bản cũ | Build bằng `tools/qa/build.mjs` và không thêm `--keep-cache` hay `--no-sync` |
| CMake hoặc ninja báo lỗi đường dẫn | Build trong `C:\bb`, không build trực tiếp trong repo |

## Phát hành

- Mỗi lần push lên `main` hoặc mở pull request, [CI](.github/workflows/ci.yml) chạy `npm run check`.
- Đẩy tag `v<version>` thì [Release](.github/workflows/release.yml) tự build APK (arm64-v8a, armeabi-v7a) và đăng lên Releases.
- Để build nhanh, workflow Release cũng build APK (không đăng) khi `main` đổi `package-lock.json`, `app.config.ts`, `plugins/`, `modules/` hoặc chính workflow. Lượt đó lưu cache Gradle và ccache cho các tag sau. Nếu đẩy tag trước khi lượt đó xong, tag chỉ dùng được cache cũ hơn. GitHub xoá cache không được dùng quá 7 ngày; khi đó vào **Actions → Release → Run workflow** (nhánh `main`), đợi xong rồi mới đẩy tag.

Để ra bản mới: sửa `version` và **tăng `versionCode`** trong [app.config.ts](app.config.ts), thêm file `.github/release-notes/v<version>.md`, commit rồi đẩy `main`:

```powershell
git push origin main
```

Đợi lượt **Release** trên `main` chạy xong (lượt này tạo cache), sau đó tạo tag:

```powershell
git tag v0.2
```

Rồi đẩy tag:

```powershell
git push origin v0.2
```

## Giấy phép

Repo chưa cấp giấy phép mã nguồn mở: bạn được xem và tham khảo, mọi quyền khác được giữ lại. Thành phần bên thứ ba theo giấy phép riêng; nguồn asset ghi tại [assets/CREDITS.json](assets/CREDITS.json), [assets/video/CREDITS.md](assets/video/CREDITS.md) và [assets/audio/sfx/CREDITS.md](assets/audio/sfx/CREDITS.md).

## Tài liệu

- [Hiến chương dự án](.specify/memory/constitution.md): các nguyên tắc bắt buộc, **đọc trước khi thay đổi app**
- [Spec 001](specs/001-learning-games-mvp/spec.md): các game học (MVP)
- [Spec 002](specs/002-teacher-video-call/spec.md): cuộc gọi cô giáo
- [Spec 003](specs/003-game-engine-new-games/research.md): bộ game chuyển động
