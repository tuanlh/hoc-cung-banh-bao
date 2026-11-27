# Contract: Teacher Call Manifest

> **Cập nhật 2026-11-20 (độ phân giải & thời lượng)**: người dùng chốt **540×960** sau khi đo chi phí; ffmpeg/model cho ra **528×960** (bội số 16), nên mọi nơi ghi 720×1280 nay là **528×960** (vẫn 9:16, ±0,02). Kịch bản đã duyệt dài 213–279 s nên V-06 nới thành FAIL ngoài [150000, 300000], WARN ngoài [180000, 285000]. Các ước tính chi phí/dung lượng/độ phóng suy ra từ 720×1280 chưa được tính lại (đo thật: xem manifest/tasks).

> **Cập nhật 2026-11-20 (QĐ-9 đã chốt)**: app xoay DỌC khi gọi, video phủ toàn màn (`cover`); KHÔNG còn cue chọn đáp án (`tapChoices`) — bỏ `cues[]`, `stubCues`, kiểu `TapChoicesCue`, `fit: blur|letterbox`. Còn lại `goodbyeAtMs` (đích tua khi hết giờ chơi) và các trường video.
>
> **Cập nhật 2026-11-26 (constitution 1.10.0)**: bổ sung `propCues[]` và `stubPropCues[]` cho sân khấu thẻ minh hoạ Show-and-Tell (`CallPropStage`) đồng bộ với lời nói thật trong MP4 trên cả 6 chủ đề (`extract_props.py` + `06_manifest.py`). Chạm thẻ chỉ nảy/lấp lánh thuần thị giác, không chấm đúng/sai, không phát âm thanh.

Nội dung cuộc gọi cô giáo nằm trong `content/` và là **nguồn sự thật duy nhất** giữa công cụ sản xuất (`tools/teacher-video/pipeline/06_manifest.py` ghi) và app (`src/core/teacher-call/manifest.ts` đọc;
`tools/validate-content` kiểm). Schema zod đặt ở `src/core/teacher-call/schema.ts` và dùng chung cho validator + runtime (giống [content-manifest.md](../../001-learning-games-mvp/contracts/content-manifest.md) của spec 001).

## Bố cục

```text
content/
├── topics.json                      # + trường tuỳ chọn "teacherCall": "<topicId>" trên mỗi Topic có cuộc gọi
└── teacher-call/
    └── manifest.json                # { schemaVersion, calls: { <topicId>: TeacherCall } } — SINH bởi 06_manifest.py, commit vào git

assets/video/teacher-call/
├── <topicId>.mp4                    # video full (H.264, xem "Mã hoá")
├── stub/<topicId>.mp4               # clip ~10 s cho QA/dev (TEACHER_CALL_ASSETS=stub)
└── posters/<topicId>.webp           # khung đầu, hiện ở màn "cuộc gọi đến" và ô "gọi cô"
```

Quyết định đã chọn (một nguồn cho mỗi loại dữ liệu): **`topics.json` chỉ giữ liên kết** (`teacherCall: "<topicId>"`, để Topic biết chủ đề có cuộc gọi); **toàn bộ chi tiết** (file, thời lượng, mốc tạm biệt) nằm trong
`content/teacher-call/manifest.json`, vì các trường này do công cụ sinh tự động và đổi mỗi lần sản xuất lại — không sửa tay.

## Quy ước tham chiếu asset

- `VideoRef`: tương đối `assets/video/`, không đuôi — `"teacher-call/hello"` → `assets/video/teacher-call/hello.mp4`; `"teacher-call/stub/hello"` → `assets/video/teacher-call/stub/hello.mp4`.
- `PosterRef`: tương đối `assets/video/`, không đuôi — `"teacher-call/posters/hello"` → `assets/video/teacher-call/posters/hello.webp`. Poster là khung hình đầy đủ nền, **không** phải RGBA trong
  suốt nên KHÔNG đặt trong `assets/images/**` (quy tắc RGBA của CLAUDE.md chỉ áp dụng cho `assets/images/**`).

## Schema

```ts
type TopicId = 'hello' | 'animals' | 'fruits-food' | 'things-toys' | 'numbers' | 'alphabet';  // + chủ đề mở rộng về sau (string kebab-case)

interface TeacherCallManifest {
  schemaVersion: 1;
  calls: Record<TopicId, TeacherCall>;
}

interface TeacherCall {
  version: number;               // ≥ 1, tăng mỗi lần sản xuất lại video
  aiGenerated: true;             // literal true; FR-017
  model: { name: string; version: string; license: string };   // ví dụ { name: 'InfiniteTalk', version: '2025-08', license: 'Apache-2.0' }
  generatedAt: string;           // 'YYYY-MM-DD'
  videoFile: VideoRef;
  width: number;                 // ffprobe; bản sản xuất hiện tại 528
  height: number;                // ffprobe; bản sản xuất hiện tại 960 (height > width)
  orientation: 'portrait';       // literal; video DỌC (QĐ chốt 2026-11-20); app xoay dọc khi phát (FR-022)
  aspect: '9:16';                // literal; width/height ≈ 0,5625 ± 0,02
  fit: 'cover';                  // literal; video phủ toàn màn dọc, contentFit="cover" căn giữa (cắt biên khi màn khác 9:16), không méo (QĐ-9 đã chốt; thay cho 'blur'|'letterbox')
  durationMs: number;            // ffprobe, ±100 ms
  poster: PosterRef;             // 9:16; dùng ở màn chuông (ảnh cô trong khung tròn), ô "gọi cô", khung nền màn kết thúc
  goodbyeAtMs: number;           // mốc bắt đầu đoạn tạm biệt; đích tua khi hết giờ chơi (FR-014); durationMs − goodbyeAtMs ≤ 15000
  // Chế độ stub (TEACHER_CALL_ASSETS=stub):
  stubFile: VideoRef;
  stubDurationMs: number;        // ≈ 10000
  stubGoodbyeAtMs: number;       // ví dụ 8000
  // Thẻ minh hoạ Show-and-Tell đồng bộ lời cô (constitution 1.10.0):
  propCues?: PropCue[];          // bản full (trong [0, durationMs])
  stubPropCues?: PropCue[];      // bản stub (trong [0, stubDurationMs])
}

interface PropCue {
  id?: string;
  startMs: number;               // 0 ≤ startMs < endMs ≤ durationMs (hoặc stubDurationMs)
  endMs: number;
  image: ImageRef;               // tương đối assets/images/, không đuôi (file .webp có thật)
  label?: string;                // nhãn tiếng Anh gọn (vd "apple", "A a", "1", "hello")
  itemId?: string;
  mode?: 'teach' | 'ask' | 'review' | 'listen';
}
// KHÔNG còn `cues[]`/`stubCues`/`tapChoices` (đã bỏ 2026-11-20): không có chọn đáp án hay "ting"/sao.
```

## Ví dụ (chủ đề hello)

`content/topics.json` (đoạn):

```json
{ "id": "hello", "order": 1, "...": "...", "lessons": ["hello-talk", "hello-morning", "hello-thanks", "hello-please", "hello-yesno", "hello-review"], "teacherCall": "hello" }
```

`content/teacher-call/manifest.json` (đoạn; số liệu minh hoạ):

```json
{
  "schemaVersion": 1,
  "calls": {
    "hello": {
      "version": 1,
      "aiGenerated": true,
      "model": { "name": "InfiniteTalk", "version": "2025-08", "license": "Apache-2.0" },
      "generatedAt": "2026-12-10",
      "videoFile": "teacher-call/hello",
      "width": 528,
      "height": 960,
      "orientation": "portrait",
      "aspect": "9:16",
      "fit": "cover",
      "durationMs": 250200,
      "poster": "teacher-call/posters/hello",
      "goodbyeAtMs": 242946,
      "stubFile": "teacher-call/stub/hello",
      "stubDurationMs": 10000,
      "stubGoodbyeAtMs": 2746
    }
  }
}
```

## Quy tắc validator (`npm run content:validate`)

FAIL (chặn build) nếu vi phạm; WARN là cảnh báo mềm.

| Mã | Quy tắc | Mức |
|---|---|---|
| V-01 | `manifest.schemaVersion === 1`; zod parse thành công; không có khoá thừa | FAIL |
| V-02 | Hai chiều: mọi `topic.teacherCall` phải có `manifest.calls[topic.teacherCall]` và `topic.teacherCall === topic.id`; mọi khoá `manifest.calls` phải được một topic khai báo | FAIL |
| V-03 | `aiGenerated === true`; `model.name/version/license` không rỗng; có mục credit tương ứng trong `assets/video/CREDITS.md` | FAIL |
| V-04 | File tồn tại: `videoFile`→`.mp4`, `poster`→`.webp`, `stubFile`→`.mp4`. **Ở chế độ `stub` chỉ bắt buộc `stubFile` + `poster`; ở chế độ `full` bắt buộc `videoFile` + `poster`** (stub luôn được kiểm trong CI) | FAIL |
| V-05 | `durationMs` (và `stubDurationMs`) khớp `ffprobe` ±100 ms; mã hoá đúng chuẩn: codec H.264, `yuv420p`, 25 fps, **dọc** (`height > width`, 528×960 hiện tại — validator kiểm khớp ffprobe và 9:16; video mẫu cũ 480×832 chỉ để tham khảo), `width`/`height` trong manifest khớp ffprobe, `orientation === 'portrait'`, `aspect === '9:16'` (±0,02), audio AAC (không H.265) | FAIL |
| V-06 | `durationMs ∈ [150000, 300000]`; ngoài `[180000, 285000]` chỉ WARN (kịch bản đã duyệt dài 213–279 s; mục tiêu QĐ-6 cũ 180–210 s không còn áp dụng) | FAIL / WARN |
| V-07 | `goodbyeAtMs ∈ (0, durationMs]`; `fit === 'cover'` (không còn `blur`/`letterbox`); không có khoá thừa `cues`/`stubCues` (zod strict) | FAIL |
| V-08 | `durationMs − goodbyeAtMs ≤ 15000` (đoạn tạm biệt ≤ 15 s, đích tua khi hết giờ chơi) | FAIL |
| V-09 | `propCues[]` (nếu có): `0 ≤ startMs < endMs ≤ durationMs`, ảnh `image` tồn tại trong `assets/images/**` (từ vựng/hành động/parade cả 6 chủ đề) | FAIL |
| V-10 | `stubPropCues[]` (nếu có): `0 ≤ startMs < endMs ≤ stubDurationMs`, ảnh `image` tồn tại trong `assets/images/**` | FAIL |
| V-11 | `stubDurationMs` ∈ [8000, 15000]; `stubGoodbyeAtMs ∈ (0, stubDurationMs]` và `stubDurationMs − stubGoodbyeAtMs ≤ 15000`; stub cùng `width/height` dọc 9:16 với bản full | FAIL |
| V-12 | `poster` là WebP, kích thước ≥ 360×640, cùng tỉ lệ dọc 9:16 với video | FAIL |
| V-13 | Tổng dung lượng các `.mp4` full ghi vào báo cáo; vượt ngân sách 450 MB base (tổng app) hoặc `size(mp4) / durationMin > 8 MB/phút` (video dọc 528×960 ước tính ~4,7–6,3 MB/phút, cần đo; ngưỡng cũ 12 MB/phút áp cho 720p ngang) | WARN (FAIL ở build `release`) |
| V-14 | `generatedAt` hợp lệ `YYYY-MM-DD`; `version ≥ 1` và không giảm so với bản đã commit trước (so git) | WARN |
| V-15 | Build `release`/`TEACHER_CALL_ASSETS=full` mà `videoFile` thiếu → FAIL; build `release` với cờ `stub` → FAIL (FR-019) | FAIL |

## Quy ước tên file & mã hoá

- Tên theo `topicId`: `hello`, `animals`, `fruits-food`, `things-toys`, `numbers`, `alphabet` (kebab-case ASCII, không dấu, không khoảng trắng). Không có biến thể/ngôn ngữ trong tên file.
- Video full: `assets/video/teacher-call/<topicId>.mp4`. Stub: `assets/video/teacher-call/stub/<topicId>.mp4`. Poster: `assets/video/teacher-call/posters/<topicId>.webp`.
- Mã hoá full: H.264 High, `yuv420p`, **dọc 528×960**, 25 fps, `-crf 23 -maxrate 1M -bufsize 2M` (hiệu chỉnh sau khi đo; ước tính ~4,7–6,3 MB/phút, cần đo), GOP 2 s, `+faststart`; audio AAC-LC mono 64 kbps, −16 LUFS; không H.265 (R6).
- Stub: cùng codec và cùng kích thước dọc 528×960 nhưng 10 s, ~< 1 MB; ghi rõ trong tên metadata `comment=stub`.
- `content/teacher-call/manifest.json` KHÔNG sửa tay; chỉ `tools/teacher-video/pipeline/06_manifest.py` ghi (kèm `version` tăng và `generatedAt`).

## Cờ build `TEACHER_CALL_ASSETS=stub|full`

| Cờ | Nguồn video | Dùng cho |
|---|---|---|
| `stub` (mặc định dev/e2e) | `stubFile` + `stubGoodbyeAtMs` + `stubDurationMs` | dev, `qa:parallel`, build e2e (giữ trần build 7 phút) |
| `full` | `videoFile` + `goodbyeAtMs` + `durationMs` | QA riêng của tính năng, build release, đo A22 thật |

- `tools/build-content` sinh `src/core/content/generated/teacherCallAssets.generated.ts`: bản đồ tĩnh `require()` tới đúng file của cờ hiện tại (Metro không `require` động); `poster` luôn lấy cùng một file.
- `src/core/teacher-call/manifest.ts` trả về một đối tượng "đã resolve" `{ topicId, source, durationMs, goodbyeAtMs, poster, aiGenerated, propCues }` theo cờ (`full` lấy `propCues`, `stub` lấy `stubPropCues`) — phần còn lại của app không biết stub/full (cùng mã, cùng đường chạy).
- Release từ chối `stub` (V-15). Cuộc gọi chủ đề nào không có asset ở chế độ hiện tại → không hợp lệ → ô "gọi cô" ẩn, không mời gọi (FR-013).

## Hành vi runtime phụ thuộc manifest

- **Hiển thị video dọc (QĐ-9 đã chốt)**: khi bé nhận cuộc gọi app xoay DỌC (FR-022) rồi hiển thị video PHỦ TOÀN MÀN (`contentFit="cover"` theo `fit`, căn giữa; A22 dọc ~339×753 dp cắt ~10% mỗi biên); không méo, không viền đen. PiP ở góc phải-trên dưới thanh trên, không che mặt cô (vùng cấm PiP kiểm bởi QC, TR-004). `orientation`/`aspect` dùng để quyết định khoá `PORTRAIT_UP`. Từ 2026-11-26 cách vẽ đi theo hình dạng cửa sổ: cửa sổ ngang hoặc rộng/cao > 0,75 (xoay thất bại, màn lớn bỏ khoá hướng) → `contain` giữa nền mờ từ poster. Chỉ MỘT video dọc cho mọi thiết bị (CH-1 đã đóng: không có biến thể ngang).
- Đồng hồ cuộc gọi ở thanh trên (trang trí) lấy `positionMs` của trình phát (`expo-video`, cập nhật mỗi ≤ 250 ms), dạng mm:ss, dừng khi video dừng.
- `Session.ending` giữa cuộc gọi: nếu `positionMs < goodbyeAtMs` thì `seek(goodbyeAtMs)`; phát tới hết (≤ 15 s), màn "cuộc gọi đã kết thúc", xoay ngang rồi `onDone`. Video hết (kể cả khi tua) → màn kết thúc 2 s → xoay ngang.
- Đọc manifest thất bại (schema sai ở runtime) → coi mọi chủ đề là không có cuộc gọi, ghi log cục bộ, không crash (validator đã chặn ở build, đây là lớp phòng thủ).
