# Specification Quality Checklist: Học cùng Bánh Bao — Phase 1

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-11-14
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Thay đổi 2026-11-16 (đồng bộ constitution v1.4.0; xem mục 1.5.0 bên dưới)

- [x] FR-002/003/005/009/011/016/024/025 cập nhật; thêm FR-030..FR-034 (chuỗi 3 game, tiến độ theo game, review, quy tắc chữ nội dung, huy hiệu chủ đề)
- [x] SC-005 viết lại; thêm SC-011..SC-014
- [x] Bảng nội dung (35 bài = 29 + 6 review, 0 video) và ma trận 3 game đồng bộ
- [x] Mục Clarifications 2026-11-16 ghi các mặc định
- [x] Không còn [NEEDS CLARIFICATION]; FR/SC không nêu chi tiết implementation (tên loại game kebab-case là thuật ngữ sản phẩm)
- [x] Chỗ còn nhắc "không có chữ" (User Story 1, edge case biểu tượng loa) đã sửa nhất quán

## Kiểm lại SC-005 / checklist T075 theo tiêu chí mới (T132) — 2026-11-19

SC-005: 100% màn hình của bé: 0 chữ chỉ dẫn, 0 ký tự tiếng Việt, mọi chữ là chữ nội dung đạt cỡ/tương phản (≤ 4 nhãn/màn, `count` ≤ 10), vùng chạm đủ lớn. Bằng chứng: toàn catalog 120 kịch bản (kết quả mới nhất mỗi kịch bản, `.qa-out/<wave>/results/*.json`; `qa:collect` 120/120 PASS), R16 do người dùng duyệt (chi tiết ở `tasks.md` T132).

- [x] 0 ký tự tiếng Việt: R4 áp dụng 89 kịch bản, PASS 89, FAIL 0; `qa:missing -- R4 R5` = 0 thiếu (R16 người dùng duyệt sheet 2026-11-19: không chữ trong ảnh/nút lỗi)
- [x] 0 chữ chỉ dẫn: R4 PASS 89/89 (chữ ngoài allowlist nội dung = 0)
- [x] ≤ 4 nhãn/màn, `count` ≤ 10: R5 áp dụng 69, PASS 69, FAIL 0 (`lesson-numbers-count-3` = 10 nhãn, đạt ngưỡng của `count`)
- [x] R16 contact sheet (chữ không cắt, nút không chồng, ảnh không viền nền, không lỗi bố cục): người dùng đã duyệt 2026-11-19
- [x] "100% màn hình của bé": mọi kịch bản màn của bé đã có R4/R5 (0 thiếu). Ngoại lệ có chủ ý, không phải màn của bé: `system-parent-gate`, `system-parent-gate-timeout`, `system-parent-gate-pass` (vùng phụ huynh có chữ tiếng Việt hợp lệ) và `smoke-gallery` (màn gallery chỉ cho nhà phát triển, tên màn tiếng Anh)
- [x] Nhãn `label-letter-a-text` = "A a": đã giải — `ContentLabel` cố ý hiển thị chữ hoa + thường; allowlist `tools/qa/lib/text.cjs` đã thêm chuỗi `x x` (a-z); 'A b' hay chữ có dấu vẫn FAIL
- [ ] Cỡ/tương phản chữ nội dung (FR-033: ≥ 48sp, chữ/số đơn ≥ 160sp, ≥ 4.5:1; ngoại lệ người dùng 2026-11-20: nhãn thẻ `memory-match` co vừa chiều rộng ô, miễn sàn cỡ chữ): bằng chứng máy chưa đủ — R7 (tương phản) chỉ PASS ở 2 kịch bản (`talk-scene-tutorial`, `trace-letter-tutorial`), 21 N/A (đo 0 mục tiêu), chưa có R7 ở 97/120; R2/R3 đo số/khe vùng chạm, không đo cỡ chữ. Cỡ/tương phản mới được duyệt bằng mắt (R16 người dùng duyệt 2026-11-19). Thuộc FR-033, không chặn T132
- [ ] Vùng chạm đủ lớn (≥ 96dp, nút chính ≥ 120dp) cho toàn bộ màn: chưa đối chiếu lại R1 trên toàn catalog (R1 cũ chỉ áp theo wave đã chạy). Thuộc requirement vùng chạm, không chặn T132

=> T132 đã đóng [X] trong `tasks.md`: các tiêu chí SC-005 về chữ (không chữ VI, không chữ chỉ dẫn, ≤ 4 nhãn/màn) đủ bằng chứng. Hai mục chưa tích ở trên (FR-033 cỡ/tương phản, vùng chạm) thuộc requirement khác và còn mở; T075 vẫn ở "[X] bản v1" cho tới khi hai mục đó có bằng chứng.

## Notes

- Spec đề cập "Android"/"Galaxy A22" vì đó là ràng buộc sản phẩm do phụ huynh đặt, không phải lựa chọn kỹ thuật.
- Các điểm có thể bàn thêm (đã chọn mặc định hợp lý, ghi trong Assumptions): thiết bị điện thoại Galaxy A22,
  hành vi khi hết giờ (khoá đến khi phụ huynh mở), tất cả bài học mở tự do.

## Thay đổi 2026-11-16 (đồng bộ constitution v1.5.0)

- [x] FR-004: ngoại lệ có chủ ý `shadow-match` (chạm sai: bóng lắc + boing, không đọc từ; sau 2 lần sai làm nổi bóng đúng + đọc từ đích; đúng/gợi ý thì đọc) — game-engine.md, T105, research D11, plan Complexity Tracking
- [x] FR-002/SC-013: bỏ trần 5 phút/bài; lượt ≤ 1 phút giữ nguyên; thời lượng chỉ là chỉ số tham khảo (estimatedMinutes không FAIL; T011/T088/T122/T131/R20 sửa theo)
