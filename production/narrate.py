#!/usr/bin/env python3
"""Free narrator: Kokoro-82M (Apache-2.0, commercial use OK) running locally via ONNX.

    python3 narrate.py plan.json out_dir [--voice am_fenrir]

plan.json = [{"t": seconds, "max": seconds, "text": "..."}]. Each line is synthesized, trimmed,
and sped up (within limits) if it would overrun its window. Writes out_dir/voice-N.wav and
prints a JSON list [{"t", "file", "dur"}] for audio.py to mix in.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
VOICES = os.path.join(HERE, "voices")
MODEL_URL = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main"


def ensure_model(voice):
    """Download the model/voice once (free) if they're not cached yet."""
    import urllib.request
    os.makedirs(VOICES, exist_ok=True)
    need = [("onnx/model_quantized.onnx", "model_quantized.onnx"), (f"voices/{voice}.bin", f"{voice}.bin")]
    for remote, local in need:
        path = os.path.join(VOICES, local)
        if not os.path.exists(path) or os.path.getsize(path) < 1000:
            urllib.request.urlretrieve(f"{MODEL_URL}/{remote}", path)
    npz = os.path.join(VOICES, f"{voice}.npz")
    if not os.path.exists(npz):
        arr = np.fromfile(os.path.join(VOICES, f"{voice}.bin"), dtype=np.float32).reshape(-1, 1, 256)
        np.savez(npz, **{voice: arr})
    return os.path.join(VOICES, "model_quantized.onnx"), npz


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def two_digits(n):
    if n < 20:
        return ONES[n]
    return TENS[n // 10] + ("" if n % 10 == 0 else "-" + ONES[n % 10])


def say_years(text):
    """Read years like people do: 1958 -> nineteen fifty-eight, 2006 -> two thousand six."""
    import re

    def year(m):
        y = int(m.group(0))
        hi, lo = divmod(y, 100)
        if 2000 <= y <= 2009:
            return "two thousand" + ("" if lo == 0 else " " + ONES[lo])
        if lo == 0:
            return two_digits(hi) + " hundred"
        return two_digits(hi) + " " + ("oh-" + ONES[lo] if lo < 10 else two_digits(lo))
    return re.sub(r"\b(1[89]\d\d|20\d\d)\b", year, text)


def trim(x, sr, thresh=0.01):
    idx = np.where(np.abs(x) > thresh)[0]
    if len(idx) == 0:
        return x
    a, b = max(0, idx[0] - int(0.02 * sr)), min(len(x), idx[-1] + int(0.08 * sr))
    return x[a:b]


def piper_main(plan_path, out_dir, speaker):
    """Afrikaans narration: Piper af_ZA (Google/OpenSLR 32, CC BY-SA 4.0). speaker 0 = 'Stem 1'."""
    import subprocess, tempfile
    model = os.path.join(VOICES, "piper", "af_ZA-google-medium.onnx")
    out = []
    for i, line in enumerate(json.load(open(plan_path))):
        speed = float(line.get("speed", 1.0))
        f = os.path.join(out_dir, f"voice-{i:02d}.wav")
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            raw = tmp.name
        subprocess.run([sys.executable, "-m", "piper", "-m", model, "-s", str(speaker), "--length-scale", f"{1.25 / speed:.3f}",
                        "--sentence-silence", "0.25", "-f", raw], input=line["text"].encode(), check=True, capture_output=True)
        audio, sr = sf.read(raw, dtype="float32"); os.unlink(raw)
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        audio = trim(audio, sr)
        sf.write(f, audio, sr)
        out.append({"t": line["t"], "file": f, "dur": round(len(audio) / sr, 2), "speed": speed, "text": line["text"]})
    print(json.dumps(out))


def main():
    plan_path, out_dir = sys.argv[1], sys.argv[2]
    voice = sys.argv[sys.argv.index("--voice") + 1] if "--voice" in sys.argv else "am_fenrir"
    os.makedirs(out_dir, exist_ok=True)
    if voice.startswith("piper:"):
        return piper_main(plan_path, out_dir, int(voice.split(":")[1]))
    from kokoro_onnx import Kokoro
    model, npz = ensure_model(voice)
    k = Kokoro(model, npz)
    out = []
    for i, line in enumerate(json.load(open(plan_path))):
        speed = float(line.get("speed", 1.08))
        for _ in range(4):
            audio, sr = k.create(say_years(line["text"]), voice=voice, speed=speed, lang="en-us")
            audio = trim(np.asarray(audio, dtype=np.float32), sr)
            dur = len(audio) / sr
            if dur <= line["max"] or speed >= 1.3:
                break
            speed = min(1.3, speed * dur / line["max"] * 1.03)
        if dur > line["max"]:
            print(f"warning: line {i} runs {dur:.2f}s > {line['max']:.2f}s: {line['text']!r}", file=sys.stderr)
        f = os.path.join(out_dir, f"voice-{i:02d}.wav")
        sf.write(f, audio, sr)
        out.append({"t": line["t"], "file": f, "dur": round(dur, 2), "speed": round(speed, 2), "text": line["text"]})
    print(json.dumps(out))


if __name__ == "__main__":
    main()
