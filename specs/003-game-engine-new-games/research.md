# Nghiên cứu 003: Engine chuyển động & 12 loại game mới

Ngày: 2026-11-26 · Trạng thái: **đã duyệt và triển khai (xem mục 9 cho các điểm làm khác đề xuất)** · Phạm vi: `src/games/*`, `content/`, hiến pháp (II, VI, Ràng buộc kỹ thuật)

Yêu cầu người dùng (nguyên văn):
> Thêm nhiều loại game thú vị hơn để giảm sự trùng lặp, hiện tại tôi thấy việc trùng lặp loại game khá nhiều.
> Xem xét sử dụng game engine vào app để có thể làm game chuyển động mượt mà hơn, và có thể làm loại game phức tạp hơn chút, chấp nhận đổi spec nếu thỏa mãn giá trị giáo dục đem lại.

---

## 1. Hiện trạng: trùng lặp ở đâu

App có 35 bài, 105 lượt game, 12 loại. Mức trùng lặp:

- **3 loại chiếm 53% số lượt**: `tap-to-hear` 21, `find-it` 18, `memory-match` 17.
- **G1 (làm quen) gần như chỉ có một kiểu**: 21/35 bài mở đầu bằng `tap-to-hear`.
- **Chữ cái (10 bài) chỉ có 3 bộ game**:
  - 4 bài đi theo `tap-to-hear > find-it > memory-match`.
  - 4 bài đi theo `tap-to-hear > pop-balloons > trace-letter`.
  - Bé học chữ cái sẽ chơi lại đúng một chuỗi gần mười lần.
- **Số đếm** lặp lại `… > pop-balloons > count` 3 lần.
- **Nguyên nhân gốc**: mỗi slot có quá ít loại phù hợp. G1 có 3 loại; G2 có 4 loại; G3 thì nhiều loại bị giới hạn bởi kiểu mục học (`trace-letter` và `count` chỉ dùng cho số/chữ).

Kết luận: thêm game là cần thiết, nhưng phải kèm **luật chống trùng có kiểm tra tự động** (mục 5). Nếu không, các bài mới sẽ lại dồn về vài loại quen thuộc.

## 2. Có nên dùng game engine không: so sánh phương án

Ràng buộc từ hiến pháp và hạ tầng hiện có:
- Chạy offline, không có quyền `INTERNET`.
- Đạt 60 fps trên A22; chạm phản hồi ≤ 100 ms; audio phát ≤ 150 ms.
- Một `AudioManager` duy nhất, không chồng giọng.
- Hệ thống gợi ý dựa trên `ViewHandle`.
- QA đọc toạ độ qua `QA_EVT targets`.
- Build trên Windows bị giới hạn đường dẫn (bản sao build ở `C:\bb`).
- Dung lượng không giới hạn.

| Phương án | Mượt | Hợp với app | Chi phí/rủi ro | Kết luận |
|---|---|---|---|---|
| **React Native Skia + Reanimated 4 + Gesture Handler 3** (vẽ canvas GPU, vòng lặp khung hình trên UI thread) | Rất cao: 60–120 fps, vẽ hàng trăm sprite, hạt, shader | Rất cao: Expo SDK 58 hỗ trợ chính thức, cùng stack Reanimated/worklets đang dùng, giữ nguyên `GameApi`, audio, gợi ý, QA | Thấp–vừa: APK tăng vài MB, cần lớp chuyển đổi gợi ý/QA từ canvas | **Chọn** |
| Matter.js (vật lý 2D thuần JS, ~80 KB) | Tốt với vài chục vật | Chỉ cần cho game có rơi/chồng/va chạm | Thấp: chạy ở JS thread; Expo có hướng dẫn ghép với Skia | **Chọn, chỉ khi cần** (xếp tháp, hứng quà) |
| Rive (`@rive-app/react-native`, bản viết lại trên Nitro, app đã có `react-native-nitro-modules`) | Rất cao cho hoạt hình có trạng thái | Vừa: cần làm file `.riv` bằng trình biên tập Rive; pipeline ảnh hiện tại (codex-image → PNG) không tạo được | Vừa: thêm một khâu sản xuất | **Hoãn**: Lottie đã có cho hiệu ứng; xét lại khi cần nhân vật động phức tạp |
| WebView + Phaser/PixiJS | Cao trong WebView | Thấp: audio tách khỏi `AudioManager` (dễ chồng giọng), gợi ý/QA phải viết lại, mở WebView mất 0,3–0,8 s, tốn RAM trên A22 | Cao | Loại |
| Unity / Godot nhúng | Rất cao | Thấp: 2 codebase, APK +40–60 MB, build Windows phức tạp (đã có sẵn lỗi đường dẫn dài) | Rất cao | Loại |
| `react-native-game-engine` | Thấp (vòng lặp JS) | Thư viện ngừng phát triển | Vừa | Loại |
| expo-gl + three.js (3D) | Cao | Không cần 3D cho bé 4 tuổi | Cao | Loại |

### Kiến trúc đề xuất: lớp "Scene" bên trong `games/engine`

```
GameHost (giữ nguyên: GameApi, gợi ý 1 lần, phản hồi đúng/sai, sao, mastery)
  └─ <SceneCanvas>  (Skia Canvas, toàn màn hình game)
       ├─ entities: sprite (ảnh từ assetMap), text chữ/số (ContentLabel font), path (nối điểm, đường xe)
       ├─ loop: useFrameCallback (worklet) → tween / spring / chuyển động theo đường cong
       ├─ physics: mini (trọng lực, nảy, va chạm hình tròn) | matter.js (tùy chọn từng game)
       ├─ input: Gesture Handler → hit-test theo hình bao của entity (hitSlop ≥ 24 dp như ui-kit)
       ├─ hintAdapter: entity → ViewHandle ảo (measure trả về hình bao) → overlay vòng sáng dùng lại nguyên bản
       └─ qaAdapter: mỗi khung hình đổi → phát QA_EVT targets từ toạ độ entity (bot chạm/kéo như hiện nay)
```

- **Game không được tự vẽ ngoài `GameApi`.** Âm thanh vẫn đi qua `api.say`/`sayItem`; đúng/sai vẫn qua `reportAnswer`. Nhờ vậy luật gợi ý một lần, luật không chơi hộ và tiếng ting/chúc mừng không lời được giữ tự động.
- **Ranh giới module giữ nguyên**: `games/engine/scene` là module công khai qua `games/engine/index.ts`; các game mới chỉ import từ engine, không import lẫn nhau.
- **Game cũ không phải viết lại.** Có thể nâng cấp dần sang Scene, ưu tiên `pop-balloons` (bóng bay có quán tính và đung đưa thật) và `memory-match` (lật thẻ 3D).

## 3. 12 loại game mới

Nguyên tắc chọn:
- Mỗi game luyện một kỹ năng mà game hiện có chưa luyện, hoặc luyện kỹ năng cũ ở một bối cảnh mới.
- Mọi game tuân thủ nguyên tắc II:
  - Không thua, không đồng hồ đếm ngược.
  - Vật đúng không bao giờ biến mất hay chạy thoát.
  - Không ép tốc độ.
  - App không chơi hộ.

| # | Mã | Tên | Slot | Kiểu mục | Cách chơi | Giá trị giáo dục | Engine |
|---|---|---|---|---|---|---|---|
| 1 | `peekaboo` | Ú òa | G1 | mọi kiểu | Vật trốn sau bụi cây, cửa sổ hoặc chăn; bé chạm để mở thì vật ló ra và được đọc tên | Làm quen từ mới kèm yếu tố bất ngờ, thay cho `tap-to-hear` vốn dùng quá nhiều | Thấp |
| 2 | `explore-scene` | Khám phá cảnh | G1 | từ, câu | Một cảnh sống động (nông trại, bếp, phòng đồ chơi) có nền chuyển động nhiều lớp; vật trong cảnh chuyển động nhẹ; chạm vào thì vật nảy lên và đọc tên | Học từ trong ngữ cảnh thật, không chỉ thẻ rời | Vừa (cần vẽ cảnh) |
| 3 | `fishing` | Câu cá | G2 | từ, chữ, số | Cá mang hình hoặc chữ bơi chậm; bé nghe tên rồi chạm hoặc kéo cần câu tới đúng con. Cá sai bơi tiếp, cá đúng chờ đến khi bé câu | Nhận diện khi mục tiêu đang chuyển động, luyện phối hợp tay-mắt | Vừa |
| 4 | `mole-peek` | Chuột chũi ú òa | G2 | mọi kiểu | Các chú chuột chũi ló đầu cầm thẻ và **đứng chờ** (không thụt xuống nhanh); bé chạm đúng con được đọc tên | Nhận diện có yếu tố trò chơi, tuyệt đối không ép tốc độ | Thấp |
| 5 | `catch-gift` | Hứng quà | G2 | từ, số, chữ | Quà gắn dù rơi chậm; bé kéo giỏ để hứng đúng món được đọc. Món sai bay đi rồi quay lại, món đúng rơi lại cho tới khi bé hứng | Nghe hiểu, kết hợp điều khiển kéo | Vừa (vật lý nhẹ) |
| 6 | `drive-path` | Lái xe về nhà | G2/G3 | từ, câu | Đường rẽ 2–3 nhánh, cuối mỗi nhánh là một vật; bé kéo xe theo đường tới vật được đọc tên, xe bám đường | Nghe hiểu, vận động tinh (kéo theo đường) | Vừa |
| 7 | `train-load` | Tàu chở hàng | G3 | số, từ | Với số: "Chất 3 quả táo" thì bé kéo đúng 3 món lên toa. Với từ: chất đúng món vào toa có hình gợi ý | Nối **số với lượng**, khác với `count` chỉ đếm vật có sẵn | Vừa |
| 8 | `connect-dots` | Nối điểm | G3 | số, chữ | Bé kéo nối 1→2→3… hoặc A→B→C…, mỗi điểm được đọc to; nối xong hiện hình con vật hoặc đồ vật và đọc tên | Thứ tự số/chữ cái, vận động tinh, có phần thưởng là hình hiện ra | Vừa (vẽ path) |
| 9 | `sort-baskets` | Phân loại | G3, review | từ | Có 2 giỏ có hình đại diện (ví dụ con vật và trái cây, to và nhỏ); bé kéo từng vật vào giỏ, mỗi vật được đọc tên | **Phân loại**, một kỹ năng tư duy mà app chưa có; rất hợp bài ôn (trộn từ nhiều chủ đề) | Vừa |
| 10 | `phonics-pair` | A là Apple | G3 | chữ + từ | Một chữ cái và 2–3 hình; bé kéo hình có âm đầu đúng vào chữ, app đọc "A… apple" | Nối **chữ với âm đầu**: bước tiền đọc quan trọng nhất trong chủ đề chữ cái | Thấp (khung kéo thả) |
| 11 | `stack-tower` | Xếp tháp | G3 | số, chữ | Xếp khối 1→5 hoặc A→E thành tháp; khối có vật lý lắc nhẹ nhưng luôn hít vào đúng chỗ, **không bao giờ đổ** | Thứ tự, cảm giác vật lý vui tay | Vừa–cao (matter.js) |
| 12 | `rhythm-drum` | Gõ trống đếm | G3 | số | App đọc "three" và chờ; bé gõ trống, mỗi lần gõ được đếm "one… two… three" kèm hiệu ứng. Không chấm nhịp, gõ dư thì không tính | Đếm qua vận động và âm nhạc, đếm theo kiểu nói to | Thấp |

Các loại đã cân nhắc nhưng loại bỏ:
- "Đập chuột" nhanh và "bay qua vòng": ép tốc độ.
- Tô màu theo lệnh: app chưa có chủ đề màu sắc. Có thể thêm cùng chủ đề "Màu sắc" ở một spec sau.
- Đặt đồ "on/under/in": vượt mục tiêu làm quen của trẻ 4 tuổi ở giai đoạn này.

### Biến thể hình ảnh (skin) cho game cũ

Ngoài cơ chế mới, giảm cảm giác lặp bằng cách đổi bối cảnh theo chủ đề với chi phí thấp:
- `pop-balloons` có 3 phiên bản: bóng bay trên trời, bong bóng xà phòng dưới biển, đèn lồng ban đêm.
- `find-it`: thẻ đặt trên kệ, trong rương hoặc trên bãi cỏ.
- `memory-match`: mặt sau thẻ mang màu của chủ đề.

Skin khai báo trong manifest (`params.skin`) nên không cần viết code mới cho mỗi bài, đúng nguyên tắc VI.

## 4. Ma trận bài học mới (bản nháp đã kiểm bằng script)

Ma trận giữ nguyên cấu trúc của hiến pháp:
- Mỗi bài có 3 game cố định thuộc 3 loại khác nhau, theo thứ tự làm quen → nhận diện → củng cố.
- Không chọn ngẫu nhiên.
- Mỗi chủ đề có một bài ôn.

Chỉ thay loại game trong các slot.

| Chủ đề | Bài | G1 | G2 | G3 |
|---|---|---|---|---|
| Chào hỏi | 1 | talk-scene | find-it | memory-match |
| | 2 | talk-scene | mole-peek | jigsaw |
| | 3 | explore-scene | feed-mascot | drive-path |
| | 4 | talk-scene | fishing | memory-match |
| | 5 | peekaboo | pop-balloons | jigsaw |
| | Ôn | find-it | drive-path | catch-gift |
| Động vật | 1 | video | mole-peek | memory-match |
| | 2 | explore-scene (nông trại) | shadow-match | jigsaw |
| | 3 | peekaboo | fishing | drive-path |
| | 4 | tap-to-hear | pop-balloons | train-load |
| | Ôn | find-it | catch-gift | sort-baskets |
| Trái cây & đồ ăn | 1 | tap-to-hear | feed-mascot | train-load |
| | 2 | explore-scene (bếp) | find-it | jigsaw |
| | 3 | peekaboo | catch-gift | memory-match |
| | Ôn | fishing | sort-baskets | drag-match |
| Đồ chơi | 1 | explore-scene (phòng) | shadow-match | drag-match |
| | 2 | peekaboo | mole-peek | jigsaw |
| | 3 | tap-to-hear | fishing | memory-match |
| | Ôn | find-it | drive-path | catch-gift |
| Số đếm | 1 | video | pop-balloons | count |
| | 2 | tap-to-hear | find-it | connect-dots |
| | 3 | peekaboo | catch-gift | train-load |
| | 4 | tap-to-hear | fishing | trace-letter |
| | 5 | peekaboo | mole-peek | stack-tower |
| | Ôn | find-it | rhythm-drum | memory-match |
| Chữ cái | 1 | video | pop-balloons | trace-letter |
| | 2 | tap-to-hear | find-it | phonics-pair |
| | 3 | peekaboo | fishing | connect-dots |
| | 4 | tap-to-hear | mole-peek | trace-letter |
| | 5 | peekaboo | catch-gift | memory-match |
| | 6 | tap-to-hear | pop-balloons | phonics-pair |
| | 7 | peekaboo | find-it | stack-tower |
| | 8 | tap-to-hear | fishing | trace-letter |
| | 9 | peekaboo | mole-peek | connect-dots |
| | Ôn | find-it | phonics-pair | memory-match |

Ghi chú về ma trận:
- **Slot ở bài ôn**: một số bài ôn đặt game "nhận diện" như `drive-path` hay `phonics-pair` ở slot thứ hai. Cần nới schema slot của bài ôn, xem mục 6.
- **Không loại game cũ nào bị bỏ**: `count` và `trace-letter` vẫn ở lại những bài cần chúng, chỉ dùng ít đi.

Kết quả của ma trận:

| Chỉ số | Hiện tại | Đề xuất |
|---|---|---|
| Số loại game | 12 | **24** |
| Tỉ lệ của loại dùng nhiều nhất | 20% (tap-to-hear) | **10%** (find-it và peekaboo) |
| Tỉ lệ của 3 loại dùng nhiều nhất | 53% | **28%** |
| Số loại khác nhau trong mỗi chủ đề | 5–7 | **12–15** |
| Bộ ba trùng nhau trong cùng chủ đề | Có (chữ cái lặp 4 lần × 2 bộ) | **0** |

## 5. Luật chống trùng (thêm vào `content:validate`, fail khi vi phạm)

1. **R-DUP-1**: trong một chủ đề, không có hai bài cùng bộ ba G1-G2-G3.
2. **R-DUP-2**: hai bài liền nhau không dùng cùng loại ở slot G2 hoặc G3.
3. **R-DUP-3**: trong một chủ đề, mỗi loại G2/G3 xuất hiện tối đa 2 lần. Chủ đề có từ 8 bài trở lên được tối đa 3 lần.
4. **R-DUP-4**: trên toàn app, không loại nào vượt 12% tổng số lượt.
5. **R-DUP-5**: mỗi chủ đề dùng ít nhất 8 loại game khác nhau.

Ma trận ở mục 4 đã qua đủ 5 luật bằng script nháp. Script sẽ được chuyển thành test thật.

## 6. Đề xuất sửa spec và hiến pháp

| Chỗ sửa | Nội dung |
|---|---|
| Ràng buộc kỹ thuật → Stack | Thêm `@shopify/react-native-skia` (vẽ game) và `matter-js` (chỉ dùng cho game cần vật lý). Lý do được ghi theo nguyên tắc VII (YAGNI): đã có nhu cầu thật là 12 game chuyển động |
| II. Errorless | Thêm mục **"Chuyển động không gây áp lực"**: vật đúng không rời màn hình, không biến mất trước khi bé chọn; tốc độ đủ chậm để trẻ 4 tuổi theo kịp (≤ 1/4 màn hình mỗi giây); không có vật "chạy trốn" |
| II. Gợi ý | Với vật đang chuyển động: khi tới mốc 8 giây, vật đúng **chậm lại hoặc dừng** rồi mới hiện vòng sáng (vẫn không chơi hộ) |
| VI. Content-as-Data | Thêm `params.skin`; thêm `tags` cho mục học (dùng cho `sort-baskets`); thêm luật R-DUP-1..5 |
| Schema bài ôn | Cho phép thêm loại ở slot G2/G3 của bài ôn: `catch-gift`, `drive-path`, `sort-baskets`, `rhythm-drum`, `phonics-pair` |
| Nội dung | `phonics-pair` cần ảnh và audio một từ cho mỗi chữ dạy. Dùng lại từ có sẵn (apple, ball, cat, dog…) và bổ sung từ còn thiếu |

## 7. Kế hoạch triển khai theo phase (mỗi phase xong đều qua `npm run qa` và được bé thử)

| Phase | Việc | Cổng nghiệm thu |
|---|---|---|
| **P0 Spike** | Cài Skia vào `C:\bb`, build release, dựng 1 cảnh thử (30 sprite + vòng lặp + kéo), đo fps trên AVD, đo APK tăng thêm, thử hint adapter và QA adapter | 60 fps; build ≤ 7 phút; QA bot chạm được entity trên canvas; nếu không đạt thì dừng và báo lại |
| **P1 Engine** | `games/engine/scene`: SceneCanvas, entity, tween/spring, physics mini, hit-test, hintAdapter, qaAdapter, bot QA chung cho Scene | Unit test cho từng phần; một game mẫu (`mole-peek`) chạy hết bài |
| **P2 Game dễ** | `peekaboo`, `mole-peek`, `fishing`, `catch-gift`, `phonics-pair`, `rhythm-drum` | `qa` 100% và có ảnh `sheets/` của từng game |
| **P3 Game vừa** | `drive-path`, `train-load`, `connect-dots`, `sort-baskets`, `stack-tower`, `explore-scene` (ảnh cảnh) | Như P2 |
| **P4 Nội dung** | Áp ma trận mới, luật R-DUP, skin cho `pop-balloons`/`find-it`/`memory-match`, nâng `pop-balloons` lên Scene | `content:validate` qua; giả lập chơi hết 35 bài; bé thử |

Tài nguyên cần sinh mới (dùng `codex-image`, nền trong suốt):
- Nền cảnh cho `explore-scene` (khoảng 4 cảnh).
- Đạo cụ: cá, cần câu, chuột chũi, hang, dù quà, giỏ, xe và đường, tàu, khối gỗ, trống.
- Hình cho `connect-dots`.
- Ảnh từ cho `phonics-pair` còn thiếu.

Audio cần thêm: câu nhắc tiếng Việt cho từng game mới (đọc một lần) và sfx cho mỗi game.

## 8. Rủi ro và cách giảm

| Rủi ro | Giảm |
|---|---|
| Canvas Skia không có View nên gợi ý và QA không đo được | `hintAdapter` và `qaAdapter` là việc đầu tiên phải chứng minh ở P0 |
| Lỗi build native trên Windows (đường dẫn dài) | Skia có sẵn thư viện native dựng sẵn; vẫn kiểm ở P0 trên `C:\bb` |
| Chuyển động làm bé phân tâm, giống lý do bỏ linh vật | Chỉ vật học mới chuyển động; nền tĩnh hoặc nhiều lớp rất chậm; luật "Chuyển động không gây áp lực" |
| Game phức tạp quá với trẻ 4 tuổi (`drive-path`, `stack-tower`) | Vùng hút rộng, xe bám đường, khối tự hít khi bé thả gần; thử với bé ở P3 trước khi đưa vào nhiều bài |
| Khối lượng lớn | Giao theo phase; P2 đã giảm được phần lớn trùng lặp cho G1/G2 |

## 9. Kết quả triển khai (2026-11-26)

Người dùng chấp nhận toàn bộ đề xuất và giao tự quyết các vấn đề phát sinh. Đã làm đủ 12 game mới, ma trận mục 4, luật R-DUP-1..5,
skin cho 3 game cũ. Những điểm làm **khác đề xuất**:

| Đề xuất | Đã làm | Lý do |
|---|---|---|
| Mọi vật vẽ trên canvas Skia, cần `hintAdapter`/`qaAdapter` | **Lai**: vật bé chạm là view native chuyển động bằng Reanimated (`useFrameCallback` trên UI thread); Skia chỉ vẽ nền, đường, nét nối, hạt nổ | Vòng gợi ý, `QaTarget`, `ContentLabel` và vùng chạm dùng lại nguyên bản; ít code mới hơn, ít rủi ro hơn |
| `matter-js` cho xếp tháp, hứng quà | Không dùng; toán chuyển động riêng (`motion.ts`) và lò xo | Tháp không được đổ, quà phải dừng lại: không cần mô phỏng vật lý |
| Gesture Handler | `PanResponder` | Đủ cho một ngón; bộ giả lập chơi được qua `PanResponder` |
| Bài ôn đồ chơi kết bằng `sort-baskets` (bản nháp đầu; bảng mục 4 đã cập nhật) | `find-it > drive-path > catch-gift` | 5 từ đồ chơi không chia được thành 2 nhóm có nghĩa với bé |
| `fishing`: chạm **hoặc kéo cần câu** | Bản đầu chỉ chạm. **Đã thay bằng mục 11** (đúng đề xuất: có cần câu, kéo hoặc chạm) | Bản chỉ chạm không giống đi câu |
| `explore-scene`: nền chuyển động nhiều lớp | Một tranh cảnh đứng yên; chỉ các vật nhấp nhô | Hiến pháp II: chỉ vật học và nền rất chậm được chuyển động; tranh tĩnh giữ bé nhìn vào vật |
| `find-it`: thẻ trên kệ / trong rương / bãi cỏ, khai bằng `params.skin` | Đổi nền Skia theo chủ đề (bảng trong code), chưa có kệ/rương, không có `params.skin` | Khác nhau đủ thấy mà không cần thêm ảnh. `pop-balloons` vẫn dùng `params.skin` |
| `catch-gift`: quà sai bay đi rồi quay lại, quà đúng rơi lại | Quà rơi một lần rồi lơ lửng chờ; chọn sai thì quà lắc, giỏ trượt về | Vật đúng không bao giờ rời chỗ, bé không phải chờ hay đuổi theo |
| `train-load` theo từ: toa có hình gợi ý | Ô trên toa để trống | Hình gợi ý chính là đáp án, biến bài nghe hiểu thành ghép hình |
| `connect-dots` | Chấm xếp hai hàng khép vòng, tối đa 8 chấm (ngoại lệ trong hiến pháp I) | Vòng elip 8 chấm đè nhau trên màn 800×360dp |
| Game lấy phần dùng chung qua `engine/index.ts` | Import thẳng `engine/scene`, `engine/ItemSprite`, `engine/types` | Vẫn trong `games/engine` (đúng ranh giới module); tránh phình file cổng |
| `tags` cho mục học | `params.baskets` ghi thẳng trong bài | Chỉ 2 bài dùng (YAGNI) |
| Bổ sung ảnh từ cho `phonics-pair` | Dùng ảnh minh hoạ sẵn có của mục chữ cái | Mỗi chữ đã có ảnh và audio "A as in apple" |
| `pop-balloons` chuyển hẳn sang Scene | Giữ bóng cũ, thêm 3 áo, nền Skia và hạt nổ | Bố cục tránh nút điều hướng của bóng đã kiểm kỹ |
| `numbers-count-3` dạy 1–10 | Bài còn `number-7..10` | Ba game mới của bài chỉ dùng 7–10; 1–6 đã học ở các bài trước và bài ôn |
| Chữ cái/số ≥ 160sp | Trên vật của game mới: ≥ 40sp (ngoại lệ ghi trong hiến pháp I) | Nhiều vật trên một màn không chứa được chữ 160sp |
| `stack-tower`: xếp 1→5 hoặc A→E | Tối đa 4 khối một tháp (`blocks` 3–4) | Sân chơi cao khoảng 316dp, khối cần đủ to để cầm; 4 lần kéo cũng đủ cho một lượt của bé 4 tuổi |
| `peekaboo`: trốn sau bụi cây, cửa sổ hoặc chăn | Chỉ có bụi cây | Một kiểu chỗ trốn để bé nhận ra ngay luật chơi; cửa sổ/chăn cần thêm ảnh, chưa làm |
| Thêm sfx riêng cho mỗi game mới | Không thêm tệp sfx nào; dùng lại `pop`, `tap`, `whoosh` và âm chung | Ít âm lạ, không tranh với giọng đọc từ; mỗi game mới vẫn có câu nhắc tiếng Việt riêng |

Phát hiện khi làm: đồng hồ giả của Jest quay vô hạn khi một `setInterval` bị huỷ giữa lượt tua; vòng gợi ý
(`core/guidance/overlays.tsx`) đổi sang chuỗi `setTimeout` (hành vi trên máy không đổi).

Số đo trên emulator: xem mục 10.

## 10. Số đo và kiểm tra (2026-11-26, AVD QA_A/B/C trên máy phát triển)

| Hạng mục | Kết quả |
|---|---|
| `npm run qa` | Lượt đầu 38/2 (kịch bản Maestro lệch ma trận mới; `mole-peek` báo vùng chạm khi chuột còn dưới hang). Sau đó có một lượt 40/40; một lượt 39/1 (QA đo `connect-dots` đúng lúc nút đang co khi nhấn); một lượt 39/2 (chấm phóng 106dp thì quá sát nhau; 1 emulator không khởi động vì mở khi máy cũ chưa tắt hẳn). Mỗi lượt sạch mất khoảng 3,5–4 phút |
| `npm run qa` sau khi sửa lỗi kiểm chứng vòng 1 | Một lượt 40 job đạt, chỉ lỗi hạ tầng (emulator treo lúc khởi động). Một lượt 9 đạt/30 lỗi dây chuyền vì tiến trình `qemu` của QA_B sập do driver NVIDIA (Windows Event Log: "NVIDIA OpenGL Driver Unable to recover from a kernel exception", `nvlddmkm` 153); chạy lại riêng phần lỗi (`--device-only --failed`, app không đổi): 31/0. Bộ chạy nay tự mở lại một lần emulator treo lúc khởi động, và khi emulator chết giữa chừng thì trả việc về hàng đợi, ghi "Cảnh báo hạ tầng" vào báo cáo |
| Bài 8 chấm và đoàn tàu đếm (`--variant 2`: `numbers-hear`, `numbers-count-2`) | 3/0, đã xem ảnh: 8 chấm tách rời. Ảnh lộ thêm lỗi biển số cần chở (cao ~290dp, che đầu tàu, lấn xuống dưới nút Back): chuyển biển lên góc trên phải, giữ chữ số ≥ 160sp |
| `npm run qa` trước kiểm chứng vòng 2 | 40 đạt, 0 lỗi trong 268 giây. Chạy lại đoàn tàu đếm: 2/0, ảnh đã đúng bố cục |
| Lượt cuối, sau khi sửa lỗi vòng 2 | 33/33 kịch bản máy và mọi kiểm tra tĩnh đạt (293 giây). Báo cáo ghi FAIL vì đúng 1 mục hạ tầng: `qemu` của QA_B sập khi đang cài APK, cùng lỗi driver NVIDIA (Event Log 16:13:48, `nvlddmkm` 153); 2 máy còn lại chạy hết việc nên không còn gì phải chạy lại. Bộ chạy mới chỉ chuyển việc khi máy chết giữa lúc chạy kịch bản; máy chết lúc cài APK vẫn ghi FAIL |
| Khung hình (`dumpsys gfxinfo`, 10 giây, `anim=real`) | `fishing`, `catch-gift`: 613 khung (~61 fps), 0 khung giật, 0 lỡ vsync. `train-load`, `mole-peek` lúc đứng yên có gợi ý nhấp nháy: 293 khung, 4,8% giật, 0 lỡ vsync |
| Build | e2e `--fast` ~75 giây; release (R8) 313 giây: trong trần 7 phút |
| APK release (4 ABI) | 308 MB → 365 MB. Phần tăng chủ yếu là `librnskia.so` (arm64 14,3 MB, lưu không nén trong APK; có ở cả 4 ABI); máy arm64 tải riêng một ABI chỉ tăng khoảng 14–15 MB |
| Quyền | Danh sách quyền APK trùng bản trước khi thêm Skia: có CAMERA, không INTERNET/RECORD_AUDIO; `qa:leak` đạt |
| Bản release (R8) | Build lại trên mã cuối cùng, sau các sửa lỗi vòng 2 (107 giây, build tăng dần), cài mới trên QA_A, mở sảnh, vào bài có `peekaboo` (nền Skia), chạm mở bụi cây: chạy, logcat không có `FATAL`/`UnsatisfiedLink`; quyền APK không đổi, `qa:leak` đạt. Chỉ mở thử một game; các game còn lại được kiểm trên bản e2e |

Kiểm chứng độc lập vòng 1 (FAIL) tìm ra lỗi ở cỡ màn A22 mà emulator không lộ ra, đã sửa và có unit test:

- `connect-dots` 8 chấm đè nhau (`numbers-hear`; QA máy chỉ chạy bài 5 chấm).
- `train-load`: chạm không kéo cũng chở hàng, tức app trả lời thay bé. Sửa ở `DragActor` cho mọi game kéo-thả.
- Cầm lại vật khi lời phản hồi trước chưa xong thì vật bị kéo khỏi tay; chữ trên quà có thể dưới 40sp.

Kiểm chứng độc lập vòng 2 (FAIL) xác nhận lỗi vòng 1 đã sửa, và tìm thêm:

- `catch-gift`: vùng chạm của giỏ cách quà chỉ khoảng 5dp (đè nhau khi quà nhấp nhô) trên màn 752×316. Sửa bằng `catchLayout` chừa 24dp cộng biên độ nhấp nhô; `fishing` trừ biên độ bơi hai lần. Cả hai có unit test hình học trên 3 cỡ màn.
- `specs/001` còn tập slot, FR-032 và ma trận cũ: đã viết lại theo `NORMAL_SLOTS`/`REVIEW_SLOTS` và nội dung hiện tại.
- Mục 9 thiếu 3 điểm lệch (`stack-tower`, `peekaboo`, sfx): đã ghi.
- Bộ chạy QA: giữ PID emulator mở lại để tắt được; chỉ coi là mất máy khi hai lần hỏi đều không thấy.

Kiểm chứng độc lập lần cuối: **PASS**, không còn lỗi chặn.

Số khung hình ở bảng trên đọc trực tiếp từ `dumpsys gfxinfo` trong lúc làm, không lưu thành tệp nên không kiểm lại được từ đĩa.

Lỗi chỉ thấy khi xem ảnh (bộ chạy tự động vẫn PASS), đã sửa:

- Ảnh khai trong `params` (hình giỏ `sort-baskets`) không vào `assetMap` nên giỏ trắng: `content:build` gom thêm, có test `assetRefs`.
- Nền Skia bị đóng khung trong lề an toàn: game chỉ khai nền, `GameHost` vẽ tràn màn.
- Dù quà đè hàng sao, biển che gần hết cá, ô toa tàu bị thẻ hàng che, nhãn từ của `peekaboo`/`explore-scene` bị cắt ở mép dưới.
- `train-load` chở theo số: biển số quá cao, che đầu tàu và lấn nút Back (mô tả ở bảng trên).
- `connect-dots`, `stack-tower` chỉ hiện chữ hoa: đổi sang cặp "A a" theo hiến pháp I.

Chưa kiểm:

- Chưa đo trên điện thoại thật (A22); số fps ở trên là của emulator (GPU giả lập).
- Chưa cho bé thử.
- Bộ Maestro (`qa:parallel`, `qa:final`) đã ánh xạ theo ma trận mới nhưng chưa chạy lại trên máy; các game kéo-thả mới chưa có hook cho Maestro; baseline pixel cũ đã lỗi thời.

## 11. Câu cá thiết kế lại và tự lật trang (yêu cầu người dùng 2026-11-26)

**Câu cá.** Người dùng nhận xét bản đầu chưa giống đi câu, không thấy cần câu. Bản mới:

- Cảnh `scene-lake` (bờ cỏ, cầu gỗ bên trái, mặt hồ bên phải); cần câu tựa trên cầu, dây chạy từ đầu cần tới phao mồi và
  đi theo phao từng khung hình; xô đặt trên cầu.
- Hai cách câu: kéo phao tới con cá, hoặc chạm vào cá để dây quăng tới. Cả hai đều do bé chọn; app không tự đưa phao đi.
- Đúng: cá cắn câu (bắn tia), treo đầu hướng lên dưới lưỡi câu (biển hình/chữ giữ thẳng), được nhấc lên, đưa tới xô và
  rơi vào; đuôi cá ló khỏi miệng xô, cộng dồn qua các lượt. Lượt mới chỉ bắt đầu khi cá đã vào xô.
- Sai: cá lắc nhẹ, dây thu về; không mất gì. Đổi ý khi dây còn đang bay thì làm theo lần chạm mới.
- Biên độ bơi giảm còn 16dp để cá cách phao và cách nhau ≥ 24dp trên màn nhỏ nhất (hình học kiểm bằng unit test).
- 4 ảnh mới (cảnh hồ, cần câu, phao, xô) sinh bằng Codex.

**Tự lật trang.** Điều kiện và nhịp: spec.md FR-001. Hai điểm phải xử lý để mượt và không gây nhầm:

- Đồng hồ chờ chỉ chạy sau khi hiệu ứng vào màn đã xong (`useScreenEntered`), nếu không phần lớn thời gian chờ trôi
  qua khi bé chưa thấy trang.
- Lượt lật bị huỷ ngay khi ngón bé đặt xuống màn và thẻ không nhận chạm lúc đang trượt, nên không thể nhảy hai trang hay
  mở nhầm bài đang chạy qua dưới ngón tay.

## Nguồn tham khảo

- Expo SDK 58: [React Native Skia](https://docs.expo.dev/versions/v58.0.0/sdk/skia/), [SDK 58 changelog](https://expo.dev/changelog/sdk-58)
- [React Native Skia: cài đặt](https://shopify.github.io/react-native-skia/docs/getting-started/installation)
- [Expo: vật lý kiểu game 2D với Matter.js và React Native Skia](https://expo.dev/blog/build-2d-game-style-physics-with-matter-js-and-react-native-skia)
- [Khoảng trống game engine trên React Native năm 2026](https://dev.to/grzott/the-react-native-game-engine-gap-in-2026-rnge-skia-phaser-in-webview-expo-gl-55hp)
- [Rive React Native (Nitro)](https://rive.app/docs/runtimes/react-native/react-native), [Margelo: viết lại Rive bằng Nitro Modules](https://margelo.com/blog/rewriting-rive-react-native-with-nitro-modules)
