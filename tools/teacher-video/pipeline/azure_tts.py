# -*- coding: utf-8 -*-
"""Azure Speech REST TTS (khong in/luu khoa). Khoa doc tu .env.tools cua repo app (chi parse trong bo nho).
Chu cai 'A': kich ban viet [A](/ˈA/) (cho Kokoro) -> Azure: <phoneme alphabet="ipa" ph="eɪ">A</phoneme>
(giong adapters.ts cua repo; on dinh hon say-as characters vi say-as co the doc 'ay' khac nhau tuy giong).
Cache theo sha1(voice|rate|text) tai _azure_cache/."""
import os, re, io, hashlib, time, urllib.request, urllib.error
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "_azure_cache"); os.makedirs(CACHE, exist_ok=True)
ENV_FILE = os.environ.get("TV_ENV_FILE", os.path.abspath(os.path.join(HERE, "..", "..", "..", ".env.tools")))  # .env.tools o goc repo
SR = 24000
_cfg = None

def _config():
    global _cfg
    if _cfg is None:
        kv = {}
        for ln in open(ENV_FILE, encoding="utf8"):
            ln = ln.strip()
            if not ln or ln.startswith("#") or "=" not in ln: continue
            k, v = ln.split("=", 1); kv[k.strip()] = v.strip().strip('"').strip("'")
        if not kv.get("AZURE_SPEECH_KEY") or not kv.get("AZURE_SPEECH_REGION"):
            raise RuntimeError("Thieu AZURE_SPEECH_KEY/AZURE_SPEECH_REGION trong .env.tools")
        _cfg = (kv["AZURE_SPEECH_KEY"], kv["AZURE_SPEECH_REGION"])
    return _cfg

def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("'", "&apos;")

_LET = re.compile(r"\[([A-Za-z])\]\(/[^)]*/\)")
def body(text):
    """Escape XML; markup chu cai kieu Kokoro -> phoneme IPA (eɪ cho A)."""
    out, pos = [], 0
    for m in _LET.finditer(text):
        out.append(esc(text[pos:m.start()]))
        out.append('<phoneme alphabet="ipa" ph="eɪ">A</phoneme>' if m.group(1) == "A"
                   else f'<say-as interpret-as="characters">{m.group(1)}</say-as>')
        pos = m.end()
    out.append(esc(text[pos:]))
    return "".join(out)

def plain(text):
    """Van ban dung de dem ky tu (sau khi bo markup)."""
    return _LET.sub(lambda m: m.group(1), text)

def ssml(text, voice, rate):
    return (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'
            f'<voice name="{voice}"><prosody rate="{rate:+d}%">{body(text)}</prosody></voice></speak>')

def speech(text, voice, rate=-10):
    """Tra ve np.float32 mono 24 kHz."""
    rate = int(rate)
    key = hashlib.sha1(f"{voice}|{rate}|{text}".encode("utf8")).hexdigest()
    fp = os.path.join(CACHE, key + ".wav")
    if not os.path.exists(fp):
        k, region = _config()
        req = urllib.request.Request(
            f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1",
            data=ssml(text, voice, rate).encode("utf8"), method="POST",
            headers={"Ocp-Apim-Subscription-Key": k, "Content-Type": "application/ssml+xml",
                     "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm", "User-Agent": "teacher-video"})
        data = None
        for attempt in range(4):
            try:
                data = urllib.request.urlopen(req, timeout=60).read(); break
            except urllib.error.HTTPError as e:
                if e.code in (429, 500, 502, 503) and attempt < 3: time.sleep(2 * (attempt + 1)); continue
                raise RuntimeError(f"Azure TTS HTTP {e.code} (voice={voice})") from None  # khong in header/khoa
        open(fp, "wb").write(data)
    a, sr = sf.read(fp, dtype="float32")
    assert sr == SR, sr
    return a if a.ndim == 1 else a[:, 0]
