# Contract: Game Engine & Core Services

Mọi kiểu trò chơi là một module trong `src/games/<game-type>/` và tuân theo hợp đồng dưới đây.
`GameHost` (trong `src/games/engine/`) là thứ duy nhất render **một** game tại một thời điểm; game không tự
điều hướng, không tự phát âm trực tiếp, không tự lưu tiến độ. **Điều phối 3 game của một bài là việc của
`LessonPlayer`** (`src/features/lesson/`), không phải của GameHost.

## Phân vai LessonPlayer ↔ GameHost

```text
Topic ─▶ LessonPlayer(lessonId)
            │ đọc Progress → nếu cả 3 game đã xong: `resetRun` (lượt mới); startIndex = `nextGameIndex` (game đầu tiên chưa xong)
            │ (không phát lời giới thiệu)
            ├─▶ <GameHost key=i lesson step=games[i] onComplete={...} />   (i = 0,1,2)
            │       └─ HintController mới cho mỗi game (key=i) → timer gợi ý 5s/8s reset; tối đa 1 lời nhắc giọng mỗi game
            │   onComplete(i): progress.completeGame(lessonId, i) [ghi MMKV đồng bộ]
            │       ├─ session 'ending'/'locked'  → Rest (bỏ qua màn chuyển; i=2 → Rest sau khi trao sao)
            │       ├─ i < 2 → TransitionScreen ~2s (sao bay vào + tia lấp lánh, `sfx/round-win`, không giọng nói),
            │       │          preload game i+1 song song → GameHost i+1
            │       └─ i = 2 → chuyển thẳng Celebration (gọi `AudioManager.stopVoice()` rồi phát `sfx/celebrate` hoặc `sfx/trophy-fanfare`; không phát `lesson.script.outro`)
            └─ Back/Home/hết giờ giữa chừng: các game đã `onComplete` đã được lưu; game đang dở bỏ
```

- `GameHost` chạy đúng 1 game/lần, nhận `step` (loại, params, mục hiệu lực), **chỉ phát `onComplete()`**; không còn
  gọi `outro`/Celebration/`progress.completeLesson`.
- `LessonPlayer` giữ state máy: `playing(i) → transition(i) → … → celebration | rest` (không còn bước phát giọng `outro` cuối bài).
- `shouldWrapUp` vẫn do host chuyển cho game (hoàn tất lượt hiện tại rồi `complete()`); quyết định đi Rest ở LessonPlayer.
- Mọi hành vi gợi ý/khen/sai bên dưới áp dụng **trong phạm vi từng game** (HintController dựng lại mỗi game).

## GameDefinition

```ts
// src/games/engine/types.ts
export interface GameDefinition<P = unknown> {
  type: GameType;                         // 24 loại (12 cũ + 12 của spec 003)
  slots: Array<'G1' | 'G2' | 'G3'>;       // vị trí được phép (xem bảng)
  paramsSchema: ZodType<P>;               // validate step.params
  itemRules: {
    min: number; max: number;
    kinds: ItemKind[];
    validate?(items: LearningItem[], params: P): string[];  // luật riêng: dãy 1..to của count, ≤ 9 của trace-letter…
  };
  estimatedSeconds: number;               // hướng dẫn mềm ≈ ≤ 90 (chỉ cảnh báo khi validate params, KHÔNG fail; dùng cho dailyMinutes)
  Component: React.ComponentType<GameProps<P>>;
}

export interface GameProps<P> {
  lesson: ResolvedLesson;                 // để lấy scene/music
  step: ResolvedGameStep;                 // { gameType, params, items: LearningItem[] (đã áp step.itemIds), script }
  params: P;
  api: GameApi;
}

export interface GameApi {
  /** Đặt mục tiêu hiện tại để hệ thống gợi ý biết chỉ vào đâu (bắt đầu lượt mới). */
  setHintTarget(ref: React.RefObject<ViewHandle | null> | null, promptVoice?: AudioOrVoiceRef): void;
  /** Báo bé vừa tương tác hợp lệ (reset đồng hồ gợi ý). */
  reportInteraction(): void;
  /** Kết quả một lần chọn; host xử lý phản hồi đúng (sfx `ting` + ✓/sao, không lời khen giọng nói; Quyết định người dùng 2026-11-20)/sai nhẹ nhàng + đếm lần sai. Resolve khi phản hồi xong. */
  reportAnswer(correct: boolean, tappedItem?: LearningItem): Promise<void>;
  /** Phát audio qua AudioManager (không chồng giọng). */
  say(ref: AudioOrVoiceRef, opts?: { channel?: 'voice' | 'sfx'; interrupt?: boolean }): Promise<void>;
  /** Phát từ vựng EN của một mục; đồng thời đặt `speakingItemId` để ContentLabel highlight (hook `useSpeakingItem`). */
  sayItem(item: LearningItem, opts?: { withPhrase?: boolean }): Promise<void>;
  /** Phát câu VI có `{item}`: `<ref>-a` → EN của item (đặt speakingItemId) → `<ref>-b`; lần gọi mới huỷ chuỗi cũ. */
  sayPromptWithItem(ref: AudioOrVoiceRef, item: LearningItem): Promise<void>;
  /** Báo GAME NÀY xong (không phải cả bài): host phát `onComplete` cho LessonPlayer. */
  complete(): void;
  /** true khi session đang 'ending': game nên kết thúc ở vòng hiện tại. */
  readonly shouldWrapUp: boolean;
  /** Báo lượt hiện tại đã xong (để phiên 'ending' khoá ngay). */
  turnFinished(): void;
}
```

## Tham số & ITEM_RULES theo gameType (12 loại gốc; 12 loại mới ở mục "Spec 003")

`itemRules` kiểm tra trên **tập mục hiệu lực của step** (`step.itemIds ?? lesson.itemIds`); `itemRules.min/max/kinds`
của mỗi `GameDefinition` MUST khớp bảng này. Mỗi game nên ≈ ≤ 90 giây (`estimatedSeconds`) — chỉ là hướng dẫn mềm (cảnh báo, không fail); mỗi lượt vẫn ≤ 60 giây (host làm mẫu khi quá hạn).

| gameType | Slot | params | items (min–max) | kinds | Ghi chú / luật riêng |
|---|---|---|---|---|---|
| tap-to-hear | G1 | `{ layout: 'scene' \| 'grid', perScene: 1–4 }`, toạ độ vật tuỳ chọn | 3–6 (chia cảnh theo `perScene`) | word, letter, number | ≤ 4 vật/cảnh |
| talk-scene | G1 | `{ characters: CharacterId[], turns: Turn[] }` | 1–4 | phrase | mỗi mục một câu/cặp hội thoại |
| video | G1 | `{ src: VideoRef, loop: false }` | 1 | mọi kind | 0 bài dùng ở Phase 1 (FR-016) |
| find-it | G2 (review: G1) | `{ choices: 2 \| 3, rounds: 1–4 }` | 2–6 | mọi kind | `choices ≤ số mục`; word/phrase: hiện chữ sau khi chọn đúng; **letter/number (D12)**: hiện chữ trên cả các thẻ lựa chọn (≤ 3 nhãn, không hỏi bằng từ), cỡ chữ đơn ≥ 160sp |
| shadow-match | G2 | `{ choices: 2 \| 3, rounds: 1–4 }` | 2–6 | word (KHÔNG phrase/cảnh) | `choices ≤ số mục`; ảnh RGBA bắt buộc (bóng = ảnh phủ đen); các mục trong cùng lượt có hình dáng khác nhau |
| pop-balloons | G2 (review alphabet: G3) | `{ balloons: 3–5, maxOnScreen: ≤ 4, rounds: 1–4, speed: 'slow' }` | 2–6 | mọi kind | bài 2 mục: bóng "đệm" lặp lại mục (không có bóng sai trống) |
| feed-mascot | G2 (review hello: G3) | `{ choices: 2 \| 3, rounds: 2–4, mode: 'eat' \| 'give' }` | 2–4 | word, phrase | Trò "bỏ vào giỏ"; `mode` giữ để tương thích dữ liệu (giao diện như nhau) |
| memory-match | G3 (review: G2) | `{ pairs: 2, rounds: 1–3 }` | 2–6 | mọi kind có hình (`image` hoặc `scene`; phrase dùng `scene`) | 4 thẻ/vòng (2 cặp); `rounds ≤ ⌈số mục/2⌉`; luôn ≤ 4 thẻ chạm được |
| drag-match | G3 | `{ target: 'basket' \| 'shadow' \| 'home', snapRadiusDp: ≥ 80 }` | 3–4 | word | review dùng `step.itemIds` tập con 4 mục |
| jigsaw | G3 | `{ pieces: 2 \| 3, rounds: 1–3 }` | 1–6 | word, letter, phrase | cắt từ ảnh mục (không cần asset mảnh); sau 2 lần thả sai: viền sáng chỗ đúng và nới vùng hút; app không bao giờ tự ghép |
| trace-letter | G3 | `{ rounds: 1–3, fallbackAfterWrong: 2 }` | 1–3 | letter, number (giá trị 1–9) | ký tự 1 chữ số/chữ cái; `number-10` không hợp lệ (D5); cần dữ liệu nét `content/glyphs.json` |
| count | G3 | `{ object: ItemId, from: 1, to: 1–10 }` — vật xếp hàng, chỉ vật kế tiếp sáng lên và chạm được | `to` mục (dãy `number-1..number-to`) | number | ngoại lệ tối đa 10 vật |

Cột "Slot" là vị trí của **bài thường**. **Bài review dùng tập slot riêng** (`REVIEW_SLOTS` trong schema —
content-manifest.md quy tắc 9) do luật bài review trong schema kiểm tra, không đọc từ `slots` của `GameDefinition`.

Quy tắc chung: tại mọi thời điểm ≤ 4 vùng chạm tương tác (không tính nút nhà/Back/phụ huynh — ngoại lệ nút phụ, xem ui-child-zone.md quy tắc 10); vật chỉ để
quan sát không tính. Cảnh trong game được tối đa 4 vật chạm cùng lúc (không phân trang). Mọi chữ hiển thị qua `ContentLabel` (≤ 1 nhãn/mục, ≤ 4 nhãn/màn).

### Mô tả từng engine mới (5 loại, `src/games/<type>/`)

Mỗi engine chỉ import `games/engine` + `core/*`; khai báo `GameDefinition` ở `index.ts` và đăng ký vào registry.

| Engine | Cơ chế chơi | Hint target | Sai | Dự phòng / hoàn thành |
|---|---|---|---|---|
| `memory-match` | 4 thẻ úp (2 cặp ảnh giống nhau). Chạm thẻ → lật, đọc từ EN + hiện nhãn (`en`/cặp hoa-thường) **rộng đúng bằng ô thẻ, chữ co vừa một dòng, miễn sàn cỡ chữ 160/48sp (quyết định người dùng 2026-11-20)**. Hai thẻ giống → nhảy + tiếng ting + ✓/sao (Quyết định người dùng 2026-11-20); khác → úp lại sau ~1,2 s (không mất gì) | thẻ chưa lật thuộc cặp đang dở (hoặc thẻ bất kỳ nếu chưa lật gì) | úp lại; đọc từ của thẻ vừa lật | xong khi hết `rounds` |
| `shadow-match` | Hiện hình màu nhỏ + 2–3 bóng đen (chính ảnh RGBA phủ đen, `tintColor`); "Bóng nào là của …?" | bóng đúng | thứ tự phản hồi: bóng lắc + âm "boing", **KHÔNG đọc từ của bóng bị chạm** (ngoại lệ có chủ ý của FR-004/constitution 1.5.0 III: từ chính là đáp án; bóng giữ nguyên hình đen, không đổi thành ảnh màu); **sau 2 lần sai liên tiếp**: làm nổi bóng đúng + đọc từ đích (gợi ý); chạm đúng cũng đọc từ đầy đủ | chọn đúng → bóng đổi thành ảnh màu, hiện nhãn |
| `feed-mascot` | Giỏ ở một bên; cô xin một món; 2–3 món (từ hoặc cụm từ) ở bên kia; chạm món → món vào giỏ | món đúng | món sai lắc, đọc từ/cụm từ của món | Không có linh vật (constitution 2.0.0 VIII) |
| `jigsaw` | Ảnh mục cắt 2 (trái/phải) hoặc 3 (dải dọc) mảnh; khung mờ hiển thị đích; kéo mảnh vào chỗ (`snapRadiusDp ≥ 80`) | mảnh kế tiếp + chỗ đích | mảnh trượt về chỗ cũ | 2 lần thả sai: viền sáng chỗ đúng và nới vùng hút (app không bao giờ tự ghép, kể cả khi để yên); ghép xong → ảnh sáng, đọc từ, hiện nhãn |
| `trace-letter` | Chữ/số lớn mờ + chấm đánh số theo nét; bé kéo ngón tay qua các chấm theo thứ tự (dung sai ≥ 48dp); đi đúng chấm kế tiếp thì "mực" nối | chấm kế tiếp (vòng gợi ý đi theo nét) | chạm lệch chấm: không tính lỗi nặng, mực không nối | **sau 2 lần sai: chuyển chế độ chạm lần lượt từng chấm** (chấm kế sáng, chạm là nối) → vẫn hoàn thành |

Thứ tự làm: `memory-match`, `shadow-match`, `feed-mascot` (chỉ chạm) trước; `jigsaw`, `trace-letter` (kéo / nét) sau
(rủi ro: research.md R20).

## Spec 003: khung cảnh chuyển động và 12 loại mới

`src/games/engine/scene` (game được import trực tiếp): `Actor` (vật chuyển động bằng Reanimated trên UI thread; `isTarget` →
chậm rồi đứng khi hệ gợi ý chỉ vào), `DragActor`/`Zone` (kéo-thả; vật không bao giờ tự đi tới đáp án), `Backdrop`/`Lines`/`Burst`
(vẽ bằng Skia, không nhận chạm), `useListenRounds`, `useStage`, toán thuần trong `motion.ts`. Âm thanh và đúng/sai vẫn đi qua
`GameApi`. QA dùng `QaTarget` như cũ (`target-correct`, `target-wrong-N`, `target-zone-correct`).

`DragActor` còn nhận `command` (game điều khiển một chặng đi sau khi bé đã chọn, vd quăng dây, kéo cá lên) và
`onPosition` (để dây câu đi theo phao); `onDrop` trả `'hold'` khi game tự điều khiển tiếp. `command` không được dùng để
đưa vật tới đáp án khi bé chưa chọn. `useListenRounds` nhận `settled()` để chỉ đổi lượt khi hiệu ứng đã diễn xong.

Cột Slot theo `NORMAL_SLOTS`/`REVIEW_SLOTS` (`src/core/content/schema.ts`), là luật mà bộ kiểm nội dung áp dụng; trường
`GameDefinition.slots` trong từng game chỉ là mô tả và có thể rộng hoặc hẹp hơn.

| gameType | Slot | params | items (min–max) | kinds | Cách chơi |
|---|---|---|---|---|---|
| peekaboo | G1 | `{ perPage: 2–3 }` | 2–6 | mọi kind | chạm bụi cây, vật ló ra và được đọc tên |
| explore-scene | G1 | `{ scene: park, farm, kitchen, playroom }` | 2–6 | word, phrase | chạm vật trong tranh cảnh để nghe tên |
| fishing | G2 (review: G1) | `{ choices: 2–3, rounds: 1–4 }` | 2–6 | mọi kind | bờ hồ có cần câu: kéo phao mồi tới con cá được đọc tên, hoặc chạm cá để dây quăng tới; đúng thì cá cắn câu, được kéo lên, thả vào xô; sai thì cá lắc, dây thu về (cá bơi chậm) |
| mole-peek | G2 | như fishing | 2–6 | mọi kind | chuột chũi giơ thẻ và đứng chờ |
| catch-gift | G2 (review: G2, G3) | như fishing | 2–6 | mọi kind | kéo giỏ (hoặc chạm) hứng quà rơi chậm rồi lơ lửng |
| drive-path | G3 (review: G2) | như fishing | 2–6 | mọi kind | kéo xe theo đường tới vật được đọc tên |
| phonics-pair | G3 (review: G2) | như fishing | 2–6 | letter | kéo hình lên chữ cái bắt đầu bằng âm đó |
| rhythm-drum | chỉ bài ôn: G2 | `{ rounds: 1–4 }` | 1–10, ≥ 1 số ≤ 8 | number | gõ trống đủ số lần, mỗi lần được đếm to |
| train-load | G3 | `{ rounds: 1–4, choices?: 2–3, cargo?: ImageRef }` | 2–10, không trộn kind | word, number | số: chất đủ số quả (≤ 6) lên toa; từ: chất đúng món |
| connect-dots | G3 | `{ minDots: 3–8 }` | 1–10 | number, letter | nối chấm theo thứ tự rồi hiện hình |
| sort-baskets | G3 (review: G2, G3) | `{ baskets: [{icon, itemIds}] × 2 }` | 3–6, mỗi mục đúng 1 giỏ | word | kéo vật vào giỏ đúng nhóm |
| stack-tower | G3 | `{ blocks: 3–4 }` | 3–10 | number, letter | kéo khối lên tháp theo thứ tự; tháp không đổ |

`pop-balloons` thêm `skin: balloon | bubble | lantern`. `find-it` đổi nền theo chủ đề; `memory-match` úp thẻ theo màu chủ đề.

## Hành vi do Host đảm bảo (game không cần tự làm)

- Gợi ý theo thời gian: 5s giọng nhắc (**một lần cho cả màn chơi**) → 8s mũi tên chỉ `hintTarget`, không tiếng. Sau đó im lặng.
- Host và game MUST NOT tự chọn/kéo/ghép/hoàn thành lượt; không có bàn tay mẫu.
- `lesson.items` mà game nhận MUST bằng `step.items` (tập mục của đúng bước chơi).
- Mỗi `reportAnswer(false)` → `hintTarget` loé sáng nhẹ ~1 giây; 2 lần liên tiếp → nổi bật + mũi
  tên ngay, giữ tới khi bé chạm đúng.
- Chạm đúng → sfx `ting` (`CORRECT_SFX`) + hình ✓/sao, phát < 300ms sau chạm, nghỉ `CORRECT_PAUSE_MS`=700ms rồi sang lượt; KHÔNG còn lời khen giọng nói từng lần đúng (Quyết định người dùng 2026-11-20). Kết thúc bài ở `Celebration` phát `sfx/celebrate` (hoặc `sfx/trophy-fanfare` khi hoàn thành chủ đề) sau `AudioManager.stopVoice()`, không phát lời khen giọng nói.
- Sai → thứ tự phát: âm "boing" → từ EN của `tappedItem` → câu nhắc yêu cầu (câu `gentle-wrong`
  tối đa 1 lần/3 lần sai; các lần khác chỉ nhắc `promptVoice`). Áp dụng cho mọi loại game, **trừ ngoại lệ đã khai báo duy nhất `shadow-match`**: chạm sai chỉ bóng lắc + boing, bỏ bước "từ EN của `tappedItem`" và không phát câu nhắc đọc từ bị chạm; sau 2 lần sai liên tiếp host làm nổi bóng đúng + đọc từ đích (gợi ý); chạm đúng vẫn đọc từ (FR-004, constitution 1.5.0 III).
- Mức gợi ý (`HintLevel`): `prompt` (5s), `flash` (mỗi lần sai), `point` (8s / 2 lần sai). Bộ đếm reset khi mount mỗi game
  (LessonPlayer dùng `key`).
- Ngoại lệ `video`: không bật HintController; game gọi `complete()` khi
  video phát hết → tính là game hoàn thành (1 sao).
- Debounce chạm 250ms, khoá đa chạm.
- Preload asset của game kế tiếp khi đang ở màn chuyển; giải phóng asset game vừa xong (giữ ảnh/âm của mục dùng chung).
- Nút "nhà" chạm đơn (2026-11-28); Back hệ thống bị chặn.

## Core services (interface công khai qua `index.ts`)

```ts
// src/core/audio
AudioManager.preload(refs: AudioRef[]): Promise<void>
AudioManager.play(ref, { channel: 'voice'|'sfx'|'music', interrupt?: boolean }): Promise<void>
AudioManager.stopVoice(): void
AudioManager.stopAll(): void
AudioManager.suspendMusic(): void
AudioManager.resumeMusic(): void
AudioManager.setVolumes({ music, voice }): void

// src/core/guidance
useHintController({ onLevel(level: HintLevel) }): { reportInteraction(); reportWrong(); reset() }
<PointerArrow target={ref} visible />   <HandDemo path={...} />

// src/core/session-timer
useSession(): { state, remainingMs, unlock(), extend(min) }

// src/core/progress  (schemaVersion 2 — data-model.md)
progress.completeGame(lessonId, gameIndex: 0|1|2): { stars: number; lessonDone: boolean; newSticker?: StickerId }
progress.nextGameIndex(lessonId): 0|1|2            // CHỈ ĐỌC: game đầu tiên có gamesDone[i] === false; cả 3 đã xong → 0 (không ghi)
progress.resetRun(lessonId): void                   // lượt chơi lại: đặt gamesDone = [false,false,false], giữ bestStars; LessonPlayer gọi trước nextGameIndex khi cả 3 đã xong
progress.nextSuggestedLesson(): LessonId
isTopicCompleted(topic, lessons): boolean           // mọi bài + review có bestStars === 3

// src/core/content
content.topics(); content.lesson(id): ResolvedLesson /* games: ResolvedGameStep[3] */; content.item(id)
```

## Lesson-end extension (điểm mở rộng Phase 2)

```ts
// src/extensions/lessonEnd.ts
export interface LessonEndExtension {
  id: string;                                   // 'teacher-call'
  isAvailable(lesson: ResolvedLesson): boolean;
  Component: React.ComponentType<{ lesson: ResolvedLesson; onDone(): void }>;
}
export const lessonEndExtensions: LessonEndExtension[] = [];   // Phase 1: rỗng
```
Chạy sau màn ăn mừng cuối bài (sau G3), không sau từng game.
