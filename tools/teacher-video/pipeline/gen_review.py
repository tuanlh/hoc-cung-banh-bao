# -*- coding: utf-8 -*-
import json, os, re, math, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build
SC = build.SC; OUT = build.OUT
NAMES = {"hello": "Hello (chào hỏi)", "animals": "Animals (động vật)", "fruits-food": "Fruits & food (trái cây, đồ ăn)",
         "things-toys": "Things & toys (đồ vật, đồ chơi)", "numbers": "Numbers (số 1-10)", "alphabet": "Alphabet (A-Z)"}
GPU_PER_S, USD_PER_GPU_S, START = 5.15, 0.001097, 0.03
def mmss(ms): s = ms / 1000; return f"{int(s // 60):02d}:{int(s % 60):02d}"
def clean(t): return re.sub(r"\[(.+?)\]\(/.+?/\)", r"\1", t)
def f1(x): return f"{x:.1f}".replace(".", ",")
rows, sections, tot_s, tot_cost, tot_parts, tot_taps = [], [], 0, 0, 0, 0
maxpart = 0
for topic in build.TOPICS:
    d = json.load(open(os.path.join(SC, topic + ".json"), encoding="utf8"))
    parts = json.load(open(os.path.join(OUT, topic, "parts.json"), encoding="utf8"))
    L = d["lines"]; pm = {p["part"]: p for p in parts}
    dur = sum(p["durationS"] for p in parts)
    cost = dur * GPU_PER_S * USD_PER_GPU_S + START * len(parts)
    taps = sum(1 for l in L if l["id"].startswith("ask-"))
    nlis = sum(1 for l in L if l.get("cue") == "listen")
    rows.append((topic, dur, len(parts), taps, cost)); tot_s += dur; tot_cost += cost; tot_parts += len(parts); tot_taps += taps
    maxpart = max(maxpart, max(p["durationS"] for p in parts))
    md = [f"## {NAMES[topic]} — `{topic}` — {mmss(dur*1000)} ({f1(dur)} s), {len(parts)} phần, {taps} lượt bé nói/làm, {nlis} lần cô dừng chờ", ""]
    md += ["| Giờ | Lời cô (tiếng Anh) | Ghi chú |", "|---|---|---|"]
    cur = None; t = 0.0
    for l in L:
        p = l["part"]
        if p != cur:
            cur = p; t = pm[p]["startMs"] / 1000
            md.append(f"| | **▼ Phần {p}** ({f1(pm[p]['durationS'])} s, {pm[p]['frames']} khung) | |")
        sp = len(build.speech(l["text"], d["voice"], d["speed"])) / build.SR
        c = l.get("cue"); note = ""
        if c == "listen": note = f"dừng chờ bé nói {f1(l['pauseAfterMs']/1000)} s (cô gật đầu, mỉm cười)"
        elif c == "goodbye": note = "**CUE tạm biệt** (cô vẫy tay)"
        elif l["pauseAfterMs"] >= 2000: note = f"nghỉ {f1(l['pauseAfterMs']/1000)} s"
        txt = clean(l["text"]).replace("|", "/")
        md.append(f"| {mmss(t*1000)} | {txt} | {note} |")
        t += sp + l["pauseAfterMs"] / 1000
    sections.append("\n".join(md))
wait_min = (maxpart * GPU_PER_S + 90) / 60
head = f"""# Kịch bản video cô Anna — bản nháp 1.0 để duyệt

Giọng/phong cách như `hello_sample.json` (Kokoro af_heart, tốc độ 0,9). Cô nói TIẾNG ANH hoàn toàn; video làm sẵn một chiều, không gọi tên bé. Mỗi từ vựng được lặp ≥3 lần. Giờ trong bảng = mm:ss từ đầu VIDEO (thời lượng TTS đo thật bằng ffprobe; video thật có thể lệch rất ít do khung hình).

## Tóm tắt

| Chủ đề | Thời lượng | Số phần (≤33 s) | Lượt bé nói/làm | Chi phí Modal ước tính |
|---|---|---|---|---|
""" + "\n".join(f"| {t} | {mmss(s*1000)} ({f1(s)} s) | {n} | {k} | ${c:.2f} |" for t, s, n, k, c in rows) + f"""
| **Tổng** | **{mmss(tot_s*1000)} ({f1(tot_s)} s = {f1(tot_s/60)} phút)** | **{tot_parts}** | **{tot_taps}** | **${tot_cost:.2f}** |

- Chi phí = giây video × 5,15 giây GPU/giây × $0,001097/giây (H100) + ~$0,03 hao phí khởi động mỗi phần. Chưa tính lần sinh lại/sửa lỗi (nên dự phòng +30-50%).
- Chờ nếu chạy song song TẤT CẢ {tot_parts} phần: phần dài nhất {f1(maxpart)} s → ~{f1(maxpart*GPU_PER_S/60)} phút GPU + khởi động/tải model (giả định ~1-2 phút) ≈ **{f1(wait_min)}-{f1(wait_min+0.5)} phút**, nếu Modal cấp đủ {tot_parts} GPU cùng lúc; nếu giới hạn song song thì cộng theo lượt.
- Alphabet: {mmss(rows[5][1]*1000)}, nằm trong trần 4,5 phút (không cần kéo dài); dạy A-Z theo 9 nhóm 3 chữ, mỗi nhóm nói 2 lượt (cô nói, rồi "Say it with me!" chờ bé nói theo); bé chỉ nhìn ảnh mẫu trong đầu ("Think of an apple!").
- Đây là cuộc VIDEO CALL giả lập: app xoay dọc toàn màn hình, KHÔNG có ảnh/nút chọn đáp án hay chạm gì. Bé chỉ xem cô nói chuyện (tuỳ chọn có camera trước của bé thu nhỏ). Cue duy nhất: `listen` (cô im lặng chờ bé nói/làm động tác, gật đầu mỉm cười) và `goodbye` (câu tạm biệt cuối, để app tua tới khi hết giờ chơi).
- "Lượt bé nói/làm" = các dòng `ask-N` (cô mời bé nói/làm động tác ngoài đời thật, dừng 5-5,5 s), sau đó cô khen chung ("Great job!", "Wow, I love that!", "Wonderful!") không phụ thuộc bé làm gì. Ngoài ra còn các lần dừng ngắn hơn khi cô hỏi thăm (How are you today?) và khi dạy từ (Can you say, dog?).
- Thời lượng/phần/cue nằm trong `out/topics/<chủ đề>/` (`part_N.wav`, `parts.json`, `cues.json`). Kịch bản gốc: `scripts/<chủ đề>.json`.
- Chữ A trong alphabet dùng ký hiệu phiên âm `[A](/ˈA/)` trong JSON để TTS đọc "ây" (không bị đọc thành mạo từ "ờ"); bảng dưới hiển thị bản sạch.

"""
open(os.path.join(SC, "SCRIPTS_REVIEW.md"), "w", encoding="utf8").write(head + "\n\n".join(sections) + "\n")
print(json.dumps({"rows": rows, "tot_s": tot_s, "tot_cost": tot_cost, "tot_parts": tot_parts, "maxpart": maxpart}))
