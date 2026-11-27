# Data Model — Học cùng Bánh Bao Phase 2 (Cuộc gọi video giả lập)

Ba nhóm dữ liệu:
1. **Nội dung tĩnh** (đóng gói, chỉ đọc): `TeacherCall` (một mục của `TeacherCallManifest`), thêm trường `teacherCall` vào `Topic` — định nghĩa trong
   `content/teacher-call/manifest.json` + `content/topics.json`; schema ở [contracts/teacher-call-manifest.md](contracts/teacher-call-manifest.md).
2. **Dữ liệu người dùng** (MMKV, đọc/ghi, theo mẫu `loadVersioned` + zustand của `src/core/storage/settings.ts`): `TeacherCallPrefs` (CameraConsent) và `TeacherCallState`.
3. **Dữ liệu công cụ sản xuất** (không bundle): `CallScript`, `Clip`, `QcReport`, `ApprovalRecord` trong `tools/teacher-video/`.

Mọi id dùng `kebab-case` ASCII. `TopicId` là id chủ đề của spec 001 (hello, animals, fruits-food, things-toys, numbers, alphabet); id cuộc gọi = `TopicId`.

## Nội dung tĩnh

### Topic (mở rộng của spec 001)
| Field | Type | Rule |
|---|---|---|
| teacherCall | `TopicId`? | tham chiếu tới mục cùng id trong `manifest.calls`; vắng = chủ đề chưa có cuộc gọi. Nếu có, `manifest.calls[teacherCall]` PHẢI tồn tại và `teacherCall === topic.id` |

Không có `teacherCall` trong `Lesson`: cuộc gọi không phải bài/game, không có `GameStep`, không cấp sao (FR-001). Lesson review của chủ đề là điểm kích hoạt (`lesson.kind === 'review'` và `lesson.topicId`).

### TeacherCall (một mục của manifest)
| Field | Type | Rule |
|---|---|---|
| id | `TopicId` | khoá trong `manifest.calls`, = `topic.id` |
| version | integer ≥ 1 | tăng khi video đổi (dùng để tham chiếu/ghi nhận, không bắt xem lại) |
| aiGenerated | `true` | BẮT BUỘC literal `true` (FR-017); validator FAIL nếu khác |
| videoFile | `VideoRef` | `teacher-call/<topicId>` → `assets/video/teacher-call/<topicId>.mp4` (tương đối `assets/video/`, không đuôi) |
| width | integer | chiều rộng điểm ảnh khớp ffprobe; bản sản xuất hiện tại **528** (dọc) |
| height | integer | chiều cao điểm ảnh khớp ffprobe; bản sản xuất hiện tại **960** (dọc); `height > width` |
| orientation | `'portrait'` | literal `'portrait'` (video dọc, QĐ chốt 2026-11-20); app dùng để khoá `PORTRAIT_UP` khi vào màn gọi (FR-022, QĐ-9) |
| aspect | `'9:16'` | literal `'9:16'`; `width/height` ≈ 0,5625 (± 0,02) |
| fit | `'cover'` | literal `'cover'` (QĐ-9 đã chốt; thay các giá trị blur/letterbox cũ): video phủ toàn màn dọc, `contentFit="cover"` căn giữa, cắt biên khi màn khác 9:16, KHÔNG méo |
| durationMs | integer | khớp ffprobe ±100 ms; 150 000–240 000 (2,5–4 phút; cảnh báo mềm ngoài mục tiêu 180 000–210 000, QĐ-6) |
| poster | `PosterRef` | `teacher-call/posters/<topicId>` → `assets/video/teacher-call/posters/<topicId>.webp` (tương đối `assets/video/`, KHÔNG nằm trong `assets/images/**`, vì không phải RGBA trong suốt); **dọc 9:16** (≥ 360×640) |
| goodbyeAtMs | integer | mốc bắt đầu đoạn tạm biệt (cô vẫy tay chào); `durationMs − goodbyeAtMs ≤ 15 000`; đích tua khi hết giờ chơi (FR-014) |
| stubFile | `VideoRef` | `teacher-call/stub/<topicId>` → clip ~10 s dùng ở chế độ `stub` |
| stubDurationMs | integer | ≈ 10 000; stub cùng `width/height/orientation` với bản full (dọc 9:16); đủ để QA xoay màn hình/nút kết thúc/màn kết thúc |
| stubGoodbyeAtMs | integer | trong stub (mặc định 8 000); `stubDurationMs − stubGoodbyeAtMs ≤ 15 000` |
| propCues | `PropCue[]` | danh sách thẻ minh hoạ Show-and-Tell đồng bộ timestamp audio thật của video full trên cả 6 chủ đề |
| stubPropCues | `PropCue[]` | danh sách thẻ minh hoạ Show-and-Tell nằm trong cửa sổ clip stub (~10 s) để QA/dev chạy đủ sân khấu đạo cụ |
| model | `{ name, version, license }` | nguồn sinh video (ghi credit); `license` là chuỗi SPDX hoặc "proprietary" |
| generatedAt | string (ISO date) | |

### Cue chạm (`TapChoicesCue`) ĐÃ BỎ (2026-11-20) — Bổ sung `PropCue` Show-and-Tell (2026-11-26)

Kiểu `TapChoicesCue` và mảng `cues[]` (tương tác chọn đáp án, "ting", sao) vẫn bị BỎ: cuộc gọi là video một chiều, không có đúng/sai. Thay vào đó, `TeacherCall` mang `propCues[]` (và `stubPropCues[]`) để đồng bộ thẻ minh hoạ Show-and-Tell (`CallPropStage`) theo lời nói của cô Anna trên cả 6 chủ đề (`hello`, `animals`, `fruits-food`, `things-toys`, `numbers`, `alphabet`):

```ts
interface PropCue {
  id?: string;
  startMs: number;          // mốc bắt đầu hiện thẻ (0 ≤ startMs < endMs ≤ durationMs)
  endMs: number;            // mốc ẩn thẻ
  image: ImageRef;          // ảnh có thật trong assets/images/** (không đuôi .webp)
  label?: string;           // chữ nội dung tiếng Anh gọn (vd "apple", "A a", "1", "hello")
  itemId?: string;          // id mục học tham chiếu (nếu gắn với LearningItem)
  mode?: 'teach' | 'ask' | 'review' | 'listen'; // 'listen' bật hào quang vàng nhẹ khi cô chờ bé nói/làm theo
}
```

### TeacherCallManifest
`{ schemaVersion: 1, calls: Record<TopicId, TeacherCall> }` — xem contract. Nguồn sự thật cho app (`src/core/teacher-call/manifest.ts`) và `tools/validate-content`.

## Dữ liệu người dùng (MMKV, có `schemaVersion`)

### TeacherCallPrefs — CameraConsent (khoá MMKV `teacherCallPrefs`, schemaVersion **1**)

Quyết định lưu trữ: bám đúng cách spec 001 lưu cài đặt phụ huynh (`parentSettings`: `loadVersioned<T>(KEY, version, default)` + `storage.setJson` + zustand `create`) nhưng ở **khoá riêng**, không thêm
trường vào `ParentSettings` (đang `schemaVersion: 1` dạng literal; thêm trường sẽ buộc migration v1→v2 cho một tính năng tuỳ chọn). Store đặt ở `src/core/teacher-call/prefs.ts` để cả `features/parent-zone/teacher-call`
(ghi) và `features/teacher-call` (đọc) dùng mà không import chéo feature.

```ts
interface TeacherCallPrefs {
  schemaVersion: 1;
  cameraEnabled: boolean;        // công tắc phụ huynh; mặc định TRUE (FR-009, QĐ-5 chốt 2026-11-20) nhưng chỉ có hiệu lực khi consentVersion hợp lệ + quyền OS đã cấp
  consentVersion: number | null; // phiên bản nội dung đồng ý phụ huynh đã chấp nhận; null = chưa đồng ý
  consentedAt?: string;          // ISO, thời điểm đồng ý
}
const CURRENT_CONSENT_VERSION = 1;
```
Quy tắc:
- `defaultPrefs() = { schemaVersion: 1, cameraEnabled: true, consentVersion: null }` (QĐ-5: camera mặc định BẬT; nếu thử với bé thấy xao nhãng — SC-008 — chỉ cần đổi `cameraEnabled` mặc định về `false`).
- **Camera hiệu lực** (`cameraAllowed`) = `cameraEnabled && consentVersion === CURRENT_CONSENT_VERSION` (tức phụ huynh đã qua Parent Gate + đồng ý). PiP chỉ hiện khi `cameraAllowed && permission.granted` (quyền OS đọc từ `useCameraPermissions`) cùng các điều kiện của `useCameraGate`. Mặc định (`consentVersion = null`) → không bao giờ mở camera, không xin quyền, không hộp thoại cho bé; video vẫn phát bình thường.
- Lần đầu có cuộc gọi, phụ huynh mở khu phụ huynh (sau Parent Gate) → `ConsentScreen`; chỉ khi phụ huynh Đồng ý: `consentVersion = CURRENT`, `consentedAt = now`, `cameraEnabled = true`, rồi mới xin quyền hệ điều hành (một lần). Từ đó các cuộc gọi sau tự bật camera (nếu quyền còn).
- Phụ huynh từ chối đồng ý → `cameraEnabled = false` (từ chối rõ ràng, không nhắc lại), `consentVersion` giữ nguyên.
- Tắt công tắc → `cameraEnabled = false` (giữ `consentVersion`; bật lại không phải đồng ý lại trừ khi tăng `CURRENT_CONSENT_VERSION`).
- `sanitize`: ép về mặc định (`cameraEnabled: true`, `consentVersion: null`) nếu giá trị không hợp lệ — vẫn an toàn vì `consentVersion = null` khiến camera không hiệu lực.
- **Quyền CAMERA của hệ điều hành KHÔNG lưu**; luôn đọc trực tiếp từ `useCameraPermissions()` mỗi lần cần (người dùng có thể thu hồi trong Cài đặt Android bất kỳ lúc nào).
- **Không có trường nào chứa dữ liệu camera** (ảnh, khung hình, đặc trưng). "Xoá tiến độ" KHÔNG xoá `teacherCallPrefs` (là cài đặt).

### TeacherCallState — trạng thái xem (khoá MMKV `teacherCallState`, schemaVersion **1**)
```ts
type CallOutcome = 'completed' | 'skipped' | 'aborted' | 'failed';

interface CallRecord {
  topicId: TopicId;
  lastOutcome: CallOutcome;          // kết quả lần mời/xem gần nhất
  completedCount: number;            // số lần xem trọn
  firstCompletedAt?: string;         // ISO
  lastOpenedAt: string;              // ISO
  manifestVersion: number;           // version video lần xem gần nhất
}

interface TeacherCallState {
  schemaVersion: 1;
  calls: Record<TopicId, CallRecord>;
}
```
Quy tắc:
- `completed`: ghi khi video chạy tới hết (qua `goodbyeAtMs` và kết thúc), kể cả khi tua tới `goodbyeAtMs` do hết giờ (vẫn tính "xem trọn" vì cô đã chào tạm biệt).
- `skipped` (không chạm 10 s), `aborted` (bé/phụ huynh chạm nút KẾT THÚC / nền > 30 s), `failed` (lỗi player/asset): KHÔNG tăng `completedCount`; không ảnh hưởng tiến độ học; ô "gọi cô" vẫn còn.
- Không có "đã mời trong phiên này" persist: việc "không lặp lại trong cùng phiên" giữ trong bộ nhớ (reset khi mở lại app/phiên mới).
- Đổi `manifest.version` không xoá bản ghi (không bắt xem lại).
- "Xoá tiến độ" của khu phụ huynh xoá `teacherCallState` (về `{ calls: {} }`), giữ `teacherCallPrefs`.
- Ô "gọi cô" luôn nằm ở cuối danh sách bản đồ chủ đề (sau ô review) khi manifest và asset hợp lệ cho `topicId` ở chế độ build hiện tại (FR-008, FR-013). Ô mở khoá/cho chạm gọi khi tiến độ 001 cho thấy `<topic>-review` có `completedCount >= 1` (đã hoàn thành ≥ 1 lần) **và** đủ điều kiện giờ chơi (`eligibility`, gồm phiên `idle`); khi chưa đủ điều kiện, ô hiển thị mờ kèm biểu tượng khoá nhỏ và chạm chỉ rung nhẹ (không gọi). Không phụ thuộc `TeacherCallState` (kể cả khi chưa từng xem). *(Cập nhật 2026-11-25.)*

### Trạng thái cuộc gọi (in-memory, `useCallMachine`; cập nhật 2026-11-20 theo QĐ-9)
```
idle ──(review xong ∧ eligibility)──▶ incoming (NGANG) ──(chạm nút xanh)──▶ rotatingIn ──(đã xoay dọc | quá 1,5 s | lỗi → vẫn phát, bố cục theo hình dạng cửa sổ)──▶ playing
playing ──(qua goodbyeAtMs / Session.ending)──▶ wrapUp ──(video hết)──▶ endScreen(2 s) ──▶ rotatingOut ──▶ ended(completed)
  incoming ──(10 s không chạm)──▶ ended(skipped)                         // chưa xoay
  playing|wrapUp ──(chạm nút KẾT THÚC)──▶ endScreen(1 s) ──▶ rotatingOut ──▶ ended(aborted)
  playing|wrapUp ──(nền > 30 s rồi quay lại)──▶ rotatingOut ──▶ ended(aborted)   // không có endScreen
  incoming|rotatingIn|playing|wrapUp ──(lỗi player/asset thiếu)──▶ rotatingOut ──▶ ended(failed)
```
`rotatingIn` = mờ sang đen → `lockAsync(PORTRAIT_UP)` → chờ đổi hướng (trần 1,5 s) → immersive + giữ sáng → mờ vào video. `rotatingOut` = mờ sang đen → `lockAsync(LANDSCAPE)` + áp lại immersive ngang → mờ ra màn thường; là bước BẮT BUỘC trên mọi đường vào `ended` nếu đã từng vào dọc (một điểm khôi phục duy nhất, try/finally; lỗi xoay ngang → thử lại 1 lần).
Hành vi khi `ended`: ghi `CallRecord` (chỉ cập nhật `lastOutcome/lastOpenedAt`, và `completedCount` nếu `completed`) → `onDone()` (về Topic hoặc Rest nếu Session đã khoá).
Nền: `playing|wrapUp` tạm dừng khi AppState ≠ `active` hoặc bị cuộc gọi điện thoại thật/mất audio focus chen vào, camera unmount, đồng hồ cuộc gọi dừng; về `active` trong ≤ 30 s → tiếp tục vị trí cũ (vẫn dọc), > 30 s → `rotatingOut` → `ended(aborted)`.

### Trạng thái camera (in-memory, `useCameraGate`)
```
off ──(cameraAllowed [= cameraEnabled(mặc định true) ∧ đã đồng ý] ∧ permission.granted ∧ hasFrontCamera ∧ foreground ∧ ¬thermalSevere)──▶ active
active ──(nền | rời màn | video hết | thermal ≥ severe | mất quyền | lỗi mở camera | công tắc tắt)──▶ off
```
`off` luôn là trạng thái im lặng (không báo gì cho bé). Lý do `off` được log cục bộ (không gửi) để phụ huynh/dev biết khi gỡ lỗi.

## Dữ liệu công cụ sản xuất (không bundle)

### CallScript (kịch bản nguồn — `tools/teacher-video/scripts/<topic>.json`)
```ts
interface CallScript {
  topic: TopicId;
  version: number;
  voice: { provider: 'kokoro' | 'azure' | 'chatterbox' | 'orpheus'; name: string; speed?: number };  // giọng nữ người lớn tiếng Anh (QĐ-4); đã chốt { provider: 'azure', name: 'en-US-AvaMultilingualNeural' } với rate -10% (Kokoro `af_heart` chỉ ở video mẫu cũ)
  segments: Segment[];                                                               // thứ tự = thứ tự trong video
}

interface Segment {
  id: string;                          // ví dụ "greet-1"
  kind: 'greet' | 'chat' | 'teach' | 'ask' | 'review' | 'bye' | 'listen';
  lines: { text: string; pauseAfterMs: number }[];   // text tiếng Anh; pauseAfterMs ≥ 4000 (mục tiêu 5000–6000) sau câu hỏi/hỏi thăm/mời làm động tác — cho bé nói/làm động tác (pseudo-contingent)
}
```
Quy tắc: segment đầu là `greet` và dòng đầu bắt đầu bằng "Hi there!" (cô chào ngay, không khoảng lặng đầu); đúng 1 segment `bye` ở cuối (cô vẫy tay; giữ khung ≥ 1 s sau câu cuối); mọi `ask`/`chat` có dòng cuối với `pauseAfterMs ≥ 4000`; không còn `cue` (đã bỏ 2026-11-20); `06_manifest` tính `goodbyeAtMs` = thời điểm bắt đầu segment `bye` trong video cuối; tổng thời lượng ước tính 150–240 s; câu thoại KHÔNG chứa lời giả trực tiếp ("I am calling you live" bị cấm bằng danh sách từ khoá lint); không nhắc tên người có thật.

### Clip (đoạn sinh)
| Field | Type | Rule |
|---|---|---|
| id | string | `<topic>/seg_XX` |
| segmentId | string | tham chiếu `Segment.id` |
| startMs, endMs | integer | vị trí trong video cuối (tính ở `02_segment`, hiệu chỉnh ở `06_manifest`) |
| seed | integer | seed sinh |
| durationMs | integer | ≤ 40 000 (`listen` ~ 4 000) |
| status | enum | `pending → generated → qcPassed \| qcFailed → approved \| rejected` |
| qc | `QcReport` | điểm LSE-D, LSE-C, arcface min, ΔE, cờ khung đen, lệch thời lượng |
| approval | `{ approved: boolean, note?: string, at: string }` | duyệt tay (`approval.json`) |

Chuyển trạng thái: `qcFailed`/`rejected` → sinh lại cùng `segmentId` với seed khác (về `generated`); chỉ `approved` được `06_manifest` đưa vào video cuối.

### QcReport
`{ lseD, lseC, arcfaceMinPerSecond, deltaE, blackFrames: boolean, durationDriftMs, faceHeightRatioMin, faceHeightRatioMax, faceInFrame: boolean, pass: boolean }`; `pass` = LSE-D ≤ 8,5 ∧ LSE-C ≥ 6 ∧ ArcFace mỗi giây ≥ 0,6 ∧ ΔE < 5 ∧ ¬blackFrames ∧ |durationDriftMs| ≤ 100 ∧ `faceHeightRatioMin ≥ 0,18` ∧ `faceHeightRatioMax ≤ 0,35` ∧ `faceInFrame` (khuôn mặt, đỉnh đầu–cằm, chiếm 18–35% chiều cao khung dọc và nằm trọn trong khung; ngưỡng đề xuất, hiệu chỉnh trên A22 — spec TR-004).

## Quan hệ

```
Topic 1 ──0..1── TeacherCall (manifest.calls[topic.id])   // một video + goodbyeAtMs; không còn Cue
Lesson(kind=review, topicId) ──kích hoạt──▶ TeacherCall
TeacherCall 1 ──0..1── CallRecord (TeacherCallState)         // theo topicId
TeacherCall 1 ──*── PropCue (propCues / stubPropCues)        // thẻ Show-and-Tell đồng bộ lời cô
TeacherCallPrefs: 1 bản duy nhất (CameraConsent), độc lập với TeacherCall
CallScript 1 ──* Segment 1 ──* Clip ──▶ (06_manifest + extract_props) ──▶ TeacherCall.videoFile/goodbyeAtMs/propCues
```

## Luật toàn vẹn (validator — chi tiết: contract)

1. `topic.teacherCall` ⇔ `manifest.calls[topic.teacherCall]` (hai chiều).
2. Mọi file (`videoFile`, `poster`, `stubFile`) tồn tại; `durationMs`/`stubDurationMs` khớp ffprobe ±100 ms; `width`/`height` khớp ffprobe, `orientation === 'portrait'`, `aspect === '9:16'`, poster cùng tỉ lệ.
3. `goodbyeAtMs ∈ (0, durationMs]`, `durationMs − goodbyeAtMs ≤ 15 000`; `fit === 'cover'`; không có khoá thừa `cues`/`stubCues` (cue chọn đáp án đã bỏ).
4. `propCues[]` (trong `durationMs`) và `stubPropCues[]` (trong `stubDurationMs`): `0 ≤ startMs < endMs ≤ duration`, mọi `image` tồn tại trong `assets/images/**`.
5. `aiGenerated === true`; `model.license` không rỗng; credits có mục tương ứng trong `assets/video/CREDITS.md`.
6. Tổng dung lượng `assets/video/teacher-call/*.mp4` ghi trong báo cáo validator (cảnh báo khi vượt ngân sách FR-020).
