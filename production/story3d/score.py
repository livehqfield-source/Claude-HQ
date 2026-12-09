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


def whistle(dur=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 2900 + 180 * np.sign(np.sin(2 * np.pi * 34 * t))  # pea whistle trill
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + highpass(rng.standard_normal(n), 2500) * 0.15
    a = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
    return x * a * 0.35


def balltouch(strong=1.0):
    n = int(0.25 * SR); t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * (90 + 160 * np.exp(-t * 60)) * t) * env(n, 0.0005, 0.05)
    slap = lowpass_fast(rng.standard_normal(n), 3000) * env(n, 0.0003, 0.012) * 0.8
    return (thump + slap) * 0.6 * strong


def net():
    n = int(0.7 * SR); x = highpass(rng.standard_normal(n), 1800)
    return x * env(n, 0.01, 0.25) * 0.35


def roar(dur=4.0, peak=1.0):
    n = int(dur * SR); x = rng.standard_normal(n)
    x = lowpass_fast(highpass(x, 250), 3000) + lowpass_fast(rng.standard_normal(n), 700) * 0.6
    t = np.arange(n) / SR
    a = np.minimum(1, t / 0.25) * np.exp(-np.maximum(0, t - 0.8) / (dur * 0.45))
    return x * a * 0.5 * peak


def gasp():
    n = int(1.4 * SR); x = lowpass_fast(highpass(rng.standard_normal(n), 300), 1400)
    t = np.arange(n) / SR; a = np.minimum(1, t / 0.15) * np.exp(-t / 0.5)
    return x * a * 0.4


def engine(dur=2.0, dying=False):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 38 * (1 - 0.6 * (t / dur)) if dying else 38 + 3 * np.sin(2 * np.pi * 0.7 * t)
    x = saw(1, n) * 0
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sign(np.sin(ph)) * 0.5 + np.sin(ph * 2) * 0.4) + lowpass_fast(rng.standard_normal(n), 400) * 0.4
    x = lowpass_fast(x, 900)
    if dying:
        x *= np.exp(-t / (dur * 0.5)) * (1 + 0.6 * (np.sin(2 * np.pi * 3 * t) > 0.6))
    return x * np.minimum(1, t / 0.1) * 0.35


def crowdbed(n, level):
    x = lowpass_fast(highpass(rng.standard_normal(n), 200), 2200)
    t = np.arange(n) / SR
    return x * (0.18 + 0.05 * np.sin(2 * np.pi * 0.13 * t)) * level


def piano(f, dur=1.6, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * h * t) * w * np.exp(-t * (1.6 + h * 0.8)) for h, w in ((1, 1), (2, 0.45), (3, 0.2), (4, 0.08)))
    return x * np.minimum(1, t / 0.004) * 0.22 * vel


def strings(freqs, dur):
    n = int(dur * SR); x = np.zeros(n); t = np.arange(n) / SR
    for f in freqs:
        for d in (-0.25, 0.0, 0.25):
            x += saw(f * (1 + d / 100), n) * (1 + 0.15 * np.sin(2 * np.pi * 5.2 * t + f))
    x = lowpass_fast(x / (len(freqs) * 3), 1100)
    a = np.minimum(1, t / (0.5)) * np.minimum(1, (dur - t) / 0.5)
    return x * a * 0.11


def toastpop():  # spring "boing" + bright ding
    n = int(0.5 * SR); t = np.arange(n) / SR
    f = 300 + 500 * np.exp(-t * 9) * (1 + 0.3 * np.sin(2 * np.pi * 28 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.25) * 0.35
    c = highpass(rng.standard_normal(int(0.03 * SR)), 2000) * 0.4
    out = np.zeros(int(0.9 * SR)); place(out, c, 0); place(out, x, 0.01); place(out, ding(), 0.12, 1.1)
    return out


def zap():  # electric crackle
    n = int(0.9 * SR); t = np.arange(n) / SR
    buzz = np.sign(np.sin(2 * np.pi * 110 * t + 3 * np.sin(2 * np.pi * 37 * t))) * 0.15
    crackle = highpass(rng.standard_normal(n), 2500) * (rng.random(n) < 0.08) * 1.2
    return (buzz + crackle * 0.4) * env(n, 0.005, 0.5)


def laser():
    n = int(0.8 * SR); t = np.arange(n) / SR
    f = 1800 * np.exp(-t * 2.5) + 400
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 30 * t)) * env(n, 0.003, 0.45) * 0.28


def boing():
    n = int(0.6 * SR); t = np.arange(n) / SR
    f = 180 + 260 * np.abs(np.sin(2 * np.pi * 6 * t)) * np.exp(-t * 4)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, 0.4) * 0.4


def sadtrombone():  # wah wah wah waaah
    out = np.zeros(int(2.6 * SR))
    for i, (m, d) in enumerate([(58, 0.4), (57, 0.4), (56, 0.4), (55, 1.2)]):
        n = int(d * SR); t = np.arange(n) / SR
        f = NOTE(m - 12) * (1 + (0.012 * np.sin(2 * np.pi * 6 * t) if i == 3 else 0))
        x = lowpass_fast(saw(1, n) * 0 + np.sign(np.sin(2 * np.pi * np.cumsum(np.full(n, 1.0) * f) / SR)) * 0.5 + np.sin(2 * np.pi * f * t), 1200)
        place(out, x * env(n, 0.03, d * 0.5) * 0.22, i * 0.42)
    return out


def scratch():  # record scratch
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 900 + 700 * np.sin(2 * np.pi * 4.5 * t)
    x = highpass(rng.standard_normal(n), 600) * 0.3 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.2
    return lowpass_fast(x, 3500) * env(n, 0.002, 0.2)


def siren(dur=2.4):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 700 + 250 * np.sin(2 * np.pi * 0.9 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.2, 0.6) * 0.12


def powerdown():
    n = int(1.6 * SR); t = np.arange(n) / SR
    f = 600 * np.exp(-t * 2.2) + 30
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3 + saw(55, n) * 0.06 * np.exp(-t * 2)) * env(n, 0.005, 1.0)


def sparkle():
    out = np.zeros(int(1.2 * SR))
    for i, m in enumerate((84, 88, 91, 96, 100)):
        n = int(0.3 * SR); t = np.arange(n) / SR
        place(out, np.sin(2 * np.pi * NOTE(m) * t) * env(n, 0.002, 0.2) * 0.12, i * 0.06)
    return out


def drama_score(music, ev, total):
    """80 bpm piano + strings; drums join on match beats and swell at goals."""
    bpm = 80; beat = 60 / bpm; bar = 4 * beat
    prog = [(45, [57, 60, 64]), (41, [57, 60, 65]), (48, [55, 60, 64]), (43, [55, 59, 62])]  # Am F C G
    arp = [0, 1, 2, 1, 0, 2, 1, 2]
    beats = ev["beats"]
    def intensity(t):
        b = [x for x in beats if x["start"] <= t] or beats[:1]
        x = b[-1]
        lvl = 0.35 if x.get("rset") in ("stadium", "tunnel") else 0.15
        if x.get("panel") and x["panel"]["type"] == "goal": lvl = 1.0
        if x.get("panel") and x["panel"]["type"] == "end": lvl = 0.5
        return lvl
    k, hh = kick(), hat()
    for bi in range(int(total / bar) + 2):
        s = bi * bar; root, chord = prog[bi % 4]; lv = intensity(s)
        place(music, strings([NOTE(m) for m in chord] + [NOTE(root)], bar + 0.4), s, 0.8 + lv * 0.6)
        for i in range(8):
            place(music, piano(NOTE(chord[arp[i]] + 12), 1.4, 0.8 if i % 4 == 0 else 0.55), s + i * beat / 2, 0.9)
        place(music, piano(NOTE(root - 12), 2.4, 0.9), s, 0.9)
        if lv >= 0.3:
            for i in range(4):
                place(music, k, s + i * beat, 0.5 * lv + (0.3 if i == 0 else 0))
            for i in range(8):
                place(music, hh, s + i * beat / 2, 0.35 * lv)


def main(events_path, out_path):
    ev = json.load(open(events_path))
    total = ev["total"]; t0, t1 = ev.get("from", 0), ev.get("to", total)
    N = int((total + 3) * SR)
    music = np.zeros(N); sfx = np.zeros(N)
    bpm = 124; beat = 60 / bpm; bar = 4 * beat
    drama = ev.get("music") == "drama"
    comedy = ev.get("music") == "comedy"
    if comedy:
        bpm = 132; beat = 60 / bpm; bar = 4 * beat
        prog = [(48, [60, 64, 67]), (45, [57, 60, 64]), (41, [57, 60, 65]), (43, [59, 62, 67])]  # C Am F G
    prog = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]  # C G Am F
    arp = [0, 2, 1, 2, 0, 2, 1, 2]
    end_start = ev["beats"][-1]["start"]
    k, cl, hh, ho = kick(), clap(), hat(), hat(True)
    nbars = 0 if drama else int(total / bar) + 2
    if drama:
        drama_score(music, ev, total)
    for b in range(nbars if comedy else 0):
        s = b * bar
        root, chord = prog[b % 4]
        for i in range(4):  # oom-pah: bass on 1 and 3, staccato chord stabs on 2 and 4
            if i in (0, 2):
                place(music, pluck(NOTE(root - 12 + (7 if i == 2 else 0)), 0.22, 0.6), s + i * beat, 1.1)
                place(music, k, s + i * beat, 0.45)
            else:
                for m in chord:
                    place(music, pluck(NOTE(m), 0.12, 1.2), s + i * beat, 0.32)
                place(music, cl, s + i * beat, 0.35)
        mel = [0, 2, 1, 2, 0, None, 2, 1]  # light skipping melody on top, one bar in two
        if b % 2 == 0:
            for i, ix in enumerate(mel):
                if ix is not None:
                    place(music, pluck(NOTE(chord[ix] + 12), 0.16, 1.4), s + i * beat / 2 + (0.04 if i % 2 else 0), 0.42)
        for i in range(8):
            place(music, hh, s + i * beat / 2 + (0.05 if i % 2 else 0), 0.35)
    if comedy:
        nbars = 0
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
        st = b["start"]; sl = b.get("slow", 1) or 1
        if i > 0 and (b.get("set") or (b.get("cam") and not ev.get("flow"))):
            place(sfx, whoosh(0.45), st - 0.18, 0.12 if ev.get("flow") else (0.2 if drama else 0.35))
        if b.get("rset") == "stadium":  # crowd bed under every stadium beat
            n = int(b["dur"] * SR); lvl = b.get("roar") if b.get("roar") is not None else 0.5
            place(sfx, crowdbed(n, 0.6 + lvl), st)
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
            elif kind == "goal":
                place(sfx, net(), pt - 0.15, 0.9); place(sfx, roar(4.5, 1.0 if p.get("home", True) else 0.8), pt - 0.1, 1.0)
            elif kind in ("card", "tactics"):
                place(sfx, whoosh(0.35), pt - 0.1, 0.4)
            elif kind == "end":
                place(sfx, impact(), pt + 0.25, 0.5); place(sfx, chime([NOTE(m) for m in (72, 76, 79, 84)], 1.2), pt + 0.3, 0.6)
        for name, at in b.get("sfx", []):
            t = st + at / sl
            fn = {"hit": hit, "impact": impact, "whoosh": lambda: whoosh(0.5), "sting": sting, "ding": ding, "tick": lambda: tick(2),
                  "levelup": levelup, "riser": lambda: riser(1.2), "crowd": crowd, "clap": claps, "bell": bell, "drain": drain, "laugh": laugh,
                  "whistle": whistle, "longwhistle": lambda: whistle(1.2), "final": lambda: np.concatenate([whistle(0.4), np.zeros(int(0.15 * SR)), whistle(0.4), np.zeros(int(0.15 * SR)), whistle(1.1)]),
                  "kick": balltouch, "net": net, "roar": roar, "gasp": gasp, "cheer": lambda: roar(2.5, 0.6), "engine": lambda: engine(2.5),
                  "sputter": lambda: engine(2.2, True), "tractor": lambda: engine(4.0) * 1.2, "thud": lambda: balltouch(1.3),
                  "pop": toastpop, "zap": zap, "laser": laser, "boing": boing, "sadtrombone": sadtrombone, "scratch": scratch, "siren": siren,
                  "powerdown": powerdown, "sparkle": sparkle, "alarm": alarm}.get(name)
            if fn:
                place(sfx, fn(), t - (0.25 if name == "whoosh" else 0), 0.9 if name != "crowd" else 0.7)
        for name, at in b.get("fx", []):
            if name == "flash" and at == 0 and i == 0:
                pass
            if name == "speed":
                place(sfx, whoosh(0.8), st + at, 0.5)
            if name in ("sense", "glow") and ev.get("music") == "comedy":
                place(sfx, sparkle(), st + at / sl, 0.8)
            if name == "beam":
                place(sfx, laser(), st + at / sl, 0.8)
            if name == "zap":
                place(sfx, zap(), st + at / sl, 0.8)
        for who, act, at in b.get("acts", []):
            if act in ("punch", "kick", "shove"):
                place(sfx, whoosh(0.25), st + at / sl - 0.05, 0.35)
            if act in ("pass", "shoot", "chip", "header", "throwball"):
                d = {"pass": 0.25, "shoot": 0.3, "chip": 0.3, "header": 0.35, "throwball": 0.3}[act]
                place(sfx, balltouch(1.3 if act == "shoot" else 1.0), st + (at + d) / sl, 0.9)
            if act == "whistle":
                place(sfx, whistle(0.6), st + at / sl + 0.1, 0.8)
            if act in ("slide", "tumble", "dive", "diver"):
                place(sfx, hit(), st + (at + 0.3) / sl, 0.4)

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
