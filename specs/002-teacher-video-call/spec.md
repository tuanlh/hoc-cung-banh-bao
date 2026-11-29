# Feature Specification: Học cùng Bánh Bao — Phase 2 (Cuộc gọi video giả lập với cô giáo)

> **Cập nhật 2026-11-26 (constitution 2.0.0)**: bỏ linh vật khỏi toàn app. Mọi chỗ trong tài liệu này nhắc linh vật Bánh Bao trên màn
> cuộc gọi (cuộc gọi đến, kết thúc) được thay bằng ảnh cô giáo có vòng sáng nhịp nhàng và nền tranh `play`.

**Feature Branch**: `002-teacher-video-call`

**Created**: 2026-11-20

**Status**: Draft — đã chốt QĐ-1, QĐ-5, QĐ-7 (2026-11-20; QĐ-7 sửa: dùng Modal credit free $30); còn chờ người dùng chốt QĐ-2, QĐ-3, QĐ-6, QĐ-8 (R11). **Cập nhật 2026-11-20 (người dùng): QĐ-4 ĐÃ CHỐT** (giọng cô = Azure `en-US-AvaMultilingualNeural`, rate -10%, thay Kokoro) và **độ phân giải sản xuất ĐÃ CHỐT 528×960 (9:16)**; xoay màn hình chỉ xoay giao diện trong app (không cảm biến). **Cập nhật 2026-11-20 (người dùng): QĐ-9 ĐÃ CHỐT** — khi bé nhận cuộc gọi, app XOAY DỌC toàn màn hình, giao diện giống video call thật nhất có thể, KHÔNG còn cue chọn đáp án/chạm trong video; bố cục "khung dọc trong màn ngang" BỊ BỎ (từ 2026-11-26: cửa sổ không dọc hẹp thì vẽ theo hình dạng cửa sổ, FR-022). Gate A (sản xuất) đã ĐẠT cho phương án Modal (video mẫu hello 55,6 s được người dùng duyệt 2026-11-20)

**Input**: Phụ huynh muốn thêm vào CUỐI MỖI CHỦ ĐỀ (6 chủ đề: hello, animals, fruits-food, things-toys, numbers,
alphabet) một màn "video call" giả lập: video LÀM SẴN, một cô giáo tiếng Anh đeo micro trò chuyện với bé (chào hỏi, hỏi
thăm chuyện thường ngày, nói tự nhiên về chủ đề đang học, chào tạm biệt). Giao tiếp MỘT CHIỀU. Mở CAMERA TRƯỚC chồng
lên lớp video để giống cuộc gọi thật. Người trong video là NGƯỜI THẬT (photoreal), chuyển động tự nhiên, không robot/hoạt
hoạ; video được sinh bằng model avatar chạy trên **Cloud Modal (GPU H100, dùng credit free $30 — QĐ-7)** qua script công cụ trong repo (máy local RTX 5060 Ti bị lỗi GPU treo nên không dùng làm đường chính), độ dài không giới hạn miễn đủ nội dung. **Video là DỌC 9:16** (người dùng chốt 2026-11-20; 528×960 ở bản sản xuất — video mẫu hello cũ 480×832 —, ảnh tham chiếu 1080×1920) như cuộc gọi trên điện thoại. **Khi bé nhận cuộc gọi, app XOAY DỌC (portrait) toàn màn hình** (app vốn khoá ngang; xoay lại ngang khi kết thúc) và giao diện bám sát một cuộc video call thật (video cô phủ toàn màn, khung hình bé thu nhỏ ở góc, thanh trên có tên + đồng hồ, nút kết thúc đỏ) — QĐ-9 ĐÃ CHỐT. KHÔNG có chọn đáp án hay chạm gì trong cuộc gọi ngoài nút kết thúc. Camera trước
mặc định BẬT (chỉ xem trước, không ghi — QĐ-5) sau khi phụ huynh cấp quyền lần đầu. Nghiên cứu khả
thi: [research.md](research.md) (R1–R12). Đây là Phase 2 của constitution IX; điểm mở rộng đã có từ Phase 1 (FR-029
của spec 001, `LessonEndExtension`).

> **Ghi chú trạng thái**: spec được viết trước khi Phase 1 (spec 001) đóng. Constitution IX cấm code Phase 2 trong `src/`
> khi Phase 1 chưa xong; spike công cụ sản xuất ngoài `src/` đã được người dùng cho phép (QĐ-1, ngầm qua yêu cầu xuất video mẫu). Xem mục
> "Xung đột với constitution & cách giải quyết".

## User Scenarios & Testing *(mandatory)*

Người dùng chính: **Bé** (4 tuổi, chưa biết đọc). Người dùng phụ: **Phụ huynh** (bật camera, đồng ý, giám sát), **Người
sản xuất nội dung** (chủ dự án chạy pipeline sinh video — US5).

### User Story 1 - Bé xem cuộc gọi của cô giáo sau khi hoàn thành chủ đề (Priority: P1)

Bé vừa xong bài review cuối chủ đề (ví dụ "animals-review") và xem màn ăn mừng. Sau đó màn hình đổi sang "cuộc gọi
đến": linh vật Bánh Bao cầm điện thoại đổ chuông, ảnh cô giáo hiện trong khung tròn, một nút xanh lớn có biểu tượng điện
thoại. Giọng cô Việt (giọng duy nhất của app) nói một câu ngắn ("Bánh Bao ơi, cô giáo gọi con nè!"). Màn chuông ở lại NGANG. Bé chạm nút xanh →
màn hình mờ sang đen ngắn, app xoay DỌC (immersive, giữ sáng màn hình) rồi video cô giáo (MP4 dọc 9:16 dựng sẵn, 2,5–4 phút) phát PHỦ TOÀN MÀN HÌNH như một cuộc video call thật: cô chào ngay ("Hi there!"), hỏi thăm, nói về chủ đề, hỏi vài câu (có dừng
chờ ~6 s để bé nói/làm động tác), ôn nhanh, vẫy tay tạm biệt. Hết video là màn "cuộc gọi đã kết thúc" 2 s, app xoay lại NGANG và bé quay về bản đồ chủ đề, không có sao hay điểm: cuộc gọi là bài thưởng,
không phải game thứ 4 của bài.

**Why this priority**: Đây là giá trị cốt lõi của tính năng (video một chiều có thiết kế tốt vẫn hiệu quả ở 4 tuổi —
research R5, Gaudreau 2020). Chỉ riêng story này (không camera) đã là một sản phẩm dùng được.

**Independent Test**: Với video thật hoặc clip stub, mở app trên Galaxy A22, tua tiến độ (hoặc dùng launch arg QA) để
hoàn thành bài review của một chủ đề; xác nhận màn cuộc gọi đến (ngang) hiện ra, bé chạm nút xanh, màn hình xoay dọc, video phát toàn màn tới hết, màn "cuộc gọi đã kết thúc" 2 s, xoay lại ngang rồi
quay về bản đồ chủ đề; không cần quyền nào; ngoài thanh trên trang trí (tên + đồng hồ cuộc gọi) không có chữ nào trên màn hình của bé.

**Acceptance Scenarios**:

1. **Given** bé vừa hoàn thành bài `<topic>-review` và chủ đề có cuộc gọi hợp lệ, **When** màn ăn mừng kết thúc,
   **Then** màn "cuộc gọi đến" hiện ra (chuông, linh vật cầm điện thoại, ảnh cô, một nút xanh ≥ 120dp), không có chữ
   nào, và giọng cô Việt nói một câu giới thiệu (nếu QĐ-8 = có).
2. **Given** màn cuộc gọi đến, **When** bé chạm nút xanh, **Then** màn hình mờ sang đen, app xoay DỌC (≤ 1,5 s trên A22; ẩn thanh trạng thái/điều hướng, giữ màn hình sáng), rồi video dọc 9:16 phát PHỦ TOÀN MÀN HÌNH (`cover`, căn giữa, không méo; màn tỉ lệ khác 9:16 như A22 dọc ~339×753 dp thì cắt đều hai biên ~10%), cô chào ngay; trên màn có thanh trên mờ (tên người gọi + đồng hồ tăng dần, chỉ trang trí), khung hình bé thu nhỏ ở góc phải-trên (nếu camera bật) và nút KẾT THÚC đỏ ở dưới; không thanh tua, không
   nút dừng; nhạc nền tắt hẳn trong lúc gọi.
   2b. **Given** cửa sổ không dọc (xoay màn hình thất bại, quá 1,5 s chưa xoay xong, hoặc máy màn lớn bỏ qua khoá hướng), **When** bé đã nhận cuộc gọi, **Then** video vẫn phát ngay: khung 9:16 `contain` giữa màn trên nền mờ từ poster, vẫn đủ thanh trên, PiP, thẻ Show-and-Tell và một nút kết thúc; không treo, không báo gì cho bé. **Cập nhật 2026-11-26 (nhiều cỡ màn)**: bố cục đi theo hình dạng cửa sổ đang có và đổi theo khi xoay, KHÔNG dựng lại trình phát.
3. **Given** màn cuộc gọi đến, **When** 10 giây trôi qua mà bé không chạm, **Then** app bỏ qua cuộc gọi nhẹ nhàng (linh vật
   vẫy tay, về bản đồ chủ đề), không phạt, không đánh dấu "đã xem"; ô "gọi cô" (US3) vẫn còn.
4. **Given** video đang phát, **When** video chạy hết (sau đoạn cô vẫy tay tạm biệt, qua mốc `goodbyeAtMs`), **Then** màn "Cuộc gọi đã kết thúc" (biểu tượng gác máy đỏ trên nền mờ, tuỳ chọn một tiếng "tút" ngắn) hiện 2 s như cuộc gọi thật, rồi mờ sang đen, app xoay lại NGANG và về
   bản đồ chủ đề; cuộc gọi được ghi nhận "đã xem trọn" trong dữ liệu cục bộ.
5. **Given** video đang phát, **When** bé (hoặc phụ huynh) chạm nút KẾT THÚC đỏ (vùng chạm duy nhất của màn gọi, chạm đơn), **Then** cuộc gọi dừng ngay, màn "Cuộc gọi đã kết thúc" ~1 s, xoay lại ngang, về
   bản đồ chủ đề, không phạt; lần xem sau bắt đầu lại từ đầu. Màn gọi KHÔNG hiện các nút phụ (nhà/Back/phụ huynh); nút kết thúc là lối thoát.
6. **Given** bé bấm Back phần cứng khi đang gọi, **When** bấm, **Then** không có gì xảy ra (FR-018 spec 001).
7. **Given** mọi cách cuộc gọi kết thúc (hết video, bấm kết thúc, hết giờ chơi, nền quá 30 s rồi quay lại, lỗi video), **When** rời màn gọi, **Then** màn hình luôn được khoá lại NGANG và thanh hệ thống ẩn như trước; không bao giờ kẹt ở dọc.

---

### User Story 2 - Cô mời bé nói/làm động tác & thẻ minh hoạ Show-and-Tell đồng bộ lời cô (Priority: P1)

**[CẬP NHẬT 2026-11-26 theo constitution 1.10.0: giữ bỏ `tapChoices`/chấm đúng sai, bổ sung `propCues[]` Show-and-Tell.]** Trong video, mỗi lần cô đặt câu hỏi ("Where is the dog?", "Can you say hello?") hoặc mời làm động tác ("Wave to me!") cô dừng ~4–6 s, gật đầu, mỉm cười, nghiêng tai lắng nghe rồi phản hồi chung chung tích cực ("Great job!"). Song song đó, khi cô dạy từ/cụm từ/chữ cái/số, làm động tác hoặc ôn tập nhanh (review parade) ở cả 6 chủ đề (`hello`, `animals`, `fruits-food`, `things-toys`, `numbers`, `alphabet`), sân khấu đạo cụ `CallPropStage` hiển thị thẻ minh hoạ Show-and-Tell đồng bộ theo timestamp lời nói (`propCues[]`, và `stubPropCues[]` cho chế độ stub): thẻ trồi mượt ở vùng an toàn dưới-trái với ảnh từ vựng chuẩn trong gói, nhãn tiếng Anh tuỳ chọn qua `ContentLabel`/thẻ gọn, màu chủ đề và viền hào quang vàng khi cô lắng nghe (`listen`). Chạm vào thẻ chỉ nảy nhẹ + lấp lánh thuần thị giác — KHÔNG chấm đúng/sai, KHÔNG phát âm thanh cạnh tranh với giọng cô, KHÔNG có "ting"/sao và KHÔNG phạt.

**Why this priority**: Khoảng dừng + cử chỉ lắng nghe kết hợp thẻ minh hoạ Show-and-Tell giúp bé 4 tuổi nhìn thấy trực quan đúng vật cô đang nói tới trong video một chiều mà vẫn giữ nguyên cơ chế pseudo-contingent (Gaudreau 2020) và không biến cuộc gọi thành bài kiểm tra.

**Independent Test**: Xem video/stub cả 6 chủ đề: mỗi từ/cụm/hành động được dạy hiện thẻ Show-and-Tell đúng lúc cô nói (không che mặt cô, PiP, thanh trên hay nút KẾT THÚC); chạm thẻ chỉ nảy/lấp lánh nhẹ mà không ngắt/chồng âm thanh của cô; chạm vào vùng video/PiP/thanh trên vẫn bỏ qua; không có đúng/sai hay sao.

**Acceptance Scenarios**:

1. **Given** kịch bản cuộc gọi, **When** cô đặt câu hỏi hoặc mời làm động tác, **Then** có khoảng dừng ≥ 4 s (mục tiêu 5–6 s) kèm cử chỉ lắng nghe trong chính video (kèm viền vàng nhẹ trên thẻ Show-and-Tell nếu là lượt `listen`); sau đó cô phản hồi chung chung tích cực (không phụ thuộc bé nói gì) và không có lời "sai".
2. **Given** video đang phát và có thẻ Show-and-Tell đang hiển thị (`propCues[]` / `stubPropCues[]`), **When** bé chạm vào thẻ Show-and-Tell, **Then** thẻ phản hồi bằng hiệu ứng nảy/lấp lánh thuần thị giác (không "ting", không sao, không chấm đúng/sai, không tạm dừng, không phát âm thanh cạnh tranh giọng cô); chạm vào video, thanh trên hoặc khung hình bé (PiP) bị bỏ qua hoàn toàn; nút KẾT THÚC đỏ vẫn là lối thoát duy nhất.
3. **Given** bé không nói/không làm động tác/không chạm thẻ, **When** khoảng dừng kết thúc, **Then** video và thẻ tiếp tục bình thường theo timeline, không lời nhắc, không đánh dấu sai.
4. **Given** video đang phát, **When** cô nói/đọc từ, **Then** KHÔNG có giọng đọc từ hay âm thanh nào của app chồng lên giọng cô (một kênh giọng tại một thời điểm — constitution III).

---

### User Story 3 - Xem lại cuộc gọi từ bản đồ chủ đề (Priority: P2)

Bé (hoặc phụ huynh) có thể xem lại cuộc gọi bất cứ lúc nào: ở bản đồ chủ đề, sau ô review có thêm một ô "gọi cô" (hình điện
thoại + ảnh cô, không chữ) luôn nằm ở cuối danh sách khi chủ đề có cuộc gọi hợp lệ. Ô mở sẵn: bé chọn được ngay, không cần
học xong bài nào hay bài review. Chỉ khi không đủ giờ chơi, ô mới hiện mờ kèm biểu tượng khoá nhỏ, chạm chỉ rung nhẹ và
không gọi. Chạm ô đang mở → cùng luồng "cuộc gọi đến" → video. Xem lại nhiều lần giúp tăng tương tác (Blue's Clues).
*(Cập nhật 2026-11-29 theo yêu cầu người dùng.)*

**Why this priority**: Tăng giá trị lặp lại với chi phí thấp (dùng lại US1/US2); không thiết yếu cho lần xem đầu.

**Independent Test**: Với tiến độ trống, vào bản đồ chủ đề, chạm ô "gọi cô", xem trọn cuộc gọi, rồi lặp lại lần nữa;
khi không đủ giờ chơi, xác nhận ô "gọi cô" hiện mờ + khoá ở cuối danh sách và chạm chỉ rung nhẹ.

**Acceptance Scenarios**:

1. **Given** còn đủ giờ chơi (`FR-014`, gồm phiên `idle`), kể cả khi bé chưa học bài nào, **When** vào bản đồ chủ đề, **Then** ô "gọi cô" hiện ở cuối
   danh sách phân trang, liền sau ô review, cùng cỡ ô thường, chỉ hình (không chữ), sáng rõ (không khoá).
2. **Given** không đủ giờ chơi theo `FR-014`, **When** vào bản đồ chủ đề, **Then** ô "gọi cô" vẫn hiện ở cuối
   danh sách phân trang, ở trạng thái mờ kèm biểu tượng khoá nhỏ (không chữ); chạm vào chỉ rung nhẹ (không phát cuộc gọi, không phạt). *(Cập nhật 2026-11-29.)*
3. **Given** ô "gọi cô" đang mở khoá và bé chạm vào, **When** chạm, **Then** vào luồng cuộc gọi đến như US1 (kể cả bỏ qua sau 10 s, thoát bằng nút kết thúc đỏ).
4. **Given** một cuộc gọi đã được mời nhưng bé bỏ qua (hết 10 s hoặc phiên chơi sắp hết giờ), **When** về bản đồ chủ đề,
   **Then** ô "gọi cô" vẫn có để xem sau.
5. **Given** chủ đề không có cuộc gọi (ví dụ video chưa sản xuất hoặc thiếu file), **When** vào bản đồ, **Then** không hiện ô
   "gọi cô" và không có lỗi.

---

### User Story 4 - Camera trước PiP, mặc định BẬT sau khi phụ huynh cấp quyền lần đầu (Priority: P2)

Camera trước **mặc định BẬT** (QĐ-5, chốt 2026-11-20): bé thấy hình mình trong khung nhỏ để giống video call thật. Đây CHỈ là xem
trước trên màn hình, KHÔNG ghi hình/ghi âm/lưu/gửi. Vì Android bắt buộc quyền CAMERA, lần đầu có cuộc gọi cần phụ huynh đồng ý và
cấp quyền qua Parent Gate (màn đồng ý tiếng Việt cho người lớn trong khu phụ huynh: "Camera chỉ hiện hình bé trên màn hình, không ghi,
không lưu, không gửi" + nhãn "video do AI tạo", rồi mới xin quyền CAMERA của Android). Khi CHƯA đồng ý/cấp quyền: video vẫn phát
không camera, KHÔNG hộp thoại nào hiện cho bé (không làm phiền bé). Sau khi đã cấp quyền, các cuộc gọi sau TỰ bật camera: hiện khung
hình nhỏ như FaceTime/Zalo (thu nhỏ ~96×128 dp ≈ 28% chiều rộng màn dọc, góc phải-trên ngay dưới thanh trên, bo góc, viền trắng mảnh, soi gương; QĐ-9 đã chốt) đặt lên vùng nền của video, không che mặt cô. Phụ huynh có công tắc TẮT camera trong khu phụ huynh bất cứ
lúc nào. Từ chối quyền, máy không có camera, camera lỗi, máy nóng → chỉ phát video, không báo gì cho bé.

**Why this priority**: Là yêu cầu "cho giống video call thật" của phụ huynh, nhưng rủi ro cao nhất (quyền, nhiệt, pháp lý,
hiệu ứng self-view chưa có bằng chứng sư phạm ở 4 tuổi — nguy cơ xao nhãng) nên P2 và có cổng dừng riêng (Spike B): bỏ US4 vẫn giữ
US1/US2/US3. Vì mặc định bật mà không có bằng chứng, phải đo phản ứng của bé (SC-008): nếu thấy xao nhãng → đổi lại mặc định TẮT.

**Independent Test**: Trong khu phụ huynh (sau Parent Gate) hoàn tất màn đồng ý và cấp quyền; vào một cuộc gọi: thấy khung PiP soi
gương mà không cần bật gì thêm; gọi lần nữa: PiP tự bật; tắt công tắc → không còn PiP; thu hồi quyền trong Cài đặt Android → vẫn
xem được video, không PiP, không lỗi. Trên máy chưa cấp quyền: cuộc gọi phát bình thường không PiP, không hộp thoại.

**Acceptance Scenarios**:

1. **Given** cài đặt mặc định (công tắc camera BẬT) nhưng phụ huynh CHƯA đồng ý/cấp quyền, **When** bé xem cuộc gọi, **Then** KHÔNG có camera
   nào mở, KHÔNG có hộp thoại xin quyền hay thông báo nào cho bé; video phát bình thường.
2. **Given** phụ huynh trong khu phụ huynh (sau Parent Gate) chưa đồng ý camera (lần đầu có cuộc gọi), **When** mở mục camera và bấm
   cho phép, **Then** màn đồng ý hiện trước; chỉ khi phụ huynh xác nhận đồng ý mới xin quyền CAMERA hệ thống; xong thì công tắc ở trạng
   thái BẬT. Bước này KHÔNG bao giờ xuất hiện trong lúc bé xem/chạm.
3. **Given** đã đồng ý, đã có quyền và công tắc BẬT (mặc định), **When** cuộc gọi phát (kể cả các cuộc gọi sau lần đầu, không cần phụ
   huynh làm gì thêm), **Then** PiP tự hiện ở góc phải-trên của màn dọc, dưới thanh trên (~96×128 dp, cách mép phải 12 dp, bo 12–16 dp, soi gương, viền trắng mảnh, không kéo thả được; QĐ-9), không
   che mặt cô, không nhận chạm và không ảnh hưởng nút kết thúc.
4. **Given** phụ huynh tắt công tắc camera trong khu phụ huynh, **When** cuộc gọi phát, **Then** không PiP, không mở camera; bật lại không
   cần đồng ý lại (trừ khi đổi phiên bản nội dung đồng ý).
5. **Given** quyền bị từ chối/thu hồi, máy không có camera trước, camera bị app khác dùng hoặc lỗi mở camera, **When** cuộc
   gọi phát, **Then** chỉ phát video, không thông báo gì cho bé; khu phụ huynh hiển thị trạng thái (cho người lớn).
6. **Given** cuộc gọi đang có PiP, **When** app vào nền, màn hình tắt, bé thoát cuộc gọi, video hết, hoặc máy nóng (thermal
   ≥ severe), **Then** camera tắt ngay (CameraView unmount), video tiếp tục/dừng theo ngữ cảnh.
7. **Given** camera đã dùng nhiều lần, **When** kiểm tra bộ nhớ app/cache/thư viện ảnh, **Then** không có ảnh/video/âm thanh nào
   do camera tạo ra.

---

### User Story 5 - Quy trình sản xuất video bằng model avatar chạy trên Cloud Modal (Priority: P3)

Chủ dự án chạy một pipeline trong `tools/teacher-video/` (tách khỏi app, không bundle): kịch bản JSON → giọng nữ
người lớn dựng sẵn (**Azure `en-US-AvaMultilingualNeural`, rate -10% — QĐ-4 đã chốt**; video mẫu hello v3 dùng Kokoro chỉ để duyệt hình ảnh, bản sản xuất dùng Azure; chữ A dùng `<phoneme alphabet="ipa" ph="eɪ">`) → cắt đoạn ≤ 40 s → model avatar điều khiển bằng audio (**InfiniteTalk trên Wan2.1 I2V 14B fp8, chạy trên Modal H100**, một ảnh tham chiếu dọc 1080×1920
+ audio ra video dọc 528×960 nửa thân trên) → ghép/hậu kỳ ffmpeg → QC tự động (khớp môi, danh tính, màu, khung đen, khuôn mặt chiếm ≥ X% chiều cao khung) → duyệt tay → sinh
`content/teacher-call/manifest.json` + file MP4. Bước sinh video chạy trên **Cloud Modal** bằng credit free $30 (QĐ-7 sửa: dùng credit free; vượt credit thì HỎI LẠI người dùng, KHÔNG tự thuê GPU trả phí); máy local RTX 5060 Ti bị lỗi GPU treo ("GPU is lost") nên không khuyến nghị làm đường chính. Cổng quyết định A đã **ĐẠT** cho phương án Modal (số đo thật: 5,15 giây GPU/giây video, ~$0,00565/giây video — xem plan.md "Kết quả spike Gate A"); nếu về sau Modal không đạt chất lượng/chi phí thì phương án lai (quay người thật + dubbing) hoặc quay thật hoàn toàn, và phải HỎI LẠI
người dùng trước khi chi tiền/thuê người. Video mẫu ~60 s (hello, 55,6 s) đã được xuất và người dùng DUYỆT chất lượng (2026-11-20) → được phép bắt đầu sản xuất 6 video khi Phase 2 xong.

**Why this priority**: Là điều kiện để có nội dung cho US1–US4, nhưng là công cụ build-time, không phải tính năng của bé;
P3 theo thứ tự giá trị người dùng cuối, vẫn nằm trên đường găng của lộ trình (R10 P1→P2→P5).

**Independent Test**: Chạy spike trên Modal với kịch bản ~60 s chủ đề hello: ra MỘT video mẫu (MP4 dọc; mẫu cũ 480×832, sản xuất 528×960) + số đo chi phí/thời gian (+ `qc_report.json` khi QC tự động có); người dùng xem
trước, chấm điểm tự nhiên và duyệt/không duyệt; đối chiếu cổng quyết định R3. **Đã làm xong 2026-11-20 (người dùng duyệt chất lượng)**; chưa duyệt thì chưa sản xuất 6 video.

**Acceptance Scenarios**:

1. **Given** một kịch bản `<topic>.json` hợp lệ + ảnh tham chiếu, **When** chạy `01_tts` → `06_manifest`, **Then** ra
   `assets/video/teacher-call/<topic>.mp4` + mục `<topic>` trong `content/teacher-call/manifest.json` (có `durationMs`,
   `goodbyeAtMs`, kích thước/hướng dọc, `aiGenerated: true`; không có cue chạm).
2. **Given** một đoạn trượt QC (ví dụ LSE-D > 8,5 hoặc danh tính cosine < 0,6), **When** chạy lại `03_generate` cho đoạn đó
   với seed khác, **Then** đoạn mới thay thế và `qc_report.json` được cập nhật; các đoạn đã đạt không bị sinh lại.
3. **Given** một đoạn chưa được duyệt tay (`approved` ≠ true), **When** chạy `06_manifest`, **Then** đoạn bị loại và lệnh báo lỗi
   rõ ràng (không đóng gói đoạn chưa duyệt).
4. **Given** kết quả spike, **When** áp cổng quyết định, **Then** quyết định (Modal / lai / quay thật) được ghi bằng
   văn bản kèm số liệu (giây GPU/giây video, $/giây video, QC, điểm tự nhiên); phương án lai, quay thật hoặc GPU trả phí vượt credit chỉ được bắt đầu sau khi người dùng đồng ý
   khoản chi/thuê người (QĐ-7).
5. **Given** chạy ở chế độ stub, **When** chạy `tools/teacher-video/make_stub.py`, **Then** mỗi chủ đề có clip dọc ~10 s
   (không dùng model; có `stubGoodbyeAtMs`, đủ để QA xoay màn hình, nút kết thúc, màn kết thúc).
6. **Given** kịch bản mẫu ~60 s chủ đề hello, **When** chạy pipeline trên Modal (credit free), **Then** xuất MỘT video mẫu để người
   dùng xem trước và duyệt (kèm số đo giây GPU/giây video, $); chỉ khi người dùng duyệt mới bắt đầu sản xuất 6 video. **Trạng thái: ĐÃ XONG, người dùng duyệt chất lượng 2026-11-20** (hello 55,6 s: 5,15 s GPU/s video, ~$0,45, hai phần song song ~3,8 phút).

---

### Edge Cases

- **Cuộc gọi đầu tiên, phụ huynh chưa đồng ý/cấp quyền camera** (camera mặc định BẬT nhưng chưa có hiệu lực): video phát bình thường không
  camera; KHÔNG hộp thoại/nhắc nhở nào hiện cho bé; khu phụ huynh hiển thị "chờ xác nhận camera" cho người lớn (chỉ ở đây mới xin được quyền).
- **Từ chối quyền camera** (hộp thoại hệ thống hoặc "Từ chối và không hỏi lại"): chỉ phát video; công tắc camera trong
  khu phụ huynh hiện trạng thái "chưa được cấp quyền" kèm chỉ dẫn mở Cài đặt (cho người lớn); không bao giờ hỏi lại khi bé xem.
- **Quyền đã cấp rồi bị thu hồi trong Cài đặt Android**: các cuộc gọi sau chỉ phát video (camera mặc định bật nhưng không có quyền → không PiP, không hỏi lại bé).
- **Máy không có camera trước** (hoặc tắt trong cấu hình): `uses-feature` required=false giữ app cài được; công tắc camera bị
  vô hiệu với giải thích cho phụ huynh; cuộc gọi luôn phát video.
- **Camera bị app khác dùng / mở lỗi**: bắt lỗi, không PiP, không crash, ghi log cục bộ; video vẫn phát; không thử mở lại lặp.
- **Gọi đến ngay lúc hết giờ chơi**: nếu phiên đang `ending/locked` hoặc thời gian còn lại < độ dài video + 60 s, KHÔNG mời gọi
  (bé được đưa về bản đồ chủ đề/Rest theo luồng cũ); ô "gọi cô" vẫn còn cho phiên sau.
- **Hết giờ giữa cuộc gọi**: tua tới mốc `goodbyeAtMs` (≤ 15 s), phát tạm biệt, màn "Cuộc gọi đã kết thúc", xoay ngang rồi vào màn Rest (không cắt ngang đột ngột).
- **Tỉ lệ màn khác 9:16** (QĐ-9; CH-1 đóng: không cần video ngang cho tablet; **cập nhật 2026-11-26**): cửa sổ dọc có rộng/cao ≤ 0,75 → video `cover` căn giữa vào mặt, không méo (A22 dọc ~9:20 bị cắt đều hai biên ~10% mỗi bên; tablet 10" dọc chỉ phóng to); cửa sổ "mập" hơn 0,75 hoặc ngang → `contain` 9:16 giữa nền mờ (`cover` sẽ cắt quá 1/4 bề ngang video). Mặt/tay cô MUST nằm trong ~80% chiều rộng giữa của khung (QC TR-004). Trong lúc gọi, sân khấu ảo tắt phóng (video/camera vẽ đúng điểm ảnh thật, chất lượng như trước).
- **Xoay màn hình có chủ đích** (app vốn khoá ngang): vào màn gọi → khoá DỌC (`PORTRAIT_UP`), mọi đường rời màn gọi → khoá lại NGANG (FR-022). Xoay máy vật lý khi đang khoá: không có hiệu lực (UI không xoay theo); lưu ý bé đang cầm ngang thì UI dọc sẽ hiện nghiêng cho tới khi bé xoay máy thật — màn chuông có hình điện thoại xoay (animation, không chữ) để gợi ý xoay máy. **ĐÃ CHỐT 2026-11-20**: chỉ xoay giao diện trong app bằng `expo-screen-orientation` `lockAsync(PORTRAIT_UP)` / trả `LANDSCAPE`; KHÔNG dùng gia tốc kế/`expo-sensors`; KHÔNG yêu cầu cầm máy dọc; coi là rủi ro chấp nhận được (theo dõi T293, SC-009).
- **A22 xoay chậm / xoay thất bại**: chuyển cảnh mờ-đen che khoảng xoay; nếu sau 1,5 s hướng chưa đổi (hoặc `lockAsync` lỗi) → phát video ở bố cục cửa sổ ngang (US1 AC 2b), không treo, không báo bé, log cục bộ; nếu xoay NGANG trở lại thất bại → thử lại 1 lần, rồi để `App` khoá lại ngang khi quay về màn thường.
- **Vào nền / màn hình tắt / có cuộc gọi điện thoại thật / thông báo kéo xuống**: ra nền hoặc cuộc gọi thật chen vào → video tạm dừng + camera
  tắt + không tính giờ (đồng hồ cuộc gọi dừng theo); về lại ≤ 30 s → tiếp tục từ vị trí cũ (vẫn dọc); > 30 s → kết thúc `aborted`, xoay NGANG, về bản đồ chủ đề (không màn kết thúc). Không có bàn phím trong luồng của bé. Khi app bị hệ thống giết khi đang dọc, lần mở sau `App` khoá NGANG như thường lệ.
- **Hệ thống hiện lại thanh trạng thái/điều hướng sau xoay**: áp lại immersive sau mỗi lần xoay; vuốt mép hiện thanh hệ thống chỉ tạm thời (`sticky`/tự ẩn lại), không được làm kẹt layout.
- **Video thiếu hoặc hỏng/không giải mã được**: không crash, không treo bé: bỏ qua cuộc gọi, ghi log cục bộ, về bản đồ chủ đề;
  bước build phải phát hiện trước (validator, FR-018).
- **Bé bấm Home/Recent giữa chừng**: như vào nền; không để camera chạy nền; khi quay lại, trạng thái an toàn.
- **Bé không nói/không làm động tác khi cô dừng**: không sao; không lời nhắc, không đánh dấu; video tiếp tục (FR-005).
- **Âm lượng thiết bị bằng 0**: hiện biểu tượng loa lớn nhấp nháy (như spec 001); video vẫn phát.
- **Âm lượng**: audio video là kênh giọng duy nhất; nhạc nền tắt; tôn trọng `voiceVolume` của phụ huynh; các giọng khác (nhắc,
  linh vật) không phát chồng lên video.
- **Máy nóng** (thermal ≥ severe): tắt PiP ngay, video tiếp tục (chỉ giải mã); nếu vẫn nóng sau đó, cho phép kết thúc sớm bằng
  mốc `goodbyeAtMs`. Vì camera mặc định bật, máy nóng/không đọc được nhiệt phải mặc định an toàn: ưu tiên tắt PiP.
- **Self-view làm bé xao nhãng** (không có bằng chứng sư phạm ở 4 tuổi): ghi nhận khi thử với bé (SC-008); nếu xao nhãng → đổi lại mặc định TẮT (chỉ đổi
  `defaultPrefs`, không đổi kiến trúc).
- **Bé chạm liên tục/nhiều ngón lên màn gọi**: chỉ nút KẾT THÚC nhận chạm; mọi chạm khác bị bỏ qua, không phản hồi, không tạm dừng/tua. Chạm đúp nút kết thúc chỉ kết thúc một lần (chống kích hoạt hai lần).
- **Bé chạm nhầm nút KẾT THÚC**: kết thúc ngay (như gọi thật), không phạt, ô "gọi cô" vẫn còn để gọi lại; chấp nhận vì cuộc gọi là bài thưởng (có thể cân nhắc đổi nút kết thúc thành giữ ~1 s nếu thử với bé thấy chạm nhầm nhiều — SC-004).
- **Cập nhật nội dung** (manifest `version` đổi): trạng thái "đã xem" cũ vẫn giữ; không bắt xem lại.
- **Đổi giờ hệ thống**: không ảnh hưởng (cuộc gọi không dùng thời gian thực; giờ chơi dùng cơ chế sẵn của spec 001).

## Requirements *(mandatory)*

### Functional Requirements

**Nội dung & luồng của bé**
- **FR-001**: Mỗi chủ đề MAY khai báo tối đa MỘT cuộc gọi (6 chủ đề: hello, animals, fruits-food, things-toys, numbers,
  alphabet). Khi bé hoàn thành bài review `<topic>-review` có cuộc gọi hợp lệ, app MUST hiện màn "cuộc gọi đến" ngay sau màn
  ăn mừng cuối bài, đăng ký qua điểm mở rộng `LessonEndExtension` (spec 001 FR-029). Cuộc gọi MUST NOT là game thứ 4 của bài, MUST
  NOT cấp sao, MUST NOT ảnh hưởng `bestStars`/hoàn thành bài/chủ đề (giữ bất biến "đúng 3 game/bài", FR-002 spec 001).
- **FR-002**: Màn "cuộc gọi đến" MUST không có chữ; gồm ảnh cô giáo (poster), linh vật Bánh Bao cầm điện thoại đổ chuông,
  tiếng chuông, đúng MỘT nút nhận xanh có biểu tượng điện thoại (≥ 120dp); MAY có một câu giọng cô Việt giới thiệu (QĐ-8). Quá
  10 giây không chạm MUST bỏ qua nhẹ nhàng: không phạt, không đánh dấu đã xem, không lặp lại trong cùng phiên.
- **FR-003**: Mỗi cuộc gọi MUST là MỘT file MP4 tuyến tính, đóng gói sẵn, dài 2,5–4 phút (mục tiêu 3–3,5 phút, QĐ-6), cấu trúc
  chào (~20 s) → hỏi thăm + lắng nghe (~40 s) → chủ đề (~90–120 s) → 2–3 câu hỏi (~45 s) → ôn (~15 s) → tạm biệt (~15 s). Video MUST mở đầu bằng cô chào NGAY ("Hi there!", không khoảng lặng/khung đen đầu; khung đầu cô đã nhìn thẳng ống kính) và MUST kết thúc bằng cô vẫy tay chào tạm biệt rồi giữ khung ≥ 1 s (để app chuyển sang màn "cuộc gọi đã kết thúc" giống gọi thật). Mọi
  khoảng dừng chờ bé nói/làm động tác MUST nằm sẵn trong video, dài ≥ 4 s (mục tiêu 5–6 s), kèm cử chỉ lắng nghe của cô (pseudo-contingent). Không rẽ nhánh theo hành vi của bé; không có tương tác chạm.
- **FR-004**: Giao tiếp MUST là một chiều: app MUST NOT dùng micro, MUST NOT khai báo `RECORD_AUDIO`, MUST NOT nhận diện giọng
  nói (VAD) trong Phase 2. Lời thoại trong video MUST trung thực: không tuyên bố "đang gọi trực tiếp"; dùng lối nói như "Cô gửi
  video cho con nè!". Nhân vật MUST NOT giả danh một người có thật.
- **FR-005** (**Cập nhật 2026-11-26, constitution 1.10.0**): Cuộc gọi là MỘT chiều và KHÔNG có cue chọn đáp án (`tapChoices`): app MUST NOT hiện ảnh chọn đáp án đúng/sai, MUST NOT phát "ting"/sao hay chấm điểm trong cuộc gọi, MUST NOT có trạng thái "sai". Được phép hiển thị thẻ minh hoạ **Show-and-Tell** (`propCues[]` cho bản full và `stubPropCues[]` cho chế độ stub trên cả 6 chủ đề) đồng bộ theo timestamp lời cô (ảnh từ vựng chuẩn trong `assets/images/**`, nhãn tiếng Anh tuỳ chọn qua `ContentLabel`/thẻ gọn, màu chủ đề, viền vàng nhẹ khi `listen`); chạm thẻ chỉ nảy nhẹ + lấp lánh thuần thị giác (không âm thanh cạnh tranh, không đổi nhánh). Manifest khai `goodbyeAtMs` (mốc bắt đầu đoạn tạm biệt, đích tua khi hết giờ chơi — FR-014) cùng `propCues[]` / `stubPropCues[]`.
- **FR-006**: Màn cuộc gọi dọc MUST có nút KẾT THÚC đỏ (vùng chạm ≥ 120dp — nút chính theo nguyên tắc I; hiển thị 72dp, QĐ người dùng 2026-11-21; chạm đơn) là nút điều hướng/thoát **duy nhất**. Video, thanh trên, đồng hồ, PiP camera và biểu tượng camera trạng thái MUST NOT nhận chạm. Thẻ Show-and-Tell (`CallPropStage`, ngoại lệ hẹp constitution 1.10.0) chỉ nhận chạm để nảy/lấp lánh thuần thị giác và không ảnh hưởng nút kết thúc. Nút phụ (nhà/Back điều hướng/phụ huynh) MUST NOT hiện trên màn gọi (nút kết thúc là lối thoát). Màn chuông ngang (FR-002) giữ ≤ 4 vùng chạm như thường lệ.
- **FR-007**: Video MUST phát bằng trình phát có `nativeControls={false}`; bé không tua/dừng được. Thoát giữa cuộc gọi chỉ qua
  nút KẾT THÚC đỏ (FR-006) → màn "cuộc gọi đã kết thúc" ~1 s → xoay ngang → bản đồ chủ đề; Back phần cứng MUST
  tiếp tục bị chặn. Lần xem lại sau khi thoát giữa chừng bắt đầu từ đầu (không lưu vị trí xem).
- **FR-008**: Bản đồ chủ đề MUST luôn có ô "gọi cô" (chỉ hình, không chữ) xếp chung danh sách phân trang liền sau ô review khi chủ đề có cuộc gọi hợp lệ (`FR-013`). Ô MUST mở khoá và chạm được mà không cần hoàn thành bài nào (kể cả `<topic>-review`), chỉ cần đủ điều kiện giờ chơi (`FR-014`, gồm phiên `idle`); chạm → luồng cuộc gọi đến (xem lại không giới hạn số lần, chịu giờ chơi). Khi không đủ giờ chơi, ô MUST hiển thị mờ kèm biểu tượng khoá nhỏ và chạm chỉ rung nhẹ (không phát cuộc gọi). Thời gian xem video MUST tính vào giờ chơi kể cả khi bé chưa vào game nào: phiên `idle` chuyển `active` khi video bắt đầu phát (lời mời bị bỏ qua không tính). *(Cập nhật 2026-11-29 theo yêu cầu người dùng.)*

**Camera & quyền**
- **FR-009**: Camera trước PiP MẶC ĐỊNH BẬT (QĐ-5, 2026-11-20) nhưng CHỈ có hiệu lực khi phụ huynh đã đồng ý (màn đồng ý) VÀ đã cấp quyền
  CAMERA của hệ điều hành lần đầu, cả hai thực hiện sau Parent Gate: lần đầu bé nhận cuộc gọi mà chưa có quyết định camera thì xin NGAY TẠI LÚC GỌI, trước khi video chạy (Parent Gate → màn đồng ý + nhãn AI → hộp thoại OS; bé không tự bấm được; cổng hết 8 s / nút "để sau" không chữ / từ chối → cuộc gọi vẫn diễn ra không camera và GHI NHỚ để không hỏi lại — hỏi lại chỉ khi tăng `consentVersion` hoặc phụ huynh bật trong khu phụ huynh; OS "không hỏi lại" → không hiện lại hộp thoại; người dùng yêu cầu 2026-11-22), đổi sau trong khu phụ huynh; chưa đủ điều kiện → cuộc gọi phát không camera, không
  làm phiền bé. Sau khi đủ điều kiện, các cuộc gọi sau tự bật PiP. PiP: thu nhỏ ~96×128 dp (≈ 25–30% chiều rộng màn dọc; A22 dọc ~339 dp rộng), góc phải-trên dưới thanh trên (QĐ-9 đã chốt; kích thước ngang cũ 150×112 dp không còn áp dụng), bo 12–16 dp, soi gương (mirror), viền trắng mảnh,
  không kéo thả, không nhận chạm. Phụ huynh MUST có công tắc TẮT camera trong khu phụ huynh và tắt/bật lại được bất cứ lúc nào; chế độ không
  camera MUST luôn tương đương về nội dung. Với video dọc, PiP MUST NOT che mặt/tay cô (xem FR-021).
- **FR-010**: Camera MUST chỉ xem trước tại chỗ: MUST NOT chụp, ghi, đọc từng khung hình, lưu, hay truyền đi. Mã nguồn MUST NOT gọi
  `takePictureAsync`/`recordAsync` (có kiểm tra tự động). App MUST chỉ khai báo quyền `CAMERA` (không `RECORD_AUDIO`; plugin
  `expo-camera` đặt `recordAudioAndroid: false`).
- **FR-011**: Quyền `CAMERA` MUST được xin lúc chạy đúng MỘT lần đầu, chỉ từ màn đồng ý trong khu phụ huynh (sau Parent Gate, sau khi phụ huynh bấm
  cho phép/đồng ý); MUST NOT xin khi bé đang xem hay bất cứ nơi nào bé chạm tới được; chưa cấp thì video vẫn phát không camera và không nhắc bé.
  Manifest MUST khai `<uses-feature android:name="android.hardware.camera" android:required="false"/>` và
  `camera.autofocus` required=false. Từ chối quyền / máy không có camera trước / camera lỗi hoặc bị app khác dùng MUST dẫn tới
  chỉ phát video, im lặng với bé, không crash.
- **FR-012**: CameraView MUST được unmount ngay khi: rời màn cuộc gọi, app vào nền hoặc màn hình tắt, video kết thúc/bị bỏ,
  thermal ≥ severe (nếu đọc được), mất quyền, hoặc phụ huynh tắt công tắc. Tại một thời điểm chỉ một preview camera tồn tại.

**Offline, giờ chơi, âm thanh, hiển thị**
- **FR-013**: Cuộc gọi MUST chạy 100% offline: video đóng gói sẵn trong app, MUST NOT thêm quyền `INTERNET`, MUST NOT tải từ máy
  chủ (constitution IV). Khi video thiếu/hỏng/không giải mã được, app MUST không crash/không treo bé: bỏ qua cuộc gọi, ghi log cục
  bộ, về luồng bình thường; ô "gọi cô" của chủ đề đó MUST ẩn.
- **FR-014**: Hẹn giờ phiên 30 phút (FR-022 spec 001) MUST được tôn trọng: (a) KHÔNG mời gọi nếu phiên đang `ending/locked` hoặc thời
  gian còn lại < độ dài video + 60 s; (b) nếu hết giờ khi đang gọi, app MUST tua tới `goodbyeAtMs` (≤ 15 s), phát tạm biệt, màn "cuộc gọi đã kết thúc", xoay ngang rồi vào màn
  Rest; (c) thời gian xem tính vào giờ chơi (chỉ khi foreground); (d) ra nền → video tạm dừng, camera tắt.
- **FR-015**: Âm thanh video MUST dùng kênh giọng độc quyền của `AudioManager` (constitution III): nhạc nền tắt trong cuộc gọi, tôn
  trọng `voiceVolume`; lời mời của linh vật (QĐ-8) phát TRƯỚC khi video bắt đầu, không chồng lên video. Tiếng "tút" kết thúc (tuỳ chọn, ≤ 0,5 s, kênh sfx) chỉ phát SAU khi giọng cô đã dứt (video hết/đã dừng), nên không chồng giọng (nguyên tắc III); tiếng chuông ở màn chuông dừng trước khi xoay.
- **FR-016**: Màn của bé trong luồng cuộc gọi (cuộc gọi đến, đang gọi, kết thúc, ô "gọi cô") MUST không có chữ chỉ dẫn và MUST NOT
  có chữ tiếng Việt (nguyên tắc I; SC-005 spec 001 áp dụng). **NGOẠI LỆ được phép**: (a) thanh trên của màn gọi dọc hiện tên người gọi ("Teacher Anna" — tiếng Anh để khỏi vi phạm "không chữ Việt"; không phải "Cô Anna") và đồng hồ cuộc gọi tăng dần (00:12…), chữ nhỏ, chỉ để giống cuộc gọi thật, KHÔNG mang nghĩa/chỉ dẫn, không qua `ContentLabel` và không áp sàn cỡ chữ ≥ 48sp; (b) thẻ Show-and-Tell (`CallPropStage`, constitution 1.10.0) được phép hiện nhãn tiếng Anh gọn (qua `ContentLabel` hoặc thẻ nhãn gọn theo mục đang nói) đi kèm ảnh từ vựng chuẩn. Màn "cuộc gọi đã kết thúc" chỉ dùng biểu tượng (không chữ). Chữ tiếng Việt chỉ tồn tại trong khu phụ huynh
  (màn đồng ý, trạng thái, giới thiệu).
- **FR-017**: Khu phụ huynh MUST công bố trung thực "video do AI tạo, nhân vật không phải người thật" tại màn đồng ý và mục Giới
  thiệu (sau Parent Gate, constitution V). Metadata nguồn (model, phiên bản, giấy phép, ngày tạo, `aiGenerated: true`) MUST ghi trong
  `assets/video/CREDITS.md` và manifest.

**Dữ liệu, công cụ, build**
- **FR-018**: Chủ đề có cuộc gọi MUST khai báo trường `teacherCall` (id tham chiếu) trong `content/topics.json`; chi tiết cuộc gọi
  (videoFile, durationMs, width/height/orientation/aspect/fit, poster, goodbyeAtMs, `propCues[]`, `stubPropCues[]`, version, aiGenerated, stubFile…) nằm trong `content/teacher-call/manifest.json`
  (contracts/teacher-call-manifest.md; không còn `cues[]` / `tapChoices`). `content:validate` MUST kiểm: schema, tham chiếu hai chiều topics↔manifest, file tồn tại,
  `durationMs` khớp ffprobe (±100 ms), video dọc 9:16, `goodbyeAtMs ∈ (0, durationMs]` và `durationMs − goodbyeAtMs ≤ 15 000`, `fit === 'cover'`, `aiGenerated === true`, và tính hợp lệ của `propCues[]` / `stubPropCues[]` (`0 ≤ startMs < endMs ≤ durationMs/stubDurationMs`, ảnh tham chiếu tồn tại trong `assets/images/**`); sai → FAIL build.
- **FR-019**: Cờ build `TEACHER_CALL_ASSETS=stub|full` MUST chọn asset: `stub` = clip ~10 s/chủ đề (dùng cho dev, `qa:parallel`,
  build e2e — giữ trần build 7 phút), `full` = video thật (QA riêng của tính năng + release). Bản release MUST từ chối build với `stub`.
  Cùng một mã nguồn/đường chạy cho cả hai chế độ (chỉ khác asset map).
- **FR-020**: Dung lượng: phần video cuộc gọi MUST nằm trong ngân sách tổng base ≤ 450 MB. **Video DỌC 9:16** (QĐ chốt 2026-11-20): bản sản xuất **528×960** (đã chốt 2026-11-20; video mẫu hello cũ 480×832) → ước tính ~4,7–6,3 MB/phút (≈ 1,25× so với ~3–4 MB/phút đã nêu cho 540×960; **chỉ là ước tính, cần đo thật** khi encode xong), 6 video ≈ 24,2 phút (tổng audio Azure) ≈ 115–150 MB (trần lý thuyết theo `-maxrate 1M` ≈ 190 MB; so với ~170 MB nếu video ngang 720p); APK
  hiện ~133 MB → ~250–285 MB. Encode chuẩn: H.264 High, **528×960 dọc** (video phủ TOÀN màn dọc A22 ~720×1600 px nên chỉ phóng ~1,25×; rủi ro độ nét cũ ~1,9× của 480×832 ĐÃ XỬ LÝ bằng 528×960 — vẫn kiểm độ nét trên A22 (T293/T262); số điểm ảnh ≈ 2,3× so với 480×832 nên giờ/chi phí sinh video tăng ~2,3× — ước tính, CHƯA ĐO, xem T297), 25 fps,
  `-crf 23 -maxrate 1M -bufsize 2M` (hiệu chỉnh sau khi đo), GOP 2 s, `+faststart`, `yuv420p`; AAC-LC mono 64 kbps; MUST NOT dùng H.265. Vượt ngân sách →
  rút ngắn trước khi cân nhắc Play Asset Delivery (spike riêng).
- **FR-021** (**ĐÃ CHỐT 2026-11-20 — QĐ-9**): Giao diện màn gọi DỌC (portrait toàn màn; A22 dọc ~339×753 dp), bám sát một cuộc video call thật:
  - **Video cô**: 9:16 (528×960) phủ TOÀN MÀN HÌNH, `contentFit="cover"` căn giữa vào mặt, không méo; không viền đen, không nền mờ; màn tỉ lệ khác 9:16 thì cắt hai biên đều (A22: ~10% mỗi bên). Mặt/tay cô MUST nằm trong ~80% chiều rộng giữa và mặt MUST nằm ngoài vùng PiP (TR-004).
  - **PiP camera trước** (nếu bật; FR-009): ~96×128 dp (≈ 28% chiều rộng), mirror, bo 12–16 dp, viền trắng mảnh, góc phải-trên (cách mép phải 12 dp, ngay dưới thanh trên), không kéo thả, không nhận chạm; đặt ở vùng nền của video, MUST NOT che mặt cô.
  - **Thanh trên** (mờ dần từ đen ~40% xuống trong suốt, trong vùng an toàn/notch): bên trái tên người gọi "Teacher Anna" (chữ nhỏ), bên phải đồng hồ cuộc gọi tăng dần mm:ss theo vị trí phát (dừng khi video dừng). Chỉ trang trí, không chạm (ngoại lệ FR-016).
  - **Thanh dưới** (mờ dần từ trong suốt xuống đen ~40%): đúng MỘT nút KẾT THÚC đỏ tròn HIỂN THỊ 72dp, vùng chạm 120dp (Pressable bọc; quyết định người dùng 2026-11-21) (biểu tượng điện thoại gác máy), căn giữa, cách đáy ≥ 24dp (+ vùng an toàn); nếu PiP đang bật, thêm biểu tượng camera nhỏ trạng thái (24–32dp, trang trí, không chạm) cạnh nút. KHÔNG có nút mic/loa/lật camera/chat; không có biểu tượng mic.
  - **Sân khấu thẻ Show-and-Tell (`CallPropStage`, constitution 1.10.0)**: đặt cố định trong vùng an toàn góc dưới-trái (`left: 16`, `bottom: 112 + insets.bottom`, ~`136×156dp`), trồi lên mượt (60fps Reanimated) đồng bộ với `propCues[]` / `stubPropCues[]` theo vị trí phát của video; MUST NOT che mặt cô, PiP camera, thanh trên hay nút KẾT THÚC đỏ. Chạm thẻ chỉ nảy + lấp lánh thuần thị giác (không âm thanh, không chấm điểm).
  - **Thanh hệ thống**: ẩn thanh trạng thái và thanh điều hướng (immersive) và giữ màn hình sáng trong suốt cuộc gọi.
  - **Màn chuông giữ NGANG** (như màn thưởng trước đó): nhận → mờ sang đen → xoay dọc → vào cuộc gọi (không xoay ngay từ màn chuông).
  - **Bố cục cửa sổ ngang / gần vuông** (US1 AC 2b): khung 9:16 `contain` giữa màn, nền mờ từ poster, giữ nguyên thanh trên, PiP, thẻ Show-and-Tell và nút kết thúc.
  - Bố cục "khung dọc trong màn ngang + cue ở vùng bên" của bản trước BỊ BỎ.
- **FR-022** (mới, QĐ-9): Xoay màn hình. App MUST xoay sang DỌC khi bé nhận cuộc gọi: `expo-screen-orientation` `lockAsync(PORTRAIT_UP)` ngay sau khi màn hình đã mờ sang đen (≈ 200–300 ms), chờ đổi hướng thật (sự kiện hướng/kích thước cửa sổ, trần 1,5 s), áp immersive + giữ sáng, rồi mới mờ vào video; MUST xoay lại NGANG (`lockAsync(LANDSCAPE)`, áp lại immersive ngang) khi: video kết thúc, bấm kết thúc, hết giờ chơi (sau đoạn tạm biệt), app vào nền rồi quay lại sau > 30 s, lỗi video/asset. Mọi đường kết thúc MUST đi qua một điểm khôi phục duy nhất (try/finally) để không kẹt dọc. Xoay thất bại hoặc hệ điều hành bỏ qua khoá hướng (Android 16+, cạnh ngắn ≥ 600dp) → FR-021 bố cục cửa sổ ngang. Chuyển cảnh mờ-đen MUST che khoảng xoay để không giật/nhấp nháy.
- **FR-023** (mới, QĐ-9): Kết thúc cuộc gọi như gọi thật. Hết video (sau cô vẫy tay) hoặc bé bấm KẾT THÚC → màn "Cuộc gọi đã kết thúc" (dọc, không chữ: biểu tượng gác máy đỏ trên khung hình cuối làm mờ; 2 s khi hết video, ~1 s khi bé bấm; có tiếng "tút" ≤ 0,5 s (chỉ khi không có giọng; chốt 2026-11-21)) → mờ sang đen → xoay NGANG → bản đồ chủ đề (hoặc Rest nếu hết giờ). Lỗi video: bỏ qua màn kết thúc, xoay ngang ngay.

### Yêu cầu công cụ sản xuất (US5 — không thuộc app)

- **TR-001**: Pipeline `tools/teacher-video/` MUST có các bước rời nhau, chạy lại/resume được: `01_tts`, `02_segment`, `03_generate`, `04_post`,
  `05_qc`, `06_manifest`; đầu vào kịch bản JSON; mọi bước ghi log và cache theo hash.
- **TR-002**: Âm thanh đưa vào model MUST không có nhạc nền; giọng MUST là giọng nữ người lớn tiếng Anh dựng sẵn lúc build (QĐ-4 ĐÃ CHỐT 2026-11-20: **Azure `en-US-AvaMultilingualNeural`, rate -10%**, dựng lúc build, khoá Azure đọc từ `.env.tools` không commit; chữ A dùng `<phoneme alphabet="ipa" ph="eɪ">`; video mẫu hello v3 dùng Kokoro chỉ để duyệt hình ảnh; âm thanh được gửi lên Modal);
  khoảng lặng đúng `pauseAfterMs` của kịch bản.
- **TR-003**: Video MUST sinh theo đoạn ≤ 40 s, mỗi đoạn neo lại ảnh tham chiếu gốc (không nối khung cuối đoạn trước) để tránh
  trôi danh tính/màu.
- **TR-004**: QC tự động MUST gồm: khớp môi SyncNet LSE-D ≤ 8,5 và LSE-C ≥ 6; danh tính ArcFace cosine ≥ 0,6 mỗi giây; ΔE màu giữa các
  đoạn < 5; không khung đen/đứng hình; lệch thời lượng ≤ 0,1 s; **khuôn mặt (đỉnh đầu–cằm) chiếm ≥ 18% và ≤ 35% chiều cao khung dọc** (ngưỡng đề xuất — khoảng 135–264 dp trên màn A22 dọc cao ~753 dp khi video phủ toàn màn; hiệu chỉnh khi xem thử trên A22; đo bằng bbox khuôn mặt ArcFace/insightface), mặt và tay chính luôn nằm trong ~80% chiều rộng giữa của khung (vì `cover` trên màn 9:20 cắt ~10% mỗi bên), và bbox khuôn mặt MUST NOT giao **vùng cấm PiP** (đề xuất: x ≥ 62% chiều rộng khung và y ≤ 30% chiều cao khung, ứng với PiP ~96×128 dp góc phải-trên dưới thanh trên; hiệu chỉnh trên A22); thanh trên/dưới không che mặt (mặt nằm ngoài ~12% đầu và ~20% đáy khung). Đoạn trượt MUST được sinh lại với seed khác. Ngưỡng tính theo phần trăm khung nên giữ nguyên khi đổi sang 528×960 (QC chạy trên video 528×960).
- **TR-005**: Chỉ đoạn `approved` qua duyệt tay (checklist: tay/ngón, răng/miệng, ánh mắt, giật) mới được đóng gói; duyệt tay là bước
  bắt buộc của người, không tự động.
- **TR-006**: Sinh video MUST chạy trên **Cloud Modal (H100) bằng credit free $30** (QĐ-7 sửa, 2026-11-20); MUST NOT thuê GPU trả phí/vượt credit khi chưa HỎI LẠI người dùng. Máy local RTX 5060 Ti 16 GB **không khuyến nghị** (lỗi "GPU is lost", LiveKernelEvent 0x141/0x1B8 khi chạy attention sageattn/compile nặng); chỉ dùng local cho TTS (Kokoro) và công cụ nhẹ. Cổng quyết định A (R3) đã **ĐẠT** cho phương án Modal:
  chi phí/thời gian đo thật 5,15 giây GPU/giây video (~$0,00565/giây; số đo ở 480×832; **ước tính cho 528×960 (hệ số ~2,3× CHƯA ĐO)**: 6 chủ đề ≈ 24,2 phút video × 5,15 s GPU × 2,3 × $0,001097 ≈ $19 + ~$0,05/phần khởi động (~45–53 phần ≈ $2–3) ≈ **~$21**, +20–40% sinh lại ≈ $25–29 — sát credit $30; MUST đo spike 1 phần 528×960 trước khi sinh 6 video, T297) và người dùng duyệt chất lượng video mẫu; QC tự động (SyncNet/ArcFace) còn phải chạy ở Phase 2. Cổng này bị mở lại nếu chất lượng/chi phí thực tế (> ~$25 cho cả đợt (ngưỡng cũ ~$15 tính ở 480×832), hoặc >30% đoạn hỏng) không đạt → lai (quay người thật 60 s có giấy đồng ý +
  dubbing) hoặc quay thật hoàn toàn, và MUST HỎI LẠI người dùng trước khi chi tiền/thuê người. Giấy phép model MUST đọc từ LICENSE gốc và lưu
  bản sao trong repo; không rõ cho thương mại → loại model.
- **TR-007**: Trước khi sản xuất 6 video, pipeline MUST xuất MỘT VIDEO MẪU (~60 s, chủ đề hello) để người dùng xem trước và duyệt; chỉ sau khi
  người dùng duyệt mới được sản xuất hàng loạt (Phase 5). **ĐÃ ĐẠT**: video mẫu hello 55,6 s (480×832) do người dùng DUYỆT chất lượng ngày 2026-11-20.
- **TR-008** (mới): Script Modal (`D:\teacher-video-lab\modal\app.py`, app `teacher-video`, hiện NGOÀI repo) MUST được chuyển vào `tools/teacher-video/modal/` khi làm Phase 2; cấu hình đã kiểm chứng: Wan2.1 I2V 14B fp8 scaled + InfiniteTalk single fp8, LoRA lightx2v gộp, sageattn 2.2.0, `torch.compile`, euler 4 bước, shift 11, cfg 1, cửa sổ 81 khung, 480×832 @ 25 fps ở spike (sản xuất 528×960 @ 25 fps, cần đo — T297); chia video thành các phần chạy song song; ghi số đo chi phí mỗi lượt.

### Key Entities

- **TeacherCall (Cuộc gọi)**: id (= topicId), tham chiếu 1–1 với chủ đề, video đã dựng, poster, `goodbyeAtMs`, trạng
  thái xem của bé (chưa mời / đã bỏ qua / đã xem trọn / đã xem dở).
- **CallScript (Kịch bản)**: dữ liệu nguồn của công cụ sản xuất: chủ đề, phiên bản, giọng, các segment (greet — bắt đầu bằng "Hi there!", chat, teach, ask,
  review, bye, listen) với câu thoại và `pauseAfterMs` (khoảng dừng cho bé nói/làm động tác); không còn cue chạm. Không bundle vào app.
- **Clip (Đoạn)**: đoạn video ≤ 40 s sinh từ một segment (hoặc đoạn "listen" ~4 s dùng lại nhiều biến thể); có trạng thái
  `pending → generated → qcPassed|qcFailed → approved|rejected`.
- **Cue & PropCue**: không còn cue chọn đáp án (`tapChoices` bị bỏ). `goodbyeAtMs` là mốc bắt đầu đoạn tạm biệt (đích tua khi hết giờ). **`PropCue`** (`propCues[]` / `stubPropCues[]`) ánh xạ các đoạn dạy từ/hỏi/ôn nhanh ở cả 6 chủ đề sang khoảng thời gian `[startMs, endMs]` đồng bộ audio thật của MP4 và ảnh `ImageRef` trong `assets/images/**` để `CallPropStage` hiển thị thẻ Show-and-Tell.
- **TeacherCallManifest**: tệp dữ liệu tĩnh liệt kê mọi cuộc gọi (videoFile, durationMs, width/height/orientation/aspect/fit, poster, goodbyeAtMs, `propCues[]`, `stubPropCues[]`, version, aiGenerated, stub…);
  nguồn sự thật cho app và validator.
- **CameraConsent**: lựa chọn của phụ huynh: đã đồng ý chưa (kèm phiên bản nội dung đồng ý, thời điểm), công tắc camera `cameraEnabled`
  (MẶC ĐỊNH true nhưng chỉ có hiệu lực khi đã đồng ý qua Parent Gate lần đầu và đã được cấp quyền CAMERA của OS); KHÔNG chứa ảnh/dữ liệu
  camera. Trạng thái quyền hệ điều hành đọc từ Android, không lưu.

(Chi tiết trường & quy tắc: [data-model.md](data-model.md); schema manifest: [contracts/teacher-call-manifest.md](contracts/teacher-call-manifest.md).)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% video đưa vào gói release đạt QC tự động (LSE-D ≤ 8,5; LSE-C ≥ 6; ArcFace cosine ≥ 0,6 mỗi giây; ΔE < 5; 0 khung
  đen/đứng hình; lệch thời lượng ≤ 0,1 s) **và** đạt duyệt tay (`approved`), kèm điểm tự nhiên ≥ 4/5, không rợn, do người dùng chấm; khuôn mặt chiếm 18–35% chiều cao khung dọc (TR-004). Video mẫu hello đã được người dùng duyệt chất lượng 2026-11-20 (bằng mắt; QC tự động chưa chạy).
- **SC-002**: Trên Galaxy A22 thật, phát video dọc 528×960 có camera PiP trong 5 phút liên tục: độ giật (khoảng đứng hình/khung
  rơi liên tiếp) ≤ 0,5 s. Đo bằng `gfxinfo`/log trình phát.
- **SC-003**: Trên Galaxy A22 thật, trong 5 phút xem có camera: trạng thái nhiệt (`dumpsys thermalservice`) luôn < `SEVERE`. Mức
  tiêu thụ pin (`batterystats`) được ghi nhận như chỉ số tham khảo, không pass/fail.
- **SC-004**: Khi thử với ≥ 4 bé (có phụ huynh bên cạnh, tổng ≥ 10 lượt gọi): ≥ 80% lượt gọi được xem ≥ 80% độ dài video (không thoát
  giữa chừng); < 2/4 bé sợ hoặc né mặt cô (tiêu chí dừng R9).
- **SC-005**: Sau ≥ 10 lượt gọi có camera bật: 0 tệp ảnh/video/âm thanh do camera tạo ra trong dữ liệu app, cache, thư viện ảnh; `aapt dump
  permissions` bản release chỉ thêm `CAMERA` (không `RECORD_AUDIO`, không `INTERNET`) và `uses-feature` camera có `required=false`.
- **SC-006**: Dung lượng base APK/AAB bản `full` ≤ 450 MB (mục tiêu ~250–285 MB với video dọc 528×960; ước tính, đo lại khi có 6 video thật); bản chạy được ở chế độ máy bay (SC-007 spec 001 vẫn đạt);
  AAB thử tải lên Play nội bộ được chấp nhận (nếu phát hành lên Play — xem Assumptions).
- **SC-007** (**Cập nhật 2026-11-26**): 100% lượt gọi trên 3 AVD (stub) và A22 thật chuyển sang dọc rồi video phát trong ≤ 1,5 s kể từ lúc bé chạm nút nhận (hoặc phát ở bố cục cửa sổ ngang, không treo); 100% cách kết thúc (hết video, bấm kết thúc, hết giờ, nền > 30 s, lỗi video) đều trả về NGANG (0 trường hợp kẹt dọc); chạm vào video/PiP/thanh trên có 0 phản ứng và chạm thẻ Show-and-Tell chỉ nảy/lấp lánh thuần thị giác (không ting/sao/âm thanh cạnh tranh); 0 giọng/âm chồng lên giọng cô; 100% màn của bé trong luồng cuộc gọi đạt R4/R5 (0 chữ chỉ dẫn, 0 ký tự tiếng Việt; trừ thanh trên trang trí "Teacher Anna" + đồng hồ và nhãn tiếng Anh gọn trên thẻ Show-and-Tell — ngoại lệ FR-016).
- **SC-009** (mới, xoay màn hình, thử cùng đợt SC-004): ≥ 3/4 bé (có phụ huynh bên cạnh) xem cuộc gọi dọc mà không bối rối vì xoay màn (không cần người lớn chỉnh máy, tự cầm dọc hoặc phụ huynh xoay giúp trong ≤ 5 s). **ĐÃ CHỐT 2026-11-20**: chỉ xoay GIAO DIỆN trong app (`lockAsync`), KHÔNG dùng gia tốc kế/`expo-sensors`, KHÔNG yêu cầu cầm máy dọc; bé cầm ngang khiến video hiện nghiêng là rủi ro chấp nhận được (màn chuông có hình điện thoại xoay) — không còn nhánh "đo gia tốc kế/chờ cầm dọc".
- **SC-008** (đo xao nhãng do camera mặc định bật, QĐ-5): khi thử A/B có/không PiP với ≥ 4 bé (cùng đợt SC-004), có phụ huynh bên cạnh, ghi mức xao nhãng
  (bé nhìn/nghịch hình mình thay vì theo dõi cô, bỏ qua cô). Ngưỡng dự kiến (hiệu chỉnh khi thử): nếu ≥ 2/4 bé xao nhãng rõ rệt **hoặc** tỉ lệ xem ≥ 80% video
  của nhóm có PiP thấp hơn nhóm không PiP > 20 điểm % → ĐỔI LẠI mặc định camera thành TẮT (chỉ đổi `defaultPrefs`/mặc định công tắc; giữ nguyên các ràng buộc
  riêng tư) và ghi quyết định vào bảng QĐ-5.

## Out of Scope

- Micro, nhận diện giọng nói/VAD, phản hồi theo lời bé (cô "nghe" thật).
- Rẽ nhánh theo hành vi của bé (nhiều clip nối theo lựa chọn); không có cue chọn đáp án đúng/sai/"ting"/sao trong cuộc gọi (chỉ có thẻ Show-and-Tell thuần thị giác đồng bộ lời cô, không chấm điểm); video một chiều hoàn toàn.
- Tải video từ máy chủ, cập nhật nội dung qua mạng, streaming.
- Ghi hình/ghi âm/chụp ảnh bé, lưu hay gửi hình từ camera; chia sẻ cuộc gọi.
- Video call thật với người thật, cuộc gọi hai chiều.
- Nhiều giáo viên/nhân vật (chỉ MỘT cô giáo cố định); đổi tên/hình tượng theo từng bé.
- Bản video NGANG riêng cho tablet/màn rộng (CH-1 ĐÃ ĐÓNG 2026-11-20: không cần; chỉ một video dọc 9:16, app xin xoay dọc trên mọi thiết bị; máy không xoay thì `contain`). Chất lượng/bố cục video trên màn lớn: người dùng sẽ xem xét ở mốc sau (2026-11-26).
- Tương tác chọn đáp án/chấm điểm trong cuộc gọi (ảnh chọn đáp án, sao, kéo thả PiP); nút mic/loa/lật camera/chat giả; cảm biến/gia tốc kế (`expo-sensors`) chờ bé cầm dọc (ĐÃ CHỐT KHÔNG làm; không yêu cầu cầm máy dọc).
- Chạy sinh video trên GPU thuê trả phí/vượt credit Modal khi chưa hỏi lại người dùng.
- Phát hành cửa hàng (Google Play) như mục tiêu của spec này — chỉ chuẩn bị ràng buộc (xem Assumptions).

## Assumptions

- Thiết bị mục tiêu và ràng buộc giống spec 001: Samsung Galaxy A22 (Helio G80, 4–6 GB RAM, ~753×339dp ngang, Android 11+), màn
  hình ngang. **Video cô giáo là DỌC 9:16** (528×960 sản xuất, ref 1080×1920) hiển thị PHỦ TOÀN MÀN HÌNH dọc (~339×753 dp trên A22) sau khi app xoay dọc tạm thời trong cuộc gọi (QĐ-9 đã chốt; các màn khác vẫn ngang); chỉ một bản video dọc cho mọi thiết bị (CH-1 đã đóng: không làm video ngang cho tablet). `expo-screen-orientation`, `expo-keep-awake`, `expo-navigation-bar` ĐÃ có trong `package.json` (spec 001); `expo-camera` là phụ thuộc mới duy nhất của Phase 2. Nhiệt và giật là rủi ro chính khi đồng thời giải mã video và mở camera trước → Spike B (research R4/R9); video 528×960 nặng hơn 480×832 (vẫn nhẹ hơn 1080p) nên phải đo lại giật/nhiệt ở 528×960 (T216).
- Phân phối hiện tại là sideload APK (spec 001 Assumptions). Các ràng buộc của Google Play (Families, giới hạn dung lượng, Data safety)
  trong research R5/R6 chỉ áp dụng nếu sau này phát hành lên Play; ngân sách ≤ 450 MB vẫn giữ như giới hạn thận trọng. Kết luận pháp lý
  (BVDLCN 91/2025, AI Law 134/2025, COPPA, EU AI Act) là suy luận — cần luật sư xác nhận trước khi phát hành công khai (CHỈ khi phát hành công khai; dùng riêng gia đình đã rà desk research ở research R14).
- "Cuộc gọi" là bài thưởng cuối chủ đề (R7), không phải game; vì vậy hệ thống gợi ý 5 s/8 s/20 s (nguyên tắc II) và giới hạn "lượt ≤ 1 phút"
  không áp dụng cho cuộc gọi (video 2,5–4 phút) — cần làm rõ trong constitution 1.8.0 (xem mục xung đột, mục 5).
- Không còn cue chạm (QĐ-9): bé nói/làm động tác hay không đều không sao. Cuộc gọi dựa vào ngữ cảnh pseudo-contingent (hỏi → dừng ~6 s → phản hồi chung chung
  tích cực) theo Gaudreau 2020.
- Một hồ sơ bé; cuộc gọi dùng chung ảnh/poster và nhân vật cô cho mọi chủ đề (một ảnh tham chiếu cố định).
- Lời cô trong video là tiếng Anh (giọng nữ người lớn, chuẩn Mỹ — QĐ-3/QĐ-4; Azure `en-US-AvaMultilingualNeural`, rate -10%); hình tượng cô hiện tại: cô người Việt mặc áo blouse xanh nhạt trong lớp mẫu giáo (mẫu đã duyệt); lời mời/chuyển cảnh tiếng Việt vẫn do giọng cô Việt duy nhất của app.
- Mọi tài nguyên (video, ảnh tham chiếu, giọng) là tài sản dựng sẵn lúc build; sinh video chạy trên Cloud Modal (H100) bằng credit free $30 (QĐ-7 sửa); TTS Azure (cloud, khoá trong `.env.tools`, không commit) chạy lúc build; chỉ lúc sản xuất, không liên quan runtime (app vẫn offline 100%). Vượt credit, thuê GPU trả phí, hoặc chi tiền/thuê người (phương án lai/quay thật) chỉ sau khi hỏi lại người dùng. Chi phí là ước tính từ số đo thật của MỘT video mẫu (chưa đối chiếu dashboard Modal).
- Camera trước mặc định BẬT (QĐ-5) vì mục tiêu "giống video call thật"; hiệu ứng self-view ở trẻ 4 tuổi KHÔNG có bằng chứng sư phạm (có thể xao nhãng) →
  đo ở SC-008, có tiêu chí đổi lại mặc định TẮT. "Mặc định bật" không bỏ qua quyền riêng tư: vẫn cần phụ huynh đồng ý + cấp quyền OS lần đầu qua Parent Gate.
- Thời lượng video 2,5–4 phút là suy luận (R5), được hiệu chỉnh bằng SC-004.
- Đồng ý camera của phụ huynh được lưu cục bộ, gắn với phiên bản nội dung đồng ý; đổi nội dung đồng ý (tăng phiên bản) yêu cầu đồng ý lại.
- Xoá tiến độ (khu phụ huynh) xoá trạng thái "đã xem" của cuộc gọi nhưng KHÔNG xoá đồng ý/công tắc camera (đó là cài đặt, không phải tiến độ).

## Quyết định chờ chốt (R11)

Mặc định là khuyến nghị của research; dòng **[CHỜ CHỐT]** cho đến khi người dùng trả lời, **[ĐÃ CHỐT]** kèm ngày khi đã quyết. Đã chốt (2026-11-20): QĐ-1, QĐ-5, QĐ-4 (Azure Ava rate -10%), QĐ-7 (sửa: Modal), QĐ-9 (xoay dọc, giống video call thật), độ phân giải 528×960, QĐ-3 (giữ blouse), QĐ-6 (chấp nhận 3,5–4,6 phút); QĐ-2 (không micro), QĐ-8 (có câu giới thiệu VI của linh vật); không còn quyết định chờ. Spec/plan/tasks được viết theo giá trị đã chốt/mặc định.

| # | Quyết định | Mặc định khuyến nghị | Trạng thái | Ảnh hưởng nếu đổi |
|---|---|---|---|---|
| QĐ-1 | Cho phép spike công cụ sản xuất (ngoài `src/`) trước khi Phase 1 (spec 001) xong? | Có | **[ĐÃ CHỐT 2026-11-20 (ngầm qua yêu cầu xuất video mẫu)]** = có | Không → Phase 1 spike của plan dời sau khi Phase 1 đóng (lộ trình dài thêm ~1 tuần) |
| QĐ-2 | Bỏ micro, chỉ một chiều? | Có (không micro) | **[ĐÃ CHỐT 2026-11-20]** = không micro, một chiều | Không → quay lại thiết kế VAD (RECORD_AUDIO, Phase 2 theo IX cũ): cần viết lại spec/plan |
| QĐ-3 | Hình tượng cô: áo dài (theo IX) hay trang phục giáo viên thường; người Việt hay bản ngữ? | Cô người Việt, nói tiếng Anh chuẩn Mỹ. **Hiện tại (video mẫu đã duyệt): cô người Việt mặc áo blouse xanh nhạt trong lớp mẫu giáo; áo dài chưa dùng** | **[ĐÃ CHỐT 2026-11-20]** = giữ áo blouse xanh nhạt, không dùng áo dài | Đổi ảnh tham chiếu 1080×1920, prompt, đoạn credits; sinh lại video mẫu; không đổi kiến trúc |
| QĐ-4 | Giọng tiếng Anh của cô giáo | Giữ Kokoro `af_heart` (khuyến nghị cũ) | **[ĐÃ CHỐT 2026-11-20]** = **Azure `en-US-AvaMultilingualNeural`, rate -10%** (thay Kokoro; thay `en-US-AnaNeural` giọng trẻ em). Video mẫu hello v3 dùng Kokoro chỉ để duyệt hình ảnh; bản sản xuất dùng Azure; chữ A dùng `<phoneme alphabet="ipa" ph="eɪ">`. Tên hiển thị trên màn gọi vẫn "Teacher Anna" (không chữ Việt) | Đổi `voice-config.json` (provider `azure`); cần sửa III (ngoại lệ giọng cô giáo) ở constitution 1.8.0 |
| QĐ-5 | Camera trước mặc định TẮT hay BẬT? | Tắt (research khuyến nghị) | **[ĐÃ CHỐT 2026-11-20]** = mặc định **BẬT** (chỉ xem trước, không ghi/lưu/gửi; vẫn cần phụ huynh đồng ý + cấp quyền CAMERA lần đầu qua Parent Gate, có công tắc tắt). **Ghi chú 2026-11-22**: xin quyền tại lúc gọi lần đầu, qua Parent Gate (người dùng yêu cầu 2026-11-22) | Cần ghi vào constitution 1.8.0 (xem Xung đột mục 4); rủi ro xao nhãng chưa có bằng chứng → đo ở SC-008; nếu thử với bé thấy xao nhãng thì đổi lại mặc định TẮT (chỉ đổi mặc định) |
| QĐ-6 | Độ dài video 3–3,5 phút? | Có | **[ĐÃ CHỐT 2026-11-20]** = chấp nhận 3,5–4,6 phút (video thực tế 213,9–278,5 s; khoảng hợp lệ manifest 150–300 s) | Đổi thời gian sản xuất/dung lượng (8 MB/phút) và ngưỡng mời gọi (độ dài + 60 s) |
| QĐ-7 | Ngân sách sản xuất: Dùng GPU Cloud Modal bằng credit free $30 (Starter, không thẻ); vượt thì hỏi lại; thuê người quay khi spike không đạt? | Dùng Modal credit free $30; vượt thì HỎI LẠI; hỏi lại trước khi thuê người | **[ĐÃ CHỐT 2026-11-20, SỬA]** = **Dùng Modal credit free $30; vượt thì hỏi lại** (vẫn KHÔNG thuê GPU trả phí nếu chưa hỏi). Bản chốt trước ("KHÔNG thuê GPU, chạy local RTX 5060 Ti") bị thay vì máy local lỗi GPU treo; video mẫu ~60 s đã xuất và được người dùng duyệt. Chi phí đo thật ~$0,00565/giây video → 6 chủ đề ≈ $7 (+20–40% sinh lại) | Vượt credit/cần GPU trả phí hoặc lai/quay thật → dừng và hỏi lại người dùng, không tự chi tiền |
| QĐ-8 | Thêm 1 câu tiếng Việt của linh vật giới thiệu cuộc gọi? | Có | **[ĐÃ CHỐT 2026-11-20]** = có câu giới thiệu VI của linh vật | Không → chỉ chuông, bớt một audio VI cần sinh |
| QĐ-9 | **Giao diện/hướng màn hình khi gọi** (video DỌC 9:16; người dùng chốt video dọc 2026-11-20 và chốt giao diện cùng ngày) | Khung dọc trong màn ngang + cue (bản trước, BỊ BỎ) | **[ĐÃ CHỐT 2026-11-20]** = khi bé nhận cuộc gọi app XOAY DỌC toàn màn hình; KHÔNG có chọn đáp án/cue chạm; làm GIỐNG VIDEO CALL THẬT nhất: video cô phủ toàn màn (`cover`), PiP bé thu nhỏ góc phải-trên (~96×128 dp, không kéo thả, không che mặt cô), thanh trên mờ (tên người gọi + đồng hồ, chỉ trang trí), nút KẾT THÚC đỏ ≥ 120dp là vùng chạm duy nhất; màn chuông giữ ngang → mờ → xoay dọc; hết video: cô vẫy tay → "Cuộc gọi đã kết thúc" 2 s → xoay ngang → bản đồ chủ đề | Đã bỏ: cue `tapChoices`, `CueLayer`, ảnh chọn, "ting"/sao trong cuộc gọi, `fit: blur|letterbox`, nút phụ trong màn gọi. Thêm: FR-021/022/023, constitution 1.8.0 (ngoại lệ chữ trang trí + xoay dọc tạm thời, mục 8 Xung đột), T288–T296 **Chốt 2026-11-21 (người dùng)**: nút hiển thị 72dp, vùng chạm 120dp; "Teacher Anna"; PiP góc phải-trên; có tiếng tút; màn kết thúc không chữ. |
**Chốt bổ sung 2026-11-20**: (i) độ phân giải sản xuất 528×960 (thay 480×832; chi phí ~2,3× và dung lượng ~1,25× đều là ước tính chưa đo, T297); (ii) xoay màn hình chỉ xoay giao diện trong app, không cảm biến, không yêu cầu cầm dọc; (iii) tên người gọi vẫn "Teacher Anna".

**Câu hỏi mở CH-1 — [ĐÃ ĐÓNG 2026-11-20]**: không cần video NGANG riêng cho tablet/màn rộng (một video dọc 9:16 cho mọi thiết bị; app xin xoay dọc; từ 2026-11-26 cách vẽ đi theo hình dạng cửa sổ: dọc hẹp `cover`, còn lại `contain`).

## Xung đột với constitution & cách giải quyết

Constitution hiện hành là v1.8.0 (đã áp dụng 2026-11-20; các mục dưới là lịch sử mâu thuẫn đã được 1.8.0 giải quyết); đề xuất chi tiết ở [research.md](research.md) R8 (v1.7.1 → 1.8.0, MINOR),
việc sửa nằm ở task T202 sau khi người dùng chốt QĐ.

1. **IX cấm code Phase 2 khi Phase 1 chưa xong** (R1.1; còn 5/162 task mở của spec 001). Giải quyết: viết spec/plan/tasks ngay (không phải code); spike
   công cụ sản xuất NGOÀI `src/` (QĐ-1 đã chốt = có, 2026-11-20); mã trong `src/` (và Spike B nếu đặt trong repo) chỉ bắt đầu sau khi Phase 1 đóng, hoặc làm trên nhánh
   prototype bỏ đi. R8: sửa IX để cho phép spike công cụ ngoài `src/`.
2. **IX mô tả Phase 2 có micro** ("dừng nói, đưa tay lên tai khi bé nói vào micro") (R1.2). Giải quyết: QĐ-2 = không micro; cử chỉ "đưa tay lên tai" chèn sẵn
   trong video (pseudo-contingent). R8: sửa mô tả IX thành "cuộc gọi video mô phỏng một chiều, video dựng sẵn (có thể do AI tạo), giả tương tác bằng
   khoảng dừng và chạm; không micro"; "áo dài" thành tuỳ chọn.
3. **III: một giọng nữ duy nhất** (R1.3). `en-US-AnaNeural` đang dùng là giọng trẻ em, không hợp cô giáo. Giải quyết: QĐ-4; R8 sửa III thêm ngoại lệ: video cô giáo
   tiếng Anh dùng một giọng nữ người lớn cố định dựng sẵn lúc build; lời mời/chuyển cảnh tiếng Việt vẫn do giọng cô Việt duy nhất.
4. **IV: không quyền ngoài mức cần thiết; cấm ghi/truyền** — tính năng cần quyền `CAMERA`. R8: cho phép duy nhất quyền CAMERA cho tính năng gọi cô, chỉ xem
   trước tại chỗ (không chụp/ghi/lưu/truyền), cấm `RECORD_AUDIO`, `uses-feature` required=false, video đóng gói sẵn, không `INTERNET`; thêm nguyên tắc "Riêng tư
   cảm biến". **Cập nhật theo QĐ-5 (2026-11-20)**: R8 viết "mặc định tắt"; nay người dùng chốt camera **mặc định BẬT**, nên bản sửa 1.8.0 MUST ghi: cảm biến
   camera "bật mặc định **khi đã được phụ huynh đồng ý và cấp quyền lần đầu qua Parent Gate**" (chưa cấp = không mở, không làm phiền bé), tắt được bất cứ lúc
   nào bằng công tắc trong khu phụ huynh, luôn có chế độ không camera tương đương, chỉ xem trước tại chỗ. Cần đo lại phản ứng của bé với self-view (không có
   bằng chứng sư phạm, nguy cơ xao nhãng — SC-008, giữ trong bảng rủi ro của plan); nếu thử với bé thấy xao nhãng thì đổi lại mặc định tắt (nguyên tắc 1.8.0
   cần cho phép cả hai giá trị mặc định mà không phải sửa lại constitution).
5. **Bổ sung ngoài R8 — cần làm rõ khi sửa constitution** (do người viết spec này phát hiện, chưa có trong R8): (a) nguyên tắc II ("hệ thống gợi ý bắt buộc
   trong mọi game", "mỗi lượt ≤ 1 phút") chỉ nên áp dụng cho game; cuộc gọi là bài thưởng/không phải game → nêu rõ ngoại lệ; (b) nguyên tắc III: tiếng "tút" kết thúc (tuỳ chọn) chỉ phát sau khi giọng cô dứt, không chồng giọng; (c) nguyên tắc I: màn cuộc gọi có hình PiP/video chiếm toàn màn không phải "vùng chạm" (vùng chạm duy nhất là nút kết thúc).
6. **I, V, quy trình QA** (R8): I — màn gọi cô không chữ trừ thanh trên trang trí (xem mục 8), vùng chạm duy nhất là nút kết thúc ≥ 120dp; V — đồng ý camera và công bố "video do AI tạo" nằm sau Parent
   Gate; mục "Quy trình phát triển & cổng chất lượng" (R8 ghi là "VIII (QA)") — tính năng có camera phải có kịch bản QA quyền (cho phép/từ chối/thu hồi) và đo nhiệt trên
   thiết bị mục tiêu.
7. **Ranh giới module** (VII): `features/teacher-call` → `games`/`core` một chiều; `core/teacher-call` không import `features`/`games`; không import chéo `games/*`.
   Điểm mở rộng `LessonEndExtension` (research 001 R14) đã có sẵn trong `src/extensions/lessonEnd.ts`. R14 của 001 nhắc VAD/RECORD_AUDIO — cần đồng bộ sau QĐ-2.
8. **Bổ sung 2026-11-20 (QĐ-9) — ghi vào danh sách sửa constitution 1.8.0** (task T202; KHÔNG sửa constitution trong đợt này):
   (a) **Hướng màn hình** — mục "Ràng buộc kỹ thuật & tài nguyên" ghi "chỉ chế độ ngang (landscape)": thêm ngoại lệ có kiểm soát "màn cuộc gọi cô giáo được xoay DỌC tạm thời (khoá `PORTRAIT_UP` lúc vào, khoá lại ngang khi rời bằng MỌI đường kết thúc; mọi màn khác vẫn ngang)"; kèm quy tắc bố cục dọc phải vừa A22 dọc ~339×753 dp, tôn trọng vùng an toàn/notch;
   (b) **Nguyên tắc I (chữ)** — ngoại lệ trang trí HẸP cho màn gọi dọc: tên người gọi ("Teacher Anna", tiếng Anh) và đồng hồ cuộc gọi tăng dần chỉ để giống cuộc gọi thật, không mang nghĩa/chỉ dẫn, không qua `ContentLabel`, không áp sàn cỡ chữ ≥ 48sp; mọi chữ khác vẫn bị cấm;
   (c) **Nguyên tắc I (vùng chạm)** — nút KẾT THÚC đỏ (vùng chạm ≥ 120dp, hiển thị 72dp, chạm đơn) là vùng chạm DUY NHẤT của màn gọi; màn gọi không hiện nút phụ (nhà/Back/phụ huynh) nên được miễn quy tắc "nút phụ" ở góc; PiP/video/thanh trên không nhận chạm;
   (d) **Nguyên tắc V (chống thoát)** — thoát giữa cuộc gọi bằng nút kết thúc chạm đơn (bài thưởng, không phạt) thay cho nút phụ giữ-để-kích-hoạt; Back phần cứng vẫn bị chặn;
   (e) **Nguyên tắc III** — tiếng "tút" kết thúc (sfx ≤ 0,5 s) chỉ phát khi không có giọng; chuông dừng trước khi xoay;
   (f) immersive + giữ sáng màn hình trong cuộc gọi (đã có `useKeepAwake`/ẩn thanh điều hướng toàn app; chỉ cần ghi rõ thanh trạng thái cũng ẩn).
