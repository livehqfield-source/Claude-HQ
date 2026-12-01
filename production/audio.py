#!/usr/bin/env python3
"""Synthesize the Short's soundtrack (all original, no samples): a 120 bpm trailer-style
beat plus whooshes, countdown ticks, risers and impacts placed on the shared timeline.

    python3 audio.py events.json out.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
rng = np.random.default_rng(11)


def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):  # one-pole; short buffers only
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def lowpass_fast(x, cutoff):
    """One-pole low-pass via repeated box filtering (fast, good enough for noise shaping)."""
    k = max(1, int(SR / (cutoff * 2.5)))
    kernel = np.ones(k) / k
    return np.convolve(np.convolve(x, kernel, mode="same"), kernel, mode="same")


def highpass(x, cutoff):
    return x - lowpass_fast(x, cutoff)


def kick():
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 42 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    click = highpass(rng.standard_normal(n), 3000) * env(n, 0.0005, 0.004) * 0.4
    return (np.sin(ph) * env(n, 0.001, 0.22) + click) * 0.95


def clap():
    n = int(0.3 * SR); x = rng.standard_normal(n)
    x = highpass(lowpass_fast(x, 6000), 900)
    e = env(n, 0.001, 0.08)
    for off in (0.0, 0.012, 0.024):
        e += np.roll(env(n, 0.0005, 0.01), int(off * SR)) * 0.6
    return x * e * 0.45


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    return highpass(rng.standard_normal(n), 7000) * env(n, 0.0005, 0.09 if open_ else 0.018) * 0.18


def saw(f, n):
    t = np.arange(n) / SR
    return 2 * ((t * f) % 1) - 1


def bass_note(freq, dur):
    n = int(dur * SR)
    x = saw(freq, n) * 0.6 + np.sin(2 * np.pi * freq / 2 * np.arange(n) / SR) * 0.7
    return lowpass_fast(x, 420) * env(n, 0.005, dur * 0.9) * 0.55


def pad_chord(freqs, dur):
    n = int(dur * SR); x = np.zeros(n)
    for f in freqs:
        for det in (-0.4, 0.0, 0.4):
            x += saw(f * (1 + det / 100), n)
    x = lowpass_fast(x / (len(freqs) * 3), 1400)
    a = np.minimum(1, np.arange(n) / (0.3 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.3 * SR))
    return x * a * 0.16


def whoosh(dur=0.7):
    n = int(dur * SR); x = rng.standard_normal(n); t = np.arange(n) / n
    lo, hi = lowpass_fast(x, 600), lowpass_fast(x, 5000)
    sweep = np.sin(np.pi * t) ** 2
    return (lo * (1 - t) + hi * t) * sweep * 0.55


def tick(n_left):
    n = int(0.12 * SR); t = np.arange(n) / SR
    f = 1400 if n_left > 1 else 2100
    return (np.sin(2 * np.pi * f * t) * env(n, 0.0005, 0.03) + highpass(rng.standard_normal(n), 4000) * env(n, 0.0003, 0.006) * 0.4) * 0.5


def riser(dur=1.2):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 200 * (8 ** (t / dur))
    ph = 2 * np.pi * np.cumsum(f) / SR
    noise = highpass(rng.standard_normal(n), 2500) * (t / dur) ** 2 * 0.35
    return (np.sin(ph) * 0.25 + saw(f.mean(), n) * 0.05 + noise) * (t / dur) ** 1.5


def impact():
    n = int(1.6 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * (38 + 60 * np.exp(-t * 6)) * t) * env(n, 0.001, 0.6)
    crash = lowpass_fast(rng.standard_normal(n), 7000) * env(n, 0.001, 0.35) * 0.5
    sub = np.sin(2 * np.pi * 30 * t) * env(n, 0.002, 0.9) * 0.6
    return (boom + crash + sub) * 0.9


def slam():
    return impact()[: int(1.0 * SR)] * 0.9 + np.pad(whoosh(0.3)[::-1], (0, int(0.7 * SR)))[: int(1.0 * SR)] * 0.6


def place(buf, clip, t, gain=1.0):
    i = int(t * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(clip))
    buf[i:j] += clip[: j - i] * gain


def main(events_path, out_path):
    ev = json.load(open(events_path))
    t0, t1 = ev.get("from", 0), ev.get("to", ev["total"])
    total = ev["total"]
    music = np.zeros(int((total + 2) * SR))
    sfx = np.zeros_like(music)

    beat = 60 / ev.get("bpm", 120)
    # A minor -> F -> C -> G, trailer-ish
    prog = [(55.0, [220.0, 261.6, 329.6]), (43.65, [174.6, 220.0, 261.6]), (65.4, [261.6, 329.6, 392.0]), (49.0, [196.0, 246.9, 293.7])]
    k, c, h, ho = kick(), clap(), hat(), hat(True)
    bar = 4 * beat
    nbars = int(total / bar) + 1
    for b in range(nbars):
        root, chord = prog[b % 4]
        start = b * bar
        place(music, pad_chord(chord, bar), start)
        for s in range(8):  # eighth-note bass pulse
            place(music, bass_note(root, beat / 2 * 0.9), start + s * beat / 2, 0.8 if s % 2 == 0 else 0.55)
        if start >= 2.8 - 0.01:  # drums kick in after the intro
            for s in range(4):
                place(music, k, start + s * beat)
                if s in (1, 3):
                    place(music, c, start + s * beat)
            for s in range(8):
                place(music, ho if s == 7 else h, start + s * beat / 2)

    for e in ev["events"]:
        t, kind = e["t"], e["type"]
        if kind == "whoosh":
            place(sfx, whoosh(), t - 0.25)
        elif kind == "card":
            place(sfx, whoosh(0.35), t - 0.1, 0.6)
        elif kind == "tick":
            place(sfx, tick(e.get("n", 2)), t)
        elif kind == "riser":
            place(sfx, riser(), t)
        elif kind == "riser_short":
            place(sfx, riser(1.5), t, 0.7)
        elif kind == "impact":
            place(sfx, impact(), t)
        elif kind == "slam":
            place(sfx, slam(), t)

    # narrator (resampled to 48 kHz) — music ducks underneath it
    voice = np.zeros_like(music)
    import soundfile as sf
    for v in ev.get("voice", []):
        x, sr = sf.read(v["file"], dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        if sr != SR:
            x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
        x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
        place(voice, x, v["t"])

    # duck the music under reveals / slams / narration
    duck = np.ones_like(music)
    env_v = np.convolve(np.abs(voice), np.ones(int(0.05 * SR)) / int(0.05 * SR), mode="same")
    duck = np.minimum(duck, np.where(env_v > 0.01, 0.32, 1.0))
    for e in ev["events"]:
        if e["type"] in ("impact", "slam"):
            i = int(e["t"] * SR); n = int(0.9 * SR)
            duck[i:i + n] = np.minimum(duck[i:i + n], 0.35 + 0.65 * np.linspace(0, 1, len(duck[i:i + n])))
    duck = np.convolve(duck, np.ones(int(0.08 * SR)) / int(0.08 * SR), mode="same")  # smooth the ducking
    mix = music * duck * 0.7 + sfx * 0.85 + voice * 1.15
    mix = mix[int(t0 * SR):int(t1 * SR)]
    # soft limiter + normalise to -1 dBFS
    mix = np.tanh(mix * 1.2)
    mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.89
    # gentle stereo: slightly delayed copy on the right
    right = np.concatenate([np.zeros(int(0.012 * SR)), mix])[: len(mix)]
    stereo = np.stack([mix, mix * 0.85 + right * 0.15], axis=1)
    pcm = (stereo * 32767).astype(np.int16)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(f"audio -> {out_path} ({len(mix) / SR:.1f}s)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
