# Nghiên cứu: bỏ gom nhóm chủ đề, đưa mọi bài học ra một hàng (2026-11-28)

## 1. Hiện trạng (số liệu thật)

- 6 chủ đề (`content/topics.json`): hello 6, animals 5, fruits-food 4, things-toys 4, numbers 6, alphabet 10 → **35 bài**, trong đó **6 bài review** (`<topicId>-review`, luôn cuối chủ đề).
- Luồng: Lobby (thẻ chủ đề + thẻ Album, 3 thẻ/trang) → TopicMap (3 bài/trang, thẻ "gọi cô" cuối chủ đề) → Game/Lesson → Celebration → quay lại TopicMap.
- Gắn chặt với "chủ đề" (cần xử lý khi gộp):
  | Thứ | Nơi | Ý nghĩa |
  |---|---|---|
  | Màu nền ô bài | `topic.color` | nhận biết chủ đề bằng màu |
  | Giọng đọc tên + giới thiệu chủ đề | `TopicMap` (mount) | định hướng cho bé khi vào chủ đề |
  | Cúp chủ đề | `Lobby.Trophy`, `isTopicCompleted` | phần thưởng hoàn thành chủ đề (FR-034) |
  | Chấm tiến độ trên thẻ | `TopicProgressDots` | tiến độ theo chủ đề |
  | Ô gọi cô | `CallTile` (cuối TopicMap, mở sẵn, không khoá theo giờ (từ 2026-11-29)) | phần thưởng video |
  | Nhớ trang + tự lật trang | `pageMemory`, `useAutoAdvance` | quay lại đúng trang, lật khi trang xong |
  | Back/Home | `backTarget` (Game→Topic→Lobby) | luồng điều hướng 3 tầng |
  | Gợi ý bài kế | `nextSuggested(orderedLessonIds)` | đã là danh sách phẳng, theo thứ tự chủ đề |
  | Review | `<topic>-review` ghép ảnh của chủ đề | ôn bài trong chủ đề |

Điểm thuận lợi: `orderedLessonIds()`, `nextSuggested`, `PagedChoices`, `usePaging(total, suggestedIndex)` đã làm việc trên danh sách phẳng, nên lõi phân trang/gợi ý không phải đổi.

## 2. Ba cách hiểu "một hàng" và đề xuất

**A. Một dải cuộn ngang vô hạn (carousel liên tục).** Đúng nghĩa "một hàng" nhưng phá nguyên tắc hiến pháp I (chỉ chạm + kéo đơn giản, ≤ 4 lựa chọn/màn, phân trang cố định 3 thẻ) và nguyên tắc "không vuốt" → **không khuyến nghị**.

**B. Giữ phân trang 3 thẻ/trang nhưng gộp 35 bài thành MỘT danh sách phẳng, bỏ màn Topic (khuyến nghị).**
- Lobby = danh sách phẳng 35 bài (+ Album ở cuối hoặc nút phụ), ~12 trang. Mũi tên trang trước/sau như hiện tại.
- Giữ nhận biết chủ đề bằng **màu nền thẻ + ảnh đại diện** (đã có `topic.color`), các bài cùng chủ đề đứng liền nhau → bé thấy "cụm màu" tự nhiên, không cần màn trung gian.
- Bỏ một tầng điều hướng: Back từ Game/Celebration → Lobby; Lobby vẫn không có Back; Home và Back thành cùng đích (cân nhắc giữ Home ở Game, bỏ Back thừa ở Celebration/Album nếu đích trùng).
- Mở trang đầu tại trang chứa bài gợi ý (đã có `usePaging(..., suggestedIndex)`), nhớ trang trong phiên (tái dùng `pageMemory` với khoá duy nhất).

**C. Giữ Lobby theo chủ đề nhưng thêm chế độ "tất cả bài" (hai chế độ).** An toàn nhất về hồi quy nhưng tăng độ phức tạp và không đúng ý "bỏ gom nhóm".

→ Chọn **B**, triển khai theo giai đoạn để dễ hoàn nguyên.

## 3. Quyết định cần chốt khi làm B

1. **Giọng đọc tên/giới thiệu chủ đề**: không còn màn Topic để mount. Phương án: phát khi trang đầu tiên của một cụm chủ đề hiện ra (hoặc khi bé chạm bài đầu của chủ đề), hoặc bỏ phần giới thiệu, chỉ giữ giọng tên bài. Khuyến nghị: chỉ phát tên chủ đề (nameVoiceEn) khi bé lật vào trang chứa bài đầu của chủ đề mới, tối đa 1 lần/phiên/chủ đề.
2. **Cúp chủ đề (FR-034)**: đặt cúp lên **thẻ review** của chủ đề (bài cuối cụm) — sáng khi `isTopicCompleted`. Bỏ `TopicProgressDots`; tiến độ nằm ở hàng sao dưới mỗi bài (đã có).
3. **Ô gọi cô**: trở thành thẻ chen ngay sau bài review của chủ đề (đúng chỗ cũ, tính vào danh sách phẳng → 41 thẻ, ~14 trang). (Điều kiện khoá ô đã bỏ từ 2026-11-29.)
4. **Sao/tự lật trang**: `isPageDone`/`useAutoAdvance` đã tính theo trang — chỉ cần chạy trên danh sách phẳng; trang có thẻ thuộc hai chủ đề vẫn hợp lệ.
5. **Thứ tự & mở khoá**: bài mở tự do (không khoá tuần tự) như hiện nay; `nextSuggested` đã dùng thứ tự phẳng.
6. **Thẻ chủ đề cũ (icon chủ đề, màn Topic, `Trophy` trên thẻ chủ đề)**: bỏ; icon chủ đề dùng làm "thẻ ngăn" tuỳ chọn? Khuyến nghị **không** thêm thẻ ngăn (tăng số thẻ, bé 4 tuổi dễ nhầm với bài).
7. **Phân biệt cụm khi chuyển trang**: thêm dải màu viền/nền của scene theo chủ đề của thẻ giữa trang để bé biết đang ở cụm nào (không chữ, theo hiến pháp).

## 4. Phạm vi thay đổi (ước lượng)

| Hạng mục | File chính | Việc |
|---|---|---|
| Danh sách phẳng | `Lobby.tsx`, `buildCards` | thay `topics` bằng `orderedLessons` (+ call tile + album) |
| Thẻ bài | tách `LessonCard` từ `TopicMap.tsx` dùng lại ở Lobby | màu theo `topic.color`, sao, vòng gợi ý, thẻ review |
| Điều hướng | `app-shell/navigation.ts`, `App.tsx` | bỏ route `Topic`; `backTarget`: Game/Celebration→Lobby |
| Giọng chủ đề | `Lobby` (hook theo trang) | phát nameVoice khi vào cụm mới |
| Cúp | `Trophy` chuyển sang thẻ review | |
| Trang nhớ/tự lật | `pageMemory`, `useAutoAdvance` | khoá một (`'lobby'`) |
| Test | `topic-*.test.tsx`, `nav-back`, `holdBackButton`, `lobby*`, QA scenarios/Maestro | viết lại theo luồng phẳng |
| Spec/hiến pháp | spec FR-002/003/009/011, ui-child-zone, constitution (I, "Lobby không có Back") | chốt đổi spec |

Rủi ro: (a) 14 trang → bé khó tìm bài (giảm bằng mở đúng trang gợi ý + màu cụm); (b) QA/Maestro phụ thuộc `topic-<id>` testID cần viết lại; (c) mất giọng giới thiệu chủ đề nếu bỏ.

## 5. Lộ trình đề xuất

1. Spec: chốt quyết định mục 3 (1, 2, 3, 6) rồi cập nhật spec/contract.
2. Tách `LessonCard`, dựng Lobby phẳng sau cờ (`FLAT_LOBBY`), giữ Topic để so sánh.
3. Chuyển điều hướng + test; chạy `npm run qa`, xem `sheets/` ở màn 800×360 và màn lớn.
4. Gỡ cờ, xoá `TopicMap`/route `Topic` khi QA đạt.
