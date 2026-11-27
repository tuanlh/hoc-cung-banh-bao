# Kịch bản video cô Anna — bản nháp 1.0 để duyệt

Giọng/phong cách như `hello_sample.json` (Kokoro af_heart, tốc độ 0,9). Cô nói TIẾNG ANH hoàn toàn; video làm sẵn một chiều, không gọi tên bé. Mỗi từ vựng được lặp ≥3 lần. Giờ trong bảng = mm:ss từ đầu VIDEO (thời lượng TTS đo thật bằng ffprobe; video thật có thể lệch rất ít do khung hình).

## Tóm tắt

| Chủ đề | Thời lượng | Số phần (≤33 s) | Lượt bé nói/làm | Chi phí Modal ước tính |
|---|---|---|---|---|
| hello | 03:29 (209,6 s) | 8 | 3 | $1.42 |
| animals | 03:21 (201,5 s) | 7 | 3 | $1.35 |
| fruits-food | 03:26 (206,1 s) | 7 | 3 | $1.37 |
| things-toys | 03:07 (187,3 s) | 7 | 3 | $1.27 |
| numbers | 03:16 (196,9 s) | 7 | 3 | $1.32 |
| alphabet | 03:28 (208,8 s) | 8 | 3 | $1.42 |
| **Tổng** | **20:10 (1210,2 s = 20,2 phút)** | **44** | **18** | **$8.16** |

- Chi phí = giây video × 5,15 giây GPU/giây × $0,001097/giây (H100) + ~$0,03 hao phí khởi động mỗi phần. Chưa tính lần sinh lại/sửa lỗi (nên dự phòng +30-50%).
- Chờ nếu chạy song song TẤT CẢ 44 phần: phần dài nhất 32,4 s → ~2,8 phút GPU + khởi động/tải model (giả định ~1-2 phút) ≈ **4,3-4,8 phút**, nếu Modal cấp đủ 44 GPU cùng lúc; nếu giới hạn song song thì cộng theo lượt.
- Alphabet: 03:28, nằm trong trần 4,5 phút (không cần kéo dài); dạy A-Z theo 9 nhóm 3 chữ, mỗi nhóm nói 2 lượt (cô nói, rồi "Say it with me!" chờ bé nói theo); bé chỉ nhìn ảnh mẫu trong đầu ("Think of an apple!").
- Đây là cuộc VIDEO CALL giả lập: app xoay dọc toàn màn hình, KHÔNG có ảnh/nút chọn đáp án hay chạm gì. Bé chỉ xem cô nói chuyện (tuỳ chọn có camera trước của bé thu nhỏ). Cue duy nhất: `listen` (cô im lặng chờ bé nói/làm động tác, gật đầu mỉm cười) và `goodbye` (câu tạm biệt cuối, để app tua tới khi hết giờ chơi).
- "Lượt bé nói/làm" = các dòng `ask-N` (cô mời bé nói/làm động tác ngoài đời thật, dừng 5-5,5 s), sau đó cô khen chung ("Great job!", "Wow, I love that!", "Wonderful!") không phụ thuộc bé làm gì. Ngoài ra còn các lần dừng ngắn hơn khi cô hỏi thăm (How are you today?) và khi dạy từ (Can you say, dog?).
- Thời lượng/phần/cue nằm trong `out/topics/<chủ đề>/` (`part_N.wav`, `parts.json`, `cues.json`). Kịch bản gốc: `scripts/<chủ đề>.json`.
- Chữ A trong alphabet dùng ký hiệu phiên âm `[A](/ˈA/)` trong JSON để TTS đọc "ây" (không bị đọc thành mạo từ "ờ"); bảng dưới hiển thị bản sạch.

## Hello (chào hỏi) — `hello` — 03:29 (209,6 s), 8 phần, 3 lượt bé nói/làm, 16 lần cô dừng chờ

| Giờ | Lời cô (tiếng Anh) | Ghi chú |
|---|---|---|
| | **▼ Phần 1** (28,3 s, 708 khung) | |
| 00:00 | Hi there! Hello! I'm Teacher Anna. I'm so happy to see you! |  |
| 00:05 | Let's wave together! Wave, wave, wave! |  |
| 00:10 | How are you today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:17 | Oh, that's wonderful! I'm happy too! |  |
| 00:20 | What did you do today? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 2** (28,1 s, 704 khung) | |
| 00:28 | Wow! That sounds like so much fun! |  |
| 00:32 | Did you eat breakfast today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:39 | Yummy! I love breakfast too! |  |
| 00:43 | Today, we'll learn some happy words. Are you ready? Let's go! |  |
| 00:48 | When we see a friend, we say, hello! Hello! Can you say, hello? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 3** (25,1 s, 628 khung) | |
| 00:56 | Great job! When we leave, we say, goodbye! Goodbye! Can you say, goodbye? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:04 | Wonderful! Hello, goodbye. Hello, goodbye! |  |
| 01:09 | Can you wave to me and say, hello? Hello! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 01:18 | Great job! I love that! |  |
| | **▼ Phần 4** (24,7 s, 620 khung) | |
| 01:21 | In the morning, the sun comes up. We say, good morning! Good morning! Can you say, good morning? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:31 | Lovely! At night, the moon comes up. We say, good night! Good night! Can you say, good night? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:40 | Super! Good morning, good night. Good morning, good night! |  |
| | **▼ Phần 5** (22,7 s, 569 khung) | |
| 01:46 | When someone gives us a gift, we say, thank you! Thank you! Can you say, thank you? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:54 | Beautiful! And we answer, you're welcome! You're welcome! Can you say, you're welcome? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:03 | Nice! Thank you. You're welcome. Thank you. You're welcome! |  |
| | **▼ Phần 6** (28,2 s, 706 khung) | |
| 02:08 | Can you give me a big smile and say, thank you? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:17 | Wow, I love that! Well done! |  |
| 02:20 | When we ask for something, we say, please! Please! Can you say, please? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:28 | Good! If we bump a friend, we say, sorry! Sorry! Can you say, sorry? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 7** (23,9 s, 600 khung) | |
| 02:37 | Nice! Please. Sorry. Please. Sorry! |  |
| 02:41 | Now, nod your head and say, yes! Yes! Can you say, yes? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:49 | Wow! Now, shake your head and say, no! No! Can you say, no? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:56 | Perfect! Yes, no. Yes, no! |  |
| | **▼ Phần 8** (28,6 s, 716 khung) | |
| 03:00 | Can you blow me a kiss and say, good night? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 03:09 | Wonderful! You're so smart! |  |
| 03:12 | Let's say them all! Hello! Goodbye! Good morning! Good night! Thank you! You're welcome! Please! Sorry! Yes! No! |  |
| 03:20 | You did a wonderful job today! |  |
| 03:23 | Okay, it's time to go. Goodbye! See you soon! Bye bye! | **CUE tạm biệt** (cô vẫy tay) |

## Animals (động vật) — `animals` — 03:21 (201,5 s), 7 phần, 3 lượt bé nói/làm, 22 lần cô dừng chờ

| Giờ | Lời cô (tiếng Anh) | Ghi chú |
|---|---|---|
| | **▼ Phần 1** (31,6 s, 790 khung) | |
| 00:00 | Hi there! Hello! I'm Teacher Anna. I'm so happy to see you! |  |
| 00:05 | Let's wave together! Wave, wave, wave! |  |
| 00:10 | How are you today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:17 | Oh, that's wonderful! I'm happy too! |  |
| 00:20 | Do you like animals? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:27 | Me too! Animals are so cute! |  |
| | **▼ Phần 2** (28,7 s, 720 khung) | |
| 00:31 | What did you do today? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 00:38 | Wow! That sounds like so much fun! |  |
| 00:42 | Today, let's meet some animal friends. Are you ready? |  |
| 00:47 | A dog! Dog! Can you say, dog? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 00:54 | Good! A dog says, woof, woof! Can you woof? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 3** (26,3 s, 660 khung) | |
| 01:00 | A cat! Cat! Can you say, cat? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:06 | Great! A cat says, meow, meow! Can you meow? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:12 | A fish! Fish! Can you say, fish? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:18 | Wonderful! A fish swims, swish, swish! Can you swim like a fish? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 4** (30,8 s, 771 khung) | |
| 01:26 | A bird! Bird! Can you say, bird? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:32 | Nice! A bird says, tweet, tweet! Can you tweet? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:39 | Can you make a cat sound? Meow, meow! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 01:48 | Great job! I love that! |  |
| 01:51 | A cow! Cow! Can you say, cow? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 5** (30,6 s, 767 khung) | |
| 01:57 | Super! A cow says, moo, moo! Can you moo? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:03 | A duck! Duck! Can you say, duck? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:09 | Good! A duck says, quack, quack! Can you quack? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:15 | A pig! Pig! Can you say, pig? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:21 | Lovely! A pig says, oink, oink! Can you oink? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 6** (24,9 s, 623 khung) | |
| 02:28 | A horse! Horse! Can you say, horse? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:34 | Great! A horse says, neigh, neigh! Can you neigh? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:40 | Can you flap your arms like a bird? Tweet, tweet! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:49 | Wow, I love that! Well done! |  |
| | **▼ Phần 7** (28,6 s, 716 khung) | |
| 02:52 | Let's say them all! Dog, cat, fish, bird, cow, duck, pig, horse! So many animals! |  |
| 03:00 | What is your favorite animal? Make its sound! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 03:09 | Wonderful! You're so smart! |  |
| 03:12 | You did a wonderful job today! |  |
| 03:15 | Okay, it's time to go. Goodbye! See you soon! Bye bye! | **CUE tạm biệt** (cô vẫy tay) |

## Fruits & food (trái cây, đồ ăn) — `fruits-food` — 03:26 (206,1 s), 7 phần, 3 lượt bé nói/làm, 21 lần cô dừng chờ

| Giờ | Lời cô (tiếng Anh) | Ghi chú |
|---|---|---|
| | **▼ Phần 1** (27,6 s, 693 khung) | |
| 00:00 | Hi there! Hello! I'm Teacher Anna. I'm so happy to see you! |  |
| 00:05 | Let's wave together! Wave, wave, wave! |  |
| 00:10 | How are you today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:17 | Oh, that's wonderful! I'm happy too! |  |
| 00:20 | Are you hungry? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 2** (30,6 s, 766 khung) | |
| 00:27 | Oh, I'm a little hungry too! |  |
| 00:31 | What did you do today? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 00:38 | Wow! That sounds like so much fun! |  |
| 00:42 | Did you eat breakfast today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:49 | Yummy! I love breakfast too! |  |
| 00:53 | Today, let's talk about yummy food. Are you ready? |  |
| | **▼ Phần 3** (27,3 s, 685 khung) | |
| 00:58 | An apple! Apple! Can you say, apple? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:04 | Good! A red apple. Crunch, crunch! Pretend to eat an apple! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:12 | A banana! Banana! Can you say, banana? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:18 | Great! A yellow banana. Peel the banana! Yum! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 4** (27,6 s, 693 khung) | |
| 01:25 | An orange! Orange! Can you say, orange? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:32 | Nice! A round orange. Juicy, juicy orange! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:39 | Some grapes! Grapes! Can you say, grapes? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:46 | Super! Purple grapes. Pop, pop, pop! Yum, grapes! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 5** (31,9 s, 798 khung) | |
| 01:53 | Do you like apples? Rub your tummy and say, yum! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:02 | Great job! I love that! |  |
| 02:05 | Some bread! Bread! Can you say, bread? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:12 | Good! Soft bread. Munch, munch! Yummy bread! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:18 | Some milk! Milk! Can you say, milk? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 6** (29,0 s, 727 khung) | |
| 02:25 | Wonderful! White milk. Glug, glug! Drink your milk! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:32 | An egg! Egg! Can you say, egg? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:38 | Great! A little egg. Crack, crack! Yummy egg! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:44 | Can you pretend to drink some milk? Glug, glug, glug! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 7** (32,0 s, 801 khung) | |
| 02:54 | Wow, I love that! Well done! |  |
| 02:57 | Let's say them all! Apple, banana, orange, grapes, bread, milk, egg! Yum, yum, yum! |  |
| 03:05 | Show me your yummy face! Mmm, grapes! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 03:13 | Wonderful! You're so smart! |  |
| 03:17 | You did a wonderful job today! |  |
| 03:20 | Okay, it's time to go. Goodbye! See you soon! Bye bye! | **CUE tạm biệt** (cô vẫy tay) |

## Things & toys (đồ vật, đồ chơi) — `things-toys` — 03:07 (187,3 s), 7 phần, 3 lượt bé nói/làm, 18 lần cô dừng chờ

| Giờ | Lời cô (tiếng Anh) | Ghi chú |
|---|---|---|
| | **▼ Phần 1** (27,9 s, 700 khung) | |
| 00:00 | Hi there! Hello! I'm Teacher Anna. I'm so happy to see you! |  |
| 00:05 | Let's wave together! Wave, wave, wave! |  |
| 00:10 | How are you today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:17 | Oh, that's wonderful! I'm happy too! |  |
| 00:20 | Do you have a toy at home? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 2** (25,9 s, 650 khung) | |
| 00:27 | Oh, how nice! I love toys! |  |
| 00:31 | What did you do today? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 00:38 | Wow! That sounds like so much fun! |  |
| 00:42 | Did you eat breakfast today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:50 | Yummy! I love breakfast too! |  |
| | **▼ Phần 3** (25,1 s, 628 khung) | |
| 00:53 | Today, let's talk about toys and things. Are you ready? |  |
| 00:59 | A ball! Ball! Can you say, ball? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:05 | Good! A round ball. Bounce, bounce! Can you bounce the ball? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:12 | A car! Car! Can you say, car? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 4** (28,9 s, 725 khung) | |
| 01:18 | Great! A fast car. Vroom, vroom! Can you drive the car? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:26 | A doll! Doll! Can you say, doll? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:32 | Nice! A pretty doll. Can you hug the doll? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:39 | Do you have a ball? Show me, or pretend! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 5** (23,9 s, 600 khung) | |
| 01:47 | Great job! I love that! |  |
| 01:51 | A teddy bear! Teddy bear! Can you say, teddy bear? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:58 | Wonderful! A soft teddy bear. Can you hug the teddy bear? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:06 | A book! Book! Can you say, book? | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 6** (29,9 s, 750 khung) | |
| 02:11 | Super! A story book. Open the book! Read, read, read! | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:19 | Can you give your teddy bear a big hug? Or give me a hug! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:28 | Wow, I love that! Well done! |  |
| 02:32 | Now, let's play! Roll the ball! Vroom, vroom, car! Hug the doll! Hug the teddy bear! Read the book! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 7** (25,6 s, 640 khung) | |
| 02:41 | Ball, car, doll, teddy bear, book! What fun toys! |  |
| 02:46 | What is your favorite toy? Show me! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:54 | Wonderful! You're so smart! |  |
| 02:58 | You did a wonderful job today! |  |
| 03:01 | Okay, it's time to go. Goodbye! See you soon! Bye bye! | **CUE tạm biệt** (cô vẫy tay) |

## Numbers (số 1-10) — `numbers` — 03:16 (196,9 s), 7 phần, 3 lượt bé nói/làm, 19 lần cô dừng chờ

| Giờ | Lời cô (tiếng Anh) | Ghi chú |
|---|---|---|
| | **▼ Phần 1** (28,9 s, 725 khung) | |
| 00:00 | Hi there! Hello! I'm Teacher Anna. I'm so happy to see you! |  |
| 00:05 | Let's wave together! Wave, wave, wave! |  |
| 00:10 | How are you today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:17 | Oh, that's wonderful! I'm happy too! |  |
| 00:20 | How old are you? Show me with your fingers! | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 2** (26,8 s, 670 khung) | |
| 00:28 | Wow! You're so big! |  |
| 00:31 | What did you do today? | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 00:39 | Wow! That sounds like so much fun! |  |
| 00:43 | Today, let's count! Counting is so fun. Are you ready? |  |
| 00:48 | Number one! Hold up one finger. One! Can you say, one? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 3** (29,6 s, 743 khung) | |
| 00:55 | Number two! Hold up two fingers. Two! Can you say, two? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:02 | Number three! Hold up three fingers. Three! Can you say, three? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:10 | Number four! Hold up four fingers. Four! Can you say, four? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:17 | Number five! Hold up five fingers. Five! Can you say, five? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 4** (27,3 s, 685 khung) | |
| 01:25 | Let's count together! One, two, three, four, five! Count with me! | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 01:33 | Can you hold up three fingers? Three! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 01:41 | Great job! I love that! |  |
| 01:45 | Number six! Hold up six fingers. Six! Can you say, six? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 5** (29,9 s, 750 khung) | |
| 01:52 | Number seven! Hold up seven fingers. Seven! Can you say, seven? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:00 | Number eight! Hold up eight fingers. Eight! Can you say, eight? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:07 | Number nine! Hold up nine fingers. Nine! Can you say, nine? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:15 | Number ten! Hold up ten fingers. Ten! Can you say, ten? | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 6** (30,2 s, 756 khung) | |
| 02:22 | Let's count together! Six, seven, eight, nine, ten! Count with me! | dừng chờ bé nói 3,5 s (cô gật đầu, mỉm cười) |
| 02:30 | Can you clap five times? One, two, three, four, five! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:40 | Wow, I love that! Well done! |  |
| 02:43 | Now, let's count all the way! One, two, three, four, five, six, seven, eight, nine, ten! | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 7** (24,2 s, 606 khung) | |
| 02:52 | Hooray! You counted to ten! |  |
| 02:56 | Can you hold up ten fingers? Ten! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 03:04 | Wonderful! You're so smart! |  |
| 03:08 | You did a wonderful job today! |  |
| 03:11 | Okay, it's time to go. Goodbye! See you soon! Bye bye! | **CUE tạm biệt** (cô vẫy tay) |

## Alphabet (A-Z) — `alphabet` — 03:28 (208,8 s), 8 phần, 3 lượt bé nói/làm, 14 lần cô dừng chờ

| Giờ | Lời cô (tiếng Anh) | Ghi chú |
|---|---|---|
| | **▼ Phần 1** (31,0 s, 776 khung) | |
| 00:00 | Hi there! Hello! I'm Teacher Anna. I'm so happy to see you! |  |
| 00:05 | Let's wave together! Wave, wave, wave! |  |
| 00:10 | How are you today? | dừng chờ bé nói 4,5 s (cô gật đầu, mỉm cười) |
| 00:16 | Oh, that's wonderful! I'm happy too! |  |
| 00:20 | What did you do today? | dừng chờ bé nói 5,0 s (cô gật đầu, mỉm cười) |
| 00:27 | Wow! That sounds like so much fun! |  |
| | **▼ Phần 2** (28,2 s, 708 khung) | |
| 00:31 | Today, let's learn the A, B, C! Every letter has a friend word. Are you ready? |  |
| 00:38 | A, apple. B, banana. C, cat. |  |
| 00:41 | Say it with me! A, apple. B, banana. C, cat. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 00:48 | D, dog. E, egg. F, fish. |  |
| 00:52 | Say it with me! D, dog. E, egg. F, fish. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 3** (23,7 s, 595 khung) | |
| 00:59 | G, grapes. H, horse. I, ice cream. |  |
| 01:03 | Say it with me! G, grapes. H, horse. I, ice cream. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:10 | Can you say, A? Think of an apple! A, apple! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 01:19 | Great job! I love that! |  |
| | **▼ Phần 4** (32,4 s, 810 khung) | |
| 01:22 | J, juice. K, kite. L, lion. |  |
| 01:27 | Say it with me! J, juice. K, kite. L, lion. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:34 | M, milk. N, nest. O, orange. |  |
| 01:37 | Say it with me! M, milk. N, nest. O, orange. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 01:44 | P, pig. Q, queen. R, rabbit. |  |
| 01:48 | Say it with me! P, pig. Q, queen. R, rabbit. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 5** (23,8 s, 596 khung) | |
| 01:55 | Can you say, M? Think of some milk! M, milk! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 02:04 | Wow, I love that! Well done! |  |
| 02:07 | S, sun. T, teddy bear. U, umbrella. |  |
| 02:11 | Say it with me! S, sun. T, teddy bear. U, umbrella. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 6** (23,4 s, 586 khung) | |
| 02:19 | V, violin. W, watermelon. X, xylophone. |  |
| 02:24 | Say it with me! V, violin. W, watermelon. X, xylophone. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| 02:32 | Y, yo-yo. Z, zebra. |  |
| 02:36 | Say it with me! Y, yo-yo. Z, zebra. | dừng chờ bé nói 3,0 s (cô gật đầu, mỉm cười) |
| | **▼ Phần 7** (24,2 s, 606 khung) | |
| 02:42 | Let's sing them all! A, apple. B, banana. C, cat. D, dog. E, egg. F, fish. G, grapes. H, horse. I, ice cream. J, juice. K, kite. L, lion. M, milk. N, nest. O, orange. P, pig. Q, queen. R, rabbit. S, sun. T, teddy bear. U, umbrella. V, violin. W, watermelon. X, xylophone. Y, yo-yo. Z, zebra. |  |
| | **▼ Phần 8** (22,1 s, 555 khung) | |
| 03:06 | Can you say, Z? Think of a zebra! Z, zebra! | dừng chờ bé nói 5,5 s (cô gật đầu, mỉm cười) |
| 03:15 | Wonderful! You're so smart! |  |
| 03:19 | You learned the whole alphabet! Wonderful! |  |
| 03:23 | Okay, it's time to go. Goodbye! See you soon! Bye bye! | **CUE tạm biệt** (cô vẫy tay) |
