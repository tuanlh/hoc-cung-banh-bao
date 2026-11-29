# Research — Học cùng Bánh Bao Phase 1

Mỗi mục theo định dạng: **Decision / Rationale / Alternatives considered**.

## R1. Khung chương trình cho trẻ 4 tuổi

- **Decision**: Lấy mục tiêu từ *Chương trình làm quen với tiếng Anh dành cho trẻ em mẫu giáo*
  (TT 50/2020/TT-BGDĐT, sửa đổi bởi TT 09/2025/TT-BGDĐT): trẻ **hứng thú**, **nghe – nhận biết** từ
  chỉ người/vật/hành động quen thuộc, mạnh dạn chào hỏi đơn giản. Lấy từ vựng từ danh mục
  Cambridge **Pre-A1 Starters** (bản dành cho 6+), lọc lấy các từ cụ thể, có thể vẽ được, gần gũi
  với trẻ Việt Nam. Thứ tự: Hello → Animals → Fruits & Food → Things & Toys → Numbers → Alphabet
  (chữ cái học song song, không bắt buộc theo thứ tự A–Z).
- **Rationale**: TT 50 nhấn mạnh "làm quen", không đánh giá — khớp với "học không thất bại".
  Danh mục Starters là chuẩn quốc tế phổ biến nhất cho trẻ nhỏ học tiếng Anh. Một hoạt động trong
  chương trình mầm non kéo dài khoảng 25–35 phút, khớp với giới hạn 30 phút/phiên.
- **Nguyên tắc sư phạm áp dụng**:
  - Học từ qua hình + âm thanh + hành động (TPR — Total Physical Response được mô phỏng bằng chạm/kéo).
  - Lặp lại có khoảng cách: mỗi từ xuất hiện lại ở ≥ 3 kiểu trò chơi khác nhau.
  - Mỗi bài 3–6 từ mới; chữ cái dạy theo **âm + từ** ("A /æ/ – apple"), dạy chữ in hoa trước,
  chữ thường xuất hiện cạnh.
  - Số: đếm vật cụ thể 1–5 trước, sau đó 6–10.
  - Giao tiếp: câu ngắn theo cặp hỏi–đáp, có nhân vật thể hiện bằng cử chỉ.
- **Alternatives**: Chương trình EYFS (UK) — tốt về phát triển nhưng không phải chương trình
  tiếng Anh như ngoại ngữ; giáo trình thương mại (Super Safari, Little Big World) — có bản quyền.

### Chi tiết nội dung Phase 1 (bản nháp — phụ huynh duyệt)

| Chủ đề | Bài | Mục học | Kiểu trò chơi |
|---|---|---|---|
| Hello! | 1 Hello & Goodbye | Hello, Hi, Goodbye, Bye-bye | talk-scene |
| | 2 Thank you & Please | Thank you, Please, Sorry, Yes/No | talk-scene |
| | 3 Good morning / Good night | Good morning, Good night | talk-scene |
| | 4 How are you? | How are you? – I'm fine, thank you | talk-scene |
| | 5 What's your name? | What's your name? – I'm Bánh Bao | talk-scene |
| Animals | 1 Pets | dog, cat, fish, bird | tap-to-hear → find-it |
| | 2 Farm | cow, pig, duck, chicken, horse | tap-to-hear, drag-match (vào chuồng) |
| | 3 Zoo | lion, tiger, elephant, monkey | find-it |
| | 4 Small friends | rabbit, frog, bear, goat | pop-balloons |
| Fruits & Food | 1 Fruits | apple, banana, orange, grapes | tap-to-hear |
| | 2 More fruits | mango, watermelon + ôn | drag-match (vào giỏ) |
| | 3 Yummy | milk, bread, egg, rice, cake, water | find-it |
| Things & Toys | 1 Toys | ball, doll, car, teddy bear, kite | tap-to-hear |
| | 2 My room | bed, chair, table, book | find-it |
| | 3 School bag | bag, pencil, cup, hat | drag-match |
| Numbers | 1 One to three | 1–3 | count |
| | 2 Four & five | 4–5 | count |
| | 3 Six to eight | 6–8 | count |
| | 4 Nine & ten | 9–10 | count |
| | 5 Number balloons | 1–10 ôn | pop-balloons |
| Alphabet | 1–9 | A–Z, 3 chữ/bài (bài 9: Y, Z + ôn X để đủ 3 mục): A apple, B ball, C cat, D dog, E egg, F fish, G goat, H hat, I ice cream, J juice, K kite, L lion, M monkey, N nose, O orange, P pig, Q queen, R rabbit, S sun, T tiger, U umbrella, V van, W water, X fox (chữ x ở cuối), Y yo-yo, Z zebra | tap-to-hear (cảnh) + find-it |
| Songs (video) | ABC song, Counting song, Animal sounds | — | video |

> **Cập nhật 2026-11-16**: cột "Kiểu trò chơi" ở trên là bản nháp cũ (1 bài = 1 game). Hiện hành: mỗi bài gồm 3 game cố định + mỗi chủ đề có 1 bài review → xem R16 (12 loại game) và R18 (ánh xạ id → 3 game của 29 bài + 6 review).

Tổng (bản nháp cũ): 29 bài trò chơi + 3 video = 32 bài; hiện hành: **35 bài = 29 thường + 6 review, 0 video** (FR-016); **66 mục tiếng Anh** (đồng bộ spec theo content thật, D9; bản nháp cũ ghi ~105 và các cụm "How are you?"/"What's your name?" đã bỏ). Từ minh hoạ chữ cái được chọn để **tái dùng** hình
của các chủ đề khác (giảm số asset cần tạo).

## R2. Framework app

- **Decision**: React Native + TypeScript qua **Expo** (bản SDK ổn định mới nhất lúc init, dùng
  *development build* / `expo prebuild`, New Architecture bật mặc định).
- **Rationale**: Yêu cầu React Native; Expo cung cấp sẵn module audio/video/screen-orientation/
  navigation-bar, build APK cục bộ dễ (`eas build --local` hoặc `gradlew assembleRelease`), vẫn
  có thể thêm native code khi cần.
- **Alternatives**: React Native CLI thuần — nhiều cấu hình native thủ công hơn mà không lợi gì.

## R3. Điều hướng

- **Decision**: React Navigation (native-stack), header ẩn hoàn toàn, chặn `gestureEnabled`,
  một `BackHandler` toàn cục do `app-shell` quản lý.
- **Rationale**: Ít màn hình; cần kiểm soát Back tuyệt đối — làm tường minh dễ kiểm thử hơn
  routing theo file.
- **Alternatives**: expo-router — tiện cho app nhiều màn/deep link, không cần ở đây.

## R4. Animation & tương tác

- **Decision**: `react-native-reanimated` + `react-native-gesture-handler` cho nảy/lắc/kéo thả;
  `lottie-react-native` cho linh vật, pháo giấy, bàn tay hướng dẫn, mũi tên nhấp nháy.
- **Rationale**: Chạy trên UI thread → 60fps; Lottie cho phép animation đẹp với file nhỏ.
- **Alternatives**: react-native-skia (mạnh nhưng thừa cho Phase 1); Animated API cũ (kém mượt).

## R5. Audio độ trễ thấp

- **Decision**: `expo-audio`, **preload** toàn bộ audio của bài khi vào bài; `AudioManager` có 3
  kênh (voice, sfx, music), voice độc quyền, music tự giảm (ducking) khi voice phát. Đo độ trễ
  trên máy thật ở sprint đầu; nếu > 150ms thì chuyển kênh sfx sang `react-native-audio-api`.
- **Rationale**: API đơn giản, chính chủ Expo. Preload loại bỏ thời gian load khi chạm.
- **Alternatives**: react-native-sound/track-player (không cần phát nền/playlist).
- **Kết quả đo sơ bộ T023/T074** — **thiết bị đo chưa được xác nhận là Galaxy A22 thật**: nhãn trong lần ghi gốc là
  "Galaxy A22 SM-A225F, bản release, màn 90Hz", nhưng bản build đã kiểm chứng mới có ABI x86_64 (emulator, T077) nên coi các số
  dưới đây là **tham khảo** cho tới khi **T023 (đang mở) đo lại trên Galaxy A22 thật (arm64-v8a)** và cập nhật mục này.
  Cách đo: `adb shell input tap` + log `[perf]` trong JS: `src/core/perf.ts`, bật `PERF_LOG = true` để đo lại:
  - **Trước khi tối ưu** (`AudioManager.preload` chỉ là no-op, mỗi lần phát tạo `createAudioPlayer` mới):
    từ lúc gọi play đến khi player báo `playing` = **~200–240 ms** cho cả âm chạm lẫn giọng từ (mẫu 6 lần chạm;
    1 lần ~100 ms) → **vượt 150 ms**.
  - **Sau khi tối ưu**: `AudioManager.preload` dựng sẵn pool player expo-audio theo bài (`warm`/`clear` trong
    `expoPlayer.ts`; `unload()` giải phóng khi rời bài, riêng `sfx/tap` giữ suốt phiên). Phát lại = tái dùng player.
    - Âm chạm/sfx (tap, pop, boing): **31–90 ms** (đa số ~35–50 ms) tính từ lúc gọi play → đạt ≤150 ms.
    - Thoại đơn lẻ (intro/prompt): ~30 ms. Thoại từ khi phát **đồng thời** với âm chạm: **160–178 ms** (mẫu 5 lần)
      — nhỉnh hơn 150 ms một chút do hai player khởi động cùng lúc (nghi tranh chấp audio focus); đã ghi nhận, chưa xử lý.
  - **Quyết định**: **chưa cần chuyển sfx sang `react-native-audio-api`** — preload bằng expo-audio đã đưa sfx từ ~200 ms
    xuống <100 ms. Nếu sau này đo thấy thoại đồng thời với sfx cần <150 ms, thì chuyển sfx (hoặc cả hai) sang
    `react-native-audio-api` là phương án dự phòng.
  - Giới hạn phép đo: mốc đo là JS (lúc gọi play → sự kiện `playing` của player); **không gồm** độ trễ phần cứng/pipeline
    đầu ra của máy (tai nghe/loa) và độ trễ từ cảm ứng đến JS. Chưa có đo bằng thiết bị ngoài (camera tốc độ cao,
    loopback) nên số này là cận dưới.

## R6. Lưu trữ & state

- **Decision**: `react-native-mmkv` (đồng bộ, nhanh) cho tiến độ/cài đặt/phiên; `zustand` cho
  state UI, persist qua MMKV. Dữ liệu có `schemaVersion` để migrate.
- **Alternatives**: AsyncStorage (chậm, bất đồng bộ), SQLite (thừa).

## R7. Nội dung là dữ liệu & đóng gói asset

- **Decision**: Manifest JSON trong `content/` được validate bằng **zod** (schema dùng chung cho
  tool build và runtime dev). Script `tools/build-asset-map` sinh `assetMap.generated.ts` chứa các
  `require()` tĩnh (Metro yêu cầu require tĩnh để đóng gói offline).
- **Rationale**: Thêm bài = thêm JSON + asset + chạy script. Lỗi thiếu file bị bắt lúc build.
- **Alternatives**: Đọc file từ `android/app/src/main/assets` bằng FS — mất type-safety, phức tạp hơn.

## R8. Sinh giọng nói (build time)

- **Decision**: Pipeline `tools/gen-voice` đọc mọi câu thoại trong manifest + `content/voice/vi.json`,
  gọi **adapter TTS** có thể thay đổi, xuất WAV → chuẩn hoá loudness (−16 LUFS, ffmpeg) → mã hoá
  AAC `.m4a` ≥ 128kbps. Cache theo hash(text+voice+settings) để không sinh lại.
  - Giọng Việt mặc định đề xuất: **Azure Neural `vi-VN-HoaiMyNeural`** (nữ, miền Bắc, tự nhiên),
    SSML tốc độ −10%, cao độ +5%. Phương án thay: Google Cloud TTS vi-VN (Chirp 3 HD/Neural2),
    ElevenLabs (đa ngôn ngữ), hoặc mô hình mở chạy local (VieNeu-TTS, F5-TTS Vietnamese) nếu muốn
    không dùng cloud.
  - Giọng Anh: giọng nữ en-US rõ, ấm (ví dụ Azure `en-US-AnaNeural` — giọng trẻ em, hoặc
    `en-US-JennyNeural`), tốc độ −15%, có khoảng lặng 300ms trước/sau.
  - Phương án tốt nhất về chất lượng: phụ huynh/người thân thu âm giọng Việt thật; pipeline vẫn
    chuẩn hoá được file thu âm (adapter "recorded").
- **Quyết định (2026-11-15)**: phụ huynh nghe so sánh Azure với local (VieNeu-TTS / Kokoro) và chọn **Azure** cho cả câu,
  từ và chữ cái: Việt `vi-VN-HoaiMyNeural`, Anh `en-US-AnaNeural` (rate −10%). Cấu hình ở `content/voice/voice-config.json`
  (`provider: "azure"`); khoá `AZURE_SPEECH_KEY` (1 trong 2 key) + `AZURE_SPEECH_REGION` trong `.env.tools` (không commit,
  `content:voice` tự nạp). Local giữ làm adapter dự phòng. Adapter hỗ trợ `rate` riêng từng lời, `parts` (khoảng lặng → `<break>`)
  và `letter`+`ipa` (R8a).
- **Provider hiện hành (làm rõ, xem thêm R19 "Giọng VI duy nhất")**: **VI = Azure `vi-VN-HoaiMyNeural`** (một provider/giọng cho
  toàn bộ `vi.json`); **EN = Azure `en-US-AnaNeural`, rate −10** cho từ/cụm từ và cả 2 clip chữ cái (R8a). Cấu hình thực tế ở
  `content/voice/voice-config.json` (`provider: "azure"`). VieNeu-TTS ("Mỹ Duyên") và Kokoro (`af_heart`) chỉ còn là adapter dự
  phòng/lịch sử (mô tả cũ ở T019).
- **Rationale**: App offline nên TTS chỉ chạy lúc build; adapter giúp đổi nhà cung cấp không ảnh
  hưởng app. Mọi file được phụ huynh nghe duyệt (`tools/review-voice` tạo trang HTML nghe thử).
- **Alternatives**: TTS on-device lúc runtime — chất lượng giọng Việt kém, phụ thuộc máy.

## R8a. Đọc tên chữ cái tiếng Anh kiểu giáo viên — 2 clip ghép trong app (Azure)

> **Hiện hành (từ 2026-11-15).** Thay cho cách cũ dùng Kokoro (mục "Phương án cũ" bên dưới). Phụ huynh đã nghe so
> sánh Azure với local và chọn **Azure** cho toàn bộ giọng; chữ cái cũng chuyển sang Azure.

- **Mục tiêu**: cụm "A … as in apple … A" với **quãng ngắt từ ~3 s trở lên** giữa chữ và "as in apple" (bé kịp nhìn hình, nhớ chữ),
  và clip tên chữ dùng lại được cho game khác (tìm chữ, bóng bay, ghép chữ…) mà không phải nghe cả cụm dài.
- **Decision**: mỗi chữ cái có **2 clip riêng**, app tự ghép lúc phát:
  1. `en/letter-a` — **chỉ tên chữ** "A". Azure `en-US-AnaNeural`, SSML
     `<prosody rate="-35%"><emphasis level="strong"><phoneme alphabet="ipa" ph="eɪ">A</phoneme></emphasis></prosody>`
     (kiểu "chậm và nhấn mạnh"). IPA ép đúng tên chữ (đưa thẳng "A" dễ ra mạo từ /ə/). Bảng IPA 26 chữ nằm trong
     `content/voice/pronunciations.json` (`{ "letter": "A", "ipa": "eɪ", "rate": -35 }`).
  2. `en/letter-a-as` — đoạn **"as in apple"** (văn bản đầy đủ trong `pronunciations.json`:
     `{ "text": "as in apple", "rate": -12 }`). Dùng "as in" (không phải "as an"): đúng ngữ pháp cho mọi từ (as in banana…).
  - Item chữ cái khai báo `audioEn` = clip 1 và `audioEnPhrase` = clip 2 (`content/items/alphabet.json`).
  - **App ghép** (`GameHost.sayItem(item, { withPhrase: true })`): `audioEn` → chờ `gap1` → `audioEnPhrase` → chờ `gap2` →
    `audioEn`. Mặc định `LETTER_PHRASE_GAPS_MS = [2000, 0]` (`src/games/engine/GameHost.tsx`) là quãng lặng **thêm**; đổi
    riêng từng chữ bằng field `phraseGapsMs: [gap1, gap2]` trên item. Chạm lại giữa chừng thì huỷ chuỗi cũ (không đọc chồng).
  - **Chỉ `tap-to-hear` truyền `withPhrase`**. Các game cần phản hồi nhanh (find-it, pop-balloons, đáp án sai…) gọi
    `sayItem(item)` / `say(item.audioEn)` nên chỉ nghe tên chữ ngắn (~0,6 s).
- **Quãng nghỉ từ 3 s trở lên (lệch dài hơn thì chấp nhận)**: KHÔNG cắt lặng clip. Azure đã chèn sẵn lặng: đầu clip ~0,2 s, cuối tên chữ ~1,3 s,
  cuối "as in …" ~1,0 s (đo trên 26 chữ). Quãng nghe thực tế = lặng cuối clip trước + gap thêm + lặng đầu clip sau
  ≈ 1,3 + 2,0 + 0,2 ≈ 3,5 s (chữ → "as in") và ≈ 1,0 + 0 + 0,2 ≈ 1,2 s ("as in" → chữ). Đổi giọng/nhà cung cấp thì đo lại
  lặng đầu/cuối rồi chỉnh `LETTER_PHRASE_GAPS_MS`.
- **Cache**: hash gồm provider|giọng|rate|text, text chữ cái có `ipa` → sửa IPA/rate là tự sinh lại. Sau khi sinh lại phải
  chạy `content:optimize` (mp3 → m4a, chuẩn hoá loudness).
- **Mẫu để chọn kiểu** (script dùng một lần, không thuộc pipeline): `tools/gen-voice/azure-samples.ts` (so giọng),
  `tools/gen-voice/azure-letters.ts [chữ]` (10 cách điều khiển SSML cho tên chữ) → `tools/tts-local/samples/`.
  Kiểu được chọn: **chậm và nhấn mạnh** (`5-ipa-cham-nhan`).
- **Quy ước thêm chữ/âm mới**: thêm hai mục `en/letter-x` (`letter` + `ipa` + `rate`) và `en/letter-x-as` (`text`) vào
  `pronunciations.json`, thêm `audioEnPhrase` vào item; không cần code. Adapter Azure báo lỗi nếu chữ cái thiếu `ipa`.
- **Việc còn lại**: phụ huynh nghe duyệt 26 cặp clip (chưa duyệt) và nghe thử độ dài quãng nghỉ 3 s trên thiết bị.

### Phương án cũ (không còn dùng): Kokoro-82M

Giữ làm lịch sử và làm adapter dự phòng (`provider: "local"`, `tools/tts-en/letters.py` vẫn còn, `pronunciations.json`
chỉ cần `letter` + `word`; trong cấu hình có thể đặt riêng nhà cung cấp cho chữ cái bằng `letters` trong `voice-config.json`).

#### Chi tiết kỹ thuật phương án Kokoro

- **Vấn đề**: Đưa thẳng `"A"` cho TTS ra âm quá ngắn, bị cụt; không giống giáo viên dạy bé phát âm.
- **Nguyên nhân gốc** (đã kiểm chứng):
  1. G2P của Kokoro (misaki) đọc `"A"` là mạo từ `/ɐ/` (~200 ms). Các cách viết "kéo dài" như
     `"Eeeay."`, `"Beee."`, `"Cuuue."` là từ lạ → misaki trả `❓` → âm méo (Whisper nghe "Eleazy",
     "A day", "They"…). **Bài học: luôn in kết quả `pipe.g2p(text)` trước khi tin một cách viết.**
  2. Chữ cái ở **cuối lượt nói** bị model cho tắt dần sớm (chỉ ~240 ms năng lượng rõ) → nghe "cụt".
     Cùng chữ đó ở đầu/giữa lượt (có dấu chấm hai bên) giữ được ~500–600 ms.
  3. Kokoro không có `length_scale` (đó là tham số của Piper/VITS); `speed` kéo đều cả câu.
- **Decision** (`tools/tts-en/letters.py`, gọi từ worker khi `pronunciations.json` có `letter`+`word`):
  1. **Đưa phoneme trực tiếp**, bỏ G2P (bảng `LETTER_PS`, ký hiệu misaki: `A`=eɪ, `I`=aɪ, `O`=oʊ).
  2. **Kéo dài ở tầng thời lượng phoneme trong model**: chạy lại `forward_with_tokens` của KModel,
     cộng thêm khung (25 ms/khung) vào `pred_dur` của nguyên âm trong tên chữ để đạt `TARGET_MS`
     (450–650 ms). Chữ số sau phoneme là trọng số kéo dài (vd `ˈɛ1m1` = kéo đều /ɛ/ và /m/).
     Không time-stretch audio.
  3. **Một lượt có ngữ cảnh**: `Letter A. A. A as in apple. A. Letter A.` (speed 0.88); chỉ lấy các
     chữ cái đứng giữa hai dấu chấm, không lấy chữ ở cuối lượt.
  4. **Cắt theo căn chỉnh của chính model** (biết khung nào thuộc dấu chấm = lặng, cắt ở giữa), bỏ
     lặng hai đầu ở ngưỡng −50 dB có chừa đệm, fade-in 10 ms / fade-out 40 ms; ghép
     `A + 500 ms + "A as in apple" + 500 ms + A`. Kết quả: chữ đơn ~430–520 ms (W ~650 ms), clip ~3 s.
- **Tham số rút ra từ thử nghiệm** (quét 3 mức/chữ, chấm bằng Whisper `small.en`):
  - Kéo nguyên âm quá ~600 ms có hại: /ɛ/ rung thành "F…F…F"; A/H thành "eight"/"8-inch";
    W ≥ 750 ms méo thành "dove-able". Mặc định 520 ms; A, I, Y, H, R 450 ms; W 650 ms.
  - Nhóm /ɛ/ + phụ âm cuối (F L M N S X): kéo đều nguyên âm và phụ âm cuối, 480 ms. Chỉ kéo phụ âm
    thì thành "L-L-L-L"; chỉ kéo /ɛ/ thì rung.
  - Tách nguyên âm đôi thành 2 token (`e`+`ɪ`) nghe như "A-A"; giữ token gốc `A`/`I` của misaki.
  - Mồi "Letter" ngay trước chữ cần cắt gây rò âm /ɹ/ nếu cắt theo năng lượng → phải cắt theo căn chỉnh.
  - Ép thời lượng dấu chấm dài ra để tạo lặng sinh tạp âm; chèn lặng bằng số 0 khi ghép thì sạch.
- **Cách kiểm tra khách quan** (khi không nghe trực tiếp được): Whisper (`faster-whisper` small.en,
  CPU) phiên âm (a) chữ đơn tách ra, (b) cả clip phải khớp `X X as in <từ> X` và không lặp kiểu
  "E-E-E-E" (dấu hiệu rung); đo số đoạn tách bởi lặng ≥ 400 ms (phải đúng 3) và độ dài âm rõ
  (trong 20 dB so với đỉnh). Whisper với chữ đơn khá nhiễu (hay nghe M/N thành "and", A thành "8"),
  nên chỉ dùng để so sánh tương đối giữa các biến thể; phụ huynh vẫn là người duyệt cuối.
- **Cache**: hash audio chữ cái gồm dấu vân tay nội dung `letters.py` → sửa phoneme/độ dài là tự sinh lại.
- **Áp dụng cho vấn đề tương tự**: từ/âm đơn quá ngắn (số đếm "one", âm vị /æ/ khi dạy phonics, từ
  một âm tiết) → dùng cùng `synth_marked`: phoneme trực tiếp + kéo thời lượng nguyên âm + đặt mục
  tiêu giữa câu ngữ cảnh + cắt theo căn chỉnh. Tránh để âm cần dùng ở cuối lượt nói.
- **Đã duyệt**: phụ huynh nghe O và S thấy ổn, dù đây là hai chữ có điểm ASR thấp nhất (S hay bị Whisper
  nghe thành "As").
- **Lưu ý khi mở rộng**: clip `en/letter-*` dài 3,4–3,5 s (W 4,3 s). Hiện cả 9 bài chữ cái đều dùng
  `tap-to-hear` nên độ dài này phù hợp. Nếu sau này đưa chữ cái vào game cần phản hồi nhanh (bóng bay,
  tìm hình), hãy sinh thêm bản chỉ đọc tên chữ (ref riêng, ví dụ `en/letter-a-short`) từ `letter_clip`
  thay vì rút ngắn bản hiện có.

## R9. Sinh hình ảnh

- **Decision**: Pipeline `tools/gen-images` với **style guide prompt cố định** + prompt riêng mỗi
  mục; **ưu tiên sinh ảnh bằng skill `codex-image`** (Codex CLI qua `codex exec`, đã kiểm chứng 2026-11-16: ảnh đẹp hơn; xuất PNG nền trắng/kem vào `assets-src/images/` → tách nền → resize/WebP); **chỉ khi skill này thất bại** (CLI lỗi/hết hạn mức/chưa đăng nhập, không ra file) mới dùng công cụ sinh ảnh AI khác (adapter). Hai phong cách:
  - `realistic-soft` cho vật thật: "semi-realistic children's book illustration, accurate shape and
    color, soft lighting, clean edges, plain background".
  - `cute-cartoon` cho nhân vật/khung cảnh/UI: bo tròn, pastel, mắt to.
  Mỗi ảnh lưu prompt/seed vào `assets/CREDITS` (định dạng JSON: `assets/CREDITS.json`, tên theo constitution); phụ huynh duyệt qua trang xem trước.
- **Rationale**: Tái lập được, đồng nhất phong cách, đáp ứng "dễ thương nhưng chân thật".
- **Alternatives**: Kho ảnh miễn phí (Openmoji/Twemoji quá đơn giản cho vật thật; ảnh chụp không
  đồng nhất phong cách); thuê vẽ (tốn kém).

## R10. Video & animation bài hát

- **Decision**: Phase 1 dùng **Lottie + audio** cho phần lớn hoạt hình (nhẹ). Bài hát (ABC song,
  đếm số, tiếng con vật) là giai điệu dân gian/public domain, tự dựng audio + hình → render MP4
  1080p H.264 (Remotion hoặc ffmpeg ghép slide), phát bằng `expo-video` không có thanh điều khiển.
- **Alternatives**: Nhúng video YouTube (cần mạng, có quảng cáo) — loại.

## R11. Chống thoát & kiosk

- **Decision**: Immersive (`expo-navigation-bar` ẩn + `behavior: overlay-swipe`, `expo-status-bar`
  hidden), khoá ngang trong `app.json`, `BackHandler` chặn, Parent Gate (giữ 3s + phép cộng 2 số
  có tổng 10–18, nhập bằng bàn phím số lớn). Hướng dẫn phụ huynh bật **Screen pinning** của Android.
- **Alternatives**: `startLockTask` (Lock Task Mode) cần device-owner — quá phức tạp cho dùng gia đình;
  để dành nếu cần.

## R12. Hẹn giờ phiên

- **Decision**: `session-timer` cộng dồn thời gian **foreground** (AppState), tick mỗi 1s, lưu MMKV
  mỗi 10s và khi chuyển nền. Khoá lưu `lockedAt` (wall clock) + `lockedElapsed`. Khi mở app, nếu đang
  khoá và đồng hồ hệ thống lùi về trước `lockedAt` → giữ khoá.
- **Alternatives**: Android `UsageStatsManager` — cần quyền đặc biệt, không cần thiết.

## R13. Kiểm thử

- **Decision**: Jest + React Native Testing Library (unit/component); **Maestro** cho E2E trên
  máy/emulator (luồng sảnh → bài → ăn mừng, Back bị chặn, Parent Gate, hết giờ). Script
  `validate-content` chạy trong `npm test`. Thêm kiểm tra lint tuỳ chỉnh: cấm component `Text`
  trong `features/child-zone` và `games/*` ngoài `ui-kit/ContentLabel`.
- **Alternatives**: Detox — cấu hình nặng hơn Maestro.

## R14. Điểm mở rộng cho Phase 2 (cô giáo gọi video)

- **Decision**: Định nghĩa `LessonEndExtension` registry trong `src/extensions/`. Màn kết thúc bài
  hỏi registry các extension đủ điều kiện; Phase 1 registry rỗng. Phase 2 thêm module
  `teacher-call` (cuộc gọi video một chiều, video cô giáo dựng sẵn; KHÔNG micro, KHÔNG VAD, KHÔNG
  quyền `RECORD_AUDIO` — cấm theo constitution 1.8.0, mục IV). Thiết kế Phase 2 nằm ở
  `specs/002-teacher-video-call/` (spec.md, research.md R8).

## R15. Kết quả đo hiệu năng T074 (sơ bộ — chờ đo lại trên Galaxy A22 thật, so với SC-003)

Thiết bị: số liệu ghi nhận ban đầu gắn nhãn "Galaxy A22 SM-A225F" nhưng chưa xác nhận được là máy thật (bản build kiểm chứng mới có
ABI x86_64 — T077); xem R5. **Coi là tham khảo cho tới khi T023 đo lại trên Galaxy A22 thật (arm64-v8a) rồi cập nhật bảng.**
Bản release, màn hình 90 Hz, đo bằng `adb` (gfxinfo/meminfo) + log `[perf]` (xem R5). Chưa đo bằng thiết bị ngoài.

| Chỉ số | Kết quả | SC-003 / mục tiêu |
|---|---|---|
| FPS (trò bóng bay + tap-to-hear, ~20 s hoạt hình) | ~90 khung/s (1814 khung/20 s), khung chậm 0,06% (1/1814), p50 12 ms, p90 14 ms, p99 15 ms | ≥ 60 fps ✅ |
| Hình ảnh sau chạm | Lệnh scale (native driver) phát cùng lúc với `onPress`; state hiển thị nhãn commit sau **~20–40 ms** từ lúc xử lý chạm | ≤ 100 ms ✅ (mốc JS; chưa đo pixel thực) |
| Audio sau chạm | sfx 31–90 ms; thoại đồng thời với sfx 160–178 ms | ≤ 150 ms ✅ với sfx, ⚠️ thoại ~10–30 ms quá ngưỡng khi phát chung với âm chạm |
| Phản hồi khi chọn đúng (bóng bay) | Chạm → phản hồi bắt đầu ≈ **180 ms** (sfx pop ~50 ms; số đo cũ khi còn lời khen giọng nói — nay chỉ sfx `ting` + ✓/sao, Quyết định người dùng 2026-11-20) | < 300 ms ✅ (1 mẫu rõ ràng) |
| Vào bài (preload 12–15 clip) | **~0,55–0,7 s** | ≤ 1 s ✅ |
| Bộ nhớ (PSS) | 188 MB (tap-to-hear, mới mở) → 250 MB (sau vài phút, có hoạt hình); ổn định ~300 MB quanh sảnh/lesson; 6 vòng vào/ra bài tăng ~+2,4 MB tổng (không rò rỉ rõ rệt) | không đặt ngưỡng |

Tối ưu đã làm: (1) preload thật theo bài + giải phóng khi rời bài (pool player, mục trên); (2) sửa lỗi `GameHost` chạy lại
preload + intro mỗi khi màn Game render lại vì `content.lesson()` tạo object mới mỗi lần render (`GameScreen` dùng `useMemo`).
Chưa đo/ghi nhận được: cảm nhận độ mượt/độ trễ khi bé chạm thật, nhiệt/pin khi chơi lâu, đo bằng camera tốc độ cao.

## R16. 12 loại game: chỉ dẫn, độ khó, chữ hiển thị (cập nhật 2026-11-16, theo spec FR-005/FR-033)

- **Decision**: 12 loại, chia 3 nhóm slot (G1 làm quen / G2 nhận diện / G3 củng cố). Mỗi bài = 1 game mỗi nhóm; bé gặp cùng
  từ vựng ở 3 dạng (đúng nguyên tắc "lặp lại có khoảng cách" ở R1). Chỉ dẫn giọng (VI) và cột "Hiển thị chữ" xem bảng
  trong spec.md FR-005; không nhắc lại ở đây.

| Loại | Slot | Độ khó với bé 4 tuổi | Thao tác | Ghi chú thiết kế |
|---|---|---|---|---|
| tap-to-hear | G1 | Rất dễ | chạm | không có đúng/sai; chữ cái đọc kiểu "A … as in apple … A" (R8a) |
| talk-scene | G1 | Rất dễ | chạm nhân vật | chỉ chủ đề hello |
| video | G1 | Rất dễ | xem | 0 bài ở Phase 1 (chờ clip) |
| find-it | G2 | Dễ | chạm | 2–3 lựa chọn; chữ hiện sau khi chọn đúng |
| shadow-match | G2 | Dễ–vừa | chạm | bóng = chính ảnh RGBA phủ đen (không thêm asset); chỉ cho word có ảnh vật rõ; sai: bóng lắc + boing, **không đọc từ** của bóng bị chạm; sau 2 lần sai làm nổi bóng đúng + đọc từ đích (ngoại lệ FR-004, D11), bóng không đổi thành ảnh màu |
| pop-balloons | G2 | Dễ | chạm (bóng chậm) | bóng ≤ 4 cùng lúc |
| feed-mascot | G2 | Dễ | chạm (món bay vào Bánh Bao) | `mode:'eat'` đồ ăn / `'give'` đồ chơi, con vật, cụm từ (D2) |
| memory-match | G3 | Vừa | chạm | chỉ 4 thẻ (2 cặp), lật sai úp lại không phạt |
| drag-match | G3 | Vừa | kéo | snap bán kính ≥ 80dp |
| jigsaw | G3 | Vừa–khó | kéo | 2–3 mảnh cắt dọc, tự hút nếu sai 2 lần/8 s |
| trace-letter | G3 | Khó nhất | kéo qua chấm | sai 2 lần → chạm từng chấm; chỉ chữ cái/số 1–9 |
| count | G3 | Vừa | chạm lần lượt | chỉ numbers, tới 10 vật |

- **Rationale**: thứ tự độ khó tăng dần trong bài (G1 dễ nhất, G3 khó nhất) khớp "làm quen → nhận diện → củng cố"; 4 game đơn giản
  chỉ chạm (memory-match, shadow-match, feed-mascot, + sẵn có) làm trước.

## R17. Loại game đã cân nhắc nhưng KHÔNG đưa vào

- **odd-one-out** ("chọn hình khác loại"): đòi hỏi bé phân loại/so sánh trừu tượng (phân nhóm) — vượt khả năng nhiều bé 4 tuổi và
  gần với "kiểm tra" hơn "làm quen" (trái tinh thần R1/TT 50); cần thêm nhãn nhóm → thêm chữ/độ phức tạp nội dung; thêm dữ liệu
  phân loại cho 105 mục mà không thêm giá trị so với `find-it`/`memory-match`.
- **hear-and-pick** ("nghe rồi chọn" không có hình mẫu): trùng chức năng với `find-it` (nghe từ → chọn hình); khác biệt duy nhất là
  ẩn gợi ý nên khó hơn mà không thêm kiểu tương tác mới; không cần engine riêng (có thể là biến thể params của `find-it` sau này).
- 12 loại hiện tại đã đủ 3 nhóm slot × ≥ 3 loại → đa dạng; thêm loại nữa tăng chi phí engine/asset/audio mà không giải quyết rủi ro nào.

## R18. Ánh xạ id bài thật → 3 game (nguồn: content/ hiện có, spec "Ma trận 3 game")

Nguyên tắc: **giữ nguyên id bài** (id là khoá của Progress — đổi id làm mất tiến độ), chỉ **sắp lại thứ tự** (numbers) và
**sửa `itemIds`** khi cần để mọi game hợp ITEM_RULES. Mục "G1" của mọi bài thường trong chủ đề giống nhau. Ghi chú: mọi item
hiện có đều có hình (`image`, phrase dùng `scene`) + `audioEn` (66 item) — không thiếu asset cho 3 game. Bảng giữa hai marker do `content:matrix` sinh
(contracts/content-manifest.md); dưới đây là **kế hoạch ban đầu** để viết content.

<!-- lesson-matrix:start -->
| Chủ đề | # | lessonId | kind | G1 | G2 | G3 | itemIds (step con ghi riêng) |
|---|---|---|---|---|---|---|---|
| hello | 1 | hello-talk | lesson | talk-scene | find-it | memory-match | phrase-hello, phrase-goodbye |
| hello | 2 | hello-morning | lesson | talk-scene | mole-peek | jigsaw | phrase-good-morning, phrase-good-night |
| hello | 3 | hello-thanks | lesson | explore-scene | feed-mascot (mode give) | drive-path | phrase-thank-you, phrase-youre-welcome |
| hello | 4 | hello-please | lesson | talk-scene | fishing | memory-match | phrase-please, phrase-sorry |
| hello | 5 | hello-yesno | lesson | peekaboo | pop-balloons | jigsaw | phrase-yes, phrase-no |
| hello | R | hello-review | review | find-it | drive-path | catch-gift | phrase-hello, phrase-goodbye, phrase-thank-you, phrase-please, phrase-yes, phrase-no |
| animals | 1 | animals-pets | lesson | video, step: dog | mole-peek | memory-match | dog, cat, fish |
| animals | 2 | animals-farm | lesson | explore-scene | shadow-match | jigsaw | cow, duck, pig, horse |
| animals | 3 | animals-balloons | lesson | peekaboo | fishing | drive-path | dog, cat, fish, bird |
| animals | 4 | animals-match | lesson | tap-to-hear | pop-balloons | train-load | dog, cat, fish |
| animals | R | animals-review | review | find-it | catch-gift | sort-baskets | dog, cat, bird, cow, duck, pig |
| fruits-food | 1 | fruits-1 | lesson | tap-to-hear | feed-mascot (mode eat) | train-load | apple, banana, orange |
| fruits-food | 2 | fruits-find | lesson | explore-scene | find-it | jigsaw | apple, banana, orange, grapes |
| fruits-food | 3 | food-1 | lesson | peekaboo | catch-gift | memory-match | bread, milk, egg |
| fruits-food | R | fruits-food-review | review | fishing | sort-baskets | drag-match (basket), step: apple, banana, bread, milk | apple, banana, orange, grapes, bread, milk |
| things-toys | 1 | toys-1 | lesson | explore-scene | shadow-match | drag-match (basket) | ball, car, doll, teddy-bear |
| things-toys | 2 | toys-find | lesson | peekaboo | mole-peek | jigsaw | ball, car, doll, teddy-bear, book |
| things-toys | 3 | toys-match | lesson | tap-to-hear | fishing | memory-match | ball, car, doll |
| things-toys | R | things-toys-review | review | find-it | drive-path | catch-gift | ball, car, doll, teddy-bear, book |
| numbers | 1 | numbers-count | lesson | video, step: number-1 | pop-balloons | count (1→3) | number-1, number-2, number-3 |
| numbers | 2 | numbers-hear | lesson | tap-to-hear (grid) | find-it | connect-dots | number-4, number-5, number-6, number-7, number-8 |
| numbers | 3 | numbers-count-2 | lesson | peekaboo | catch-gift | train-load | number-1, number-2, number-3, number-4, number-5, number-6 |
| numbers | 4 | numbers-find | lesson | tap-to-hear (grid) | fishing | trace-letter, step: number-7, number-8, number-9 | number-6, number-7, number-8, number-9, number-10 |
| numbers | 5 | numbers-count-3 | lesson | peekaboo | mole-peek | stack-tower | number-7, number-8, number-9, number-10 |
| numbers | R | numbers-review | review | find-it | rhythm-drum | memory-match | number-1, number-2, number-3, number-4, number-5, number-6 |
| alphabet | 1 | alphabet-1 | lesson | video, step: letter-a | pop-balloons | trace-letter | letter-a, letter-b, letter-c |
| alphabet | 2 | alphabet-2 | lesson | tap-to-hear | find-it | phonics-pair | letter-d, letter-e, letter-f |
| alphabet | 3 | alphabet-3 | lesson | peekaboo | fishing | connect-dots | letter-g, letter-h, letter-i |
| alphabet | 4 | alphabet-4 | lesson | tap-to-hear | mole-peek | trace-letter | letter-j, letter-k, letter-l |
| alphabet | 5 | alphabet-5 | lesson | peekaboo | catch-gift | memory-match | letter-m, letter-n, letter-o |
| alphabet | 6 | alphabet-6 | lesson | tap-to-hear | pop-balloons | phonics-pair | letter-p, letter-q, letter-r |
| alphabet | 7 | alphabet-7 | lesson | peekaboo | find-it | stack-tower | letter-s, letter-t, letter-u |
| alphabet | 8 | alphabet-8 | lesson | tap-to-hear | fishing | trace-letter | letter-v, letter-w, letter-x |
| alphabet | 9 | alphabet-9 | lesson | peekaboo | mole-peek | connect-dots | letter-y, letter-z, letter-x |
| alphabet | R | alphabet-review | review | find-it | phonics-pair | memory-match | letter-a, letter-d, letter-i, letter-m, letter-s, letter-z |
<!-- lesson-matrix:end -->

**Kiểm tra ITEM_RULES trên ánh xạ trên** (đã đối chiếu với `content/items/*`): `count` chỉ ở numbers với dãy `number-1..to`;
`trace-letter` chỉ ở letter (alphabet 1/3/5/7/9) và number 1–9 (numbers-hear/find), ≤ 3 mục/step; `talk-scene` chỉ ở phrase
(hello); `memory-match` luôn ≥ 2 mục (mọi bài có ≥ 2–3 mục); `drag-match` luôn 3–4 mục (review dùng step con 4 mục);
`tap-to-hear` ≥ 3 mục ở mọi bài không phải hello (hello dùng talk-scene 2 mục); `shadow-match` chỉ ở bài từ vựng (animals, fruits-food,
things-toys; không ở hello); mọi mục dùng cho shadow-match/jigsaw đều có ảnh RGBA. Alphabet review chọn 6 chữ **a, d, i, m, s, z** (lấy từ alphabet-1, 2, 3, 5, 7, 9; ảnh minh hoạ apple, dog, ice-cream,
milk, sun, zebra khác nhau rõ về hình dáng/màu, trải đều bảng chữ cái).

### Quyết định đã chốt D1–D12 (2026-11-16)

Cột "Quyết định" là kết quả cuối cùng, đã đồng bộ vào spec/contracts/tasks (T082, T083).

| # | Vấn đề | Quyết định |
|---|---|---|
| D1 | `shadow-match` ở hello-morning: ảnh phrase là cảnh nhân vật, bóng đen của 2 cảnh có thể giống nhau | **Đổi G2 của hello-morning sang `find-it`** (ma trận spec: hello bài 2 = `find-it` + `jigsaw`). `shadow-match` chỉ dùng cho word có ảnh vật rõ (animals, fruits-food, things-toys), không dùng cho phrase |
| D2 | `feed-mascot` không hợp ngữ nghĩa với phrase/đồ chơi/con vật | Giữ spec, thêm `mode: 'eat' \| 'give'`; **`give` cho đồ chơi, con vật và phrase** (Bánh Bao nhận và vui, không ăn); `feed-mascot` cho phép kind `word` và `phrase` (hello-thanks, hello-review) |
| D3 | FR-033 chữ/số đơn ≥ 160sp vs sàn 120sp ở màn ≤ 360dp cao | **Quyết định: giữ 160sp** (đúng constitution); bỏ sàn 120sp. Bố cục màn 360dp chỉ hiện 1–2 chữ lớn, tăng khoảng trống/giảm hình phụ |
| D4 | Hello mỗi bài chỉ 2 mục nhưng `find-it`/`pop-balloons` min 3 | Nới min xuống **2** (FR-002/FR-005, contracts, T085); không thêm mục hello |
| D5 | `trace-letter` không hỗ trợ number-10 | Chỉ trace **số 1–9**; `numbers-find` đổi `itemIds` sang number-6…10 |
| D6 | Bài cũ đã migrate (1 sao) | Coi là **chưa hoàn thành** (hoàn thành = `bestStars === 3`), được gợi ý chơi lại (FR-024, FR-031) |
| D7 | Review trao sticker cúp | **Giữ 6 sticker `trophy-<topic>`** (6 ảnh mới; FR-027, FR-032) |
| D8 | Id lệch nội dung mới (`toys-find`, `animals-match`…) | Giữ nguyên id (đổi id làm mất tiến độ) |
| D9 | Bảng "Nội dung chương trình" trong spec lệch content thật | **Đồng bộ spec theo content hiện có (66 mục)**: từ minh hoạ chữ cái thật (G grapes, H horse, N nest, T teddy bear, V violin, W watermelon, X xylophone, B banana, M milk); animals 8, fruits-food 7, things-toys 5; hello 10 cụm (bỏ "How are you?"/"What's your name?", thêm "You're welcome", "Good morning/night", "Sorry"…) |
| D10 | Ô review | ~~Trang riêng ở cuối lưới bài~~ → **Quyết định người dùng 2026-11-20: xếp chung như thẻ khác, liền sau các bài thường, không đệm/không trang riêng** (FR-032, ui-child-zone Topic) |
| D11 | `shadow-match` chạm sai có đọc từ của bóng bị chạm không | **Quyết định chủ dự án: giữ cơ chế đoán — ngoại lệ có chủ ý theo constitution 1.5.0 (III)**: chạm sai KHÔNG đọc từ của bóng bị chạm (thứ tự: bóng lắc + boing, không đọc từ; sau 2 lần sai làm nổi bóng đúng + đọc từ đích); chạm đúng/gợi ý thì đọc từ. Bóng không đổi thành ảnh màu khi sai. Khai báo ở game-engine.md |
| D12 | `find-it` với chữ cái/số | Hiện chữ **trên cả 2–3 thẻ lựa chọn** (≤ 3 nhãn, trong ngân sách ≤ 4/màn), không hỏi bằng từ; để giữ ≥ 160sp ở màn 360dp cao nên dùng `choices: 2` (tối đa 2 chữ lớn) |

## R19. Audio TTS & asset ảnh mới (qua pipeline hiện có)

**Quyết định: giọng VI duy nhất (2026-11-16).** MỘT provider/giọng VI cho toàn bộ `content/voice/vi.json` (bộ thoại cũ + câu mới ở T111):
**Azure `vi-VN-HoaiMyNeural`** — đúng `content/voice/voice-config.json` (`provider: "azure"`) và quyết định phụ huynh 2026-11-15 (R8). Câu mới
(T111) PHẢI tạo bằng đúng provider/giọng đó, không trộn VieNeu-TTS ("Mỹ Duyên", mô tả cũ ở T019) hay giọng khác. Nếu kiểm tra thấy clip VI
đã duyệt trước đây còn từ VieNeu → ghi nhận ở T136 (regenerate toàn bộ `vi/*` bằng Azure rồi phụ huynh duyệt lại). EN: Azure
`en-US-AnaNeural` (rate −10) cho từ/cụm từ; chữ cái là 2 clip Azure (R8a); Kokoro chỉ là adapter dự phòng.

**Giọng VI mới** (thêm vào `content/voice/vi.json`, sinh bằng `npm run content:voice`, Azure `vi-VN-HoaiMyNeural`, rồi `content:optimize`;
không đổi giọng/pipeline; câu có `{item}` ghép audio EN của mục như hiện nay):
- **Chỉ dẫn 5 game mới** (`prompt-*` + `hint-*` + `tutorial-*`): memory-match "Mình tìm hai hình giống nhau nhé!"; shadow-match "Bóng nào là của {item} nhỉ?";
  feed-mascot "Bánh Bao đói rồi, cho Bánh Bao {item} nhé!" (+ biến thể `give`: "Bánh Bao muốn {item}, đưa Bánh Bao nhé!");
  jigsaw "Mình ghép hình {item} nhé!"; trace-letter "Bánh Bao tô theo các chấm nhé!" (+ lời nhắc khi vào chế độ chạm chấm: "Mình chạm từng chấm nhé!").
- **Bài review**: `review-intro` "Mình cùng ôn lại nhé!" (dùng chung 6 bài); `review-outro` "Giỏi quá! Bánh Bao ôn xong hết rồi!".
- **Chuyển màn** (≥ 3 câu, chọn ngẫu nhiên không lặp liền): ví dụ "Giỏi quá! Mình chơi tiếp nhé!", "Hay quá! Còn một trò nữa nè!", "Bánh Bao được thêm một sao rồi!".
- **Cúp chủ đề**: "Hoan hô! Bánh Bao được cúp rồi!" (Celebration khi hoàn thành chủ đề).
- Thêm giá trị `purpose` mới: `tutorial`, `transition` (data-model.md). Mọi câu qua validate thiếu dấu/thiếu audio như câu cũ.
- EN: không cần clip EN mới (chữ cái dùng `audioEn` ngắn đã có cho game nhanh; "as in …" chỉ ở tap-to-hear).

**Asset ảnh mới** (theo quy tắc CLAUDE.md "Ảnh nội dung": ảnh trong `assets/images/**` PHẢI là RGBA trong suốt; nguồn ở
`assets-src/images/*.png` nền kem/trắng → `npm run content:optimize` → `tools/tts-local/transparent.py`; ảnh có bóng đổ lớn thêm
vào `OVERRIDES`; KHÔNG nén PNG nguồn thẳng sang WebP; sau khi đổi ảnh phải đồng bộ sang `C:\bb`, xoá cache res rồi build lại):
- `ui/trophy` (cúp, 1 ảnh — trạng thái mờ/sáng làm bằng opacity + tint, không cần 2 ảnh), `ui/review-chest` (rương/khung cho ô review);
  sticker `trophy-<topic>` ×6 (D7 đã chốt: giữ).
- `ui/card-back` (mặt sau thẻ memory-match), `mascot/hungry`, `mascot/eating`, `mascot/receive` (feed-mascot; hoặc Lottie).
- **Bóng đen (shadow-match)**: KHÔNG tạo asset riêng — render bằng chính ảnh mục (đã RGBA) phủ màu đen (`tintColor`); nếu thiết bị
  render sai, fallback: script sharp sinh `assets/images/shadow/<id>.webp` từ alpha của ảnh mục (chạy trong `content:optimize`).
- **Mảnh jigsaw**: KHÔNG tạo asset (cắt bằng mask/clip từ ảnh mục); khung đích = ảnh mục mờ 25%.
- `content/glyphs.json` (không phải ảnh): toạ độ nét cho A–Z, 1–9 phục vụ trace-letter; kèm công cụ vẽ/duyệt.
- Mọi ảnh mới thêm vào `assets/CREDITS` (định dạng JSON: `assets/CREDITS.json`; prompt/seed).

## R20. Rủi ro 3 game/bài

**Thời lượng (SC-013 là chỉ số tham khảo, không trần cứng — constitution 1.5.0; mỗi game nên ≈ ≤ 90 s, hướng dẫn mềm)**
- Ước lượng: 3 game × 90 s + 2 màn chuyển × 2 s + intro/outro ~15 s ≈ 4,8 phút. Nếu không giới hạn lượt, thời lượng
  có thể dài hơn (không còn bị chặn, chỉ theo dõi): ví dụ tap-to-hear 6 mục × 2 cảnh, count tới 10, memory-match 3 vòng.
- **Giảm thiểu**: `rounds` có khoảng giá trị trong `paramsSchema`; mỗi `GameDefinition.estimatedSeconds` nhắm ≈ ≤ 90 (hướng dẫn mềm, validator chỉ cảnh báo, không fail);
  lượt > 60 s tự làm mẫu (đã có); mục tiêu thực tế: G1 ~45 s, G2/G3 ~60 s → bài ~3,5–4,5 phút. Đo thủ công trung vị và giá trị tối đa ở M5 (chỉ ghi nhận, không ngưỡng chặn) và
  điều chỉnh `rounds` nếu thấy bé mệt (validate: `estimatedMinutes` không bao giờ fail; chỉ cảnh báo mềm, không chặn build, nếu > 10); `dailyMinutes` cộng theo từng game đã xong.
- Bé mệt giữa bài → hết 30 phút giữa chừng: sao của game đã xong được lưu (SC-014); vào lại bài thì chơi từ game đầu.

**Thời lượng bài SC-013 (bot bé chậm, think=3000ms, emulator)** — T131. Chỉ số THAY THẾ do bot đo từ log `QA_EVT`, KHÔNG phải thời gian bé thật
(bé thật = hậu kiểm H3). Số đo gồm thoại intro và độ trễ Maestro mỗi lần chạm (~1–2 s) nên CAO hơn bé thật; ngưỡng 90 s/game chỉ là hướng dẫn mềm, KHÔNG chặn.
- Cách chạy (tái lập): `npm run qa:parallel -- --devices <serial,...> --wave <w> --tag slow-kid` (7 kịch bản `lesson-slow-*`, mỗi chủ đề 1 bài + 1 bài có video ở G1),
  rồi `node tools/qa/durations.mjs <qa-events.json...>` (hoặc `npm run qa:durations -- --wave <w> --out .qa-out/<w>/durations.json`). Mốc đo: game 1 = `qa_launch` → `game_end[0]`; game k>1 = `transition_end` → `game_end`;
  bài = 3 game + 2 màn chuyển = `qa_launch` → `game_end[2]`. Chi tiết: `tests/qa/README.md` mục "Đo thời lượng bài bé chậm".
- Kết quả (2026-11-19, wave `t132-text`, 3 AVD QA_A/QA_B/QA_C chạy song song nên có thể lệch nhẹ; bot nghỉ 3000 ms trước mỗi lần chạm; 7/7 bài hoàn chỉnh; nguồn `.qa-out/t132-text/durations.json`):

| Kịch bản | Bài (G1 > G2 > G3) | G1 (s) | Chuyển 1 (s) | G2 (s) | Chuyển 2 (s) | G3 (s) | Bài (s) | Game > 90 s? |
|---|---|---|---|---|---|---|---|---|
| lesson-slow-hello | hello-talk (talk-scene > find-it > memory-match) | 17,1 | 2,0 | 10,7 | 2,0 | 21,5 | 53,5 | không |
| lesson-slow-animals | animals-farm (tap-to-hear > shadow-match > jigsaw) | 24,9 | 2,0 | 17,0 | 2,0 | 59,6 | 105,9 | không |
| lesson-slow-fruits-food | fruits-find (tap-to-hear > find-it > jigsaw) | 24,8 | 2,0 | 16,3 | 2,0 | 57,8 | 103,1 | không |
| lesson-slow-things-toys | toys-find (tap-to-hear > shadow-match > memory-match) | 30,3 | 2,0 | 18,1 | 2,0 | 44,9 | 97,6 | không |
| lesson-slow-numbers | numbers-count-2 (tap-to-hear > pop-balloons > count) | 34,8 | 2,0 | 18,3 | 2,0 | 43,1 | 100,5 | không |
| lesson-slow-alphabet | alphabet-2 (tap-to-hear > find-it > memory-match) | 22,7 | 2,0 | 16,7 | 2,0 | 47,4 | 90,9 | không |
| lesson-slow-animals-video | animals-pets (video > find-it > memory-match) | 45,8 (video) | 2,0 | 16,4 | 2,0 | 46,9 | 113,3 | không; video G1 tách riêng |
| **Trung vị** (game không kể video n=20 / chuyển n=14 / bài n=7) | | | | | | | 100,5 | game 23,7; chuyển 2,0 |
| **Tối đa** (game không kể video n=20 / chuyển n=14 / bài n=7) | | | | | | | 113,3 | game 59,6; chuyển 2,0 |

- Tổng hợp: game không kể video n=20 trung vị 23,7 s, tối đa 59,6 s (jigsaw animals-farm); kể cả video n=21 trung vị 24,8 s, tối đa 59,6 s; màn chuyển n=14 trung vị 2,0 s, tối đa 2,0 s;
  bài (3 game + 2 chuyển) n=7 trung vị 100,5 s, tối đa 113,3 s. Không game nào > 90 s (ngưỡng mềm SC-013, không chặn). Bài chậm nhất 113,3 s (`lesson-slow-animals-video`, riêng clip video ~46 s), nhanh nhất 53,5 s (`lesson-slow-hello`).
- Đọc số: bé thật có thể nhanh hơn (không có độ trễ Maestro ~1–2 s/chạm) hoặc chậm hơn (nhầm, mất tập trung); đây không phải bằng chứng cho SC-013 trên bé. Đo bấm giờ tay trên bé vẫn là hậu kiểm H3/T078 (`checklists/banhbao-test.md`).

- Lưu ý jigsaw: ở `lesson-slow-animals` và `lesson-slow-fruits-food`, game jigsaw (G3) ghi 8 phản hồi sai (`feedback correct=false`) dù bot chỉ nhắm `target-correct` (các game khác đều 0 sai): bot thả/chạm lệch nên jigsaw bị tính thêm lượt thử lại và tự hút (xem mục jigsaw bên dưới). Vì vậy 57,8 s và 59,6 s của jigsaw có thể CAO hơn một bé thao tác chính xác; chưa phân tích nguyên nhân từng lượt (việc tinh chỉnh bot jigsaw nếu cần).
- Ghi chú: chạy 2026-11-19 trên 3 AVD song song, không game nào > 90 s nên chưa cần giảm `rounds`. Nếu bài/game quá dài ở bé thật (H3) mới cân nhắc giảm `rounds` rồi chạy lại T123.

**jigsaw**
- Kéo mảnh chính xác khó với bé 4 tuổi và ngón tay che hình. Giảm thiểu: 2–3 mảnh dọc, mảnh to ≥ 140dp, snap rộng ≥ 80dp,
  tự hút sau 2 lần sai/8 s, khung đích thấy rõ; làm sau cùng cùng trace-letter (M4c), test với bé sớm.
- Cắt mảnh từ ảnh có nền trong suốt: mảnh có thể rỗng nếu vật ở lệch tâm → validate: tâm khối alpha nằm gần giữa ảnh, hoặc cắt
  theo bounding box alpha.

**trace-letter**
- Cần dữ liệu nét 35 ký tự; sai nét/độ chính xác ngón tay. Giảm thiểu: dung sai ≥ 48dp, chỉ yêu cầu qua các chấm theo thứ tự (không
  cần đúng đường), **sau 2 lần sai chuyển sang chạm lần lượt từng chấm** (vẫn hoàn thành), tối đa 3 ký tự/step, không dùng number-10.
- Hiệu năng vẽ "mực" trên Helio G80: thử View/Reanimated trước; chỉ thêm react-native-svg nếu cần.
- Quy tắc chữ: ký tự tô vẫn qua `ContentLabel` (cặp hoa–thường làm nhãn nhỏ bên cạnh, chữ lớn là lớp nền tô).

**Khác**: tổng số engine 12 → tăng thời gian test (mỗi engine cần test params/ITEM_RULES/hint/label budget); `content:validate`
phải nhanh. Giảm thiểu: engine đợt 1 (chỉ chạm) làm trước và có thể phát hành MVP với đợt 2 tắt (bài dùng game đợt 1 thay thế
tạm — nhưng sai ma trận spec nên chỉ là biện pháp tình thế).

## R21. Tiến độ, bài review, bảng bài sinh từ content

- **Progress v2** (data-model.md): `gamesDone[3]`, `bestStars`; lưu ngay sau mỗi game (trước khi chuyển Rest); mỗi lần vào lại bài
  đều chơi từ G1 (đổi 2026-11-28 theo yêu cầu người dùng, trước đó chạy tiếp từ game chưa xong), giữ `bestStars`; chủ đề hoàn thành (mọi bài + review có `bestStars === 3`) → cúp sáng.
- **Rationale**: lưu theo game vì bài giờ dài ~4 phút và hết giờ phiên có thể xảy ra giữa bài; khoá theo `bestStars` (không giảm)
  để tránh bé "mất sao" khi chơi lại.
- **Bảng bài sinh từ content**: `npm run content:matrix` (tools/build-content/lesson-matrix.ts) sinh khối bảng ở R18 và `--check`
  trong `npm test`; `tests/unit/lessonMatrix.test.ts` so content với ma trận spec. Spec là nguồn sự thật; mọi lệch → test đỏ.
