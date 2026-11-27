# Implementation Plan: Học cùng Bánh Bao — Phase 1

> **Cập nhật 2026-11-26 (constitution 2.0.0)** — thay thế mọi mô tả cũ trái ngược trong tài liệu này: không linh vật (nền tranh
> `assets/backgrounds/`); không lời giới thiệu, tutorial, lời chuyển cảnh, lời gọi khi chờ (`script.intro` tuỳ chọn và không phát;
> `seenTutorials` chỉ còn để đọc dữ liệu cũ); gợi ý 5s (một lời nhắc mỗi màn chơi) + 8s (mũi tên im lặng); app không tự làm hộ;
> giữa hai game phát `sfx/round-win`; `feed-mascot` là trò "bỏ vào giỏ". Chi tiết: spec.md FR-035…FR-040.

**Branch**: `001-learning-games-mvp` | **Date**: 2026-11-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-learning-games-mvp/spec.md`

## Summary

App Android offline "Học cùng Bánh Bao" cho bé 4 tuổi: sảnh 6 chủ đề → 35 bài học (29 bài thường + 6 bài review,
0 video ở Phase 1). Mỗi bài gồm **đúng 3 game cố định nối tiếp** (G1 làm quen → G2 nhận diện → G3 củng cố) chọn từ **12 loại
game** tái sử dụng (7 có sẵn + 5 mới: memory-match, shadow-match, feed-mascot, jigsaw, trace-letter); 1 sao/game, màn
chuyển 2 s giữa hai game, ăn mừng cuối bài. Hướng dẫn 100% bằng giọng nữ tiếng Việt + mũi tên/bàn tay
animation; nội dung tiếng Anh, màn hình bé chỉ hiện **chữ nội dung** (qua `ContentLabel`, theo constitution v1.5.0).
Không có thua; gợi ý tự động theo thời gian chờ; hẹn giờ 30 phút; Back bị chặn; vùng phụ huynh sau Parent Gate.

Cách tiếp cận: React Native (Expo dev build) + TypeScript, kiến trúc module theo trách nhiệm,
**nội dung là dữ liệu** (manifest JSON + zod) và **pipeline asset ở build time** (sinh giọng TTS,
ảnh AI, chuẩn hoá, sinh asset map tĩnh). Phase 2 (cô giáo gọi video) chỉ có điểm mở rộng.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), React Native (New Architecture) qua Expo SDK ổn định mới nhất; Node LTS cho tools

**Primary Dependencies**: expo, react-navigation (native-stack), react-native-reanimated, react-native-gesture-handler, lottie-react-native, expo-audio, expo-video, expo-navigation-bar, expo-screen-orientation, expo-keep-awake, react-native-mmkv, zustand, zod. Tools: ffmpeg, sharp, TTS adapter (Azure/Google/ElevenLabs/local), image-gen adapter

**Storage**: MMKV cục bộ (Progress, Session, ParentSettings); nội dung tĩnh đóng gói trong bundle

**Testing**: Jest + React Native Testing Library (unit/component), Maestro (E2E trên thiết bị), `content:validate` (dữ liệu), ESLint rule tuỳ chỉnh cho child zone

**Target Platform**: Android 9+ (API 28+); thiết bị mục tiêu Samsung Galaxy A22 (điện thoại 20:9, ~800×360dp landscape, Helio G80, RAM 4–6GB, ABI arm64-v8a); cài bằng APK sideload. Cỡ màn khác (từ 640×360dp, kể cả tablet, dọc, đổi cỡ giữa lượt) dùng sân khấu ảo + khung nội dung (FR-035)

**Project Type**: mobile-app (single project, không backend)

**Performance Goals**: 60fps animation; phản hồi chạm ≤ 100ms; audio ≤ 150ms sau chạm; vào bài ≤ 1s (preload)

**Constraints**: offline 100%, không quyền INTERNET, không analytics/ads/IAP; không chữ hướng dẫn; vùng chạm ≥ 96dp (ngoại lệ nút phụ: nút nhà 48dp, nút phụ huynh 40dp, không tính vào ≤ 4 vùng chạm — xem contracts/ui-child-zone.md quy tắc 10); dung lượng không giới hạn — ưu tiên chất lượng asset

**Scale/Scope**: 1 người dùng; 6 chủ đề, 35 bài (29 thường + 6 review) × 3 game = 105 lượt game, 66 mục EN (26 chữ cái, 10 số, 8 con vật, 7 trái cây/đồ ăn, 5 đồ chơi, 10 cụm từ), ~300 câu thoại VI, ~140 ảnh (+ cúp/rương/mascot mới), 0–3 video (tuỳ chọn); ~13 màn hình (thêm Transition)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Nguyên tắc (constitution v1.5.0) | Cách plan đáp ứng | Trạng thái |
|---|---|---|---|
| I | Trẻ 4 tuổi là người dùng — **chữ nội dung được phép, chữ chỉ dẫn/tiếng Việt bị cấm** | Contract [ui-child-zone.md](contracts/ui-child-zone.md): `ContentLabel` là nơi duy nhất render chữ, nhận `LearningItem` + `field`, tự áp cỡ ≥ 48sp (chữ/số đơn ≥ 160sp), hoa–thường, tương phản ≥ 4.5:1, ≤ 1 nhãn/mục & ≤ 4 nhãn/màn, highlight đồng bộ giọng; lint `no-raw-text-in-child-zone` giữ; `content:validate` chặn ký tự có dấu; `BigTouchable`; ≤ 4 vùng chạm. **Cách đạt ≥ 160sp trên màn ~360dp cao**: không co chữ; bố cục chỉ hiện 1–2 chữ/số lớn, tăng khoảng trống/giảm hình phụ (D3). `trace-letter` chỉ là thao tác "kéo đơn giản" (kéo ngón qua chấm, dung sai ≥ 48dp, dự phòng chạm từng chấm) | ✅ |
| II | Học không thất bại — **cấu trúc bài 3 game + review** | Mỗi bài `games[3]` cố định (G1→G2→G3, 3 loại khác nhau, validate SC-011), 1 sao/game; `LessonPlayer` điều phối + màn chuyển; mỗi chủ đề đúng 1 bài review cuối, luôn mở (SC-012); `GameHost` đảm bảo tiếng ting + hình ✓/sao (không lời khen giọng nói từng lần đúng; Quyết định người dùng 2026-11-20)/sai nhẹ nhàng, gợi ý 5s/8s/20s, 2 lần sai → nổi bật; fallback chống kẹt (trace-letter chạm từng chấm, jigsaw tự hút); lượt ≤ 1 phút; không trần thời lượng bài (mỗi game ≈ ≤ 90 s chỉ là hướng dẫn mềm, cảnh báo không fail) | ✅ |
| III | Giọng nói là giao diện | Chạm hình → đọc từ (mặc định); **ngoại lệ có chủ ý `shadow-match`** (chạm sai: bóng lắc + boing, không đọc từ vật bị chạm; sau 2 lần sai làm nổi bóng đúng + đọc từ đích; đúng/gợi ý thì đọc — constitution 1.5.0, khai báo ở game-engine.md, xem Complexity Tracking); `AudioManager` 3 kênh + ducking; toàn bộ thoại (kể cả chỉ dẫn 5 game mới, chuyển màn, review) là file dựng sẵn từ `tools/gen-voice`; validate thiếu audio | ✅ |
| IV | Offline & riêng tư | Asset đóng gói qua asset map tĩnh; xoá quyền INTERNET ở release qua config plugin; không SDK telemetry; Progress v2 chỉ lưu cục bộ | ✅ |
| V | Chống thoát & thời gian | `app-shell` BackHandler + immersive; Parent Gate; nút nhà giữ 2s; `session-timer` state machine bền vững; hết giờ giữa bài: lưu `completeGame` rồi mới vào Rest | ✅ |
| VI | Content-as-Data | Manifest JSON + zod + `content:build`; `games[]` mang params + ITEM_RULES theo từng step; bảng bài sinh từ content (`content:matrix`) | ✅ |
| VII | Module rõ ràng | Cấu trúc dưới (thêm `features/lesson`, 5 game mới); ESLint `import/no-restricted-paths` buộc phụ thuộc một chiều; game mới chỉ import `games/engine` + `core` | ✅ |
| VIII | Dễ thương & chân thật | Style guide 2 phong cách; asset mới (cúp, rương, mascot ăn/nhận) theo quy tắc ảnh RGBA; bóng shadow-match sinh từ chính ảnh mục; `assets/CREDITS` (định dạng JSON: `assets/CREDITS.json`); ảnh trong `assets/images/**` đều RGBA trong suốt (bước tách nền, xem `optimize-assets`) | ✅ |
| IX | Giao từng phần | Phase 2 chỉ là `lessonEndExtensions` rỗng (chạy sau màn ăn mừng cuối bài); 5 engine mới chia 2 đợt (đơn giản trước) | ✅ |

**Re-check sau thiết kế Phase 1 (cập nhật theo v1.5.0, 2026-11-16)**: ✅ không có vi phạm. Ghi chú: Bản dev build cần mạng cho Metro —
quyền INTERNET chỉ bị loại ở bản release.

## Project Structure

### Documentation (this feature)

```text
specs/001-learning-games-mvp/
├── plan.md              # File này
├── research.md          # Quyết định kỹ thuật + chương trình học chi tiết
├── data-model.md        # Entity nội dung & dữ liệu người dùng
├── quickstart.md        # Cách chạy & kịch bản kiểm chứng
├── contracts/
│   ├── content-manifest.md
│   ├── game-engine.md
│   └── ui-child-zone.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
app.json / app.config.ts       # Expo config: landscape, immersive, plugins, bỏ INTERNET ở release
plugins/
└── withNoInternet.js          # config plugin gỡ quyền INTERNET (release)

src/
├── app-shell/                 # App.tsx, navigation, BackHandler toàn cục, immersive, ErrorBoundary
├── features/
│   ├── child-zone/
│   │   ├── splash/
│   │   ├── lobby/             # sảnh chủ đề
│   │   ├── topic/             # bản đồ bài trong chủ đề
│   │   ├── celebration/       # ăn mừng cuối bài (sau G3) + cúp chủ đề
│   │   ├── sticker-album/
│   │   └── rest/              # màn nghỉ khi hết giờ
│   ├── lesson/                # LessonPlayer: điều phối G1→G3, TransitionScreen 2s, demo tay lần đầu mỗi gameType, reset timer gợi ý mỗi game
│   └── parent-zone/
│       ├── gate/              # giữ 3s + câu đố
│       ├── settings/          # hẹn giờ, âm lượng
│       └── progress/          # thống kê, xoá tiến độ, mở khoá, thoát app
├── games/
│   ├── engine/                # GameHost, GameApi, registry, types, tutorial runner
│   ├── tap-to-hear/
│   ├── find-it/
│   ├── count/
│   ├── drag-match/
│   ├── pop-balloons/
│   ├── talk-scene/
│   ├── video/
│   ├── memory-match/          # 5 engine mới: chỉ import games/engine + core, đăng ký registry
│   ├── shadow-match/
│   ├── feed-mascot/
│   ├── jigsaw/
│   └── trace-letter/
├── core/
│   ├── audio/                 # AudioManager, channels, preload, ducking
│   ├── guidance/              # useHintController, PointerArrow, HandDemo, Highlight
│   ├── session-timer/         # state machine + persistence
│   ├── progress/              # store v2 (gamesDone, bestStars), migration, nextSuggestedLesson, isTopicCompleted
│   ├── content/               # schema.ts (zod: Lesson.games[3], ITEM_RULES theo step), loader, generated/ (không sửa tay)
│   ├── storage/               # MMKV wrapper, migrations
│   └── ui-kit/                # theme, BigTouchable, HoldButton, ContentLabel (+LabelBudget), Mascot, Confetti
└── extensions/
    └── lessonEnd.ts           # điểm mở rộng Phase 2 (rỗng)

content/                       # manifest JSON (xem contracts/content-manifest.md)
assets/                        # asset đã tối ưu, được bundle
├── images/  audio/{en,vi,sfx,music}/  video/  lottie/  fonts/
└── CREDITS.json               # = assets/CREDITS của constitution (định dạng JSON)
assets-src/                    # asset gốc (PNG/WAV lớn) — không bundle (git LFS hoặc .gitignore)
tools/
├── gen-voice/                 # TTS adapters + cache theo hash
├── gen-images/                # style guide + prompts + adapters
├── optimize-assets/           # ảnh: tách nền RGBA (tools/tts-local/transparent.py, venv tools/tts-local/.venv; ảnh bóng đổ lớn → OVERRIDES) → sharp WebP q≥90 ~2048px (khuyến nghị); ffmpeg → m4a ≥128kbps −16 LUFS, mp4 1080p. Nguồn: assets-src/images/*.png (nền kem/trắng), không nén PNG nguồn thẳng sang WebP
├── validate-content/          # schema + file tồn tại + chuẩn chất lượng asset
├── build-content/             # sinh src/core/content/generated/* ; lesson-matrix.ts (bảng bài từ content/)
└── review/                    # sinh trang HTML để phụ huynh xem/nghe duyệt asset

tests/
├── unit/                      # (hoặc __tests__ cạnh module) logic engine, hint, timer, gate
└── e2e/maestro/               # flows: play-lesson, back-blocked, parent-gate, session-lock
```

**Structure Decision**: Một project mobile duy nhất. Ranh giới module được ép bằng ESLint
`import/no-restricted-paths`:
`features → games → core`, `games/* ↛ games/*` (chỉ qua `games/engine`), `core/* ↛ features|games`,
`extensions` chỉ phụ thuộc `core` + `games/engine` types. Mỗi module xuất API qua `index.ts`.

## Kiến trúc chính

```text
Lobby ─▶ Topic ─▶ LessonPlayer ─▶ GameHost(G1) ─▶ Transition 2s ─▶ GameHost(G2) ─▶ Transition 2s ─▶ GameHost(G3)
                    │                  │  ▲                                                          │
                    │     GameApi ─────┘  └── HintController (5s/8s/20s, reset mỗi game) · AudioManager · Session (shouldWrapUp)
                    │                                                                                ▼
                    └── Progress.completeGame(i) sau mỗi game                      Celebration ─▶ [lessonEnd extensions] ─▶ Topic
Parent button (hold 3s) ─▶ ParentGate ─▶ ParentZone
Session.locked / hết giờ giữa bài ─▶ (lưu game đã xong) ─▶ Rest (ghi đè mọi màn của bé)
```

- **LessonPlayer** (`src/features/lesson/`): đọc `lesson.games[3]` + Progress → (nếu đã xong cả 3: `resetRun`) bắt đầu từ `nextGameIndex` (game đầu chưa xong); phát intro bài;
  chạy `GameHost` từng game (key theo index để reset HintController); chạy HandDemo + giọng tutorial lần đầu mỗi `gameType`;
  gọi `progress.completeGame` khi nhận `onComplete`; dựng `TransitionScreen` ~2 s và preload game kế; đưa sang Celebration sau G3
  hoặc sang Rest nếu phiên hết giờ.
- **GameHost** (`src/games/engine/`) vẫn chạy **một game/lần**, chỉ phát `onComplete`; không biết bài có mấy game.
- **5 engine mới** (`memory-match`, `shadow-match`, `feed-mascot`, `jigsaw`, `trace-letter`): mỗi cái là một module trong
  `src/games/<type>/` chỉ import `games/engine` + `core`, đăng ký `GameDefinition` vào registry, khai báo `paramsSchema`,
  `itemRules` (ITEM_RULES), `tutorial`, `estimatedSeconds ≤ 90`.
- Chi tiết hợp đồng: [contracts/game-engine.md](contracts/game-engine.md).

## Lộ trình triển khai (Phase 1, theo mốc)

| Mốc | Nội dung | Kết quả kiểm chứng |
|---|---|---|
| M0 Nền tảng | Init Expo + TS strict, lint ranh giới, app-shell (landscape, immersive, Back chặn), MMKV, AudioManager, ui-kit cơ bản, đo độ trễ audio | Màn trống chạy trên Galaxy A22, Back không thoát |
| M1 Pipeline nội dung | Schema zod, validate, build-content, gen-voice (adapter + cache), optimize-assets, gen-images style guide, trang review | `npm run content:all` sinh asset cho 1 chủ đề mẫu |
| M2 Vòng lặp cốt lõi (US1+US2) | Lobby, Topic, GameHost, HintController, PointerArrow, tap-to-hear, Celebration; nội dung Fruits 1 + Animals Pets (phần tap-to-hear) | Bé chơi trọn bài "Fruits 1" tự lập |
| M3 An toàn (US4+US5) | session-timer, Rest, Parent Gate, Parent Zone (settings, unlock, exit) | Maestro: session-lock, parent-gate pass |
| M4 Đa dạng game (US3) | find-it, count, drag-match, pop-balloons, talk-scene, video; HandDemo tutorial | Mỗi game có 1 bài chạy end-to-end |
| M4b Bài 3 game + review (FR-030…034) | `LessonPlayer` + Transition; schema `games[3]` + validate SC-011/012; Progress v2 (gamesDone/bestStars + migration); `ContentLabel` + LabelBudget + lint/test chữ; engine mới đợt 1: **memory-match, shadow-match, feed-mascot**; ô review + cúp chủ đề (Topic/Lobby) | 1 bài chạy trọn G1→G2→G3 → ăn mừng; thoát giữa chừng vào lại đúng game; `content:validate` kiểm cấu trúc |
| M4c Engine đợt 2 | **jigsaw**, **trace-letter** (fallback chạm từng chấm sau 2 lần sai; dữ liệu nét `content/glyphs.json`) | Bé tô được chữ, ghép được hình; không bị kẹt |
| M5 Nội dung đầy đủ | Toàn bộ 6 chủ đề, 29 bài thường + 6 review (ánh xạ id → 3 game: research.md R18), đo thời lượng ≈ ≤ 90 s/game (hướng dẫn mềm), ghi nhận thời lượng bài (không ngưỡng chặn); video khi có clip; duyệt asset với phụ huynh | `content:validate` pass (35 bài đều 3 game hợp lệ), asset đạt chuẩn chất lượng |
| M6 Tiến độ & hoàn thiện (US6) | Sticker album, gợi ý bài tiếp (tính review), cúp chủ đề; polish, tối ưu hiệu năng; "Bánh Bao test" 2 tuần | Đạt SC-001…SC-014 |

## Rủi ro & giảm thiểu

| Rủi ro | Giảm thiểu |
|---|---|
| Độ trễ audio expo-audio cao | Đo ở M0; preload; fallback `react-native-audio-api` cho sfx |
| Giọng TTS tiếng Việt chưa đủ "cô giáo" | Adapter đổi provider; thử 2–3 giọng ở M1 để phụ huynh chọn; phương án thu âm thật |
| Ảnh AI không đồng nhất / sai chi tiết (ví dụ số ngón, hình dạng) | Style guide cố định + seed; trang review; sửa/tạo lại từng ảnh; sinh bằng skill `codex-image` trước, thất bại mới dùng công cụ khác |
| Asset chất lượng cao làm tốn bộ nhớ / chậm vào bài | Preload theo bài, giải phóng khi rời bài, decode ảnh đúng kích thước hiển thị; đo trong T074 |
| Bé tìm cách thoát (nút Home/Recent) | Hướng dẫn phụ huynh Screen pinning; cân nhắc Lock Task Mode sau |
| 3 game/bài làm bài dài (SC-013 là chỉ số tham khảo, không còn trần 5 phút — constitution 1.5.0) | Chỉ theo dõi: giới hạn `rounds` để mỗi game ≈ ≤ 90 s (`estimatedSeconds`, hướng dẫn mềm); lượt ≤ 1 phút vẫn bắt buộc; đo thủ công trung vị/tối đa, không ngưỡng chặn (research.md R20, T131) |
| jigsaw / trace-letter khó với bé 4 tuổi, kẹt thao tác | Làm sau; fallback tự hút mảnh / chạm từng chấm sau 2 lần sai; dung sai rộng; Bánh Bao test sớm |
| Chữ nội dung vi phạm quy tắc hiển thị (cỡ, tương phản, quá nhiều nhãn) | `ContentLabel` tự áp style + LabelBudget + test; không có đường render chữ khác |
| Migration Progress v1→v2 làm mất sao | Test snapshot migration; ghi MMKV đồng bộ ngay khi `completeGame` |

## Phase 2 (ngoài phạm vi — ghi nhận định hướng)

Module `src/features/teacher-call/` đăng ký vào `lessonEndExtensions`: màn hình cuộc gọi giả lập
(khung video cô giáo áo dài, tai nghe có mic), phát các clip video theo kịch bản của bài
(state machine `ringing → greeting → talking ⇄ listening → goodbye`), VAD trên micro để chuyển
sang clip "tay đặt lên tai lắng nghe" khi bé nói. Clip được dựng sẵn (video AI/animation) và
đóng gói offline. Cần spec riêng `002-teacher-video-call` sau khi Phase 1 hoàn tất.

> **Cập nhật 2026-11-20**: spec, plan, tasks của Phase 2 đã có ở [`specs/002-teacher-video-call/`](../002-teacher-video-call/spec.md) (trạng thái Draft, chờ người dùng chốt 8 quyết định). Bản 002 đề xuất cuộc gọi MỘT CHIỀU, KHÔNG micro/VAD (khác mô tả trên); code trong `src/` không bắt đầu trước khi Phase 1 đóng (constitution IX).

## Complexity Tracking

Không có vi phạm constitution cần biện minh. Ghi nhận ngoại lệ có chủ ý đã được constitution 1.5.0 cho phép (nguyên tắc III) và các điểm tăng độ phức tạp có chủ đích (không phải vi phạm):

| Điểm | Lý do | Phương án đơn giản hơn bị loại |
|---|---|---|
| Ngoại lệ `shadow-match`: chạm sai chỉ bóng lắc + boing, không đọc từ vật bị chạm; sau 2 lần sai làm nổi bóng đúng + đọc từ đích (FR-004, research D11) | Từ chính là đáp án của trò đoán hình từ bóng; đọc từ khi sai sẽ lộ đáp án. Constitution 1.5.0 III cho phép nếu khai báo trong hợp đồng game (game-engine.md); vẫn đọc đầy đủ khi chọn đúng/gợi ý | Đọc từ mọi lần chạm: mất cơ chế đoán (chủ dự án chọn giữ cơ chế đoán) |
| Thêm tầng `LessonPlayer` trên `GameHost` | GameHost giữ đơn nhiệm (1 game/lần), dễ test; chuỗi 3 game + chuyển màn + tiến độ theo game ở một chỗ | Nhét vòng lặp 3 game vào GameHost: phình GameHost, khó reset gợi ý/tutorial theo game |
| 12 engine thay vì 7 | Cần đủ loại để mỗi bài có 3 loại khác nhau và đa dạng giữa các bài (FR-005) | Dùng lại 7 loại: không đủ 3 loại khác nhau cho mọi chủ đề (vd hello chỉ có talk-scene) |
| `trace-letter` cần dữ liệu nét (`content/glyphs.json`) | Tô chữ/số theo chấm cần toạ độ nét; vẫn là content-as-data | Sinh nét lúc runtime từ font: không ổn định |
| Chỉ thêm react-native-svg nếu cần cho trace-letter | YAGNI (nguyên tắc VII): thử Views + Reanimated trước | — |
