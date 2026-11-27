# Contract: UI vùng của bé (Child Zone UX rules)

Áp dụng cho `src/features/child-zone/**`, `src/features/lesson/**`, `src/games/**`. Kiểm tra bằng lint + test + checklist review.
Theo constitution v1.5.0 nguyên tắc I: **không chữ chỉ dẫn, không chữ tiếng Việt; chỉ chữ nội dung tiếng Anh** của mục đang học.

## Màn hình

| Màn | Thành phần được phép | Âm thanh |
|---|---|---|
| Splash | Biểu tượng app động, nền trong suốt đặt thẳng trên tranh `meadow` (không thẻ, không ô nền): 3 khối A-1-B chạy vòng tròn như đang tải (chữ luôn đứng thẳng), vòng sáng đứng yên (người dùng yêu cầu 2026-11-27) | nhạc ngắn + "Học cùng Bánh Bao!" |
| Lobby (sảnh) | Mỗi trang 3 thẻ (6 chủ đề + thẻ album = 7 thẻ, chia 3 trang) + nút "trang tiếp" lớn (vuốt ngang, KHÔNG lặp vòng: trang đầu chỉ vuốt tới, trang cuối chỉ vuốt lui, trang giữa cả hai; thẻ lẹm mờ chỉ ở phía có trang — Quyết định người dùng 2026-11-20); tự mở trang có chủ đề gợi ý; nền tranh `meadow` (không linh vật); nút phụ huynh nhỏ ở góc. **Cúp chủ đề** ở góc thẻ chủ đề: mờ (≈ 35% opacity, xám) khi chưa xong, sáng + lấp lánh khi hoàn thành (FR-034); chỉ là biểu tượng | chào theo buổi; chạm thẻ → tên chủ đề EN + intro VI |
| Topic | Mỗi trang 3 ô bài dạng "đảo/ô" lớn + nút trang tiếp; mỗi ô có 0–3 sao (icon, theo `bestStars`); tự mở trang có bài gợi ý, mũi tên chỉ bài gợi ý. **Ô review** (bài cuối của chủ đề): xếp **chung như thẻ khác, liền mạch sau các bài thường** (không đệm, không trang riêng; vd 4 bài + review = trang 1: 3 thẻ, trang 2: bài 4 + review), cùng cỡ ô thường (`REVIEW_SCALE = 1`), hình cúp/rương + thumbnail ghép ảnh các mục review (lưới 2×2, tối đa 4 ảnh, RGBA). Quyết định người dùng 2026-11-20: review xếp chung như thẻ khác, không đệm/không trang riêng. **Tự lật trang** khi quay về từ bài làm trang đó xong hết và còn trang sau: sao nhún lần lượt, chờ ≈ 1,6 s, lật êm ≈ 0,75 s; bé vuốt/chạm thì bỏ (chi tiết và điều kiện: spec.md FR-001, yêu cầu người dùng 2026-11-26; mã: `topic/useAutoAdvance.ts`). Sảnh và album không tự lật | chạm ô → tên EN của thumbnail / cô giáo chào bài |
| Lesson / Game | Cảnh + vật chơi, nút nhà + nút Back (giữ) góc trên trái; **3 icon sao nhỏ** ở trên giữa cho biết tiến độ G1–G3 (chỉ biểu tượng, không tính vùng chạm) | theo game |
| Transition (giữa 2 game) | ≈ 2 giây: sao bay vào hàng sao + tia lấp lánh, nền `play`; không nút; không chữ | `sfx/round-win` (không lời) |
| Celebration (sau G3) | Pháo giấy, sao lớn ở giữa, sticker bay vào album, nút "tiếp" lớn (mũi tên phải); nếu hoàn thành chủ đề: cúp lớn bay lên thẻ chủ đề | `sfx/celebrate` / `sfx/trophy-fanfare` (không lời) |
| Sticker album | Mỗi trang 3 sticker lớn (ô trống mờ) + nút trang tiếp | chạm → tên EN |
| Rest (hết giờ) | Trời đêm có trăng và sao, không nhân vật, không có nút cho bé | "Bánh Bao nghỉ ngơi nhé, mai mình chơi tiếp!" |

## Quy tắc bắt buộc

1. **Không `<Text>` ngoài `ContentLabel`** (lint rule `no-raw-text-in-child-zone`, **giữ nguyên**): mọi chữ trong
   child zone chỉ được render qua `ui-kit/ContentLabel`, và `ContentLabel` chỉ nhận một `LearningItem` — không nhận chuỗi tự do.
   Không có chữ hướng dẫn, không có chữ tiếng Việt, không có số đếm/điểm tuỳ ý (số hiện ra phải là `value` của mục `number`).
2. **ContentLabel** (`src/core/ui-kit/ContentLabel`):
   ```ts
   interface ContentLabelProps {
     item: LearningItem;
     field: 'en' | 'letter' | 'value' | 'phrase';   // chọn trường nào của item để hiện
     highlight?: boolean;                            // true khi audio của chính mục này đang phát
   }
   ```
   Component tự áp dụng (game không truyền style/cỡ):
   - **Hoa–thường**: `en` (word/number) → viết thường ("apple", "three"); `phrase` → giữ đúng chữ trong dữ liệu ("Hello!");
     `letter` → cặp hoa–thường "A a" (suy ra từ `item.letter`); `value` → chữ số ("3").
   - **Cỡ chữ**: ≥ 48sp cho từ/cụm từ; **chữ cái đơn / chữ số đơn ≥ 160sp** (FR-033), **không co nhỏ hơn** kể cả trên màn
     ≤ 360dp cao (quyết định D3, research.md R18: giữ 160sp). Cách đạt trên màn thấp: bố cục chỉ hiện 1–2 chữ/số lớn cùng
     lúc, tăng khoảng trống và giảm kích thước hình phụ (không co chữ).
     **Ngoại lệ HẸP (QUYẾT ĐỊNH NGƯỜI DÙNG 2026-11-20)**: nhãn dưới thẻ của game `memory-match` MIỄN sàn cỡ chữ
     (160sp chữ/số đơn, 48sp từ): nhãn có chiều rộng CỐ ĐỊNH đúng bằng ô thẻ (`ContentLabel fitWidth`), chữ tự co để
     vừa một dòng, không highlight bằng scale, để nhãn không bao giờ đẩy thẻ lẹm ra rìa. Các game khác giữ nguyên.
   - **Tương phản ≥ 4.5:1**: chữ luôn nằm trên tấm nền bo tròn (pill) màu kem/trắng, chữ nâu đậm; hai màu lấy từ `theme`
     và có unit test tính tỉ lệ tương phản WCAG ≥ 4.5 cho mọi cặp màu cho phép (kể cả trạng thái highlight).
   - **Font**: tròn, sans-serif (Baloo 2 / Nunito).
   - **Highlight**: khi `highlight` true → phóng nhẹ (scale 1 → 1.12, 150 ms) + viền sáng; về lại khi audio xong. Game lấy
     trạng thái từ `useSpeakingItem()` (engine, đồng bộ với `api.sayItem`) nên nhãn nổi **đúng lúc** giọng đọc từ đó.
   - **Chặn ký tự có dấu**: nếu chuỗi cần hiển thị không khớp `^[A-Za-z0-9 '!?.,-]+$` thì **không render** (trả `null`) và
     ghi log dev; test đơn vị: "từ chối ký tự có dấu" (vd `en: 'mèo'`) + `content:validate` quy tắc 6.
3. **Ngân sách nhãn**: tối đa **1 nhãn cho mỗi mục** và **≤ 4 nhãn trên mỗi màn hình** (kể cả game memory-match 4 thẻ); **ngoại lệ game `count` (đếm tới 10): ≤ 10 nhãn số**, vẫn ≤ 1 nhãn/mục.
   Thực thi bằng `LabelBudgetContext` ở `ui-kit` (ngân sách mặc định 4, `count` nới lên 10; đếm `ContentLabel` đang mount; quá ngưỡng → lỗi ở `__DEV__`/test,
   tự ẩn nhãn thừa ở release). Mỗi game chỉ hiện nhãn khi cần (đối chiếu cột "Hiển thị chữ" ở FR-005).
4. **Khi nào hiện chữ** (theo FR-005): `find-it`/`shadow-match`/`feed-mascot`/`drag-match`/`jigsaw`/`memory-match` hiện nhãn
   **sau khi chọn đúng / ghép đúng / thẻ lật mở**, không hiện trước để bé không phải đọc để trả lời; riêng `find-it`:
   từ vựng chỉ hiện sau khi chọn đúng, còn với **chữ cái/số (D12)** chữ chính là nội dung nên hiện trên các thẻ lựa chọn
   (≤ 3 nhãn, trong ngân sách ≤ 4; để giữ ≥ 160sp ở màn 360dp cao, `find-it` chữ/số dùng `choices: 2`, tối đa 2 chữ lớn).
   `tap-to-hear`/`talk-scene`/`trace-letter`/`count` hiện chữ gắn với mục đang đọc;
   `pop-balloons`: chữ cái/số in sẵn trên bóng (là nội dung), từ hiện sau khi bóng nổ; `video`: cho phép chữ nội dung tiếng Anh (từ/glyph, vd lời bài hát), KHÔNG có chữ hướng dẫn/tiếng Việt (FR-003/FR-033; quyết định 2026-11-19, xem spec Clarifications).
5. **Kích thước**: `BigTouchable` min 96dp; nút chính 120dp; khoảng cách 24dp; vật trong game ≥ 140dp.
6. **Tối đa 4 vùng chạm tương tác trên mọi màn** (không tính nút nhà/Back/phụ huynh). `ui-kit/PagedChoices`
   (3 mục + nút trang tiếp; vuốt ngang KHÔNG lặp vòng, thẻ lẹm chỉ ở phía có trang — Quyết định người dùng 2026-11-20) chỉ dùng cho **sảnh, danh sách bài/bản đồ chủ đề, album** khi có > 3 mục;
   cảnh trong game được tối đa 4 vật chạm cùng lúc và chia nhiều cảnh/lượt nếu nhiều hơn (không phân trang).
   Không dùng cuộn/vuốt.
7. **Phản hồi chạm**: scale 0.92 → 1.08 → 1 trong 250ms + âm `sfx/tap`.
8. **Mũi tên**: Lottie, màu vàng/cam viền trắng, nhấp nháy ~1.5Hz (an toàn, < 3Hz), luôn
   chỉ vào trung tâm vùng đích.
9. **Màu & tương phản**: nền pastel ít chi tiết; vật chơi có viền/bóng tách nền; không đỏ chói nhấp nháy.
10. **Ngoại lệ nút phụ (nút nhà + nút Back điều hướng + nút phụ huynh)**: là nút dành cho người lớn, chủ ý NHỎ để màn tập trung vào nội dung chính của bé.
    - Không tính vào giới hạn ≤ 4 vùng chạm và được phép nhỏ hơn 96dp (không áp dụng 96/120dp).
    - Kích thước hiển thị: nút nhà 48dp (icon 28dp, giữ 2s, góc trên trái, độ mờ 60%); nút Back 48dp (icon 28dp, giữ ~1s, cạnh nút nhà, KHÔNG có khoảng cách tối thiểu giữa các nút phụ (`NAV_BUTTON_GAP` = 12dp, hitSlop được phép chồng; nhà giữ 2s/back giữ 1s nên không nhầm), về màn trước: Game/Lesson→Topic, Topic/Album→Lobby, Celebration→Topic; Lobby không có); nút phụ huynh 40dp (icon 24dp, giữ 3s, góc trên phải, độ mờ 40%); `hitSlop` 12dp mỗi phía. Hằng số: `theme.aux`.
    - Đặt ở góc, tách xa nút/vật chính của bé ≥ 24dp (kể cả vùng hitSlop).
    - Chống chạm nhầm: vẫn là `HoldButton` giữ-để-kích-hoạt (có vòng tiến trình); một lần chạm/lướt qua không kích hoạt.
11. **Nút phụ huynh**: icon ổ khoá nhỏ 40dp (hitSlop 12dp), góc trên phải, độ mờ 40%, giữ 3s (chi tiết ngoại lệ ở quy tắc 10).
12. **Hướng & kích thước** (cập nhật 2026-11-26, FR-035): mặc định landscape; mọi số dp/sp là **dp logic** trên mặt phẳng
    tham chiếu **Galaxy A22 ~800×360dp** (chiều cao là ràng buộc chặt nhất; ở cỡ này không cuộn: ô chọn + khoảng cách + lề dọc ≤ 360dp).
    - **Sân khấu ảo** (`ui-kit/viewport`): hệ số = min(rộng/800, cao/360) kẹp 0,5–2; mặt phẳng logic ≥ 800×360. Code trong `src/` lấy cỡ
      bằng `useViewport()`/`useScreenMetrics()`; `gestureState`, `pageX/Y`, `measureInWindow` MUST đổi qua `toStage*`
      (`locationX/Y`, `onLayout` đã là dp logic). Lint cấm `useWindowDimensions`/`Dimensions`.
    - **Khung nội dung** (`computeMetrics`): `margin` tới khung chơi (cao ≤ max(316, 0,68×rộng), rộng ≤ max(752, 2,6×cao), căn giữa);
      `edge` là lề an toàn sát mép thật (tối thiểu 24dp hai bên, 16dp trên/dưới) cho nút góc, HUD. Nền tràn kín màn.
    - Hàng thẻ căn giữa phần dưới dải nút (`centredRowTop`); ảnh nền có chi tiết ở một mép khai `anchor` (vd cầu gỗ game câu cá).
    - Đổi cỡ giữa lượt: vật tính lại theo sân mới (vật đã đặt đúng đi theo đích), KHÔNG dựng lại cây app; ẩn lại thanh hệ thống.
      View `flex: 1` có padding theo cỡ màn MUST kèm `flexShrink: 1` (nếu không, cửa sổ thấp đi thì giữ chiều cao cũ).
    - Vùng chạm không sát mép dưới/hai bên (tay bé cầm máy).
    Các kích thước (`choiceSizeFor`, `fitRowSize`, vật chơi) tính theo **cả chiều rộng và chiều cao** vùng chơi.
    Thang vật chơi: ưu tiên ≥ 140dp nhưng giảm có kiểm soát nếu thiếu chỗ (không dưới 96dp). **Chữ/số đơn không co dưới 160sp**
    (FR-033, quy tắc 2): màn 360dp cao chỉ hiện 1–2 chữ/số lớn, nhường chỗ bằng khoảng trống/giảm hình phụ.
    Lưới thẻ memory-match (4 thẻ) và tờ ghép jigsaw/trace-letter cũng phải vừa 360dp cao kèm hàng 3 icon sao.

## Kiểm thử quy tắc chữ

| Kiểm tra | Cách |
|---|---|
| Không `<Text>` ngoài ContentLabel | ESLint `no-raw-text-in-child-zone` (giữ) |
| Chữ nội dung hợp lệ | `content:validate` quy tắc 6 + unit test ContentLabel từ chối ký tự có dấu |
| Cỡ & tương phản | unit test `ContentLabel` (cỡ ≥ 48/160sp; tỉ lệ tương phản ≥ 4.5) |
| ≤ 1 nhãn/mục, ≤ 4 nhãn/màn (count ≤ 10) | `LabelBudgetContext` + test render từng game |
| Highlight đồng bộ giọng | component test: `sayItem` → `highlight` true trong khoảng audio |
| `find-it` ẩn chữ trước khi đúng (từ vựng) | component test: nhãn chưa có → chọn đúng → nhãn xuất hiện; với chữ cái/số (D12) chữ hiện sẵn trên thẻ lựa chọn (≤ 3 nhãn) |
| Chữ/số đơn ≥ 160sp trên màn 360dp cao | component test render ở 800×360dp: không có nhãn đơn < 160sp |
| Nhiều cỡ màn (FR-035) | `tests/unit/responsive.test.tsx` (13 cỡ cửa sổ, bố cục game, chạm/kéo khi phóng), `tests/unit/sim` (chơi hết trên sân bè/cao + đổi cỡ giữa lượt), `npm run qa -- --sizes` trên máy ảo (R1–R3 + sàn 72dp vật lý) |
