# Specification Quality Checklist: Học cùng Bánh Bao — Phase 2 (Cuộc gọi video giả lập với cô giáo)

**Purpose**: Validate specification completeness and quality before proceeding to implementation
**Created**: 2026-11-20
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs) trong các FR hướng người dùng — ngoại lệ có chủ ý: tên quyền Android/`uses-feature`, `expo-camera`/`expo-video`, H.264 xuất hiện ở FR-010/FR-011/FR-020 vì là ràng buộc riêng tư/dung lượng do người dùng và constitution đặt ra (cùng cách spec 001 nêu Galaxy A22)
- [x] Focused on user value and business needs (bé xem cô giáo, phụ huynh kiểm soát camera)
- [x] Written for non-technical stakeholders (User Stories + Acceptance Scenarios bằng Given/When/Then; kỹ thuật dồn sang plan/data-model/contract)
- [x] All mandatory sections completed (User Scenarios, Requirements, Success Criteria, Assumptions; thêm Out of Scope, Quyết định chờ chốt, Xung đột constitution)

## Requirement Completeness

- [x] Không còn [NEEDS CLARIFICATION] ngoài các quyết định còn **[CHỜ CHỐT]** (QĐ-2, QĐ-3, QĐ-6, QĐ-8) trong bảng "Quyết định chờ chốt"; QĐ-1, QĐ-5, QĐ-7 (sửa: Modal) và **QĐ-9 (xoay dọc, giống video call thật, không cue)** đã **[ĐÃ CHỐT 2026-11-20]** — mỗi quyết định có giá trị/mặc định và ảnh hưởng nếu đổi
- [x] Requirements are testable and unambiguous (FR-001…FR-023 + TR-001…TR-008, mỗi FR dùng MUST/MUST NOT kèm ngưỡng số; FR-021 giao diện màn gọi dọc ĐÃ CHỐT QĐ-9; FR-022 xoay màn hình; FR-023 màn kết thúc)
- [x] Success criteria are measurable (SC-001…SC-009: QC LSE/ArcFace, giật ≤ 0,5 s, thermal < severe, ≥ 80% xem trọn, 0 file camera, ≤ 450 MB, 100% lượt gọi xoay dọc ≤ 1,5 s và mọi kết thúc về ngang (SC-007 đã đổi, không còn "100% cue được ting"), tiêu chí xao nhãng của camera mặc định bật, SC-009 bé không bối rối vì xoay màn hình)
- [x] Success criteria technology-agnostic cho mục tiêu người dùng; các SC đo thiết bị nêu công cụ đo (`gfxinfo`, `thermalservice`) vì là cách đo duy nhất trên thiết bị mục tiêu
- [x] All acceptance scenarios are defined (US1–US5, mỗi story ≥ 4 kịch bản Given/When/Then)
- [x] Edge cases are identified (từ chối quyền, không camera trước, camera bận, hết giờ lúc mời/giữa gọi, nền/xoay/Home, video hỏng, bé không chạm cue, âm lượng, máy nóng, đổi manifest, đổi giờ)
- [x] Scope is clearly bounded (Out of Scope: micro, rẽ nhánh, tải từ server, ghi hình, video call thật, nhiều giáo viên, phát hành cửa hàng)
- [x] Dependencies and assumptions identified (Assumptions; cổng IX; Spike A/B; Gate A/B; phụ thuộc Phase 1 của 001)

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria (FR ↔ Acceptance Scenarios US1–US5, SC-001…SC-007)
- [x] User scenarios cover primary flows (đến → xem → cue → xem lại → camera → sản xuất)
- [x] Feature meets measurable outcomes defined in Success Criteria (map FR→SC: FR-005→SC-007; FR-009/010/011/012→SC-002/003/005; FR-013/020→SC-006; TR-004→SC-001; US1→SC-004)
- [ ] Không rò rỉ chi tiết cài đặt vào spec — còn một số mã tên thành phần trong mục Xung đột (chỉ để tham chiếu constitution); chấp nhận được, rà lại sau khi người dùng chốt QĐ

## Nhất quán với constitution (v1.7.1) và các spec liên quan

- [x] Không FR nào mâu thuẫn trực tiếp với constitution hiện hành NGOÀI các điểm được nêu rõ ở mục "Xung đột với constitution & cách giải quyết" (IX, III, IV + 3 điểm bổ sung cho I/II/III) và tham chiếu research R8
- [x] Màn của bé không chữ/không tiếng Việt (FR-016; ngoại lệ trang trí HẸP: thanh trên màn gọi dọc "Teacher Anna" + đồng hồ, chờ constitution 1.8.0); màn gọi chỉ có MỘT vùng chạm là nút kết thúc ≥ 120dp (FR-006), không cue/ảnh chọn (FR-005)
- [x] Errorless: không trạng thái "sai", không phạt khi bỏ qua (FR-002, FR-005)
- [x] Offline tuyệt đối, không `INTERNET`, không `RECORD_AUDIO` (FR-004, FR-010, FR-013)
- [x] Giờ chơi được tính cả khi xem; cuộc gọi không bị cắt, khoá sau khi rời luồng gọi (FR-014, 2026-11-29)
- [x] Giữ bất biến "đúng 3 game/bài" của 001 (cuộc gọi không phải game, không sao — FR-001)
- [x] Con số nhất quán giữa spec/plan/tasks/data-model/contract/research (cập nhật 2026-11-20, sau khi QĐ-9 chốt): video DỌC 9:16 528×960 25 fps (ảnh ref 1080×1920) phủ toàn màn dọc A22 ~339×753 dp (cắt ~10% mỗi biên; phóng ~1,25× — đã xử lý rủi ro độ nét cũ, vẫn kiểm), PiP ~96×128 dp góc phải-trên (≈ 28% chiều rộng), nút kết thúc ≥ 120dp, xoay ≤ 1,5 s, không cue (manifest chỉ còn goodbyeAtMs), dừng ≥ 4 s (mục tiêu 5–6 s), video 2,5–4 phút (mục tiêu 3–3,5), H.264 ~3–4 MB/phút (ước tính, cần đo), ngân sách 450 MB (6 video ≈ 65–85 MB), ngưỡng QC R3 + khuôn mặt 18–35% chiều cao khung + vùng cấm PiP, cổng R3/R9 (Gate A đạt cho Modal), lộ trình P0–P7, 9 quyết định R11; sản xuất trên Modal 5,15 s GPU/s video, ~$0,00565/s video, 6 chủ đề ≈ $7; 97 task T201–T297 (T243 hủy)
- [x] Điểm mở rộng `LessonEndExtension` (research 001 R14, `src/extensions/lessonEnd.ts`) được dùng, không sửa ranh giới module (VII)
- [ ] Constitution 1.8.0 đã được duyệt và áp dụng (T202) — **chờ người dùng**; danh sách sửa nay gồm cả QĐ-9 (spec Xung đột mục 8): ngoại lệ hướng màn hình (xoay dọc tạm thời), chữ trang trí HẸP (tên người gọi + đồng hồ), nút kết thúc là vùng chạm duy nhất, tiếng tút kết thúc
- [ ] Bảng 9 quyết định đã chốt (T201) — **chờ người dùng**: đã chốt QĐ-1, QĐ-5, QĐ-7 (2026-11-20, QĐ-7 = Modal credit free $30) và **QĐ-9 (2026-11-20: xoay dọc, giống video call thật, không cue)**; còn QĐ-2, QĐ-3 (hiện cô người Việt áo blouse xanh nhạt, mẫu đã duyệt; áo dài chưa dùng), QĐ-4 (hiện Kokoro af_heart), QĐ-6, QĐ-8; T284 là mock giao diện để người dùng xác nhận chi tiết (tên hiển thị, góc PiP, tiếng tút)
- [x] Camera mặc định BẬT (QĐ-5) vẫn giữ ràng buộc riêng tư: chỉ xem trước (không ghi/lưu/gửi), đồng ý + cấp quyền CAMERA lần đầu qua Parent Gate (chưa cấp → video phát không camera, không làm phiền bé), công tắc tắt trong khu phụ huynh, từ chối/không camera/máy nóng → chỉ video (FR-009…FR-012, SC-005)
- [ ] Rủi ro xao nhãng do self-view ghi trong bảng rủi ro của plan + tiêu chí đổi lại mặc định tắt (SC-008); cần ghi "camera bật mặc định khi đã được phụ huynh cấp quyền lần đầu" vào constitution 1.8.0 (T202) — **chờ người dùng**
- [x] QĐ-7 (sửa 2026-11-20): dùng Modal credit free $30, vượt thì hỏi lại, không tự thuê GPU trả phí (máy local lỗi GPU treo); video mẫu ~60 s đã xuất và được người dùng duyệt chất lượng, Gate A đạt cho Modal (TR-006, TR-007, T210/T212/T213 đã xong)
- [x] Video dọc 9:16: manifest có width/height/orientation/aspect + fit="cover" + goodbyeAtMs, KHÔNG còn cues (contract V-05/V-07/V-08/V-12; V-09/V-10 bỏ); giao diện màn gọi dọc + xoay màn hình + màn kết thúc (FR-021/022/023) và tiêu chí QC khuôn mặt + vùng cấm PiP (TR-004) được nêu; CH-1 (video ngang cho tablet) đã đóng: không cần
- [ ] Số đo spike (chi phí $) đối chiếu dashboard Modal (T285); QC tự động video mẫu (T211) — chưa làm

## Ghi chú

- Quyết định bám mặc định R11 để các tài liệu thống nhất (trừ QĐ-5 = camera mặc định BẬT và QĐ-7 = dùng Modal credit free $30 do người dùng chốt 2026-11-20; video dọc 9:16 cũng do người dùng chốt cùng ngày); nếu người dùng đổi QĐ-2 (có micro), spec/plan/tasks cần viết lại các phần FR-004/FR-010, cue và khu phụ huynh. Nếu thử với bé thấy xao nhãng (SC-008) thì đổi lại mặc định camera TẮT (chỉ đổi mặc định).
- Hai điểm tác giả spec tự quyết (không có trong research, cập nhật 2026-11-25): (1) ô "gọi cô" trên bản đồ chủ đề luôn hiện ở cuối danh sách (liền sau ô review) khi chủ đề có cuộc gọi hợp lệ — mở sẵn không cần học bài nào, không khoá theo giờ chơi (người dùng yêu cầu 2026-11-29, thay điều kiện xong review ngày 2026-11-25); (2) vào nền ≤ 30 s thì tiếp tục, > 30 s thì về bản đồ chủ đề.
- Mâu thuẫn nhỏ phát hiện ở research.md (không sửa, để người dùng quyết): R8 gọi mục QA là "VIII (QA)" nhưng QA nằm ở mục "Quy trình phát triển & cổng chất lượng" của constitution, không ở nguyên tắc VIII; research R5/R6 xét Google Play trong khi constitution/spec 001 ghi app dùng riêng, cài sideload.
