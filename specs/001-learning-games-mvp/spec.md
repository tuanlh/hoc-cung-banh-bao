# Feature Specification: Học cùng Bánh Bao — Phase 1 (Game học tiếng Anh offline)

**Feature Branch**: `001-learning-games-mvp`

**Created**: 2026-11-14

**Status**: Draft

**Input**: Phụ huynh muốn một app Android "Học cùng Bánh Bao" cho con 4 tuổi vừa chơi vừa làm quen
tiếng Anh cơ bản (chữ cái, số đếm, câu giao tiếp, động vật, đồ vật). Mỗi bài học là một trò chơi
sinh động, dễ thắng, hướng dẫn hoàn toàn bằng giọng nói tiếng Việt (giọng nữ cô giáo) và hình ảnh
(màn hình của bé không có chữ chỉ dẫn, chỉ hiện chữ nội dung tiếng Anh của mục đang học),
nội dung bài học bằng tiếng Anh, mỗi bài gồm 3 game ngắn nối tiếp, chạy offline, có hẹn giờ 30 phút, chống thoát nhầm. Cuộc gọi video
mô phỏng với cô giáo là Phase 2 (ngoài phạm vi spec này, chỉ cần chừa điểm mở rộng).

## User Scenarios & Testing *(mandatory)*

Người dùng chính: **Bé** (4 tuổi, chưa biết đọc). Người dùng phụ: **Phụ huynh** (cài đặt, giám sát).

### User Story 1 - Bé chơi một bài học theo chủ đề, mở đầu bằng "chạm để nghe" (Priority: P1)

Bé mở app, nghe cô giáo chào "Chào Bánh Bao! Hôm nay mình cùng học nhé!", thấy sảnh có các chủ đề
dạng hình lớn (chữ cái, số, động vật, đồ vật, trái cây & đồ ăn, chào hỏi). Một mũi tên nhấp nháy chỉ
vào chủ đề gợi ý. Bé chạm vào "Chữ cái" → vào bài "A-B-C": cảnh đầu là vườn cây có quả táo lớn. Cô giáo nói
"Bánh Bao chạm vào quả táo nào!". Bé chạm → táo nảy lên, giọng đọc "A… apple!", hiện chữ "A" và
"apple". Sau khi chạm hết các vật trong cảnh, bé nhận sao và màn ăn mừng vui tươi.

**Why this priority**: Đây là vòng lặp cốt lõi (thấy hình → chạm → nghe tiếng Anh → được khen).
Chỉ riêng story này đã là một sản phẩm dùng được.

**Independent Test**: Cài app trên điện thoại Galaxy A22, đưa cho bé, không giải thích gì; bé tự vào được một
bài, chạm và nghe được từ, hoàn thành bài và thấy màn ăn mừng.

**Acceptance Scenarios**:

1. **Given** app vừa mở, **When** màn sảnh hiện ra, **Then** cô giáo chào bằng tiếng Việt và một
   mũi tên nhấp nháy chỉ vào chủ đề nên chơi tiếp theo; không có chữ hướng dẫn và không có chữ
   tiếng Việt nào trên màn hình.
2. **Given** bé đang ở bài "A-B-C", **When** bé chạm vào quả táo, **Then** trong ngưỡng SC-003 (hình
   ≤ 100ms, audio ≤ 150ms) quả táo có hiệu ứng vui và giọng đọc tiếng Anh "apple" phát lên.
3. **Given** bé đã chạm hết các vật của game đang chơi, **When** vật cuối được chạm, **Then** bé
   nhận 1 sao và chuyển sang game kế tiếp của bài (qua màn chuyển ngắn); sau game thứ 3 có hiệu ứng âm thanh
   chúc mừng (`sfx/celebrate`, hoặc `sfx/trophy-fanfare` nếu hoàn thành chủ đề), hiệu ứng pháo giấy, và bé được đưa về sảnh hoặc bài kế tiếp.
4. **Given** bé chạm lại một vật đã chạm, **When** chạm, **Then** từ đó được đọc lại (không bị chặn).

---

### User Story 2 - Gợi ý tự động khi bé chưa biết làm gì (Priority: P1)

Trong bất kỳ trò chơi nào, nếu bé ngồi im hoặc chạm sai nhiều lần, app tự động giúp: trước hết
giọng cô giáo nhắc lại yêu cầu **một lần**, sau đó mũi tên/vòng sáng nhấp nháy (không tiếng) chỉ vào đúng chỗ cần chạm.

**Why this priority**: Không có gợi ý, bé 4 tuổi sẽ bỏ cuộc hoặc cần người lớn giúp — vi phạm mục
tiêu "bé tự chơi".

**Independent Test**: Mở một trò chơi bất kỳ và không chạm gì; quan sát lần lượt giọng nhắc và
mũi tên xuất hiện đúng thời điểm; để yên lâu hơn thì app im lặng và không tự làm hộ.

**Acceptance Scenarios**:

1. **Given** một trò chơi đang chờ bé, **When** 5 giây không có tương tác, **Then** cô giáo nhắc
   lại yêu cầu bằng tiếng Việt (kèm từ tiếng Anh cần tìm nếu có).
2. **Given** vẫn chưa tương tác, **When** đến giây thứ 8, **Then** một mũi tên lớn nhấp
   nháy chỉ vào đáp án đúng cho tới khi bé chạm; không phát thêm âm thanh nào sau đó.
3. **Given** bé chọn sai 2 lần liên tiếp, **When** lần sai thứ 2 xảy ra, **Then** đáp án đúng
   được làm nổi bật ngay và có mũi tên chỉ vào.
4. **Given** bé chạm sai, **When** chạm, **Then** vật sai lắc nhẹ kèm âm "boing" vui trung tính,
   đọc từ tiếng Anh của chính vật đó, rồi cô nhắc lại yêu cầu (ví dụ "Đây là cat. Mình tìm dog
   nhé!"; **trừ `shadow-match`** — chạm sai chỉ bóng lắc + boing, không đọc từ bóng bị chạm, sau 2 lần sai
   làm nổi bóng đúng + đọc từ đích, FR-004); đáp án đúng loé sáng nhẹ một lần; không có âm chê, không mất điểm, không kết thúc lượt chơi.

---

### User Story 3 - Nhiều kiểu trò chơi cho các chủ đề (Priority: P2)

Ngoài "chạm để nghe", bé có thêm các kiểu chơi đơn giản dùng lại cùng hình ảnh/âm thanh:
- **Tìm đúng hình**: cô giáo hỏi "Where is the cat? Bánh Bao tìm con mèo nhé!" → 2–3 hình, bé chạm đúng.
- **Đếm**: "Let's count!" → bé chạm từng quả bóng, mỗi lần chạm đọc "one, two, three…".
- **Kéo thả**: kéo con vật/đồ vật vào giỏ hoặc vào bóng hình (shadow) tương ứng.
- **Bóng bay chữ cái / bong bóng**: chạm bóng có chữ/hình được gọi tên để bóng nổ.
- **Nghe và làm (giao tiếp)**: cảnh nhân vật chào "Hello!", bé chạm để nhân vật đáp lại, học các
  cụm "Hello", "Goodbye", "Good morning", "Good night", "Thank you", "You're welcome", "Please",
  "Sorry", "Yes", "No".
- **Lật thẻ tìm cặp (memory-match)**: lật 4 thẻ để tìm 2 cặp hình giống nhau.
- **Tìm bóng (shadow-match)**: chạm đúng cái bóng đen của hình được gọi tên.
- **Cho Bánh Bao ăn (feed-mascot)**: cô xin một món, bé chạm đúng món để bỏ vào giỏ (mã game giữ tên `feed-mascot` để tương thích dữ liệu).
- **Ghép hình (jigsaw)**: ghép 2–3 mảnh thành hình hoàn chỉnh.
- **Tô chữ (trace-letter)**: tô chữ cái/số 1–9 theo các chấm (thao tác kéo đơn giản); nếu sai 2 lần thì chỉ cần chạm lần lượt
  từng chấm vẫn hoàn thành.

Mỗi bài học gồm 3 trong các kiểu trên, chạy nối tiếp (xem FR-002, FR-005).

**Why this priority**: Đa dạng giúp bé không chán và củng cố từ đã nghe ở nhiều dạng khác nhau
(làm quen → nhận diện → củng cố); nhưng app vẫn có giá trị khi chỉ có story 1.

**Independent Test**: Chơi mỗi kiểu trò chơi với một chủ đề; mỗi kiểu có hướng dẫn giọng nói,
gợi ý, và kết thúc bằng ăn mừng.

**Acceptance Scenarios**:

1. **Given** trò "Tìm đúng hình" với 3 lựa chọn, **When** bé chạm đúng, **Then** hình đúng phóng to,
   đọc từ tiếng Anh, khen, và chuyển sang câu tiếp.
2. **Given** trò "Đếm" với 3 quả bóng, **When** bé chạm từng quả, **Then** mỗi quả đọc số tiếp theo
   và cuối cùng đọc lại cả dãy "one, two, three!".
3. **Given** trò "Kéo thả", **When** bé thả vật gần đúng vị trí (sai lệch rộng), **Then** vật khớp
   vào chỗ đúng ngay khi bé nhả tay (app không tự kéo khi bé không chạm); thả sai chỗ → vật trượt về vị trí ban đầu nhẹ nhàng.
4. **Given** bất kỳ trò nào, **When** bé hoàn thành, **Then** luôn có màn chiến thắng (bé không thể thua).
5. **Given** bé vừa xong game thứ nhất của một bài, **When** game kết thúc, **Then** hiện màn chuyển
   khoảng 2 giây (sao bay vào, âm thanh chúc mừng không lời) rồi tự vào game thứ hai, không quay về sảnh.
6. **Given** trò "Tô chữ", **When** bé tô sai 2 lần, **Then** app chuyển sang chế độ chạm lần lượt
   từng chấm và bé vẫn hoàn thành chữ.

---

### User Story 4 - Hẹn giờ phiên chơi 30 phút (Priority: P1)

Mỗi phiên chơi mặc định giới hạn 30 phút. Gần hết giờ cô giáo báo nhẹ; hết giờ bé được chơi nốt
lượt đang dở rồi thấy màn "nghỉ ngơi" (trời đêm có trăng, không nhân vật), app không cho chơi tiếp cho đến khi
phụ huynh mở khoá hoặc đã qua thời gian nghỉ.

**Why this priority**: Yêu cầu bắt buộc của phụ huynh về thời gian sử dụng.

**Independent Test**: Ở bản dev, đặt giới hạn 3 phút bằng launch arg `sessionLimitMin=3` (vùng phụ
huynh chỉ cho 10–60 phút), chơi liên tục và quan sát báo trước (ở phút thứ 1) và khoá; force-stop
rồi mở lại vẫn khoá.

**Acceptance Scenarios**:

1. **Given** giới hạn 30 phút, **When** còn 2 phút, **Then** cô giáo nói "Bánh Bao ơi, sắp hết giờ
   chơi rồi nhé!" và một biểu tượng đồng hồ/mặt trời lặn nhỏ xuất hiện.
2. **Given** hết giờ giữa một lượt chơi, **When** lượt đó kết thúc, **Then** màn nghỉ ngơi hiện ra
   với lời chào tạm biệt; mọi vùng chạm của bé bị vô hiệu.
3. **Given** app bị tắt rồi mở lại trong thời gian nghỉ, **When** mở, **Then** vẫn ở màn nghỉ ngơi
   (không lách được bằng cách tắt mở).
4. **Given** phụ huynh qua Parent Gate, **When** chọn "Cho chơi thêm" hoặc "Phiên mới", **Then**
   bộ đếm được đặt lại.

---

### User Story 5 - Chống thoát nhầm & vùng phụ huynh (Priority: P1)

Bé không thể vô tình thoát bài học hay ra khỏi app. Phụ huynh vào vùng riêng để chỉnh hẹn giờ,
âm lượng nhạc nền, xem tiến độ, mở khoá, hoặc thoát app.

**Why this priority**: Thoát nhầm giữa bài làm bé mất hứng và mất tiến độ.

**Independent Test**: Đưa cho bé chơi 10 phút và thử bấm Back, chạm lung tung các góc; app không
thoát. Người lớn vào được vùng phụ huynh trong ≤ 10 giây.

**Acceptance Scenarios**:

1. **Given** bé ở bất kỳ màn nào, **When** bấm nút Back hệ thống, **Then** không thoát bài; tối đa
   chỉ mở Parent Gate.
2. **Given** nút phụ huynh nhỏ ở góc, **When** chạm nhanh, **Then** không có gì xảy ra; **When** giữ
   3 giây, **Then** hiện câu đố phụ huynh (phép tính bằng chữ số, ví dụ "7 + 5 = ?").
3. **Given** câu đố phụ huynh, **When** trả lời sai hoặc không trả lời trong 15 giây, **Then** quay
   lại màn của bé.
4. **Given** bé đang chơi, **When** muốn về sảnh, **Then** nút "nhà" ở góc chạm đơn là về sảnh (không còn vòng
   tiến trình), chạm nhanh không có tác dụng.
5. **Given** app đang chạy, **When** hiển thị, **Then** thanh trạng thái và thanh điều hướng hệ
   thống bị ẩn.

---

### User Story 6 - Tiến độ và phần thưởng (Priority: P3)

App ghi nhớ bài nào bé đã chơi, sắp xếp gợi ý bài tiếp theo trên sảnh, và cho bé sưu tập sticker
(con vật, trái cây…) trong một "album" xem bằng hình. Phụ huynh xem được thống kê đơn giản.

**Why this priority**: Tăng động lực, nhưng không thiết yếu cho vòng lặp học.

**Independent Test**: Chơi 3 bài, tắt mở app; sảnh nhớ bài đã chơi, album có 3 sticker, vùng phụ
huynh hiển thị số bài và thời gian chơi.

**Acceptance Scenarios**:

1. **Given** bé hoàn thành bài "A-B-C" (đủ 3 game, `bestStars` = 3), **When** về bản đồ chủ đề Alphabet,
   **Then** bài "A-B-C" có 3 dấu sao và mũi tên chỉ sang bài "D-E-F".
2. **Given** bé thoát giữa chừng một bài (Back/Home/hết giờ chơi) sau khi xong game thứ nhất,
   **When** vào lại bài, **Then** bài giữ 1 sao và chơi lại từ game thứ nhất.
3. **Given** bé đã xong mọi bài và bài review của một chủ đề, **When** về sảnh, **Then** thẻ chủ đề
   hiện huy hiệu/cúp sáng (khi chưa xong thì mờ).
4. **Given** bé mở album, **When** chạm vào sticker, **Then** đọc tên tiếng Anh của sticker đó.
5. **Given** phụ huynh trong vùng phụ huynh, **When** mở "Tiến độ", **Then** thấy chủ đề/bài đã
   hoàn thành, số phút chơi theo ngày, và nút xoá tiến độ (có xác nhận).

---

### Edge Cases

- Bé chạm liên tục rất nhanh / nhiều ngón cùng lúc: chỉ nhận một chạm có hiệu lực; audio không
  chồng nhau, chạm mới thay audio cũ của cùng loại.
- Bé chạm vào nền (không phải vật): bỏ qua hoàn toàn — không âm thanh, không tính là chạm sai, và
  không đặt lại đồng hồ gợi ý (để gợi ý vẫn xuất hiện nếu bé chỉ chạm lung tung vào nền).
- Âm lượng thiết bị bằng 0: hiển thị biểu tượng loa lớn nhấp nháy (chỉ biểu tượng, không có chữ chỉ
  dẫn hay chữ tiếng Việt) để phụ huynh biết.
- Bé thoát giữa chừng một bài (Back/Home/hết giờ chơi): giữ sao của các game đã xong; khi vào lại,
  bài chơi lại từ game thứ nhất (xem FR-031).
- App bị chuyển nền / có cuộc gọi đến / màn hình tắt: tạm dừng audio và bộ đếm gợi ý; bộ hẹn giờ
  phiên chỉ tính thời gian app ở foreground.
- Thiết bị đổi ngày giờ thủ công để lách thời gian nghỉ: dùng đồng hồ đơn điệu kết hợp, nếu bất
  thường thì giữ khoá cho đến khi phụ huynh mở. Sau khi máy khởi động lại (đồng hồ đơn điệu bị
  đặt lại) mà không xác định chắc chắn được thời gian đã trôi qua → giữ khoá cho đến khi phụ huynh mở.
- Thiếu một file asset (lỗi đóng gói): không crash; bỏ qua vật đó và ghi log cục bộ; bước build
  phải phát hiện trước.
- Bé kéo vật ra ngoài màn hình hoặc thả giữa chừng: vật quay về chỗ cũ.
- Máy yếu / bộ nhớ thấp: ảnh/video được tải theo bài, giải phóng khi rời bài.

## Requirements *(mandatory)*

### Functional Requirements

**Trải nghiệm của bé**
- **FR-001**: App MUST hiển thị sảnh gồm 6 chủ đề bằng hình minh hoạ lớn: Chữ cái (Alphabet),
  Số đếm (Numbers 1–10), Động vật (Animals), Đồ vật & Đồ chơi (Things & Toys), Trái cây & Đồ ăn
  (Fruits & Food), Chào hỏi (Hello!). Màu sắc & hình dạng (Colors & Shapes) MAY thêm sau.
  Sảnh MUST tuân thủ giới hạn 4 vùng chạm: mỗi trang 3 thẻ + 1 nút "trang tiếp" lớn (danh sách trang vuốt ngang, KHÔNG lặp vòng: trang đầu chỉ
  vuốt sang trang kế, trang cuối chỉ vuốt về trang trước, trang giữa vuốt cả hai bên; thẻ "lẹm" mờ chỉ hiện ở phía có trang — Quyết định người dùng 2026-11-20),
  không cuộn/vuốt. **Tự lật trang ở danh sách bài** (yêu cầu người dùng 2026-11-26): khi bé học xong bài cuối cùng còn thiếu
  của một trang (mọi bài trên trang đủ 3 sao, trước khi mở bài đó thì chưa) và còn trang sau, lúc quay về danh sách bài
  app cho bé thấy trang vừa xong (sao của các thẻ nhún lần lượt) rồi sau khoảng 1,6 giây, tính từ lúc màn đã vào hẳn,
  tự lật sang trang kế bằng chuyển động chậm, êm (khoảng 0,75 giây); lần quay về này không đọc lại lời giới thiệu chủ đề.
  Chỉ lật một lần, một trang. KHÔNG lật nếu: trang chưa xong, trang đã xong từ trước (bé học lại), không có trang sau,
  bé thoát giữa chừng, hoặc bé vào chủ đề từ sảnh. Bé vừa đặt ngón tay lên màn (chạm, giữ hay vuốt) trong lúc chờ thì
  app bỏ lượt lật và làm theo bé; trong lúc trang đang trượt, chạm vào thẻ không mở bài (tránh mở nhầm), nút nhà/Back vẫn dùng được; khi hết
  giờ chơi hoặc app ở nền thì chờ, quay lại mới đếm. Album sticker là một thẻ trong vòng các trang của sảnh. Khi vào sảnh, app tự
  mở trang chứa chủ đề được gợi ý.
- **FR-002**: Mỗi chủ đề MUST gồm nhiều bài học nhỏ; mỗi bài học MUST gồm **đúng 3 game cố định**,
  thuộc 3 loại khác nhau, theo thứ tự làm quen → nhận diện → củng cố. Bộ 3 game được khai báo
  trong dữ liệu của bài, MUST NOT ngẫu nhiên hay thay đổi giữa các lần vào bài. Không có trần thời lượng cứng cho cả bài (constitution 1.5.0, nguyên tắc II); mỗi game nên ≈ ≤ 90 giây
  (hướng dẫn mềm, không pass/fail) với 2–6 mục (hello 2 cụm/bài; ngoại lệ: game `count` có thể đếm
  tới 10 vật; game `talk-scene` có 1–4 câu/cặp hội thoại; game `video` có 1 mục). Ba game chạy nối tiếp,
  không quay về sảnh; giữa hai game có màn chuyển khoảng 2 giây (sao bay vào, âm chúc mừng không lời).
  Mỗi cảnh hiển thị tối đa 4 vật chạm được; game có nhiều hơn 4 mục MUST chia
  thành nhiều cảnh/lượt. Mỗi lượt (một câu hỏi/vòng) MUST ≤ 1 phút; nếu bé chưa xong, app
  vẫn chờ: MUST NOT tự làm mẫu, tự chọn, tự kéo hay tự chuyển lượt (mốc 60 giây chỉ là mục tiêu thiết kế độ khó).
- **FR-003**: Màn hình của bé MUST KHÔNG có chữ chỉ dẫn thao tác và MUST KHÔNG có chữ tiếng Việt;
  mọi hướng dẫn bằng giọng nói tiếng Việt + biểu tượng/animation. Chữ duy nhất được
  hiện là **chữ nội dung tiếng Anh** (từ, cụm từ, chữ cái, số) của mục đang học, luôn đi kèm
  hình hoặc âm thanh, theo quy tắc hiển thị tại FR-033. Bé không cần đọc được chữ mới làm được bài;
  ví dụ trò "tìm đúng hình" với từ vựng chỉ hiện từ tiếng Anh sau khi bé chọn đúng (riêng chữ cái/số,
  chữ chính là nội dung nên hiện trên các thẻ lựa chọn — xem FR-005).
- **FR-004**: Mỗi vật/hình học được MUST đọc từ tiếng Anh của nó khi được chạm (mặc định kể cả khi chạm sai:
  thứ tự âm boing → từ tiếng Anh của vật bị chạm → câu nhắc yêu cầu; áp dụng mọi game trừ ngoại lệ dưới đây). **Ngoại lệ có chủ ý duy nhất —
  `shadow-match`** (constitution 1.5.0, nguyên tắc III; quyết định chủ dự án): vì từ chính là đáp án của
  trò đoán hình từ bóng, chạm SAI một bóng KHÔNG đọc từ của bóng đó — chỉ phản hồi nhẹ (bóng lắc + âm
  boing); sau 2 lần sai liên tiếp thì làm nổi bóng đúng + đọc từ đích (gợi ý); bóng không đổi thành ảnh
  màu. Từ MUST được đọc đầy đủ khi chạm ĐÚNG và khi gợi ý làm nổi đáp án. Ngoại lệ được khai báo trong contracts/game-engine.md.
- **FR-005** *(mở rộng bởi spec 003, 2026-11-26: thêm 12 loại — `peekaboo`, `explore-scene`, `fishing`, `mole-peek`,
  `catch-gift`, `drive-path`, `phonics-pair`, `rhythm-drum`, `train-load`, `connect-dots`, `sort-baskets`, `stack-tower`; tổng
  24. Tập slot bên dưới là tập hiện hành; cách chơi 12 loại mới: contracts/game-engine.md mục "Spec 003"; bảng mô tả bên dưới
  chỉ gồm 12 loại gốc)*: App MUST hỗ trợ **12 loại game gốc**: 7 loại có sẵn (`tap-to-hear`, `talk-scene`, `video`,
  `find-it`, `pop-balloons`, `count`, `drag-match`) và 5 loại mới đơn giản: `memory-match` (lật 4 thẻ
  tìm 2 cặp giống nhau), `shadow-match` (chạm đúng bóng đen của hình), `feed-mascot` (chạm đúng món
  được đọc tên để bỏ vào giỏ; `mode: 'eat' | 'give'` chỉ khác câu đọc; giữ id cũ để không mất tiến độ), `jigsaw` (ghép 2–3 mảnh), `trace-letter` (tô chữ cái/số 1–9 theo chấm; sai 2 lần thì
  chạm lần lượt từng chấm vẫn hoàn thành). Mỗi **bài thường** được cấu hình từ 3 game theo vị trí:
  - **G1 (làm quen)** ∈ {`tap-to-hear`, `talk-scene`, `video`, `peekaboo`, `explore-scene`}
  - **G2 (nhận diện)** ∈ {`find-it`, `shadow-match`, `pop-balloons`, `feed-mascot`, `fishing`, `mole-peek`, `catch-gift`}
    (`fishing`, thiết kế lại theo yêu cầu người dùng 2026-11-26: một bờ hồ có cầu gỗ, cần câu, dây, phao mồi và xô; cá
    mang hình/chữ bơi chậm; bé kéo phao tới cá hoặc chạm vào cá)
  - **G3 (củng cố)** ∈ {`memory-match`, `drag-match`, `jigsaw`, `trace-letter`, `count`, `drive-path`, `sort-baskets`,
    `train-load`, `connect-dots`, `phonics-pair`, `stack-tower`}

  **Bài review có tập slot RIÊNG** (không theo nhóm G1/G2/G3 ở trên, xem FR-032): G1 ∈ {`find-it`, `fishing`}; G2 ∈ {`memory-match`, `drive-path`, `catch-gift`,
  `sort-baskets`, `rhythm-drum`, `phonics-pair`}; G3 ∈ {`memory-match`, `drag-match`, `catch-gift`, `sort-baskets`}.

  Ràng buộc nội dung: `count` chỉ cho chủ đề numbers; `trace-letter` chỉ cho chữ cái và số 1–9 (không
  có số 10); `talk-scene` chỉ cho cụm từ (chủ đề hello); `shadow-match` chỉ cho từ (word) có ảnh vật
  rõ hình dáng (không dùng cho cụm từ/cảnh); `feed-mascot` cho từ và cụm từ (`mode: 'give'` với cụm
  từ). `find-it` và `pop-balloons` cần tối thiểu 2 mục (bài hello chỉ có 2 cụm).

  | Loại game | Mục đích | Chỉ dẫn giọng (VI) | Hiển thị chữ nội dung |
  |---|---|---|---|
  | `tap-to-hear` | Làm quen: chạm vật để nghe từ | "Bánh Bao chạm vào … nào!" | Có (từ của vật vừa chạm) |
  | `talk-scene` | Làm quen câu giao tiếp qua cảnh nhân vật | "Bánh Bao chạm vào bạn để chào nhé!" | Có (cụm từ đang nói) |
  | `video` | Xem/nghe bài hát, con vật kêu | "Mình cùng xem nhé!" | Cho phép chữ nội dung tiếng Anh (từ/glyph); không chữ hướng dẫn tiếng Việt |
  | `find-it` | Nhận diện: nghe từ, chọn đúng hình | "Where is the …? Bánh Bao tìm … nhé!" | Có (từ vựng: hiện sau khi chọn đúng; chữ cái/số: chữ hiện trên cả các thẻ lựa chọn, ≤ 3 nhãn, không hỏi bằng từ) |
  | `shadow-match` | Nhận diện: chọn bóng đen khớp hình (chạm sai KHÔNG đọc từ của bóng bị chạm — ngoại lệ FR-004) | "Bóng nào là của … nhỉ?" | Có (sau khi chọn đúng) |
  | `pop-balloons` | Nhận diện: chạm bóng bay có hình/chữ được gọi | "Bánh Bao chạm bóng … nào!" | Có (chữ cái/số trên bóng; từ sau khi nổ) |
  | `feed-mascot` | Nhận diện: bỏ đúng món cô xin vào giỏ | "Mình bỏ … vào giỏ nhé!" / "Bánh Bao lấy … bỏ vào giỏ nào!" | Có (từ/cụm từ được chọn đúng) |
  | `memory-match` | Củng cố: lật thẻ tìm cặp giống nhau | "Mình tìm hai hình giống nhau nhé!" | Có (từ khi thẻ được lật mở) |
  | `drag-match` | Củng cố: kéo vật vào đúng chỗ/giỏ | "Kéo … vào đây nhé!" | Có (từ khi vật vào đúng chỗ) |
  | `jigsaw` | Củng cố: ghép 2–3 mảnh thành hình | "Mình ghép hình … nhé!" | Có (từ khi ghép xong) |
  | `trace-letter` | Củng cố: tô chữ cái/số 1–9 theo chấm (kéo đơn giản) | "Bánh Bao tô theo các chấm nhé!" | Có (chữ/số cần tô) |
  | `count` | Củng cố: đếm từng vật | "Let's count! Mình đếm nhé!" | Có (chữ số đang đếm) |
- **FR-006**: Mọi trò chơi MUST không có trạng thái thua, đồng hồ đếm ngược, mạng sống hay điểm trừ.
- **FR-007**: Chọn đúng MUST có phản hồi tích cực < 300ms gồm tiếng chuông "ting" ngắn + hình ✓; KHÔNG
  phát lời khen bằng giọng nói mỗi lần chọn đúng hay ở màn ăn mừng cuối bài. Chọn sai MUST có phản hồi trung tính nhẹ nhàng. *(Quyết định người dùng 2026-11-20 & 2026-11-26: thay lời khen từng lần đúng bằng tiếng chuông "ting", và thay lời khen cuối bài bằng hiệu ứng âm thanh chúc mừng `sfx/celebrate` / `sfx/trophy-fanfare`.)*
- **FR-008**: Mọi trò chơi có tương tác (mọi kiểu trừ bài video) MUST có gợi ý theo mức: 5s nhắc bằng giọng; mỗi lần sai → đáp án đúng
  loé sáng nhẹ ~1 giây; 8s hoặc 2 lần sai liên tiếp → mũi tên nhấp nháy + nổi bật đáp án đúng cho
  tới khi bé chạm; Lời nhắc bằng giọng chỉ phát **một lần cho cả màn chơi**; sau mốc 8s không còn âm thanh nào.
- **FR-009**: Mỗi game hoàn thành MUST trao **1 sao** (tối đa 3 sao/bài). Bé luôn thắng nên sao tính
  theo hoàn thành, không theo độ chính xác. Màn ăn mừng lớn MUST xuất hiện ở **cuối bài** (sau game
  thứ 3), kèm sticker và hiệu ứng âm thanh chúc mừng (`sfx/celebrate`, hoặc `sfx/trophy-fanfare` khi hoàn thành chủ đề; cắt giọng còn sót trước khi phát). Game `video` được tính là hoàn thành khi video phát hết.
- **FR-010**: Vùng chạm MUST đủ lớn cho ngón tay trẻ (≥ 96dp × 96dp, nút chính ≥ 120dp, khoảng cách ≥ 24dp), mỗi màn tối đa
  4 lựa chọn, chỉ dùng chạm và kéo đơn giản. Vật chỉ để quan sát (không phản hồi chạm) không tính
  vào giới hạn 4. Giới hạn **≤ 4 vùng chạm mỗi màn** áp dụng cho **mọi** màn của bé (sảnh, bản đồ bài,
  album, game); nút nhà, nút Back điều hướng và nút phụ huynh không tính. Cảnh trong game được tối đa
  4 vật chạm cùng lúc (không phân trang). **Ngoại lệ nút phụ**: nút nhà (48dp), nút Back điều hướng (48dp, về màn trước, chạm đơn) và nút phụ huynh (40dp) được phép nhỏ hơn 96dp (hiển thị nhỏ, hitSlop 12dp, góc màn, cách nút chính ≥ 24dp; các nút phụ với nhau không yêu cầu khoảng cách tối thiểu, Home/Back chạm đơn từ 2026-11-28; chỉ nút phụ huynh còn giữ 3s) để màn tập trung vào nội dung chính của bé. Quy tắc "phân trang khi có
  hơn 3 mục" (3 mục + 1 nút trang tiếp) chỉ áp dụng cho **sảnh, danh sách bài (bản đồ chủ đề), album và
  các danh sách tương tự**; trong game không phân trang mà chia thành nhiều cảnh/lượt (FR-002).
- **FR-011**: *(Thay đổi 2026-11-26)* MUST NOT có hướng dẫn mẫu (tutorial), bàn tay ảo hay lời giới thiệu khi vào game. Vào màn chơi,
  âm thanh đầu tiên là nội dung của lượt (câu hỏi/từ vựng) và app không tự cắt ngang nó.

**Giọng nói & media**
- **FR-012**: Toàn bộ lời chào, câu hỏi của lượt, nhắc nhẹ khi sai, lời nhắc khi chờ, báo hết giờ và chúc ngủ ngoan MUST
  bằng tiếng Việt, một giọng nữ nhẹ nhàng như cô giáo, có gọi tên "Bánh Bao". (Phản hồi từng lần chọn
  đúng là tiếng chuông "ting", màn ăn mừng cuối bài dùng hiệu ứng âm thanh chúc mừng `sfx/celebrate` / `sfx/trophy-fanfare`, không phải lời khen giọng nói: xem FR-007, FR-009.)
- **FR-013**: Toàn bộ nội dung học MUST bằng tiếng Anh, phát âm rõ, chậm; mỗi từ có audio riêng.
- **FR-014**: Tại một thời điểm chỉ một giọng nói được phát; nhạc nền MUST tự giảm khi có giọng nói.
- **FR-015**: Hình ảnh MUST theo phong cách dễ thương, đồng nhất; vật thật (táo, chó, mèo…) MUST đủ
  chân thật để bé nhận ra ngoài đời. Ảnh trong `assets/images/` và `assets/mascot/` dùng RGBA trong suốt
  được khử lem màu viền alpha (color-bleed vào vùng trong suốt để tránh halo khi thu nhỏ), căn khung
  cân đối trên nền vuông (≥ 1024×1024) và nén WebP hiệu quả (không giữ nhiễu RGB ẩn `exact=False`).
- **FR-016**: Video/animation ngắn (≤ 60 giây) là **tuỳ chọn**, chờ asset: dự kiến bài hát ABC
  (Alphabet), bài đếm số (Numbers), con vật kêu (Animals). Cho tới khi có clip, 0 bài dùng game
  `video`; việc thiếu video MUST NOT chặn MVP. Khi có clip, video đóng vai trò G1 (làm quen) của bài.

**An toàn & kiểm soát**
- **FR-017**: App MUST chạy hoàn toàn offline; mọi tài nguyên đóng gói sẵn; không thu thập/gửi dữ liệu.
- **FR-018**: Nút Back hệ thống (phần cứng) MUST không thoát bài/app khỏi vùng của bé. Nút Back điều hướng trong app (nút phụ, chạm đơn) chỉ quay về màn hình trước theo luồng (Game→Topic, Topic/Album→Lobby, Celebration→Topic), Lobby không có.
- **FR-019**: Vùng phụ huynh MUST chỉ vào được qua Parent Gate (giữ 3 giây + câu đố tính toán).
- **FR-020**: Nút "về sảnh" và nút Back điều hướng kích hoạt bằng chạm đơn (sửa 2026-11-28; trước đây giữ 2s/1s), có debounce chống chạm đúp; nút phụ huynh vẫn giữ 3s.
- **FR-021**: App MUST chạy toàn màn hình, ẩn thanh hệ thống (ẩn lại sau mỗi lần cửa sổ đổi cỡ), khoá hướng ngang ở nơi hệ điều hành cho phép, bố cục tôn trọng vùng an toàn (notch/tai thỏ).
- **FR-035** *(2026-11-26, hiến pháp 2.2.0 "Nhiều kích thước màn hình")*: Mọi màn và mọi game MUST chơi được trên cửa sổ từ 640×360dp trở lên, mọi tỉ lệ (kể cả dọc, gần vuông, tablet) và khi đổi cỡ giữa lượt: (a) không vật/nút nào ra ngoài màn hay chồng lên nút góc (riêng video bài học ở đúng cỡ tham chiếu: nút mờ nằm đè góc khung để video lớn nhất); (b) vùng chạm chính ≥ 72dp vật lý; (c) trên màn lớn vật to lên cùng một hệ số theo cạnh hạn chế hơn (so với 800×360dp, tối đa 2×); cửa sổ dọc/gần vuông bị giới hạn bởi bề ngang nên nội dung canh giữa trong một dải, nền phủ phần còn lại; (d) nền phủ kín, nút góc bám mép thật; (e) chạm/kéo/vuốt đúng chỗ ngón tay ở mọi hệ số phóng; (f) đổi cỡ giữa lượt giữ nguyên lượt đang chơi. Ở 800×360dp bố cục MUST như bố cục tham chiếu.
- **FR-022**: Hẹn giờ phiên MUST mặc định 30 phút, phụ huynh chỉnh được 10–60 phút; báo trước 2 phút;
  hết giờ → hoàn tất lượt hiện tại (tối đa 1 phút) rồi vào màn nghỉ ngơi khoá chơi; trạng thái khoá MUST giữ nguyên khi tắt/mở lại app. Mở lại app khi đã hết giờ MUST khoá ngay. Ngoại lệ: cuộc gọi cô giáo chạy hết rồi mới khoá (spec 002 FR-014, 2026-11-29).
- **FR-023**: Phụ huynh MUST đặt được thời gian nghỉ tối thiểu (mặc định: khoá cho tới khi phụ huynh mở).

**Tiến độ & phụ huynh**
- **FR-024**: App MUST lưu cục bộ: bài đã hoàn thành, số sao/sticker (theo từng game, xem FR-031),
  thời gian chơi theo ngày. **Định nghĩa**: bài "hoàn thành" = `bestStars` = 3 (đã từng xong đủ 3 game,
  không phụ thuộc lượt chơi lại); dùng cho gợi ý bài kế (FR-025) và huy hiệu chủ đề (FR-034).
- **FR-025**: Sảnh MUST gợi ý (mũi tên nhấp nháy) bài tiếp theo chưa hoàn thành; mọi bài (kể cả bài
  review) đều mở, không khoá theo cấp.
- **FR-026**: Vùng phụ huynh MUST cho: chỉnh hẹn giờ, âm lượng nhạc nền, bật/tắt nhạc, xem tiến độ,
  xoá tiến độ (có xác nhận), mở khoá phiên, thoát app.
- **FR-027**: Album sticker MUST xem được bằng hình; chạm sticker đọc tên tiếng Anh. Album phân
  trang 3 sticker/trang + nút trang tiếp. Album gồm cả 6 sticker cúp `trophy-<topic>` (trao khi xong bài
  review của chủ đề, FR-032).

**Mở rộng**
- **FR-028**: Nội dung bài học MUST thêm/sửa được bằng dữ liệu (không cần sửa logic trò chơi) khi dùng
  kiểu trò chơi sẵn có.
- **FR-029**: Cuối mỗi bài MUST có một "điểm mở rộng" để Phase 2 gắn hoạt động "cô giáo gọi video";
  ở Phase 1 điểm này không hiển thị gì với bé (Phase 2: `specs/002-teacher-video-call/`).

**Cấu trúc bài, tiến độ, review và hiển thị chữ**
- **FR-030**: Chuỗi 3 game và màn chuyển: khi vào một bài, app MUST chạy lần lượt 3 game cố định
  (G1 → G2 → G3) không quay về sảnh; giữa hai game MUST có màn chuyển khoảng 2 giây (sao bay vào,
  âm thanh chúc mừng không lời `sfx/round-win`, không giọng nói); sau game thứ 3 là màn ăn mừng cuối bài. Mỗi game của bài dùng một tập con (hoặc toàn bộ) mục học của bài,
  khai báo qua `itemIds` của từng bước (tập con MUST ⊂ `itemIds` của bài), để bé gặp lại từ vựng ở nhiều dạng.
- **FR-031**: Tiến độ theo từng game: app MUST lưu việc hoàn thành theo từng game của bài. Thoát giữa
  chừng (Back/Home/hết giờ chơi) MUST giữ các sao đã có. Mỗi lần vào lại bài (dù lần trước mới xong
  1–2 game hay đã xong cả 3) MUST chơi lại từ G1. Hàng sao trong lúc chơi MUST khớp game đang mở (G1: 0 sao,
  G2: 1, G3: 2); số sao đã lưu (hiện ở bản đồ bài, dùng cho cúp) giữ mức cao nhất đã đạt (không bị giảm). Tiến độ cũ (bài đã được đánh dấu hoàn thành khi mỗi bài còn 1 game) MUST được giữ
  khi nâng cấp (migrate) và tính là 1 sao, nhưng **chưa tính là hoàn thành** (hoàn thành = `bestStars` = 3,
  FR-024) — bài đó vẫn được gợi ý chơi lại.
- **FR-032**: Bài review: mỗi chủ đề MUST có đúng 1 bài review cuối chủ đề, id `<topic>-review`, loại
  review, với 4–6 mục cố định lấy từ các bài của chủ đề đó (chủ đề alphabet: 6 chữ cái đại diện
  cố định). Bài review gồm 3 game cố định theo **tập slot riêng của bài review** (khác nhóm G1/G2/G3 của
  bài thường; sửa theo spec 003, 2026-11-26): G1 ∈ {`find-it`, `fishing`}; G2 ∈ {`memory-match`, `drive-path`, `catch-gift`,
  `sort-baskets`, `rhythm-drum`, `phonics-pair`}; G3 ∈ {`memory-match`, `drag-match`, `catch-gift`, `sort-baskets`}; không còn lời mở đầu riêng (hiến pháp 2.0.0 bỏ lời giới thiệu). Bài review luôn mở (đúng FR-025) và khi xong
  trao sticker cúp `trophy-<topic>` (6 sticker cúp, mỗi chủ đề 1). Ô review **xếp chung như thẻ bài thường, liền mạch sau các bài thường** (không đệm ô trống, không trang riêng; chủ đề 4 bài + review = 5 ô = trang 1: 3 thẻ, trang 2: 2 thẻ), cùng cỡ ô thường (hình cúp/rương riêng để nhận ra). Quyết định người dùng 2026-11-20.
- **FR-033** *(hai ngoại lệ hẹp của spec 003 theo hiến pháp I: chữ cái/số trên vật của game nhiều vật MAY < 160sp nhưng
  MUST ≥ 40sp trên nền đặc; `connect-dots` MAY hiện tới 8 chấm và 8 nhãn, mỗi chấm ≥ 96dp, cách nhau ≥ 24dp)*: Quy tắc hiển thị chữ nội dung: chữ nội dung tiếng Anh MUST có cỡ ≥ 48sp (chữ cái/số
  đơn lẻ ≥ 160sp (tính trên mặt phẳng logic, hiến pháp I "Đơn vị đo"; cỡ chữ hệ thống không làm đổi), không co nhỏ hơn kể cả trên màn ~360dp cao: bố cục chỉ hiện 1–2 chữ/số lớn cùng lúc,
  tăng khoảng trống/giảm hình phụ); tương phản ≥ 4.5:1; từ viết thường ("apple"); chữ cái hiện theo cặp hoa–thường
  ("A a"); tối đa 1 nhãn mỗi mục và ≤ 4 nhãn mỗi màn hình (ngoại lệ: game `count` ≤ 10 nhãn số/màn, vẫn ≤ 1 nhãn/mục); chữ chỉ lấy từ dữ liệu mục học (không có
  chuỗi tự do) qua một thành phần hiển thị chữ nội dung dùng chung; nhãn MUST được làm nổi
  (highlight/phóng nhẹ) đồng bộ đúng lúc giọng đọc từ đó.
- **FR-034**: Huy hiệu/cúp chủ đề: khi bé xong mọi bài của một chủ đề cùng bài review của chủ đề đó,
  chủ đề được coi là hoàn thành và thẻ chủ đề trên sảnh MUST hiện huy hiệu/cúp ở trạng thái sáng;
  khi chưa hoàn thành, huy hiệu hiện mờ. Huy hiệu chỉ là biểu tượng (không chữ).

### Nội dung chương trình (Phase 1)

Dựa trên tinh thần "làm quen, hứng thú, nghe – nhận biết" của Chương trình làm quen tiếng Anh cho
trẻ mẫu giáo (TT 50/2020/TT-BGDĐT) và danh mục từ vựng Cambridge Pre-A1 Starters (lọc theo độ tuổi):

| Chủ đề | Nội dung | Số lượng Phase 1 |
|---|---|---|
| Alphabet | A–Z, mỗi chữ 1 từ minh hoạ (A-apple, B-banana, C-cat, D-dog, E-egg, F-fish, G-grapes, H-horse, I-ice cream, J-juice, K-kite, L-lion, M-milk, N-nest, O-orange, P-pig, Q-queen, R-rabbit, S-sun, T-teddy bear, U-umbrella, V-violin, W-watermelon, X-xylophone, Y-yo-yo, Z-zebra; ảnh tái dùng từ các chủ đề khác) | 9 bài, 3 chữ/bài (bài 9: Y, Z + ôn X) + 1 review |
| Numbers | one–ten, đếm đồ vật 1–10 | 5 bài theo thứ tự ma trận: numbers-count (đếm 1–3), numbers-hear (số 4–8), numbers-count-2 (đếm 1–6), numbers-find (số 6–10), numbers-count-3 (đếm 1–10) + 1 review |
| Animals | dog, cat, fish, bird, cow, duck, pig, horse (8 con) | 4 bài (pets, farm, balloons, match) + 1 review |
| Things & Toys | ball, car, doll, teddy bear, book (5 món) | 3 bài (toys-1, toys-find, toys-match) + 1 review |
| Fruits & Food | apple, banana, orange, grapes, bread, milk, egg (7 món) | 3 bài (fruits-1, fruits-find, food-1) + 1 review |
| Hello! (giao tiếp) | Hello, Goodbye, Good morning, Good night, Thank you, You're welcome, Please, Sorry, Yes, No (10 cụm) | 5 bài (hello-talk, hello-morning, hello-thanks, hello-please, hello-yesno) + 1 review |

Tổng Phase 1: 35 bài = 29 bài thường + 6 bài review (mỗi chủ đề 1 review); 0 bài video (xem FR-016);
66 mục tiếng Anh (26 chữ cái + 10 số + 8 con vật + 7 trái cây/đồ ăn + 5 đồ chơi + 10 cụm từ); danh mục
mở rộng sau MVP không ảnh hưởng ma trận. (Chi tiết trong `research.md`.)

**Ma trận 3 game của từng bài** (spec 003, 2026-11-26; thay ma trận cũ). G1 → G2 → G3 theo thứ tự bài trong chủ đề; test
`tests/unit/lessonMatrix.test.ts` giữ bản mã hoá của bảng này. Lý do chọn và luật chống trùng: `specs/003-game-engine-new-games/research.md`
mục 4 và `tools/validate-content/antiRepeat.ts`.

| Chủ đề | Bài | Id | G1 | G2 | G3 |
|---|---|---|---|---|---|
| hello | 1 | `hello-talk` | `talk-scene` | `find-it` | `memory-match` |
| hello | 2 | `hello-morning` | `talk-scene` | `mole-peek` | `jigsaw` |
| hello | 3 | `hello-thanks` | `explore-scene` | `feed-mascot` | `drive-path` |
| hello | 4 | `hello-please` | `talk-scene` | `fishing` | `memory-match` |
| hello | 5 | `hello-yesno` | `peekaboo` | `pop-balloons` | `jigsaw` |
| hello | ôn | `hello-review` | `find-it` | `drive-path` | `catch-gift` |
| animals | 1 | `animals-pets` | `video` | `mole-peek` | `memory-match` |
| animals | 2 | `animals-farm` | `explore-scene` | `shadow-match` | `jigsaw` |
| animals | 3 | `animals-balloons` | `peekaboo` | `fishing` | `drive-path` |
| animals | 4 | `animals-match` | `tap-to-hear` | `pop-balloons` | `train-load` |
| animals | ôn | `animals-review` | `find-it` | `catch-gift` | `sort-baskets` |
| fruits-food | 1 | `fruits-1` | `tap-to-hear` | `feed-mascot` | `train-load` |
| fruits-food | 2 | `fruits-find` | `explore-scene` | `find-it` | `jigsaw` |
| fruits-food | 3 | `food-1` | `peekaboo` | `catch-gift` | `memory-match` |
| fruits-food | ôn | `fruits-food-review` | `fishing` | `sort-baskets` | `drag-match` |
| things-toys | 1 | `toys-1` | `explore-scene` | `shadow-match` | `drag-match` |
| things-toys | 2 | `toys-find` | `peekaboo` | `mole-peek` | `jigsaw` |
| things-toys | 3 | `toys-match` | `tap-to-hear` | `fishing` | `memory-match` |
| things-toys | ôn | `things-toys-review` | `find-it` | `drive-path` | `catch-gift` |
| numbers | 1 | `numbers-count` | `video` | `pop-balloons` | `count` |
| numbers | 2 | `numbers-hear` | `tap-to-hear` | `find-it` | `connect-dots` |
| numbers | 3 | `numbers-count-2` | `peekaboo` | `catch-gift` | `train-load` |
| numbers | 4 | `numbers-find` | `tap-to-hear` | `fishing` | `trace-letter` |
| numbers | 5 | `numbers-count-3` | `peekaboo` | `mole-peek` | `stack-tower` |
| numbers | ôn | `numbers-review` | `find-it` | `rhythm-drum` | `memory-match` |
| alphabet | 1 | `alphabet-1` | `video` | `pop-balloons` | `trace-letter` |
| alphabet | 2 | `alphabet-2` | `tap-to-hear` | `find-it` | `phonics-pair` |
| alphabet | 3 | `alphabet-3` | `peekaboo` | `fishing` | `connect-dots` |
| alphabet | 4 | `alphabet-4` | `tap-to-hear` | `mole-peek` | `trace-letter` |
| alphabet | 5 | `alphabet-5` | `peekaboo` | `catch-gift` | `memory-match` |
| alphabet | 6 | `alphabet-6` | `tap-to-hear` | `pop-balloons` | `phonics-pair` |
| alphabet | 7 | `alphabet-7` | `peekaboo` | `find-it` | `stack-tower` |
| alphabet | 8 | `alphabet-8` | `tap-to-hear` | `fishing` | `trace-letter` |
| alphabet | 9 | `alphabet-9` | `peekaboo` | `mole-peek` | `connect-dots` |
| alphabet | ôn | `alphabet-review` | `find-it` | `phonics-pair` | `memory-match` |

`shadow-match` chỉ xuất hiện ở các bài từ vựng có ảnh vật rõ (animals, fruits-food, things-toys), không ở hello.

### Key Entities

- **Topic (Chủ đề)**: id, hình đại diện, giọng giới thiệu (VI), màu chủ đạo, danh sách bài học theo thứ tự.
- **Lesson (Bài học)**: id, thuộc chủ đề, loại (thường/review), đúng 3 game cố định theo thứ tự,
  danh sách mục học, cảnh nền, nhạc nền, kịch bản giọng (mở đầu, gợi ý tuỳ chọn; câu yêu cầu
  của từng game là câu dùng chung theo loại game; không dùng giọng outro cuối bài), phần thưởng.
- **Learning Item (Mục học)**: id, từ/câu tiếng Anh, nghĩa tiếng Việt (cho phụ huynh), hình ảnh,
  audio tiếng Anh, (tuỳ chọn) audio âm thanh thật (tiếng chó sủa…), chữ hiển thị.
- **Game Type (Kiểu trò chơi)**: định nghĩa cách chơi + tham số (số lựa chọn, số vòng…).
- **Voice Line (Câu thoại)**: id, ngôn ngữ (VI/EN), nội dung văn bản, file audio, mục đích (hướng dẫn, khen, gợi ý…).
- **Reward / Sticker**: id, hình, từ tiếng Anh, bài học trao.
- **Progress**: game đã hoàn thành trong mỗi bài, số sao mỗi bài (cao nhất đã đạt, `bestStars`), bài đã
  hoàn thành (**= `bestStars` 3**), chủ đề đã hoàn thành (huy hiệu; mọi bài gồm review đã hoàn thành), số lần hoàn thành mỗi bài, sticker đã có, thời gian chơi theo ngày.
- **Session**: thời điểm bắt đầu, thời gian đã dùng, giới hạn, trạng thái khoá, thời điểm mở khoá.
- **Parent Settings**: giới hạn phiên, thời gian nghỉ, âm lượng/bật tắt nhạc nền.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Bé tự vào và hoàn thành một bài học bất kỳ mà không cần người lớn giúp trong ≥ 9/10 lần thử.
- **SC-002**: Trong 5 phiên chơi đầu tiên, số lần thoát bài/thoát app ngoài ý muốn = 0.
- **SC-003**: Trên Galaxy A22 (thiết bị mục tiêu): hiệu ứng hình ảnh ≤ 100ms và audio bắt đầu ≤ 150ms sau khi
  chạm; phản hồi khi chọn đúng (tiếng chuông "ting" + hình ✓) < 300ms (bé không chạm lặp lại vì "tưởng chưa
  ăn"). Đo trên thiết bị thật.
- **SC-004**: Sau 2 tuần chơi, bé chỉ đúng hình khi nghe ≥ 20 từ tiếng Anh trong các chủ đề đã học.
- **SC-005**: 100% màn hình của bé: 0 chữ chỉ dẫn, 0 ký tự tiếng Việt, mọi chữ hiển thị là chữ nội
  dung của mục đang học và đạt ngưỡng cỡ/tương phản (FR-033; ≤ 4 nhãn/màn, riêng game `count` ≤ 10); đồng thời vùng chạm đủ lớn.
- **SC-006**: 100% mục học có hình + audio tiếng Anh; 100% câu thoại có audio tiếng Việt.
- **SC-007**: App hoạt động đầy đủ ở chế độ máy bay.
- **SC-008**: Phiên chơi tự kết thúc trong vòng 1 phút sau khi hết giới hạn đã đặt, kể cả khi tắt/mở lại app.
- **SC-009**: Bé muốn chơi lại (tự đòi mở app) ít nhất 3 ngày/tuần trong 2 tuần đầu (đánh giá định tính của phụ huynh).
- **SC-010**: Thêm một bài học mới cùng kiểu trò chơi chỉ cần thêm dữ liệu + asset, không sửa logic.
- **SC-011**: 100% bài học có đúng 3 game hợp lệ (khác loại, đúng thứ tự G1/G2/G3, đúng ràng buộc nội
  dung của FR-005; bài review theo tập slot riêng, contracts/content-manifest.md quy tắc 9)
  do bộ kiểm tra nội dung xác nhận.
- **SC-012**: Mỗi chủ đề có đúng 1 bài review; 100% bài review có 4–6 mục cố định lấy từ bài của chủ đề.
- **SC-013** (chỉ số tham khảo, KHÔNG pass/fail): đo thủ công thời lượng thực tế mỗi bài (3 game + màn chuyển)
  khi thử với bé, ghi trung vị và giá trị tối đa để điều chỉnh nội dung; mỗi game nên ≈ ≤ 90 giây (hướng
  dẫn mềm). Không có ngưỡng chặn; `estimatedMinutes` chỉ là thông tin (constitution 1.5.0).
- **SC-014**: Thoát giữa chừng rồi vào lại: 100% trường hợp giữ đúng số sao đã có và chơi lại từ game
  thứ nhất.

## Assumptions

- Thiết bị mục tiêu là **điện thoại Samsung Galaxy A22** (màn hình ~6,4–6,6 inch, tỉ lệ 20:9,
  Android 11 trở lên, chip tầm trung Helio G80 / RAM 4–6GB) của gia đình — thiết bị chính, không phải thiết bị duy nhất (FR-035).
  Ở chế độ ngang, vùng hiển thị khoảng **~800 × 360dp**: rất thấp (chiều cao ~360dp) và có thể có
  tai thỏ/notch; bố cục phải thiết kế cho chiều cao hạn chế này (đây là mặt phẳng logic tham chiếu). Máy tính bảng/màn hình khác cỡ
  dùng cùng bố cục qua sân khấu ảo + khung nội dung (FR-035), không thiết kế riêng từng cỡ.
- Bé cầm điện thoại bằng hai tay, ngón cái chạm hai bên: nút/vùng chạm đặt xa mép dưới và mép
  hai bên (tránh vùng tay cầm và vùng cử chỉ hệ thống), không đặt vật quan trọng sát mép.
- Chỉ một hồ sơ bé (Bánh Bao); không cần nhiều tài khoản.
- App cài trực tiếp (sideload APK), không lên Google Play, nên không cần tuân theo thủ tục chính sách
  "Designed for Families" — nhưng vẫn áp dụng các nguyên tắc an toàn tương đương.
- Phụ huynh đồng ý và tự giám sát việc dùng thiết bị của bé.
- Hình ảnh, giọng nói, video được tạo sẵn bằng công cụ AI/TTS và/hoặc nguồn có giấy phép phù hợp cho
  sử dụng cá nhân; được phụ huynh duyệt trước khi đóng gói.
- Phase 1 không dùng micro; Phase 2 (cuộc gọi video mô phỏng một chiều, spec 002) cũng không dùng micro.
- Mọi bài học đều mở tự do; app gợi ý thứ tự nhưng không khoá.

### Clarifications (2026-11-16)

Các mặc định đã chọn khi đổi cấu trúc bài thành 3 game (đồng bộ constitution v1.5.0):

- 1 sao cho mỗi game hoàn thành (tối đa 3 sao/bài); bé luôn thắng nên sao tính theo hoàn thành.
- Bài review luôn mở, không khoá theo tiến độ.
- Thứ tự 3 game của mỗi bài cố định theo dữ liệu bài; không ngẫu nhiên giữa các lần vào.
- Các loại game dạng chạm đơn giản (`memory-match`, `shadow-match`, `feed-mascot`) làm trước;
  `trace-letter` và `jigsaw` làm sau và MUST có cơ chế dự phòng (trace-letter: chạm lần lượt từng
  chấm sau 2 lần sai; jigsaw: viền sáng chỗ đúng và nới vùng hút, không tự ghép) để bé không bị kẹt.
- Thời lượng bài không bị chặn cứng, nhưng vẫn nên giới hạn số lượt mỗi game để mỗi game ≈ ≤ 90 giây
  (hướng dẫn mềm; mỗi lượt vẫn MUST ≤ 1 phút).
- Màn hình của bé chỉ hiện chữ nội dung tiếng Anh; không có chữ chỉ dẫn, không có tiếng Việt.
- Quyết định đã chốt (2026-11-16, research.md R18 D1–D12): bài hello-morning không dùng
  `shadow-match` cho cụm từ (từ spec 003, G2 của bài này là `mole-peek`); `feed-mascot` có `mode: 'give'` và nhận cụm từ; chữ/số đơn luôn ≥ 160sp (bố
  cục màn thấp chỉ hiện 1–2 chữ lớn); `find-it` với chữ cái/số hiện chữ trên các thẻ lựa chọn;
  `shadow-match` chạm sai KHÔNG đọc từ của bóng bị chạm (D11, ngoại lệ FR-004; sau 2 lần sai làm nổi bóng đúng + đọc từ đích); bài review có tập slot riêng; bài cũ migrate = 1 sao, chưa hoàn
  thành; 6 sticker cúp; ô review xếp chung liền sau các bài thường (không trang riêng — quyết định người dùng 2026-11-20).

### Clarifications (2026-11-19)

- Người dùng quyết định **bỏ quy định "màn video không chữ"**: video bài hát được phép có chữ nội dung tiếng Anh
  (từ/glyph); chữ hướng dẫn và tiếng Việt vẫn cấm (FR-003/FR-033).
- **Mỗi chủ đề 1 clip** (animals, numbers, alphabet), đặt làm **G1 của bài đầu chủ đề** (vd `animals-farm`), KHÔNG
  đặt ở bài ôn (bài ôn không có G1 làm quen). Clip ≤ 60s, có mục ghi công trong `assets/video/CREDITS.md`, chỉ
  dùng khi file asset có thật (T071).

### Clarifications (2026-11-26, đồng bộ constitution 1.10.0)

- **Bỏ lời khen giọng nói cuối bài**: xoá các câu khen cuối bài (`vi/celebrate*`, `vi/trophy-celebrate`, `vi/review-outro`, `lesson.script.outro`); chuyển thẳng sang `Celebration`, dừng giọng đang chạy (`stopVoice()`) và phát hiệu ứng âm thanh chúc mừng (`sfx/celebrate` hoặc `sfx/trophy-fanfare` khi hoàn thành chủ đề). Vẫn giữ nguyên giọng tiếng Việt cho chào hỏi, chỉ dẫn, nhắc nhẹ khi sai, gợi ý, báo hết giờ, nghỉ ngơi và lời mời cuộc gọi đến.
- **Tối ưu ảnh RGBA**: khử halo viền alpha (color-bleed RGB vào vùng trong suốt), căn khung cân đối (~4–5% lề vuông, cạnh dài ≥ 1024px), nén WebP loại bỏ nhiễu RGB trong vùng trong suốt (`exact=False`); kiểm tra QA bao phủ `assets/images/`.

### Clarifications (2026-11-26, nâng cấp toàn diện — constitution 2.0.0; thay thế mọi mô tả cũ trái ngược)

- **FR-035 (bỏ linh vật)**: vùng của bé MUST NOT có linh vật/nhân vật dẫn dắt. "Bánh Bao" là tên bé và tên app. Màn mở đầu dùng biểu
  tượng app; sảnh, màn chơi, màn nghỉ dùng tranh nền đứng yên (`assets/backgrounds/`: `meadow`, `play`, `night`).
- **FR-036 (không chen lời)**: bỏ lời giới thiệu bài/màn chơi (`script.intro` thành tuỳ chọn, không được phát), tutorial, lời chuyển
  cảnh, lời giới thiệu bài ôn và lời gọi bé khi chờ. Clip tương ứng bị xoá khỏi gói.
- **FR-037 (nhắc ít, không làm hộ)**: mỗi màn chơi tối đa MỘT lời nhắc bằng giọng khi để yên; mũi tên/vòng sáng im lặng; app MUST NOT
  tự chọn/kéo/ghép/hoàn thành. `jigsaw` chống kẹt bằng viền sáng chỗ đúng + nới vùng hút sau 2 lần thả sai.
- **FR-038 (chúc mừng không lời)**: xong một màn chơi → `sfx/round-win`; xong bài → `sfx/celebrate`; xong chủ đề → `sfx/trophy-fanfare`.
- **FR-039 (giao diện)**: biểu tượng app (3 khối đồ chơi 3D A-1-B có vòng sáng xanh hở bao ngang, nền trong suốt; riêng icon launcher Android buộc có nền nên dùng trắng, splash native nền kem `#FFF4D6` — người dùng chọn 2026-11-27, thay bản sao + sách), nền tranh cho các màn của bé, màn chuyển có sao bay và tia lấp lánh, video bài
  hát trong khung 16:9 bo tròn, `feed-mascot` thành trò "bỏ vào giỏ", game chỉ nhận các mục của đúng bước chơi (`itemIds` của bước).
- **FR-040 (QA nhanh)**: `npm run qa` (constitution 2.0.0, mục Quy trình): giả lập mọi game của mọi bài + lượt chạm/kéo thật trên 3
  emulator, mục tiêu ~5 phút, không có kết quả "bỏ qua".
