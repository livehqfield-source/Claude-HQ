#!/usr/bin/env python3
"""Original synthesized soundtrack for a Story 3D episode: upbeat 124 bpm pop-trap score
(C - G - Am - F), whooshes on cuts, hits/impacts on punches, a level-up fanfare, ability shimmer,
scan blips, alert stings, drains — all generated here, no samples. Narration ducks the music.

    python3 score.py events.json out.wav
"""
import json
import os
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from audio import SR, env, lowpass_fast, highpass, saw, kick, clap, hat, whoosh, impact, riser, tick  # noqa: E402


def place(buf, clip, t, gain=1.0):
    i = int(t * SR)
    if i < 0:
        clip, i = clip[-i:], 0
    if i >= len(buf) or len(clip) == 0:
        return
    j = min(len(buf), i + len(clip))
    buf[i:j] += clip[: j - i] * gain

rng = np.random.default_rng(5)
NOTE = lambda m: 440.0 * 2 ** ((m - 69) / 12)  # noqa: E731


def tri(f, n):
    t = np.arange(n) / SR
    return 2 * np.abs(2 * ((t * f) % 1) - 1) - 1


def pluck(f, dur=0.22, bright=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = (saw(f, n) * 0.5 + np.sin(2 * np.pi * f * t) * 0.6 + np.sin(2 * np.pi * 2 * f * t) * 0.15 * bright)
    return lowpass_fast(x, 2500 * bright) * env(n, 0.002, dur * 0.45) * 0.3


def sub808(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    fr = f * (1 + 0.6 * np.exp(-t * 30))
    x = np.tanh(np.sin(2 * np.pi * np.cumsum(fr) / SR) * 1.6)
    return x * env(n, 0.003, dur * 0.8) * 0.5


def pad(freqs, dur):
    n = int(dur * SR); x = np.zeros(n)
    for f in freqs:
        for d in (-0.3, 0.3):
            x += saw(f * (1 + d / 100), n)
    x = lowpass_fast(x / (len(freqs) * 2), 1800)
    a = np.minimum(1, np.arange(n) / (0.08 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.1 * SR))
    return x * a * 0.09


def chime(freqs, dur=1.4, step=0.07):
    out = np.zeros(int((dur + step * len(freqs)) * SR))
    for i, f in enumerate(freqs):
        n = int(dur * SR); t = np.arange(n) / SR
        x = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2 * f * t) + 0.2 * np.sin(2 * np.pi * 3.01 * f * t)) * env(n, 0.003, 0.5)
        place(out, x * 0.22, i * step)
    return out


def levelup():
    x = chime([NOTE(m) for m in (72, 76, 79, 84, 88, 91)], 1.6, 0.06)
    n = len(x); t = np.arange(n) / SR
    shimmer = highpass(rng.standard_normal(n), 6000) * env(n, 0.05, 0.8) * 0.12
    return x + shimmer + fit(impact(), n) * 0.5


def fit(x, n):
    return x[:n] if len(x) >= n else np.pad(x, (0, n - len(x)))


def ability():
    n = int(1.6 * SR); t = np.arange(n) / SR
    f = 600 * (2 ** (t * 1.2))
    sweep = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.3, 0.6) * 0.12
    return sweep + fit(chime([NOTE(m) for m in (79, 83, 86, 91)], 1.2, 0.09), n) * 0.9 + highpass(rng.standard_normal(n), 7000) * env(n, 0.4, 0.5) * 0.08


def blip():
    out = np.zeros(int(0.5 * SR))
    for i, f in enumerate((1600, 2200, 2800)):
        n = int(0.06 * SR); t = np.arange(n) / SR
        place(out, np.sin(2 * np.pi * f * t) * env(n, 0.001, 0.03) * 0.25, i * 0.07)
    return out


def ding():
    n = int(0.5 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1760 * t) + 0.5 * np.sin(2 * np.pi * 2640 * t)) * env(n, 0.001, 0.15) * 0.22


def alarm():
    out = np.zeros(int(1.0 * SR))
    for i in range(3):
        n = int(0.16 * SR); t = np.arange(n) / SR
        place(out, np.sign(np.sin(2 * np.pi * 880 * t)) * env(n, 0.002, 0.1) * 0.12, i * 0.2)
    return fit(out, int(1.8 * SR)) + sting() * 0.5


def sting():
    n = int(1.8 * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for m in (36, 43, 48, 51, 55):  # C minor-ish brass hit
        x += saw(NOTE(m), n) * 0.5 + np.sin(2 * np.pi * NOTE(m) * t)
    x = lowpass_fast(x / 5, 1500) * env(n, 0.005, 0.7) * 0.55
    return x + fit(impact(), n) * 0.4


def hit():
    n = int(0.35 * SR); t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * (70 + 120 * np.exp(-t * 40)) * t) * env(n, 0.001, 0.09)
    snap = highpass(rng.standard_normal(n), 1500) * env(n, 0.0005, 0.03) * 0.7
    return (thump + snap) * 0.8


def drain():
    n = int(2.2 * SR); t = np.arange(n) / SR
    f = 900 * (0.25 ** (t / 2.2))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + saw(55, n) * 0.08
    wob = 1 + 0.4 * np.sin(2 * np.pi * 7 * t)
    return x * wob * env(n, 0.05, 1.5) * 0.5


def crowd(dur=2.2):
    n = int(dur * SR); x = rng.standard_normal(n)
    x = lowpass_fast(highpass(x, 300), 2500)
    a = np.minimum(1, np.arange(n) / (0.3 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.6 * SR))
    mod = 1 + 0.3 * np.sin(2 * np.pi * 1.7 * np.arange(n) / SR)
    return x * a * mod * 0.25


def bell():
    n = int(2.0 * SR); t = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * t) * w for f, w in ((660, 1), (1660, 0.5), (2490, 0.3))) * env(n, 0.001, 0.6) * 0.18


def claps():
    out = np.zeros(int(1.6 * SR)); c = clap()
    for i in range(4):
        place(out, c * 0.6, i * 0.36)
    return out


def laugh():  # a quick "ha-ha-ha" made of filtered vowel bursts
    out = np.zeros(int(1.0 * SR))
    for i in range(4):
        n = int(0.12 * SR); t = np.arange(n) / SR
        v = saw(140 - i * 6, n) * 0.6 + rng.standard_normal(n) * 0.2
        v = lowpass_fast(v, 1200) * env(n, 0.01, 0.06)
        place(out, v * 0.35, i * 0.16)
    return out


def main(events_path, out_path):
    ev = json.load(open(events_path))
    total = ev["total"]; t0, t1 = ev.get("from", 0), ev.get("to", total)
    N = int((total + 3) * SR)
    music = np.zeros(N); sfx = np.zeros(N)
    bpm = 124; beat = 60 / bpm; bar = 4 * beat
    prog = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]  # C G Am F
    arp = [0, 2, 1, 2, 0, 2, 1, 2]
    end_start = ev["beats"][-1]["start"]
    k, cl, hh, ho = kick(), clap(), hat(), hat(True)
    nbars = int(total / bar) + 2
    for b in range(nbars):
        s = b * bar
        root, chord = prog[b % 4]
        place(music, pad([NOTE(m) for m in chord], bar), s)
        for i in range(8):
            m = chord[arp[i]] + (12 if i % 4 == 3 else 0)
            place(music, pluck(NOTE(m + 12), 0.2), s + i * beat / 2, 0.55)
        # 808 bass on 1 and the "and" of 2
        place(music, sub808(NOTE(root - 12), beat * 1.4), s, 0.9)
        place(music, sub808(NOTE(root - 12), beat * 0.9), s + 2.5 * beat, 0.7)
        for i in range(4):
            place(music, k, s + i * beat, 0.85 if i in (0, 2) else 0.0)
            if i in (1, 3):
                place(music, cl, s + i * beat, 0.9)
        for i in range(16):
            place(music, ho if i == 14 else hh, s + i * beat / 4, 0.55 if i % 2 else 0.8)

    # cut whooshes, panels, actions
    prev_set = None
    for i, b in enumerate(ev["beats"]):
        st = b["start"]
        if i > 0 and (b.get("set") or b.get("cam")):
            place(sfx, whoosh(0.45), st - 0.18, 0.35)
        p = b.get("panel")
        if p:
            pt = st + p["at"]
            kind = p["type"]
            if kind == "levelup":
                place(sfx, riser(0.9), pt - 0.9, 0.5); place(sfx, levelup(), pt, 1.0)
            elif kind == "ability":
                place(sfx, ability(), pt, 0.9)
            elif kind in ("scan", "stats"):
                place(sfx, blip(), pt, 0.8)
            elif kind == "quest":
                place(sfx, alarm() if p.get("red") else chime([NOTE(m) for m in (76, 79, 84)], 1.0), pt, 0.8)
            elif kind == "drain":
                place(sfx, drain(), pt, 0.8)
            elif kind == "title":
                place(sfx, impact(), st + 0.05, 0.6)
            elif kind == "list":
                for j in range(5):
                    place(sfx, ding(), pt + 0.2 + j * 0.28, 0.6)
            elif kind == "end":
                place(sfx, impact(), pt + 0.25, 0.5); place(sfx, chime([NOTE(m) for m in (72, 76, 79, 84)], 1.2), pt + 0.3, 0.6)
        for name, at in b.get("sfx", []):
            t = st + at
            fn = {"hit": hit, "impact": impact, "whoosh": lambda: whoosh(0.5), "sting": sting, "ding": ding, "tick": lambda: tick(2),
                  "levelup": levelup, "riser": lambda: riser(1.2), "crowd": crowd, "clap": claps, "bell": bell, "drain": drain, "laugh": laugh}.get(name)
            if fn:
                place(sfx, fn(), t - (0.25 if name == "whoosh" else 0), 0.9 if name != "crowd" else 0.7)
        for name, at in b.get("fx", []):
            if name == "flash" and at == 0 and i == 0:
                pass
            if name == "speed":
                place(sfx, whoosh(0.8), st + at, 0.5)
        for who, act, at in b.get("acts", []):
            if act in ("punch", "kick", "shove"):
                place(sfx, whoosh(0.25), st + at - 0.05, 0.35)

    # narrator
    import soundfile as sf
    voice = np.zeros(N)
    for v in ev["voice"]:
        x, sr = sf.read(v["file"], dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        if sr != SR:
            x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
        x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
        place(voice, x, v["t"])
    # gentle presence boost on the voice
    voice = voice + highpass(voice, 2500) * 0.25

    env_v = np.convolve(np.abs(voice), np.ones(int(0.06 * SR)) / int(0.06 * SR), mode="same")
    duck = np.where(env_v > 0.01, 0.38, 1.0)
    duck = np.convolve(duck, np.ones(int(0.12 * SR)) / int(0.12 * SR), mode="same")
    # music swells on the end card
    swell = np.ones(N); i0 = int(end_start * SR); swell[i0:] = 1.25
    mix = music * duck * swell * 0.55 + sfx * 0.8 + voice * 1.2
    fade = int(0.6 * SR); end_i = int(total * SR)
    mix[end_i - fade:end_i] *= np.linspace(1, 0, fade); mix[end_i:] = 0
    mix = mix[int(t0 * SR):int(t1 * SR)]
    mix = np.tanh(mix * 1.15)
    mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.9
    right = np.concatenate([np.zeros(int(0.011 * SR)), mix])[: len(mix)]
    stereo = np.stack([mix, mix * 0.85 + right * 0.15], axis=1)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((stereo * 32767).astype(np.int16).tobytes())
    print(f"audio -> {out_path} ({len(mix) / SR:.1f}s)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
