<!--
Sync Impact Report
- Chỉnh 2026-11-29 (người dùng yêu cầu "Bỏ khóa theo giờ", không đổi phiên bản): ô gọi cô trên bản đồ chủ đề không khoá theo giờ chơi; cuộc gọi đang diễn ra được tính là "lượt hiện tại" và chạy hết rồi mới vào màn nghỉ (V).
- Version change: 2.3.0 → 2.4.0 (MINOR, 2026-11-27, người dùng quyết định chia sẻ công khai mã nguồn và APK trên GitHub)
- Modified: phần mở đầu (bỏ "không phát hành công khai"). Điều kiện (a) ở research 002 R14: chưa rà lại pháp lý, người dùng chấp nhận.

Bản trước:
- Version change: 2.2.0 → 2.3.0 (MINOR, 2026-11-27, người dùng yêu cầu lời thoại gọi bé là "con" thay cho "Bánh Bao")
- Modified: III (cô giáo gọi bé là "con"), VIII ("Bánh Bao" vẫn là tên bé và tên app nhưng lời thoại không gọi tên).
- Cần đồng bộ (đã làm): content/voice/vi.json + âm thanh, assets/CREDITS.json.

Bản trước:
- Version change: 2.1.0 → 2.2.0 (MINOR, 2026-11-26, người dùng yêu cầu hỗ trợ nhiều kích thước màn hình, giao quyền tự quyết spec)
- Modified: I (thêm "Đơn vị đo": mọi mức dp/sp tính trên mặt phẳng logic 800×360, kèm sàn vật lý 72dp cho vùng chạm ở cỡ cửa sổ được
  hỗ trợ); Ràng buộc kỹ thuật (bỏ "chỉ ngang / một cỡ máy": thêm mục "Nhiều kích thước màn hình"; ngoại lệ hướng màn hình của màn gọi
  chuyển thành bố cục đi theo hình dạng cửa sổ).
- Cần đồng bộ (đã làm): specs/001 (spec.md, plan.md, tasks.md, contracts/ui-child-zone.md), specs/002 (spec.md, plan.md), tests/qa/README.md.
- Deferred TODOs: chất lượng/bố cục video cô giáo trên màn lớn để mốc sau (người dùng sẽ xem xét riêng); thử trên tablet thật.

Bản trước:
- Version change: 2.0.0 → 2.1.0 (MINOR, 2026-11-26, người dùng chấp nhận toàn bộ đề xuất specs/003-game-engine-new-games)
- Modified: I (ngoại lệ HẸP cỡ chữ trên vật của game nhiều vật; ngoại lệ HẸP 8 chấm/8 nhãn của `connect-dots`); II (thêm "Chuyển động không gây áp lực"; bài review dùng tập
  game ôn tập); VI (đổi áo bằng params; luật chống trùng loại game); Ràng buộc kỹ thuật (thêm React Native Skia).
- Cần đồng bộ (đã làm): specs/001 (spec.md FR-005, contracts/game-engine.md, contracts/content-manifest.md, research.md ma trận),
  specs/003/research.md mục 9.
- Deferred TODOs: thử 12 game mới với bé (nhất là drive-path, stack-tower).

Bản trước:
- Version change: 1.10.0 → 2.0.0 (MAJOR, 2026-11-26, người dùng yêu cầu nâng cấp toàn diện và giao quyền tự quyết spec: định nghĩa lại
  nguyên tắc II, III, VIII)
- Modified principles:
  - II: gợi ý khi để yên chỉ còn MỘT lời nhắc bằng giọng cho mỗi màn chơi (5s) + gợi ý hình im lặng (8s hoặc sau 2 lần sai); bỏ mốc 20s
    hỏi han; thêm cấm app tự chơi hộ (tự kéo/tự ghép/tự chọn, bàn tay mẫu diễn trên đáp án). Phản hồi khi xong một màn chơi là âm thanh
    chúc mừng không lời.
  - III: bỏ lời giới thiệu, hướng dẫn mẫu (tutorial), lời chuyển cảnh và lời gọi bé khi chờ; vào màn chơi là nghe ngay nội dung của lượt,
    không lời nào bị ngắt.
  - VIII: BỎ linh vật (gây phân tâm); không nhân vật dẫn dắt trong vùng của bé; nền là tranh đứng yên. "Bánh Bao" là TÊN BÉ và tên app.
  - Quy trình: thêm cổng QA nhanh (`npm run qa`) cho vòng làm việc hằng ngày; bộ Maestro đầy đủ dành cho đợt phát hành.
- Cần đồng bộ (đã làm): specs/001-learning-games-mvp (spec.md, contracts/game-engine.md, contracts/ui-child-zone.md,
  contracts/content-manifest.md, qa/rubric.md), specs/002-teacher-video-call/spec.md, CLAUDE.md, tests/qa/README.md.
- Deferred TODOs: đo "bé có chơi tiếp được khi không còn tutorial" ở lần thử với bé.

Bản trước:
- Version change: 1.9.0 → 1.10.0 (MINOR, 2026-11-26, người dùng yêu cầu: bỏ lời khen giọng nói cuối bài, thay bằng hiệu ứng âm thanh chúc mừng; cho phép thẻ Show-and-Tell đồng bộ lời cô trong màn gọi video cô giáo)
- Modified principles:
  - II & III: bỏ lời khen/chúc mừng bằng giọng nói ở cuối bài học và bài review (`vi/celebrate*`, `vi/trophy-celebrate`, `vi/review-outro`, `lesson.script.outro`); thay bằng hiệu ứng âm thanh chúc mừng tươi vui (`sfx/celebrate` khi xong bài, `sfx/trophy-fanfare` khi hoàn thành chủ đề nhận cúp). Giữ nguyên giọng cô giáo tiếng Việt cho lời chào, chỉ dẫn, nhắc nhẹ khi sai, gợi ý, gọi bé khi chờ (idle), hướng dẫn mẫu (tutorial), chuyển cảnh, báo hết giờ, chúc ngủ ngoan (rest) và lời mời cuộc gọi đến.
  - I & II (ngoại lệ hẹp Teacher Call Show-and-Tell Props): cho phép hiện thẻ hình minh hoạ Show-and-Tell đồng bộ theo lời nói của cô Anna trong cuộc gọi dọc (ảnh từ vựng chuẩn trong gói + nhãn tiếng Anh qua `ContentLabel`/thẻ gọn tuỳ chọn + màu chủ đề; chạm vào thẻ chỉ kích hoạt hiệu ứng nảy/lấp lánh thuần thị giác — KHÔNG chấm đúng/sai, KHÔNG phát âm thanh cạnh tranh giọng cô, KHÔNG phạt).
- Cần đồng bộ: `specs/001-learning-games-mvp/{spec.md,contracts/game-engine.md,contracts/content-manifest.md}`, `specs/002-teacher-video-call/{spec.md,data-model.md,contracts/teacher-call-manifest.md}`, `tools/gen-sfx/index.ts`, `assets/audio/sfx/{celebrate,trophy-fanfare}.m4a`, `Celebration.tsx`, `LessonPlayer.tsx`, `LegacyGameRoute.tsx`.
- Deferred TODOs: none

Bản trước:
- Version change: 1.8.0 → 1.9.0 (MINOR, 2026-11-24, người dùng yêu cầu: nút Home và Back hơi xa nhau)
- Modified: nguyên tắc I, ngoại lệ "nút phụ": BỎ khoảng cách tối thiểu giữa các nút điều hướng phụ với nhau (nhà/Back/phụ huynh).
  GIỮ: khoảng cách ≥ 24dp giữa các vùng chạm chính của bé; nút phụ cách nút/vật chính ≥ 24dp (kể cả hitSlop).
- Cần đồng bộ (đã làm): layout.ts NAV_BUTTON_GAP=12, NAV_RESERVE=144; contracts/ui-child-zone.md quy tắc 10; spec.md FR-010; tests/qa/CHANGELOG.md.

Bản trước:
- Version change: 1.7.1 → 1.8.0 (MINOR: thêm ngoại lệ/nguyên tắc cho Phase 2 "cô giáo gọi video" — spec 002)
- Chỉnh 2026-11-22 (người dùng yêu cầu "cho chữ nhỏ lại và trên một dòng", không đổi phiên bản): game `drag-match` thêm vào ngoại lệ HẸP `fitWidth` như memory-match (nhãn co vừa một dòng, chữ 24sp, miễn sàn 48sp); mọi game khác giữ nguyên. Sửa mục "Quy tắc hiển thị chữ nội dung" và checklist "Giao diện bé".
- Chỉnh 2026-11-22 (người dùng yêu cầu, không đổi phiên bản): Đồng ý camera + nhãn AI + hộp thoại quyền OS có thể xuất hiện NGAY TRONG luồng cuộc gọi lần đầu (trước khi video chạy), nhưng CHỈ sau Parent Gate (bé không tự bấm được; có nút "để sau" không chữ, hết giờ cổng thì cuộc gọi tiếp tục không camera). Sửa 2 chỗ: "không hiện hộp thoại quyền cho bé" và "bé không bao giờ thấy" (Nguyên tắc IV và V). Khu phụ huynh vẫn giữ công tắc/ CameraSettings để đổi sau.
- Chỉnh 2026-11-21 (người dùng duyệt, không đổi phiên bản): nguyên tắc I ghi "nút KẾT THÚC ≥ 120dp" nay hiểu là VÙNG CHẠM ≥ 120dp; kích thước HIỂN THỊ 72dp (nhỏ lại 40%, giữ vùng chạm 120dp bằng Pressable bọc). Chỉ sửa chỗ mâu thuẫn.
- Ngày: 2026-11-20. Người dùng ĐÃ DUYỆT bản sửa này (đề xuất ở specs/002-teacher-video-call/research.md R8;
  quyết định QĐ-5 camera bật mặc định sau Parent Gate, QĐ-9 xoay dọc + giao diện video call thật, không cue).
- Modified principles: I (ngoại lệ chữ trang trí HẸP: tên người gọi + đồng hồ cuộc gọi; nút KẾT THÚC đỏ (vùng chạm ≥ 120dp, hiển thị 72dp)
  là vùng chạm duy nhất của màn gọi; màn gọi không chữ nào khác, mọi chạm luôn đúng); II (cuộc gọi không phải game:
  miễn gợi ý 5s/8s/20s và "lượt ≤ 1 phút"); III (ngoại lệ giọng cô giáo tiếng Anh người lớn dựng sẵn; tiếng "tút"
  kết thúc chỉ phát khi không có giọng); IV (quyền CAMERA duy nhất, cấm RECORD_AUDIO, uses-feature required=false,
  thêm mục "Riêng tư cảm biến"); V (lối thoát bằng nút kết thúc; đồng ý camera + nhãn "video do AI tạo" sau Parent
  Gate); IX (Phase 2 = cuộc gọi một chiều KHÔNG micro, áo dài tuỳ chọn, spike công cụ ngoài src/ được phép trước khi
  Phase 1 đóng; bỏ nhắc tai nghe mic/nhảy múa/dừng nói khi bé nói vào mic); mục "Ràng buộc kỹ thuật" (ngoại lệ xoay
  DỌC tạm thời của màn gọi, khoá PORTRAIT_UP, mọi đường kết thúc khoá lại ngang); mục "Quy trình" (QA quyền camera +
  đo nhiệt/pin trên thiết bị mục tiêu).
- Added sections: none (thêm mục con "Riêng tư cảm biến" trong IV)
- Removed sections: none
- Cần đồng bộ: specs/001-learning-games-mvp/research.md R14, spec.md FR-029 + Assumptions, tasks.md (đã làm T203);
  specs/002-teacher-video-call/plan.md (bảng Constitution Check), tasks.md (T201–T205).
- Deferred TODOs: none

Bản trước:
- Version change: 1.7.0 → 1.7.1 (PATCH: ngoại lệ hẹp về cỡ chữ nhãn thẻ memory-match)
- Quyết định người dùng 2026-11-20: nhãn dưới thẻ của game memory-match có chiều rộng đúng bằng ô thẻ,
  chữ tự co vừa một dòng, miễn sàn cỡ chữ (≥ 48sp / ≥ 160sp chữ-số đơn) vì chữ to đẩy thẻ lẹm ra rìa.
- Modified: mục "Quy tắc hiển thị chữ nội dung" và checklist "Giao diện bé" thêm ngoại lệ HẸP chỉ cho game
  memory-match; mọi game khác giữ nguyên.
- Cần đồng bộ: contracts/ui-child-zone.md, game-engine.md, tasks.md (D13), qa/rubric.md R6, checklists/requirements.md.

Bản trước:
- Version change: 1.6.0 → 1.7.0 (MINOR: đổi quy định phản hồi khi chọn đúng — không phải chỉ diễn đạt lại)
- Quyết định người dùng 2026-11-20: thay lời khen từng lần đúng bằng tiếng ting.
- Modified principles: II — chọn đúng → MỘT tiếng chuông "ting" (sfx) + hình ✓/sao, < 300ms, không
  còn lời khen bằng giọng nói cho từng lần đúng; lời chúc mừng bằng giọng nói chỉ còn ở màn ăn mừng
  cuối bài/trophy (giữ nguyên: boing + nhắc nhẹ khi sai, màn chuyển). III — chỉnh phần "giọng nói là
  giao diện" cho khớp (lời nói còn lại vẫn tiếng Việt, một giọng nữ; không dùng chữ làm kênh duy
  nhất). Checklist review UI: "phản hồi tích cực khi đúng (ting + hình)".
- Cần đồng bộ: spec.md (FR/SC liên quan lời khen), plan.md (Constitution Check), contracts/game-engine.md,
  tasks.md, qa/rubric.md.
- Deferred TODOs: none

Bản trước:
- Version change: 1.5.0 → 1.6.0 (MINOR: ngoại lệ ngân sách nhãn cho game count)
- Modified principles: I — game `count` (vd numbers-count-3 đếm tới 10) được hiện tối đa 10 nhãn số
  cùng lúc (vẫn ≤ 1 nhãn/mục); mặc định các màn khác vẫn ≤ 4 nhãn. Đồng bộ spec FR-033/SC-005,
  contracts/ui-child-zone.md (quy tắc 3), qa/rubric.md R5.
- Deferred TODOs: none

Bản trước:
- Version change: 1.4.0 → 1.5.0 (MINOR: nới hai quy định cứng theo quyết định của chủ dự án)
- Modified principles: III — bỏ quy định cứng "chạm hình bất kỳ lúc nào cũng đọc từ"; cho phép
  ngoại lệ có chủ ý khi từ là đáp án cần đoán (shadow-match), vẫn phải đọc khi chọn đúng/gợi ý;
  II — bỏ trần "cả bài học ≤ 5 phút"; giữ lượt ≤ 1 phút, thời lượng bài chỉ là chỉ số tham khảo.
- Cần đồng bộ: spec FR-002/FR-004/SC-013, plan (Constitution Check, rủi ro thời lượng),
  contracts/game-engine.md (ngoại lệ shadow-match), content-manifest (estimatedMinutes không còn
  FAIL), research D11/R20, tasks (T011, T088, T105, T131).
- Deferred TODOs: none

Bản trước:
- Version change: 1.3.0 → 1.4.0 (MINOR: nới lỏng có kiểm soát quy tắc chữ + thêm cấu trúc bài)
- Modified principles: I — cho phép và khuyến khích chữ NỘI DUNG tiếng Anh, vẫn cấm chữ chỉ dẫn
  và chữ tiếng Việt, thêm quy tắc hiển thị chữ (cỡ, tương phản, hoa/thường, highlight, ContentLabel);
  II — thêm "Cấu trúc bài học" (đúng 3 game cố định/bài, 1 sao/game) và "Bài review tổng"
  (1 bài cuối mỗi chủ đề, luôn mở); mục Quy trình — checklist UI đổi theo quy tắc chữ mới.
- Added sections: none (thêm điều khoản trong I, II)
- Removed sections: none
- Templates: không cần sửa
- Cần đồng bộ: spec.md FR-002/003/005/009/011/016 + SC-005; contracts/ui-child-zone.md,
  content-manifest.md, game-engine.md; data-model.md; plan.md; tasks.md (T080 và các task
  giả định 1 bài = 1 game)
- Deferred TODOs: none

Bản trước:
- Version change: 1.2.0 → 1.3.0 (MINOR: mở rộng ngoại lệ "nút phụ" của nguyên tắc I)
- Modified principles: I — thêm nút Back điều hướng (về màn hình trước trong app) vào ngoại lệ
  "nút phụ" cùng nút nhà/phụ huynh: không tính vào ≤ 4 lựa chọn, 48dp + hitSlop 12dp, giữ ~1s để
  kích hoạt (không chạm đơn). V — làm rõ: Back PHẦN CỨNG của Android vẫn bị chặn; nút Back trong
  app là nút phụ khác, chỉ về màn trước theo luồng (Game→Topic, Topic/Album→Lobby, Celebration→Topic).
  Đồng bộ spec.md FR-010/FR-018/FR-020.
- Added sections: none
- Removed sections: none
- Templates: không cần sửa
- Deferred TODOs: none

Bản trước:
- Version change: 1.1.0 → 1.2.0 (MINOR: thêm ngoại lệ vào nguyên tắc I)
- Modified principles: I. Trẻ 4 tuổi là người dùng duy nhất — thêm ngoại lệ "nút phụ" (nút nhà
  và nút phụ huynh của HoldButton): không tính vào giới hạn ≤ 4 lựa chọn, được nhỏ hơn 96dp,
  được giữ-để-kích-hoạt (long-press). Đồng bộ dòng checklist review UI (mục Quy trình phát triển).
- Added sections: none
- Removed sections: none
- Templates: plan/spec/tasks templates đọc constitution lúc chạy — không cần sửa
- Propagated: specs/001-learning-games-mvp/contracts/ui-child-zone.md quy tắc 10 đã có sẵn
  ngoại lệ này (đồng bộ nội dung)
- Deferred TODOs: none
-->

# Học cùng Bánh Bao Constitution

App Android (React Native) giúp bé Bánh Bao (4 tuổi) vừa chơi vừa làm quen tiếng Anh. App làm
cho gia đình; mã nguồn và APK được chia sẻ công khai, phi thương mại qua GitHub (không đưa lên Google Play).
Phụ huynh tự giám sát việc dùng thiết bị của bé.
Mọi spec, plan, task và code của dự án MUST tuân thủ tài liệu này.

## Core Principles

### I. Trẻ 4 tuổi là người dùng duy nhất (NON-NEGOTIABLE)

Mỗi màn hình mà bé thấy MUST dùng được bởi một em bé 4 tuổi **chưa biết đọc**.

- Màn hình của bé MUST NOT có **chữ hướng dẫn thao tác** và MUST NOT có **chữ tiếng Việt**.
  Mọi chỉ dẫn chỉ bằng **giọng nói, biểu tượng, hình ảnh, animation** (mũi tên nhấp nháy, vòng
  sáng).
- **Chữ nội dung học** bằng tiếng Anh (từ/cụm từ EN, chữ cái, chữ số của chính mục đang học)
  được phép và được **khuyến khích** để bé làm quen mặt chữ; luôn đi kèm hình hoặc âm thanh
  (trừ khi chính chữ cái/số là nội dung). Bé MUST NOT cần đọc được chữ mới làm được bài.
- **Quy tắc hiển thị chữ nội dung**: cỡ ≥ 48sp (chữ cái/số đơn lẻ ≥ 160sp; NGOẠI LỆ HẸP — quyết định người dùng
  2026-11-20: nhãn thẻ của game `memory-match` rộng đúng bằng ô thẻ, chữ co vừa một dòng, miễn sàn cỡ chữ; mở rộng 2026-11-22 theo yêu cầu người dùng cho nhãn của game `drag-match`, chữ 24sp một dòng); tương phản ≥ 4.5:1;
  phông sans-serif tròn dễ đọc; từ viết thường ("apple"); chữ cái hiện cặp hoa–thường ("A a");
  tối đa 1 nhãn mỗi mục và ≤ 4 nhãn mỗi màn hình (ngoại lệ: game `count` đếm tới 10 được hiện tối đa 10 nhãn số cùng lúc, vẫn ≤ 1 nhãn/mục); nhãn được làm nổi (highlight/phóng nhẹ)
  đồng bộ khi giọng đọc từ đó; chữ chỉ được render qua `ContentLabel` từ dữ liệu `LearningItem`
  (không chuỗi tự do).
- **Ngoại lệ HẸP cỡ chữ trên vật của game nhiều vật** (spec 003): chữ cái/số in trên cá, bong bóng, quà, khối tháp, biển chỉ
  đường, chấm nối… phải vừa nhiều vật trên một màn nên MAY nhỏ hơn 160sp, nhưng MUST ≥ 40sp, tương phản ≥ 4.5:1 và nằm trên
  nền đặc (không in thẳng lên tranh nền).
- **Ngoại lệ HẸP game nối điểm `connect-dots`** (spec 003): các chấm là một đường đi theo thứ tự chứ không phải các đáp án
  để cân nhắc (mỗi lúc chỉ một chấm đúng là chấm kế tiếp, được đọc tên và được gợi ý), nên MAY hiện tới **8 chấm và 8 nhãn**
  trên một màn. Mỗi chấm vẫn MUST ≥ 96dp và cách nhau ≥ 24dp trên màn nhỏ nhất được hỗ trợ (có unit test).
- **Đơn vị đo**: mọi mức dp/sp trong tài liệu này và trong spec/contract tính trên **mặt phẳng logic** của sân khấu ảo
  (tham chiếu 800×360, xem "Nhiều kích thước màn hình"). Trên màn lớn vật và chữ to lên cùng tỉ lệ; trên màn nhỏ chúng co đều.
  Ở mọi cửa sổ được hỗ trợ, vùng chạm chính MUST vẫn ≥ **72dp vật lý** (có kiểm tự động trên máy).
- Vùng chạm tối thiểu **96dp × 96dp** (nút chính ≥ 120dp), khoảng cách giữa các vùng chạm
  ≥ 24dp. Mỗi màn hình tối đa **4 lựa chọn** có thể chạm, khuyến nghị 2–3.
- Chỉ dùng thao tác **chạm (tap)** và **kéo đơn giản (drag)**. Không dùng double-tap, vuốt
  nhiều ngón, pinch, long-press trong luồng của bé (trừ nút phụ theo ngoại lệ bên dưới).
- **Ngoại lệ "nút phụ"** (nút phụ huynh `HoldButton`; nút nhà và nút Back điều hướng `NavButton` chạm đơn, dành cho người lớn):
  - Không tính vào giới hạn ≤ 4 lựa chọn chạm.
  - MAY nhỏ hơn 96dp: nút nhà 48dp, nút Back 48dp, nút phụ huynh 40dp, `hitSlop` 12dp mỗi phía, độ mờ thấp.
  - MUST đặt ở góc màn hình, cách nút/vật chính của bé ≥ 24dp (kể cả vùng `hitSlop`).
  - Nút Back điều hướng (về màn hình trước trong app) đặt cạnh nút nhà; KHÔNG có khoảng cách tối thiểu
    giữa các nút phụ với nhau (hai nút đặt sát nhau, `hitSlop` được phép chồng); nút nhà và nút Back
    kích hoạt bằng CHẠM ĐƠN (quyết định người dùng 2026-11-28, thay giữ 2s/1s; có debounce 400ms). Lobby không có nút Back.
  - Nút phụ huynh vẫn là giữ-để-kích-hoạt 3s (long-press có chủ đích, chống chạm nhầm) + Parent Gate.
  - Lý do: nút phụ phải nhỏ để màn hình tập trung vào nội dung chính của bé.
  - Chi tiết: `specs/001-learning-games-mvp/contracts/ui-child-zone.md` quy tắc 10.
- **Ngoại lệ "màn gọi cô giáo"** (Phase 2, spec 002; quyết định người dùng 2026-11-20):
  - Màn cuộc gọi đến/đang gọi/kết thúc và ô "gọi cô" MUST không có chữ hướng dẫn và không có chữ tiếng
    Việt. Chữ trang trí HẸP duy nhất được phép: **tên người gọi** (tiếng Anh, vd "Teacher Anna") và
    **đồng hồ cuộc gọi tăng dần**, chỉ để giống cuộc gọi thật, không mang nghĩa/chỉ dẫn, không qua
    `ContentLabel`, không áp sàn cỡ chữ ≥ 48sp.
  - Nút **KẾT THÚC** đỏ (vùng chạm ≥ 120dp, hiển thị 72dp, chạm đơn) là nút điều hướng/thoát **duy nhất** của màn gọi; màn gọi không hiện nút
    phụ (nhà/Back/phụ huynh) nên miễn quy tắc "nút phụ" ở góc; video, thanh trên và hình PiP camera không nhận chạm.
  - **Ngoại lệ hẹp Show-and-Tell Props (2026-11-26)**: trong cuộc gọi dọc, được phép hiển thị thẻ hình minh hoạ Show-and-Tell (ảnh từ vựng chuẩn trong gói + nhãn tiếng Anh tuỳ chọn qua `ContentLabel`/thẻ gọn + màu chủ đề) đồng bộ theo lời cô Anna tại vùng an toàn góc dưới-trái; chạm vào thẻ chỉ kích hoạt hiệu ứng nảy/lấp lánh **thuần thị giác** — KHÔNG chấm đúng/sai, KHÔNG phát âm thanh cạnh tranh, KHÔNG phạt, KHÔNG mở lối thoát.
  - Không có lựa chọn đúng/sai trong cuộc gọi (không cue chọn đáp án): mọi tương tác đều không bị phạt.
- Không có thứ gì thừa: không menu, không cài đặt, không thanh điều hướng, không quảng cáo,
  không thông báo trong vùng của bé.

Lý do: trẻ 4 tuổi đọc chưa được, phối hợp tay–mắt chưa chính xác, chú ý ngắn.

### II. Học qua chơi, không có thất bại (Errorless Learning)

Mỗi bài học MUST là một trò chơi; bé MUST luôn thắng.

- Không có điểm trừ, mạng, đồng hồ đếm ngược, màn "thua", âm thanh chê, hay xếp hạng.
- Chọn sai → phản hồi nhẹ nhàng, trung tính (vật lắc nhẹ, âm "boing" vui), không mất gì, và
  gợi ý ngay đáp án đúng. Sau 2 lần sai liên tiếp, đáp án đúng MUST được làm nổi bật.
- Chọn đúng → phản hồi tích cực ngay lập tức (< 300ms) bằng MỘT tiếng chuông "ting" (sfx) kèm
  hình (dấu ✓, hiệu ứng sao); MUST NOT có lời khen bằng giọng nói cho từng lần chọn đúng (để
  giọng nói dành cho từ vựng và chỉ dẫn). Trong game xếp theo thứ tự hoặc đếm từng bước (`count`,
  `connect-dots`, `stack-tower`, `train-load` theo số, `rhythm-drum`), mỗi bước đúng ở giữa lượt phản hồi bằng tiếng
  bước ngắn + đọc số/chữ; chuông "ting" + ✓ phát khi hoàn thành lượt. Kết thúc mỗi bài → màn ăn mừng lớn và phần thưởng
  (sticker/sao) phát **hiệu ứng âm thanh chúc mừng** (`sfx/celebrate` khi xong bài, `sfx/trophy-fanfare`
  khi hoàn thành chủ đề nhận cúp); MUST NOT phát lời khen/chúc mừng bằng giọng nói ở cuối bài
  (bỏ `vi/celebrate*`, `vi/trophy-celebrate`, `vi/review-outro`, `lesson.script.outro`).
- **Hệ thống gợi ý theo thời gian chờ** là bắt buộc trong mọi game tương tác, và MUST nhắc ÍT, không thúc ép:
  - Không tương tác 5 giây → giọng nói nhắc lại yêu cầu **MỘT LẦN DUY NHẤT cho cả màn chơi** (mọi lượt trong màn dùng chung một lần
    nhắc; bé chạm rồi lại để yên cũng không nhắc lần nữa).
  - Không tương tác 8 giây (hoặc sau 2 lần sai) → vòng sáng/mũi tên nhấp nháy chỉ vào đáp án đúng, **không kèm âm thanh**.
  - Sau đó app im lặng chờ. MUST NOT gọi bé theo chu kỳ, MUST NOT nhắc thêm.
- **App không bao giờ chơi hộ**: MUST NOT tự chọn, tự kéo, tự ghép, tự hoàn thành lượt, hoặc diễn bàn tay mẫu di chuyển trên đáp án
  (bé tưởng app tự làm). Chống kẹt chỉ được làm cho việc của bé DỄ hơn (viền sáng chỗ đúng, nới vùng hút).
- Hoàn thành một màn chơi (giữa hai game của bài) → màn chuyển có sao và **âm thanh chúc mừng không lời**.
- **Ngoại lệ**: cuộc gọi video cô giáo (Phase 2) là bài thưởng, KHÔNG phải game — miễn hệ thống gợi ý
  theo thời gian chờ và quy tắc "lượt ≤ 1 phút"; vẫn không có thua/điểm trừ/đếm ngược (đồng hồ cuộc gọi chỉ tăng
  dần, trang trí), bỏ qua cuộc gọi không bị phạt; bất biến "3 game/bài" giữ nguyên. Thẻ minh hoạ
  Show-and-Tell đồng bộ lời cô (nảy/lấp lánh thuần thị giác khi chạm) không có chấm đúng/sai, không
  âm thanh cạnh tranh, không phạt.
- Mỗi lượt chơi trong bài ngắn (≤ 1 phút). **Không có trần thời lượng cứng cho cả bài học**:
  nếu mục tiêu giáo dục của bài đạt được thì chấp nhận bài dài hơn 5 phút; thời lượng bài chỉ là
  chỉ số tham khảo (đo khi thử với bé), việc giới hạn thời gian chơi do hẹn giờ phiên (nguyên
  tắc V) đảm nhiệm.
- **Chuyển động không gây áp lực** (game có vật chuyển động):
  - Vật đúng MUST NOT rời màn hình, biến mất hay "chạy trốn" trước khi bé chọn; vật rơi dừng lại lơ lửng ở chỗ với tới được.
  - Tốc độ MUST ≤ 1/4 chiều rộng màn hình mỗi giây (có unit test). Áp cho vật bé phải nhìn theo hoặc chạm vào; cảnh
    chuyển lượt không cần chạm (tàu vào bến, tàu chạy sau khi bé xếp xong) được nhanh hơn.
  - Kéo-thả: chạm hoặc nhích nhẹ MUST NOT được tính là thả; bé phải kéo về phía đích (có unit test).
  - Khi hệ gợi ý chỉ vào đáp án đang chuyển động, vật đó MUST chậm dần rồi đứng yên (vẫn không chơi hộ).
  - Chỉ vật học và nền rất chậm được chuyển động. Chế độ QA `anim=off` làm mọi thứ đứng yên.
- **Cấu trúc bài học**: mỗi bài học gồm đúng **3 game cố định**, thuộc 3 loại khác nhau, theo thứ
  tự làm quen → nhận diện → củng cố, được khai báo trong manifest (MUST NOT chọn ngẫu nhiên
  hay đổi giữa các lần vào bài) để bé lặp lại từ vựng ở nhiều dạng và ghi nhớ. Mỗi game hoàn
  thành được **1 sao** (tối đa 3 sao/bài); bé luôn thắng nên sao tính theo hoàn thành.
- **Bài review tổng**: mỗi chủ đề MUST kết thúc bằng đúng 1 bài review ôn lại từ vựng của cả
  chủ đề, cũng gồm 3 game cố định; bài review luôn mở (không khoá).

Lý do: mục tiêu là làm quen, tạo hứng thú (đúng tinh thần Chương trình làm quen tiếng Anh cho
trẻ mẫu giáo, TT 50/2020/TT-BGDĐT), không phải kiểm tra.

### III. Giọng nói là giao diện

- Toàn bộ lời nói của cô giáo (lời chào, câu hỏi của lượt, nhắc nhẹ khi sai, lời nhắc khi chờ, báo hết giờ, chúc ngủ ngoan và
  lời mời cuộc gọi đến): **tiếng Việt**,
  một giọng **nữ duy nhất**, nhẹ nhàng, thanh thoát như cô giáo mầm non, tốc độ chậm, gọi bé là
  "con" (không gọi tên bé). Mỗi lần chọn đúng chỉ phát tiếng chuông "ting", không nói lời khen; màn ăn mừng cuối
  bài/trophy chỉ phát hiệu ứng âm thanh chúc mừng (`sfx/celebrate`, `sfx/trophy-fanfare`), không phát
  lời khen giọng nói (nguyên tắc II). Không dùng chữ làm kênh duy nhất truyền đạt chỉ dẫn.
- Toàn bộ nội dung bài học (từ, câu, bài hát): **tiếng Anh**, phát âm chuẩn, chậm, rõ.
  Mỗi từ vựng MUST có audio. Mặc định, chạm vào hình để nghe lại từ đó. **Ngoại lệ có chủ
  ý**: khi chính từ tiếng Anh là đáp án mà bé phải tự tìm/đoán (ví dụ `shadow-match`: đoán
  hình từ bóng), game MAY không đọc từ của hình/bóng bị chạm sai để giữ trọn cơ chế chơi; từ
  MUST được đọc đầy đủ khi bé chọn đúng và khi gợi ý làm nổi đáp án. Mọi ngoại lệ phải được
  khai báo trong hợp đồng của game đó.
- **Ngoại lệ giọng cô giáo (Phase 2)**: video cuộc gọi cô giáo dùng MỘT giọng nữ người lớn nói tiếng
  Anh, cố định, dựng sẵn lúc build (không TTS runtime); lời mời cuộc gọi đến tiếng Việt vẫn do giọng
  cô Việt duy nhất. Chạm thẻ Show-and-Tell trong lúc gọi chỉ phản hồi thị giác, KHÔNG phát âm thanh
  cạnh tranh giọng cô. Tiếng "tút" kết thúc cuộc gọi (tuỳ chọn) chỉ phát khi không có giọng nào đang nói, không chồng giọng.
- Mọi audio là **file dựng sẵn và đóng gói** — không dùng TTS lúc runtime.
- **Không chen lời**: MUST NOT có lời giới thiệu màn chơi, hướng dẫn mẫu (tutorial) hay lời chuyển cảnh. Vào màn chơi, âm thanh đầu
  tiên là nội dung của chính lượt đó (câu hỏi/từ vựng) và không bị lời khác ngắt ngang khi app tự phát (chỉ thao tác của bé mới
  được ngắt câu đang đọc).
- Không phát hai giọng chồng nhau: có một audio manager duy nhất với hàng đợi và mức ưu tiên
  (giọng nói > hiệu ứng > nhạc nền; nhạc nền tự giảm âm lượng khi có giọng nói).

### IV. Offline tuyệt đối, riêng tư tuyệt đối

- App MUST chạy 100% không cần mạng. Không khai báo quyền `INTERNET` trong bản release
  (trừ khi một phase sau được sửa đổi constitution).
- Không analytics, không quảng cáo, không mua trong app, không tài khoản, không SDK bên thứ ba
  gửi dữ liệu ra ngoài. Tiến độ học chỉ lưu cục bộ trên thiết bị.
- Mọi hình ảnh, audio, video, animation được tạo sẵn ở thời điểm build và đóng gói vào APK
  (hoặc asset pack đi kèm).
- **Quyền thiết bị**: quyền duy nhất được thêm ngoài mức cần thiết là `CAMERA`, chỉ cho tính năng gọi
  cô giáo (Phase 2), chỉ để **xem trước tại chỗ** (không chụp/ghi/lưu/truyền). `RECORD_AUDIO` MUST NOT
  được khai báo; `uses-feature camera` MUST đặt `required=false`; vẫn không `INTERNET`.
- **Riêng tư cảm biến**: camera trước **bật mặc định khi đã được phụ huynh đồng ý và cấp quyền lần đầu
  qua Parent Gate** (chưa cấp = không mở camera; việc xin đồng ý + quyền OS lần đầu có thể diễn ra tại lúc gọi nhưng luôn đi qua Parent Gate, bé không tự cấp được; người dùng yêu cầu 2026-11-22); tắt được bất cứ
  lúc nào bằng công tắc trong khu phụ huynh; luôn có chế độ không camera tương đương (chỉ video).
  Cho phép đổi lại mặc định TẮT nếu thử với bé thấy xao nhãng mà không phải sửa lại constitution.

### V. Chống thoát nhầm & thời gian sử dụng lành mạnh

- Nút Back PHẦN CỨNG của Android trong vùng của bé MUST bị chặn hoặc chỉ mở "cổng phụ huynh"
  (nút Back điều hướng trong app là nút phụ chạm đơn theo ngoại lệ nguyên tắc I, không phải Back hệ thống).
- Vùng phụ huynh (thoát app, cài đặt, tiến độ) chỉ vào được qua **Parent Gate**: giữ nút nhỏ ở
  góc 3 giây, sau đó giải một phép tính đơn giản bằng chữ số (trẻ 4 tuổi không làm được).
- Bật chế độ immersive (ẩn thanh trạng thái/điều hướng). Khuyến nghị phụ huynh dùng tính năng
  Ghim màn hình (Screen pinning) của Android.
- Nút "về sảnh" trong game phải đặt ở góc, chạm đơn (2026-11-28); không đặt nút thoát
  cạnh đáp án.
- Màn cuộc gọi cô giáo (Phase 2): lối thoát giữa cuộc gọi là nút KẾT THÚC đỏ chạm đơn (bài thưởng,
  không phạt) thay cho nút phụ giữ-để-kích-hoạt; Back phần cứng vẫn bị chặn. Đồng ý dùng camera và
  công bố "video do AI tạo" MUST nằm sau Parent Gate (bé không tự bấm/đồng ý được; có thể hiện ngay trong luồng cuộc gọi lần đầu sau khi phụ huynh qua cổng, người dùng yêu cầu 2026-11-22).
- **Hẹn giờ phiên chơi mặc định 30 phút** (phụ huynh chỉnh được 10–60 phút). Trước 2 phút cô
  giáo báo nhẹ; hết giờ → hoàn tất lượt hiện tại, màn chúc ngủ ngoan/nghỉ ngơi, khoá chơi tiếp
  cho tới khi phụ huynh mở khoá hoặc hết thời gian nghỉ do phụ huynh đặt.
  Ngoại lệ cuộc gọi cô giáo (người dùng yêu cầu 2026-11-29): ô "gọi cô" không khoá theo giờ; cuộc gọi đang mở là "lượt hiện
  tại" dù dài hơn 1 phút, video chạy hết rồi mới khoá (bé có thể lố giới hạn tối đa một cuộc gọi cộng thời gian ân hạn trước
  đó). Xem video vẫn tính vào giờ chơi. Mở lại app khi đã hết giờ thì khoá ngay.

### VI. Nội dung là dữ liệu (Content-as-Data)

- Bài học, chủ đề, từ vựng, kịch bản giọng nói được mô tả bằng **file manifest (JSON) có
  schema** — không hard-code nội dung trong component.
- Game là các **game engine/template tái sử dụng** (ví dụ: "chạm để nghe", "chọn hình đúng",
  "kéo thả vào giỏ", "đếm"), nhận cấu hình từ manifest. Thêm bài học mới MUST không cần viết
  code mới nếu dùng template sẵn có.
- Đổi bối cảnh của một game (nền, hình vật) MUST khai báo bằng dữ liệu (`params.skin`, `params.scene`) hoặc suy ra từ chủ đề,
  không viết code riêng cho từng bài.
- **Chống trùng lặp loại game** (spec 003, `content:validate` MUST fail khi vi phạm): R-DUP-1 không hai bài cùng chủ đề trùng bộ
  ba game; R-DUP-2 hai bài liền nhau không trùng G2 hoặc G3; R-DUP-3 mỗi loại ≤ 2 lần ở G2/G3 trong một chủ đề (≤ 3 nếu chủ đề
  ≥ 8 bài); R-DUP-4 không loại nào > 12% tổng lượt chơi; R-DUP-5 mỗi chủ đề ≥ 8 loại game.
- Mọi manifest MUST qua **bộ kiểm tra tự động** (schema + tồn tại file asset + có đủ audio).

### VII. Kiến trúc module rõ ràng, dễ bảo trì

- Tách module theo trách nhiệm: `app-shell`, `child-zone`, `parent-zone`, `games/*` (mỗi engine
  một module), `content` (loader + schema), `audio`, `guidance` (gợi ý/mũi tên), `session-timer`,
  `progress`, `ui-kit` (design system cho trẻ). Phase sau: `teacher-call`.
- Module giao tiếp qua interface TypeScript công khai (`index.ts`); không import sâu vào ruột
  module khác. Phụ thuộc một chiều: `games` → `ui-kit/audio/guidance/content`, không ngược lại.
- TypeScript `strict`. Đơn giản trước (YAGNI): không thêm thư viện nếu chưa cần thực sự.

### VIII. Tài nguyên dễ thương nhưng đủ chân thật

- Phong cách chung: tươi sáng, bo tròn, thân thiện, màu pastel bão hoà vừa, nền đơn giản không
  rối mắt. **Không có linh vật hay nhân vật dẫn dắt** trong vùng của bé (người dùng quyết định 2026-11-26: linh vật làm bé phân tâm);
  mỗi màn chỉ có nội dung học và vật bé chạm. "Bánh Bao" là tên của bé (cũng là tên app); lời thoại gọi bé là "con".
- Tranh nền đứng yên, ít chi tiết ở vùng chơi, tương phản thấp để vật cần chạm nổi bật; chuyển động trang trí chỉ ở màn mở đầu và
  màn ăn mừng.
- Vật/con vật có thật (táo, chó, mèo, xe buýt…) MUST nhận diện được như ngoài đời: hình dáng,
  màu sắc, tỉ lệ đúng (bán tả thực / semi-realistic), chỉ được làm mềm, không biến dạng.
- Không hình ảnh đáng sợ, bạo lực, màu chói nhấp nháy nhanh (> 3 lần/giây).
- Mỗi asset có metadata nguồn gốc (công cụ tạo, prompt/giấy phép) trong `assets/CREDITS`.

### IX. Giao từng phần hoàn chỉnh (Phased Delivery)

- Phase 1 (MVP): sảnh chọn chủ đề, các game học, giọng hướng dẫn, gợi ý, hẹn giờ, vùng phụ
  huynh, lưu tiến độ — MUST hoàn chỉnh và được bé dùng thử trước khi bắt đầu phase sau.
- Phase 2: Cuộc gọi video mô phỏng **một chiều, KHÔNG micro** với cô giáo (video dựng sẵn, có thể do
  AI tạo; kịch bản sẵn; giả tương tác bằng khoảng dừng/cử chỉ chèn sẵn; áo dài là tuỳ chọn). Chỉ
  thiết kế **điểm mở rộng** ở Phase 1; không code trong `src/` (kể cả `app.config.ts`, `package.json`
  của app) trước khi Phase 1 xong. Spike công cụ sản xuất NGOÀI `src/` (`tools/`, `assets-src/`) được
  phép trước đó. Chi tiết: `specs/002-teacher-video-call/`.
- Mỗi phase/feature đi qua quy trình Spec Kit: specify → (clarify) → plan → tasks → implement.

## Ràng buộc kỹ thuật & tài nguyên

- Nền tảng: Android 9+ (API 28+), thiết bị mục tiêu chính là **điện thoại Samsung Galaxy A22**
  (màn 20:9, ~800×360dp ở chế độ ngang, chip tầm trung). Hướng mặc định là **ngang (landscape)**.
  Bố cục MUST vừa chiều cao thấp (~360dp) và tôn trọng vùng an toàn (notch).
- **Nhiều kích thước màn hình**: app MUST chơi được trên mọi cửa sổ từ **640×360dp** trở lên: điện thoại nhỏ tới tablet, tỉ lệ
  4:3 / 16:10 / gần vuông (máy gập mở), cửa sổ **dọc** và việc **đổi cỡ giữa lúc chơi** (xoay máy, gập/mở, chia đôi màn). Android 16+
  bỏ khoá hướng trên màn có cạnh ngắn ≥ 600dp nên app MUST NOT giả định luôn nằm ngang. Cách làm bắt buộc:
  - **Sân khấu ảo** (`src/core/ui-kit/viewport.tsx`): cả giao diện được dàn trên mặt phẳng logic không nhỏ hơn 800×360 rồi phóng
    đều, hệ số = min(rộng/800, cao/360), kẹp trong 0,5–2. Ở 800×360 hệ số là 1 (bố cục tham chiếu không đổi). Code lấy cỡ màn qua
    `useViewport()` (lint cấm `useWindowDimensions`/`Dimensions`); toạ độ hệ điều hành trả về MUST đổi qua `toStage*`.
  - **Khung nội dung** (`layout.ts`): phần chơi cao tối đa ~0,68 × bề ngang, rộng tối đa 2,6 × chiều cao, nằm giữa; phần dư của màn
    dọc/gần vuông chia đều, không đẩy vật cần kéo về hai đầu màn. Nền tràn kín màn; nút góc và HUD bám **mép thật**.
  - Đổi cỡ giữa lượt MUST giữ lượt đang chơi (không dựng lại app), vật đã đặt đúng nằm theo vị trí mới, và thanh hệ thống được ẩn lại.
  - Dưới 640×360 (cửa sổ chia đôi rất hẹp) app vẫn chạy nhưng không cam kết sàn 72dp.
- Stack: React Native + TypeScript (Expo SDK, prebuild/dev build), Reanimated cho animation, React Native Skia chỉ để VẼ
  (nền, đường đi, nét nối, hạt nổ; không nhận chạm — vật bé chạm vẫn là view native để gợi ý và QA đo được; spec 003),
  Lottie cho hiệu ứng, expo-audio / expo-video cho media, MMKV cho lưu trữ cục bộ.
- Hiệu năng: animation 60fps trên máy tầm trung, phản hồi chạm ≤ 100ms, audio bắt đầu phát
  ≤ 150ms sau khi chạm.
- Dung lượng: **không giới hạn** — ưu tiên **chất lượng** tài nguyên hơn kích thước app. Ảnh
  WebP chất lượng cao (q ≥ 90 hoặc lossless), độ phân giải đủ nét trên điện thoại (màn A22 chỉ
  1600×720 px; ~2048px cạnh dài vẫn giữ làm dư địa, không bắt buộc hơn); audio AAC/OGG 44.1kHz ≥ 128kbps, chuẩn hoá loudness (−16 LUFS); video
  MP4 H.264 1080p (ngoại lệ: video cô giáo Phase 2 dọc 9:16, độ phân giải theo spec 002).
- **Ngoại lệ hướng màn hình**: màn cuộc gọi cô giáo (Phase 2) được xoay **DỌC tạm thời** (khoá
  `PORTRAIT_UP` lúc vào; MỌI đường kết thúc — nút kết thúc, hết video, lỗi, app ra nền —
  MUST khoá lại ngang). Mọi màn khác khoá ngang ở nơi hệ điều hành cho phép (xem "Nhiều kích thước màn hình").
  Bố cục dọc MUST vừa A22 dọc (~339×753 dp) và tôn trọng vùng an toàn/notch. Bố cục màn gọi đi theo **hình dạng cửa sổ
  đang có** (cửa sổ ngang hoặc gần vuông: video 9:16 không cắt, trên nền mờ). Video và camera vẽ ở cỡ điểm ảnh thật
  (tắt phóng của sân khấu ảo trong lúc gọi) để giữ nguyên chất lượng.
- Tài nguyên được tạo bằng **pipeline có thể chạy lại** (script trong `tools/`): sinh audio từ
  kịch bản trong manifest, nén/chuẩn hoá ảnh, kiểm tra thiếu file. Asset nguồn và asset build
  tách thư mục.
- Giao diện bé: chữ (khi là nội dung) font tròn dễ đọc, cỡ ≥ 48sp (ngoại lệ hẹp: nhãn thẻ `memory-match` co vừa ô, người dùng quyết định 2026-11-20; thêm `drag-match` 2026-11-22); tương phản ≥ 4.5:1.

## Quy trình phát triển & cổng chất lượng

- Mỗi feature có spec trong `specs/<nnn-name>/` theo Spec Kit; plan MUST có mục
  "Constitution Check" đối chiếu từng nguyên tắc I–IX.
- Test bắt buộc: unit test cho logic game/engine, gợi ý, hẹn giờ, parent gate, loader nội dung;
  script validate manifest chạy trong CI/pre-commit.
- **Kiểm tra "Bánh Bao test"** trước khi coi một bài học là xong: bé tự chơi hết bài không cần
  người lớn giúp; không lần nào thoát nhầm; bé muốn chơi lại.
- Checklist review UI: không có chữ hướng dẫn/chữ tiếng Việt; chữ nội dung đạt quy tắc hiển thị (nguyên tắc I); vùng chạm ≥ 96dp (trừ nút phụ theo ngoại lệ nguyên tắc I); có đúng một lời nhắc bằng giọng mỗi màn chơi (5s) + gợi ý hình im lặng (8s); app không chơi hộ; không lời giới thiệu/tutorial; có phản hồi
  tích cực khi đúng (tiếng "ting" + hình ✓/sao, không lời khen từng lần; màn ăn mừng cuối bài phát SFX chúc mừng, không lời khen giọng nói); Back bị chặn; âm thanh không chồng nhau.
  (Màn cuộc gọi cô giáo theo các ngoại lệ ở I, II, III.)
- **Cổng QA hằng ngày**: `npm run qa` MUST xanh trước khi báo xong một thay đổi: kiểm tĩnh + unit test + giả lập chơi hết mọi game của
  mọi bài (không cần thiết bị), rồi chơi bằng chạm/kéo thật trên emulator mỗi loại game ít nhất một lần. Mục tiêu ~5 phút; mọi việc
  kết thúc bằng PASS hoặc FAIL (không có "bỏ qua/chưa đo được"). Bộ kịch bản Maestro đầy đủ chạy trước đợt phát hành.
- Tính năng dùng camera MUST có kịch bản QA quyền (cho phép / từ chối / thu hồi) và đo nhiệt/pin
  trên thiết bị mục tiêu (Galaxy A22) trước khi coi là xong.

## Governance

- Constitution này ưu tiên cao hơn mọi quyết định khác của dự án. Mâu thuẫn → sửa spec/plan,
  không phải vi phạm constitution.
- Sửa đổi: ghi lý do, cập nhật Sync Impact Report, tăng version theo semver (MAJOR: bỏ/định
  nghĩa lại nguyên tắc; MINOR: thêm nguyên tắc/mục; PATCH: diễn đạt lại).
- Mọi vi phạm có chủ đích phải được ghi trong bảng "Complexity Tracking" của plan kèm lý do.
- Hướng dẫn phát triển runtime cho agent: `CLAUDE.md` ở gốc repo.

**Version**: 2.4.0 | **Ratified**: 2026-11-14 | **Last Amended**: 2026-11-27
