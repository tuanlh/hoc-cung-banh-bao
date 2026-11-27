"""Đọc tên chữ cái tiếng Anh kiểu giáo viên dạy bé (Kokoro-82M).

Vì sao không đưa thẳng "A" cho TTS:
  - G2P (misaki) đọc "A" là mạo từ /ɐ/ (rất ngắn); các cách viết "Eeeay", "Beee" là từ lạ (❓) → âm méo/cụt.
  - Chữ cái ở cuối lượt nói bị model cho tắt dần sớm (~250 ms năng lượng rõ) → nghe như bị cụt.

Cách làm:
  1. Đưa phoneme trực tiếp (bảng LETTER_PS), bỏ qua G2P.
  2. Kéo dài ở tầng thời lượng phoneme (không time-stretch audio): cộng thêm khung vào thời lượng dự đoán của
     nguyên âm trong tên chữ cái để tên chữ đạt ~450–650 ms (TARGET_MS). Phụ âm đầu giữ nguyên.
  3. Sinh một lượt có ngữ cảnh: "Letter A. A. A as in apple. A. Letter A." — chữ cái cần lấy luôn đứng giữa
     hai dấu chấm và không ở cuối lượt nói, nên có ngữ điệu tự nhiên, đủ năng lượng tới hết.
  4. Cắt theo căn chỉnh của chính model (biết khung nào thuộc dấu chấm = khoảng lặng), rồi ghép:
     A + lặng + "A as in apple" + lặng + A.
"""
import numpy as np
import torch

SR = 24000
FRAME = 600  # mẫu/khung (25 ms) của decoder Kokoro

# Phoneme theo bảng misaki (en-US): A=eɪ, I=aɪ, O=oʊ. Chữ số sau phoneme = trọng số kéo dài (mặc định: nguyên âm 1, phụ âm 0).
LETTER_PS = dict(
    A="ˈA", B="bˈi", C="sˈi", D="dˈi", E="ˈi", F="ˈɛ1f1", G="ʤˈi", H="ˈAʧ", I="ˈI", J="ʤˈA", K="kˈA",
    L="ˈɛ1l1", M="ˈɛ1m1", N="ˈɛ1n1", O="ˈO", P="pˈi", Q="kjˈu", R="ˈɑɹ", S="ˈɛ1s1", T="tˈi", U="jˈu", V="vˈi",
    W="dˈʌbᵊlju", X="ˈɛ1k0s1", Y="wˈI", Z="zˈi",
)
# Độ dài đích của tên chữ (ms, trước khi cộng phần tắt dần), chọn theo quét 3 mức + chấm ASR (Whisper):
#  - /ɛ/ + phụ âm cuối (F L M N S X): kéo đều nguyên âm và phụ âm cuối, 480 ms; kéo riêng /ɛ/ dài sẽ rung "F…F…F".
#  - Nguyên âm đôi A, I, Y, H và R: 450 ms; dài hơn bị nghe thành "eight"/"eyes"/"8-inch".
#  - W (3 âm tiết) 650 ms; kéo tới 750+ thì méo thành "dove-able".
TARGET_MS = {"A": 450, "I": 450, "Y": 450, "R": 450, "H": 450, "W": 650,
             "F": 480, "L": 480, "M": 480, "N": 480, "S": 480, "X": 480}
DEFAULT_TARGET_MS = 520
VOWELS = set("AIOWYaeiouæɑɐɒɔəɛɜɪʊʌᵊ")
PUNCT = set(".,!?")


def parse(marked):
    """{..} = đoạn tên chữ cái; chữ số sau phoneme = trọng số. Trả (ps, spans, weights)."""
    ps, spans, cur, wts = "", [], None, {}
    for ch in marked:
        if ch.isdigit():
            wts[len(ps) - 1] = int(ch)
        elif ch == "{":
            cur = len(ps)
        elif ch == "}":
            spans.append((cur, len(ps)))
        else:
            ps += ch
    return ps, spans, wts


@torch.no_grad()
def synth_marked(model, pack, marked, speed, target_ms):
    """Như KModel.forward_with_tokens nhưng chỉnh thời lượng từng phoneme. Trả (audio, ps, ranh giới mẫu từng token)."""
    ps, spans, wts = parse(marked)
    ids = [model.vocab.get(p) for p in ps]
    if None in ids:
        raise ValueError(f"phoneme không có trong vocab: {[p for p in ps if model.vocab.get(p) is None]}")
    dev = model.device
    input_ids = torch.LongTensor([[0, *ids, 0]]).to(dev)
    n = input_ids.shape[-1]
    ref_s = pack[len(ps) - 1].to(dev)
    lens = torch.full((1,), n, device=dev, dtype=torch.long)
    mask = torch.zeros((1, n), dtype=torch.bool, device=dev)
    bert = model.bert(input_ids, attention_mask=(~mask).int())
    d_en = model.bert_encoder(bert).transpose(-1, -2)
    s = ref_s[:, 128:]
    d = model.predictor.text_encoder(d_en, s, lens, mask)
    x, _ = model.predictor.lstm(d)
    dur = (torch.sigmoid(model.predictor.duration_proj(x)).sum(-1).squeeze(0) / speed).clone()
    frame_ms = FRAME / SR * 1000
    for a, b in spans:
        idx = list(range(a + 1, b + 1))  # +1: token 0 ở đầu
        extra = target_ms / frame_ms - float(dur[idx].sum())
        if extra > 0:
            w = torch.tensor([float(wts.get(i - 1, 1.0 if ps[i - 1] in VOWELS else 0.0)) for i in idx], device=dev)
            if float(w.sum()) == 0:
                w = torch.ones_like(w)
            dur[idx] += extra * w / w.sum()
    pred = torch.round(dur).clamp(min=1).long()
    indices = torch.repeat_interleave(torch.arange(n, device=dev), pred)
    aln = torch.zeros((n, indices.shape[0]), device=dev)
    aln[indices, torch.arange(indices.shape[0])] = 1
    aln = aln.unsqueeze(0)
    en = d.transpose(-1, -2) @ aln
    F0, N = model.predictor.F0Ntrain(en, s)
    t_en = model.text_encoder(input_ids, lens, mask)
    audio = model.decoder(t_en @ aln, F0, N, ref_s[:, :128]).squeeze().float().cpu().numpy()
    spf = len(audio) / int(pred.sum())
    bounds = (np.concatenate([[0], np.cumsum(pred.cpu().numpy())]) * spf).astype(int)  # token t: [bounds[t], bounds[t+1])
    return audio, ps, bounds


def _trim(x, thr_db=-50, pad_ms=(15, 40)):
    """Bỏ lặng hai đầu (ngưỡng tương đối so với đỉnh đoạn), chừa đệm để không cắt mất phần tắt dần."""
    win = SR // 200  # 5 ms
    peak = float(np.abs(x).max()) + 1e-9
    lv = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + win] ** 2)) / peak + 1e-12) for i in range(0, len(x) - win, win)])
    on = np.where(lv > thr_db)[0]
    if len(on) == 0:
        return x
    a = max(0, on[0] * win - int(SR * pad_ms[0] / 1000))
    b = min(len(x), (on[-1] + 1) * win + int(SR * pad_ms[1] / 1000))
    return x[a:b]


def _fade(x, ms_in=10, ms_out=40):
    x = x.copy()
    ni, no = int(SR * ms_in / 1000), int(SR * ms_out / 1000)
    x[:ni] *= np.linspace(0, 1, ni)
    x[-no:] *= np.linspace(1, 0, no) ** 2
    return x


def _sil(ms):
    return np.zeros(int(SR * ms / 1000), dtype=np.float32)


def letter_clip(pipe, voice, letter, word, speed=0.88, gap_ms=500, target_ms=None):
    """Clip dạy chữ cái: "A … A as in apple … A"."""
    model = pipe.model
    pack = pipe.load_voice(voice)
    lp = LETTER_PS[letter.upper()]
    wd = pipe.g2p(word)[0].strip(" .")
    tgt = target_ms or TARGET_MS.get(letter.upper(), DEFAULT_TARGET_MS)
    lead = f"lˈɛTəɹ {{{lp}}}."
    # câu: [0] Letter A. [1] A. [2] A as in apple. [3] A. [4] Letter A.
    marked = f"{lead} {{{lp}}}. {{{lp}}} æz ɪn {wd}. {{{lp}}}. {lead}"
    audio, ps, bounds = synth_marked(model, pack, marked, speed, tgt)
    # Ranh giới các câu: giữa khung của mỗi dấu chấm (token i trong ps ↔ token i+1 trong bounds).
    cuts = [0]
    for i, p in enumerate(ps):
        if p in PUNCT:
            cuts.append((bounds[i + 1] + bounds[i + 2]) // 2)
    cuts.append(len(audio))
    sents = [audio[cuts[k]:cuts[k + 1]] for k in range(len(cuts) - 1)]
    if len(sents) < 5:
        raise ValueError(f"tách câu lỗi ({len(sents)} đoạn) cho {letter}")
    solo1, phrase, solo2 = (_fade(_trim(sents[k])) for k in (1, 2, 3))
    return np.concatenate([_sil(50), solo1, _sil(gap_ms), phrase, _sil(gap_ms), solo2, _sil(80)]).astype(np.float32)


if __name__ == "__main__":  # thử nhanh: uv run python letters.py <thư mục ra> [ABC...]
    import os, sys
    import soundfile as sf
    from kokoro import KPipeline
    WORDS = dict(A="apple", B="banana", C="cat", D="dog", E="egg", F="fish", G="grapes", H="horse", I="ice cream",
                 J="juice", K="kite", L="lion", M="milk", N="nest", O="orange", P="pig", Q="queen", R="rabbit", S="sun",
                 T="teddy bear", U="umbrella", V="violin", W="watermelon", X="xylophone", Y="yo-yo", Z="zebra")
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    p = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    for L in (sys.argv[2] if len(sys.argv) > 2 else "".join(WORDS)):
        sf.write(os.path.join(out, f"{L}.wav"), letter_clip(p, "af_heart", L, WORDS[L]), SR)
        print(L, flush=True)
