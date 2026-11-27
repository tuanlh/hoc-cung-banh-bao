# Data Model — Học cùng Bánh Bao Phase 1

> **Cập nhật 2026-11-26 (constitution 2.0.0)** — thay thế mọi mô tả cũ trái ngược trong tài liệu này: không linh vật (nền tranh
> `assets/backgrounds/`); không lời giới thiệu, tutorial, lời chuyển cảnh, lời gọi khi chờ (`script.intro` tuỳ chọn và không phát;
> `seenTutorials` chỉ còn để đọc dữ liệu cũ); gợi ý 5s (một lời nhắc mỗi màn chơi) + 8s (mũi tên im lặng); app không tự làm hộ;
> giữa hai game phát `sfx/round-win`; `feed-mascot` là trò "bỏ vào giỏ". Chi tiết: spec.md FR-035…FR-040.

Hai nhóm dữ liệu:
1. **Nội dung tĩnh** (đóng gói, chỉ đọc): Topic, Lesson (kèm GameStep), LearningItem, VoiceLine, Sticker — định
   nghĩa trong `content/**/*.json`, schema ở [contracts/content-manifest.md](contracts/content-manifest.md).
2. **Dữ liệu người dùng** (MMKV, đọc/ghi): Progress, Session, ParentSettings.

Mọi id dùng `kebab-case` ASCII, duy nhất toàn cục trong loại của nó.

## Nội dung tĩnh

### Topic
| Field | Type | Rule |
|---|---|---|
| id | string | ví dụ `animals` |
| order | number | thứ tự trên sảnh |
| icon | ImageRef | ảnh lớn trên sảnh |
| color | string (hex) | màu chủ đạo |
| introVoice | VoiceRef (vi) | "Mình cùng gặp các bạn động vật nhé!" |
| nameVoiceEn | VoiceRef (en) | "Animals" |
| lessons | LessonId[] | ≥ 2, theo thứ tự gợi ý; **phần tử cuối LUÔN là `<topicId>-review`** (đúng 1 review/chủ đề) |

Chủ đề **hoàn thành** (cúp sáng) khi mọi bài trong `lessons` (gồm cả review) đã xong cả 3 game ít nhất một lần
(xem Progress bên dưới).

### Lesson
| Field | Type | Rule |
|---|---|---|
| id | string | ví dụ `animals-pets`; review: `<topicId>-review` |
| topicId | TopicId | phải tồn tại |
| order | number | 1-based trong chủ đề, khớp vị trí trong `topic.lessons` |
| kind | `'lesson'` \| `'review'` | review: đúng 1/chủ đề, `order` lớn nhất |
| itemIds | ItemId[] | 2–6 mục học của bài (hợp các mục của 3 game; hello chỉ 2 cụm/bài; ngoại lệ numbers: tới 10 vì game `count`) |
| thumbnail | ItemId? | mục có ảnh đại diện trên bản đồ bài (mặc định `itemIds[0]`); review không dùng — ô review tự ghép ảnh tối đa 4 mục đầu |
| scene | ImageRef? | nền bài |
| music | AudioRef? | nhạc nền |
| games | `[GameStep, GameStep, GameStep]` | **đúng 3 phần tử**, thứ tự = G1 → G2 → G3, cố định (không ngẫu nhiên) |
| script | LessonScript | `intro`, `outro` (và `hints?`) |
| reward | StickerId | sticker trao khi hoàn thành cả 3 game (ở màn ăn mừng cuối bài) |
| estimatedMinutes | number | chỉ thông tin tham khảo (tổng 3 game + 2 màn chuyển), không có trần cứng |

**Bỏ** `gameType`, `params`, `script.prompt` ở cấp bài: chúng nằm trong `GameStep`.

**GameStep**
| Field | Type | Rule |
|---|---|---|
| gameType | GameType | thuộc 1 trong 3 nhóm slot (xem dưới) |
| params | object | theo `gameType` (contracts/game-engine.md) |
| itemIds | ItemId[]? | tập con của `lesson.itemIds` mà game này dùng; mặc định = `lesson.itemIds`. ITEM_RULES kiểm tra trên tập hiệu lực (`step.itemIds ?? lesson.itemIds`) |
| script | `{ intro?: VoiceRef }`? | ghi đè lời mở đầu game; mặc định dùng chỉ dẫn chung của loại game (`content/voice/vi.json`) |

**Nhóm slot** (SC-011, FR-005):
**Bài thường (`kind: 'lesson'`)** (nguồn: `NORMAL_SLOTS` trong `src/core/content/schema.ts`):
  - **G1 (làm quen)** ∈ {`tap-to-hear`, `talk-scene`, `video`, `peekaboo`, `explore-scene`}
  - **G2 (nhận diện)** ∈ {`find-it`, `shadow-match`, `pop-balloons`, `feed-mascot`, `fishing`, `mole-peek`, `catch-gift`}
  - **G3 (củng cố)** ∈ {`memory-match`, `drag-match`, `jigsaw`, `trace-letter`, `count`, `drive-path`, `sort-baskets`,
  `train-load`, `connect-dots`, `phonics-pair`, `stack-tower`}

**Bài review (`kind: 'review'`) có tập slot RIÊNG** (`REVIEW_SLOTS`, không dùng nhóm trên):
- G1 ∈ {`find-it`, `fishing`}
- G2 ∈ {`memory-match`, `drive-path`, `catch-gift`, `sort-baskets`, `rhythm-drum`, `phonics-pair`}
- G3 ∈ {`memory-match`, `drag-match`, `catch-gift`, `sort-baskets`}

**LessonScript**: `intro` (vi; app không còn phát lời mở đầu từ hiến pháp 2.0.0), `outro` (vi),
`hints?` (ghi đè gợi ý mặc định). Câu yêu cầu từng game (`prompt`, có chèn `{item}` → audio EN của mục) là câu
dùng chung theo loại game trong `content/voice/vi.json`, không khai báo ở cấp bài nữa.

**Luật toàn vẹn** (chi tiết + danh sách validate: content-manifest.md):
`games.length === 3`; 3 `gameType` khác nhau; mỗi slot đúng nhóm; `step.itemIds ⊆ lesson.itemIds`;
`ITEM_RULES` theo từng step; mỗi chủ đề đúng 1 review đứng cuối; `itemIds` của review ⊆ hợp `itemIds` các bài
thường cùng chủ đề; review dùng tập slot riêng (`REVIEW_SLOTS` — không kiểm theo
nhóm slot của bài thường); luật chống trùng R-DUP-1..5; `estimatedMinutes` chỉ là thông tin (không bao giờ FAIL; chỉ cảnh báo mềm, không chặn build, nếu > 10).

### LearningItem
| Field | Type | Rule |
|---|---|---|
| id | string | ví dụ `dog` |
| en | string | "dog" — chữ hiển thị khi là nội dung; **chỉ ký tự `^[A-Za-z0-9 '!?.,-]+$`** (chặn dấu tiếng Việt, dấu nháy cong…) |
| vi | string | "con chó" — chỉ cho phụ huynh/tool, không hiển thị cho bé |
| kind | enum | `word` \| `letter` \| `number` \| `phrase` |
| image | ImageRef | bắt buộc (trừ phrase dùng `scene`; `memory-match` chấp nhận `image` hoặc `scene` làm mặt thẻ); PNG/WebP **RGBA trong suốt** (xem CLAUDE.md) vì `shadow-match`/`jigsaw` dựa vào alpha |
| audioEn | AudioRef | bắt buộc (với chữ cái: chỉ tên chữ, ngắn) |
| audioEnPhrase | AudioRef? | chữ cái: đoạn "as in apple" đọc riêng; app ghép `audioEn` + lặng + phrase + lặng + `audioEn` (R8a); chỉ `tap-to-hear` dùng |
| phraseGapsMs | [number, number]? | quãng lặng THÊM ms [chữ→phrase, phrase→chữ]; mặc định [2000, 0] |
| sfx | AudioRef? | âm thật (chó sủa) |
| letter | string? | với kind=letter: "A" (1 ký tự, khớp regex trên) |
| value | number? | với kind=number: 1–10 |
| style | enum | `realistic-soft` \| `cute-cartoon` (cho pipeline ảnh) |

Các field hiển thị cho bé (`en`, `letter`, `value`, và `en` của phrase — field `ContentLabel` `phrase` ↔ `Item.en` của mục kind=phrase) là **nguồn duy nhất** của `ContentLabel`
(contracts/ui-child-zone.md); `vi` không bao giờ vào child zone.

### VoiceLine
| Field | Type | Rule |
|---|---|---|
| id | string | ví dụ `praise-03`, `hint-tap-object`, `prompt-memory-match` |
| lang | `vi` \| `en` | |
| text | string | nội dung để TTS/thu âm |
| purpose | enum | `greeting` \| `intro` \| `prompt` \| `praise` \| `gentle-wrong` \| `hint` \| `idle-call` \| `timer-warning` \| `rest` \| `outro` \| `tutorial` \| `transition` (hai giá trị cuối mới) |
| file | AudioRef | sinh bởi `tools/gen-voice` |

Bộ thoại dùng chung (`content/voice/vi.json`): chào (sáng/chiều/tối), ≥ 3 câu sai nhẹ (không còn bộ câu khen từng lần đúng — Quyết định người dùng 2026-11-20; enum `purpose` vẫn giữ `praise` cho lời chúc mừng cuối bài)
nhàng (dạng `gentle-wrong` có chỗ chèn `{item}`, ví dụ "Đây là {item}. Mình tìm {target} nhé!"), gợi ý theo kiểu trò chơi, lời gọi khi bé im lâu, báo sắp hết giờ, chào nghỉ ngơi. **Mới**: `prompt` + `hint` +
`tutorial` cho 5 loại game mới; ≥ 3 câu `transition` giữa hai game; `review-intro`/`review-outro`; lời mừng cúp chủ đề
(danh sách đầy đủ: research.md R19).

### Sticker
`id`, `image`, `itemId` (để đọc tên EN), `lessonId`. Review trao sticker cúp `trophy-<topicId>` (6 sticker mới —
quyết định D7 đã chốt: giữ, research.md R18).

## Dữ liệu người dùng (MMKV, có `schemaVersion`)

### Progress (schemaVersion **2**)
```ts
type GameDone = [boolean, boolean, boolean];            // G1, G2, G3 của lượt chơi hiện tại

interface LessonProgress {
  lessonId: LessonId;                                   // khoá của record (giữ thêm trong value cho dễ test)
  gamesDone: GameDone;
  bestStars: 0 | 1 | 2 | 3;                             // cao nhất từng đạt, KHÔNG BAO GIỜ giảm
  updatedAt: string;                                    // ISO
  // giữ từ v1 (thống kê phụ huynh):
  completedCount: number;                               // số lần xong đủ 3 game
  firstCompletedAt?: string;
}

{
  schemaVersion: 2,
  lessons: Record<LessonId, LessonProgress>,
  stickers: StickerId[],                // không trùng
  seenTutorials: GameType[],            // đã xem hướng dẫn bàn tay (12 loại)
  dailyMinutes: Record<'YYYY-MM-DD', number>
}
```

Quy tắc:
- `completeGame(lessonId, gameIndex)`: đặt `gamesDone[i] = true`, `bestStars = max(bestStars, số true)`,
  `updatedAt = now`, **ghi MMKV đồng bộ ngay** (trước khi LessonPlayer chuyển Rest khi hết giờ — SC-014).
  Nếu cả 3 true: `completedCount++`, `firstCompletedAt ??= now`, trao sticker (nếu chưa có).
- Vào lại bài: LessonPlayer bắt đầu từ **game đầu tiên có `gamesDone[i] === false`**. Game đang dở (chưa gọi
  `onComplete`) làm lại từ đầu, không lưu giữa chừng.
- Bài đã xong cả 3 game khi vào lại: **chơi lại từ G1** — LessonPlayer gọi `resetRun(lessonId)` (hàm riêng) đặt
  `gamesDone` về `[false,false,false]` (lượt mới), `bestStars` giữ nguyên (3). `nextGameIndex(lessonId)` là hàm
  chỉ-đọc (không ghi). Các sao của lượt mới không làm `bestStars` giảm.
- **Bài "đã hoàn thành"** (dùng cho `nextSuggested` và cúp): `bestStars === 3` (đã từng xong đủ 3 game, độc lập với
  lượt chơi lại). Hệ quả: bài cũ được migrate (1 sao) vẫn là "chưa hoàn thành" và được gợi ý chơi lại (D6).
- **Chủ đề hoàn thành** = mọi `lessonId` trong `topic.lessons` (gồm review) đều "đã hoàn thành" →
  `isTopicCompleted(topic, lessons)` → cúp sáng trên thẻ chủ đề (không chữ).
- "Bài gợi ý tiếp theo" = bài đầu tiên theo thứ tự (topic.order, lesson order) chưa "đã hoàn thành"; nếu tất cả đã xong →
  bài có `updatedAt` cũ nhất.
- `dailyMinutes`: cộng theo từng game đã hoàn thành (`GameDefinition.estimatedSeconds / 60`), không còn cộng cả
  `lesson.estimatedMinutes` một lần.

**Migration v1 → v2** (đăng ký ở `loadVersioned(KEY, 2, empty, { 1: migrateV1 })` trong `core/storage`):
mỗi `lessons[id]` v1 có `completedCount > 0` → `{ lessonId: id, gamesDone: [true,false,false], bestStars: 1,
updatedAt: lastPlayedAt, completedCount, firstCompletedAt }`; `completedCount === 0` → không tạo record.
`stickers`, `seenTutorials`, `dailyMinutes` giữ nguyên (`seenTutorials` có thể thiếu 5 loại mới — thêm dần).
Có test migration (snapshot v1 → v2, id bài không còn tồn tại thì bỏ).

### Session (state machine)
```
idle ──start──▶ active ──(remaining ≤ 2 phút)──▶ warning ──(remaining = 0)──▶ ending
ending ──(game hiện tại xong hoặc 60s)──▶ locked ──(phụ huynh mở khoá | hết thời gian nghỉ)──▶ idle
```
Khi `ending`, **LessonPlayer** (không phải game) quyết định: game hiện tại gọi `onComplete` → lưu `completeGame` →
bỏ qua màn chuyển, vào Rest (hoặc Celebration nếu đó là game cuối).
```ts
{
  state: 'idle'|'active'|'warning'|'ending'|'locked',
  usedMs: number,                 // chỉ cộng khi foreground
  limitMs: number,                // từ ParentSettings
  startedAt: string,
  lockedAt?: string,              // wall clock ISO
  unlockAt?: string,              // lockedAt + restMinutes (nếu đặt)
  lockedBootId?: string,          // định danh lần boot lúc khoá (Android boot count)
  lockedElapsedMs?: number        // SystemClock.elapsedRealtime() lúc khoá (đồng hồ đơn điệu)
}
```
Quy tắc:
- Nếu `now < lockedAt` (đồng hồ bị lùi) → vẫn `locked`.
- Cùng lần boot (`bootId == lockedBootId`): thời gian nghỉ đã trôi = `elapsedRealtime() − lockedElapsedMs`;
  chỉ mở khoá khi cả thời gian đơn điệu này lẫn wall clock đều đã qua `restMin`.
- Khác lần boot (máy đã khởi động lại): không xác định chắc chắn được thời gian đã trôi → giữ
  `locked` cho đến khi phụ huynh mở khoá.
- Ngày mới không tự mở khoá trừ khi `unlockAt` đã qua theo các quy tắc trên.

### ParentSettings
| Field | Default | Range |
|---|---|---|
| sessionLimitMin | 30 | 10–60, bước 5 |
| restMin | null (chờ phụ huynh mở) | null hoặc 15–240 |
| musicEnabled | true | |
| musicVolume | 0.3 | 0–1 |
| voiceVolume | 1.0 | 0.5–1 |
