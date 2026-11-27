# Contract: Content Manifest

> **Cập nhật 2026-11-26 (constitution 2.0.0)** — thay thế mọi mô tả cũ trái ngược trong tài liệu này: không linh vật (nền tranh
> `assets/backgrounds/`); không lời giới thiệu, tutorial, lời chuyển cảnh, lời gọi khi chờ (`script.intro` tuỳ chọn và không phát;
> `seenTutorials` chỉ còn để đọc dữ liệu cũ); gợi ý 5s (một lời nhắc mỗi màn chơi) + 8s (mũi tên im lặng); app không tự làm hộ;
> giữa hai game phát `sfx/round-win`; `feed-mascot` là trò "bỏ vào giỏ". Chi tiết: spec.md FR-035…FR-040.

Nội dung nằm trong `content/` và là **nguồn sự thật duy nhất** cho bài học. Schema được viết bằng
zod tại `src/core/content/schema.ts` và dùng chung cho `tools/validate-content` + runtime (dev).

## Bố cục thư mục

```text
content/
├── topics.json                 # danh sách Topic theo thứ tự; lessons[] kết thúc bằng <topic>-review
├── items/                      # LearningItem theo nhóm
│   ├── animals.json
│   ├── fruits-food.json
│   ├── things-toys.json
│   ├── numbers.json
│   ├── alphabet.json
│   └── phrases.json
├── lessons/<topicId>/<lessonId>.json      # gồm cả <topicId>-review.json
├── stickers.json
└── voice/
    ├── vi.json                 # câu thoại tiếng Việt dùng chung (chỉ dẫn 24 loại game, chuyển màn, review-intro; KHÔNG còn celebrate*/review-outro/trophy-celebrate)
    └── voice-config.json       # giọng, tốc độ, provider cho tools/gen-voice
```

## Quy ước tham chiếu asset

- `ImageRef`: đường dẫn tương đối trong `assets/images/`, không đuôi — ví dụ `"animals/dog"` →
  `assets/images/animals/dog.webp`. Ảnh mục học MUST là RGBA trong suốt, khử halo viền alpha (RGB color-bleed vào vùng trong suốt), căn khung cân đối (~4–5% lề vuông) và nén WebP sạch (`exact=False`, CLAUDE.md "Ảnh nội dung").
- `AudioRef`: `"en/dog"` → `assets/audio/en/dog.m4a`; `"vi/praise-03"` → `assets/audio/vi/praise-03.m4a`;
  `"sfx/pop"`, `"sfx/celebrate"`, `"sfx/trophy-fanfare"`, `"music/garden"`.
- Câu thoại trong lesson script có thể viết inline `{ "vi": "Bánh Bao chạm vào quả táo nào!" }`; tool
  sinh id tự động `lesson-<lessonId>-<key>` (và `lesson-<lessonId>-g<n>-intro` cho `games[n].script.intro`) và file
  audio tương ứng. Câu dùng chung nhiều bài (vd lời mở đầu review) khai báo một lần trong `voice/vi.json` và tham chiếu
  bằng `AudioRef` (`"vi/review-intro"`).

## Cấu trúc Lesson

```ts
type SlotGroup = {
  G1: ['tap-to-hear', 'talk-scene', 'video'];
  G2: ['find-it', 'shadow-match', 'pop-balloons', 'feed-mascot'];
  G3: ['memory-match', 'drag-match', 'jigsaw', 'trace-letter', 'count'];
};
// Bài review (kind: 'review') dùng tập slot RIÊNG, không dùng SlotGroup ở trên:
type ReviewSlots = {
  G1: ['find-it'];
  G2: ['memory-match'];
  G3: Record<TopicId, GameType>;   // animals/fruits-food/things-toys: 'drag-match'; numbers: 'count'; alphabet: 'pop-balloons'; hello: 'feed-mascot'
};
interface GameStep { gameType: GameType; params: object; itemIds?: ItemId[]; script?: { intro?: VoiceRef } }
interface Lesson {
  id; topicId; order: number; kind: 'lesson' | 'review';
  itemIds: ItemId[]; thumbnail?: ItemId; scene?; music?;
  games: [GameStep, GameStep, GameStep];
  script: { intro: VoiceRef; outro?: VoiceRef; hints?: Record<string, VoiceRef> }; // outro tuỳ chọn, không còn phát ở cuối bài (constitution 1.10.0)
  reward: StickerId; estimatedMinutes: number;
}
```

## Ví dụ lesson thường (3 game: G1 tap-to-hear → G2 find-it → G3 memory-match)

```json
{
  "id": "animals-pets",
  "topicId": "animals",
  "order": 1,
  "kind": "lesson",
  "itemIds": ["dog", "cat", "fish"],
  "thumbnail": "cat",
  "scene": "scenes/living-room",
  "music": "music/happy-garden",
  "games": [
    { "gameType": "tap-to-hear", "params": { "layout": "scene", "perScene": 3 } },
    { "gameType": "find-it",     "params": { "choices": 3, "rounds": 3 } },
    { "gameType": "memory-match","params": { "pairs": 2, "rounds": 2 } }
  ],
  "script": {
    "intro": { "vi": "Bánh Bao ơi, các bạn thú cưng đang trốn trong nhà đấy!" }
  },
  "reward": "sticker-puppy",
  "estimatedMinutes": 4
}
```

## Ví dụ bài review (ôn bằng nhận diện rồi vận dụng; một bước dùng tập con 4 mục)

```json
{
  "id": "animals-review",
  "topicId": "animals",
  "order": 5,
  "kind": "review",
  "itemIds": ["dog", "cat", "bird", "cow", "duck", "pig"],
  "games": [
    { "gameType": "find-it",      "params": { "choices": 3, "rounds": 4 } },
    { "gameType": "memory-match", "params": { "pairs": 2, "rounds": 3 } },
    { "gameType": "drag-match",   "params": { "target": "home", "snapRadiusDp": 100 },
      "itemIds": ["dog", "cow", "duck", "pig"] }
  ],
  "script": {
    "intro": "vi/review-intro"
  },
  "reward": "trophy-animals",
  "estimatedMinutes": 4
}
```

## Ví dụ item

```json
{ "id": "dog", "en": "dog", "vi": "con chó", "kind": "word",
  "image": "animals/dog", "audioEn": "en/dog", "sfx": "sfx/dog-bark", "style": "realistic-soft" }
```

Chữ cái: 2 clip riêng, app ghép khi `tap-to-hear` (xem research.md R8a):

```json
{ "id": "letter-a", "en": "A", "vi": "chữ A", "kind": "letter", "letter": "A", "image": "fruits-food/apple",
  "audioEn": "en/letter-a", "audioEnPhrase": "en/letter-a-as", "phraseGapsMs": [2000, 0], "style": "cute-cartoon" }
```
`content/voice/pronunciations.json`: `en/letter-a` → `{ "letter": "A", "ipa": "eɪ", "rate": -35 }`,
`en/letter-a-as` → `{ "text": "as in apple", "rate": -12 }`.

## Quy tắc validate (`npm run content:validate`) — fail build nếu vi phạm

1. Đúng schema; id duy nhất; mọi tham chiếu (topicId, itemIds, step.itemIds, reward) tồn tại.
2. Mọi ImageRef/AudioRef trỏ tới file có thật trong `assets/`; ảnh mục học có kênh alpha (RGBA). `tools/qa/check-assets.mjs` kiểm tra cả `assets/images/` và `assets/mascot/` (alpha 4 góc = 0, không halo viền 2px, có vùng chủ thể khác rỗng).
3. Mọi câu thoại `vi`/`en` đã có file audio (hash khớp với text hiện tại → phát hiện audio cũ).
4. Không câu thoại tiếng Việt nào thiếu dấu (kiểm tra heuristics) và mỗi topic có ≥ 1 lesson.
5. Asset đạt chuẩn chất lượng: ảnh WebP q ≥ 90 (hoặc lossless), RGBA khử lem viền alpha (RGB color-bleed vào vùng trong suốt), khung cân đối ~4–5% lề vuông, cạnh dài ≥ 1024px cho ảnh mục học, nén WebP hiệu quả không giữ nhiễu RGB ẩn (`exact=False`); audio ≥ 128kbps, −16 LUFS, 44.1 kHz; video 1080p. Cạnh dài ~2048px với ảnh toàn màn hình là **khuyến nghị** (chỉ cảnh báo, không fail). Không giới hạn tổng dung lượng.
6. **Chữ nội dung** (SC-005): mọi `en`, `letter` của item khớp `^[A-Za-z0-9 '!?.,-]+$` (chặn dấu tiếng Việt và dấu nháy cong);
   `letter` đúng 1 ký tự; `value` 1–10 nguyên.
7. **Cấu trúc bài** (SC-011), mỗi lesson (kể cả review):
   - `games.length === 3`; 3 `gameType` đôi một khác nhau;
   - **bài thường**: G1 ∈ nhóm G1, G2 ∈ nhóm G2, G3 ∈ nhóm G3; **bài review**: tập slot riêng `ReviewSlots`
     (xem mục 9), không kiểm theo nhóm của bài thường;
   - `step.itemIds ⊆ lesson.itemIds`; mục của `lesson.itemIds` không game nào dùng → cảnh báo;
   - `lesson.order` khớp vị trí trong `topic.lessons`; `estimatedMinutes` chỉ là thông tin, **không có trần cứng** — KHÔNG BAO GIỜ fail build theo giá trị này (> 5 vẫn hợp lệ, không cảnh báo; chỉ **cảnh báo mềm, không chặn build** khi > 10; quyết định tạm; SC-013 là chỉ số tham khảo).
8. **ITEM_RULES theo từng step** (trên tập mục hiệu lực `step.itemIds ?? lesson.itemIds`; bảng đầy đủ + kind cho phép: game-engine.md):
   - `count`: mọi mục `number`, là dãy `1..to` liên tiếp, `to ≤ 10`; `trace-letter`: chỉ `letter`/`number` 1–9, ≤ 3 mục/step;
   - `talk-scene`: chỉ `phrase`; `memory-match`: ≥ 2 mục, mỗi mục có hình (`image` hoặc `scene` — phrase dùng `scene`); `shadow-match`: chỉ `word` (ảnh RGBA, hình dáng
     rõ); `feed-mascot`: `word` hoặc `phrase` (`mode: 'give'` cho phrase/đồ chơi/con vật; `'eat'` cho đồ ăn);
     `jigsaw`: xem bảng (ảnh RGBA, kind cho phép, số lựa chọn ≤ số mục, mục không trùng nhau); `drag-match`: 3–4 mục; `tap-to-hear`: 3–6 mục;
   - `find-it`/`pop-balloons`: ≥ 2 mục (nới từ 3 để hợp bài hello 2 mục — D4).
   - `params` hợp lệ theo `paramsSchema` của game (giới hạn từng tham số theo bảng game-engine.md; ước tính ≈ 90 s/game chỉ là hướng dẫn mềm, vượt thì cảnh báo, KHÔNG fail build).
9. **Bài review** (SC-012): mỗi chủ đề có **đúng 1** lesson `kind: 'review'`, id `<topicId>-review`, đứng cuối `topic.lessons`;
   `itemIds` 4–6 mục, mỗi mục thuộc hợp `itemIds` của các bài thường cùng chủ đề; `games` theo **tập slot riêng của review**:
   G1 ∈ {`find-it`, `fishing`}; G2 ∈ {`memory-match`, `drive-path`, `catch-gift`, `sort-baskets`, `rhythm-drum`,
   `phonics-pair`}; G3 ∈ {`memory-match`, `drag-match`, `catch-gift`, `sort-baskets`}; `script.intro` không còn dùng. Không
   có lesson `kind: 'review'` ở ngoài vị trí cuối.
10. **G1 của bài thường** ∈ {kiểu mặc định của chủ đề (hello `talk-scene`; còn lại `tap-to-hear`), `video`, `peekaboo`,
    `explore-scene`}. **Chống trùng (spec 003)**: R-DUP-1..5 trong `tools/validate-content/antiRepeat.ts` (constitution VI).
11. **Khớp ma trận spec**: test `tests/unit/lessonMatrix.test.ts` giữ bản mã hoá của "Ma trận 3 game của từng bài" trong spec.md
    và so với `content/lessons/**` (xem mục dưới).

Sau validate, `npm run content:build` sinh `src/core/content/generated/` (`content.generated.ts` +
`assetMap.generated.ts` với `require()` tĩnh; `ResolvedLesson.games[]` đã resolve item + params + asset từng step).
Không sửa tay thư mục `generated/`.

## Bảng bài sinh từ content/ (chống lệch)

spec.md ("Ma trận 3 game") là nguồn sự thật. Để bảng id → 3 game trong tài liệu không lệch khỏi `content/`:

- Script `tools/build-content/lesson-matrix.ts` (`npm run content:matrix`) đọc `content/topics.json` + `content/lessons/**`
  và in bảng markdown `topic | order | lessonId | kind | G1 | G2 | G3 | itemIds` — ghi đè khối giữa
  `<!-- lesson-matrix:start -->` và `<!-- lesson-matrix:end -->` trong `research.md` (mục R18); `--check` thoát lỗi nếu khối
  đang lệch với content (chạy trong `npm test`).
- Test `tests/unit/lessonMatrix.test.ts` giữ bản mã hoá của ma trận trong spec.md (đủ 3 game của từng bài, theo thứ tự) → đổi content hoặc spec mà không đổi bên kia thì test đỏ.
