#!/usr/bin/env python3
"""Dark ambient score + horror SFX for a Midnight Archives part (all synthesized, no samples).

    python3 score.py events.json out.wav

events.json: {"total", "from", "to", "voice": [{"t", "file"}], "sfx": [{"t", "type"}], "tension": [start, end], "final"}
Layers: sub drone (detuned, slowly beating), wind/room-tone noise, a high glassy tone that creeps in,
a heartbeat that speeds up with the tension, and SFX: camera click + whirr, flash charge, stingers,
slams, phone buzz, door creak, footsteps/running, end-card hit. Music ducks under the narrator.
"""
import json
import os
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from audio import SR, env, highpass, impact, kick, lowpass_fast, place, saw, whoosh  # noqa: E402

rng = np.random.default_rng(1313)


def tt(n):
    return np.arange(n) / SR


def band(x, lo, hi):
    return highpass(lowpass_fast(x, hi), lo)


# ------------------------------------------------------------------ SFX
def click():
    n = int(0.09 * SR)
    x = band(rng.standard_normal(n), 1500, 9000) * env(n, 0.0003, 0.008)
    x2 = np.roll(band(rng.standard_normal(n), 800, 5000) * env(n, 0.0003, 0.012), int(0.035 * SR)) * 0.7
    return (x + x2) * 0.9


def whirr(dur=0.9):
    n = int(dur * SR); t = tt(n)
    motor = saw(95 + 10 * np.sin(2 * np.pi * 3 * t), n) * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * t))
    x = band(motor + rng.standard_normal(n) * 0.3, 300, 3000)
    a = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.15)
    return x * a * 0.28


def camera_shot():
    c = click(); w = whirr()
    out = np.zeros(len(c) + len(w) + int(0.08 * SR))
    out[: len(c)] += c; out[int(0.1 * SR): int(0.1 * SR) + len(w)] += w
    return out


def flash_charge():
    n = int(0.55 * SR); t = tt(n)
    f = 2200 + 5200 * (t / t[-1]) ** 1.5
    whine = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / t[-1]) ** 2 * 0.12
    pop = np.zeros(n); k = int(0.5 * SR); m = n - k
    pop[k:] = band(rng.standard_normal(m), 500, 8000) * env(m, 0.0002, 0.02) * 1.2
    return whine + pop


def stinger():
    """impact + dissonant high string cluster screech + sub drop"""
    n = int(2.4 * SR); t = tt(n)
    cl = np.zeros(n)
    for f in (1046.5, 1108.7, 1174.7, 1661.2, 1760.0):
        vib = 1 + 0.004 * np.sin(2 * np.pi * (5 + rng.random()) * t)
        cl += saw(f, n) * 0.0 + np.sin(2 * np.pi * np.cumsum(f * vib) / SR) * 0.15 + band(saw(f * vib.mean(), n), 800, 7000) * 0.05
    cl *= env(n, 0.004, 0.9)
    bow = band(rng.standard_normal(n), 2000, 9000) * env(n, 0.002, 0.5) * 0.25
    hit = np.zeros(n); im = impact(); hit[: len(im)] += im[:n]
    sub = np.sin(2 * np.pi * (55 * np.exp(-t * 1.2) + 25) * t) * env(n, 0.003, 1.2) * 0.5
    return (cl + bow) * 0.75 + hit * 0.9 + sub


def slam():
    n = int(1.4 * SR); t = tt(n)
    knock = np.sin(2 * np.pi * (70 + 80 * np.exp(-t * 30)) * t) * env(n, 0.001, 0.25)
    wood = band(rng.standard_normal(n), 150, 2500) * env(n, 0.0005, 0.08) * 0.9
    rattle = band(rng.standard_normal(n), 1500, 6000) * env(n, 0.01, 0.25) * 0.15 * (np.sin(2 * np.pi * 23 * t) > 0)
    return (knock + wood + rattle) * 1.1


def buzz():
    n = int(1.1 * SR); t = tt(n)
    gate = ((t % 0.55) < 0.32).astype(float)
    x = np.sign(np.sin(2 * np.pi * 165 * t)) * 0.4 + np.sin(2 * np.pi * 330 * t) * 0.3
    return lowpass_fast(x * gate, 1800) * 0.35


def creak(dur=1.3):
    n = int(dur * SR); t = tt(n)
    f = 180 + 120 * np.sin(2 * np.pi * 0.6 * t) + 40 * rng.standard_normal(n).cumsum() / np.sqrt(n) * 3
    pulses = (np.sin(2 * np.pi * np.cumsum(f) / SR) > 0.97).astype(float)
    x = band(pulses + rng.standard_normal(n) * 0.02, 300, 4000)
    a = np.minimum(1, t / 0.1) * np.minimum(1, (dur - t) / 0.2)
    return x * a * 0.9


def steps(dur=2.0, rate=2.0):
    n = int(dur * SR); out = np.zeros(n)
    for k in range(int(dur * rate)):
        m = int(0.12 * SR); tm = tt(m)
        thud = np.sin(2 * np.pi * (80 + 40 * np.exp(-tm * 40)) * tm) * env(m, 0.001, 0.05) + band(rng.standard_normal(m), 400, 3000) * env(m, 0.001, 0.03) * 0.4
        place(out, thud * (0.7 + 0.3 * rng.random()), k / rate + rng.random() * 0.03)
    return out * 0.6


def heartbeat_one():
    n = int(0.5 * SR); t = tt(n)
    b = lambda d: np.sin(2 * np.pi * 48 * (t - d)) * env(n, 0.004, 0.07) * (t >= d)
    one = np.sin(2 * np.pi * 50 * t) * env(n, 0.004, 0.08)
    two = np.zeros(n); k = int(0.18 * SR); two[k:] = (np.sin(2 * np.pi * 46 * t) * env(n, 0.004, 0.09))[: n - k] * 0.7
    return lowpass_fast(one + two, 300) * 1.4


def end_hit():
    n = int(3.0 * SR); t = tt(n)
    boom = np.sin(2 * np.pi * (32 + 50 * np.exp(-t * 4)) * t) * env(n, 0.002, 1.1)
    tail = lowpass_fast(rng.standard_normal(n), 900) * env(n, 0.01, 1.4) * 0.3
    rv = whoosh(0.8)[::-1]
    out = np.zeros(n + len(rv)); out[: len(rv)] += rv * 0.5; out[len(rv) - int(0.02 * SR): len(rv) - int(0.02 * SR) + n] += boom + tail
    return out


def resolve_chord(dur=6.0):
    """the final part: a quiet, sad-but-warm major chord instead of the hit"""
    n = int(dur * SR); t = tt(n); x = np.zeros(n)
    for f in (110.0, 164.8, 220.0, 277.2, 329.6):
        x += np.sin(2 * np.pi * f * t) * 0.18 + np.sin(2 * np.pi * f * 2.003 * t) * 0.04
    return x * np.minimum(1, t / 1.5) * np.minimum(1, (dur - t) / 2.0) * 0.6


SFX = {
    "camera": lambda: camera_shot(), "click": click, "whirr": whirr, "flash": flash_charge, "stinger": stinger, "slam": slam,
    "buzz": buzz, "creak": creak, "steps": lambda: steps(2.0, 2.2), "run": lambda: steps(3.5, 5.5), "heartbeat": lambda: sum_beats(4, 1.1),
    "endhit": end_hit, "final": lambda: resolve_chord(), "whoosh": lambda: whoosh(0.9) * 0.6, "boom": lambda: impact() * 0.8,
}


def _tone(f, dur, decay, partials=((1, 1.0),)):
    n = int(dur * SR); t = tt(n); x = np.zeros(n)
    for m, a in partials:
        x += np.sin(2 * np.pi * f * m * t) * a
    return x * env(n, 0.001, decay)


def bell_ding():
    return _tone(2093, 2.0, 0.7, ((1, 1.0), (2.76, 0.5), (5.4, 0.25), (0.5, 0.2))) * 0.5


def drip():
    out = np.zeros(int(1.2 * SR))
    for k in range(3):
        n = int(0.08 * SR); t = tt(n); f = 1400 + 600 * np.exp(-t * 60)
        place(out, np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.02) * 0.4, k * 0.37 + rng.random() * 0.1)
    return out


def phone_ring():
    n = int(2.0 * SR); t = tt(n)
    gate = ((t % 0.1) < 0.05) * (t < 1.4)
    x = (np.sin(2 * np.pi * 1000 * t) + np.sin(2 * np.pi * 1320 * t)) * gate
    return lowpass_fast(x, 4000) * 0.25


def static_noise():
    n = int(1.5 * SR); return band(rng.standard_normal(n), 800, 6000) * env(n, 0.05, 1.0) * 0.25


def knock():
    out = np.zeros(int(0.5 * SR)); n = int(0.12 * SR); t = tt(n)
    k = (np.sin(2 * np.pi * (110 + 90 * np.exp(-t * 50)) * t) * env(n, 0.0005, 0.04) + band(rng.standard_normal(n), 300, 2500) * env(n, 0.0005, 0.015) * 0.6)
    place(out, k, 0.0); return out * 1.1


def engine():
    n = int(4.0 * SR); t = tt(n)
    x = (saw(38, n) * 0.5 + np.sin(2 * np.pi * 76 * t) * 0.3) * (0.8 + 0.2 * np.sin(2 * np.pi * 9 * t))
    return lowpass_fast(x, 300) * np.minimum(1, t / 0.5) * np.minimum(1, (4 - t) / 1.0) * 0.5


def hum():
    n = int(3.0 * SR); t = tt(n); return lowpass_fast(saw(60, n), 900) * 0.08 * np.minimum(1, t / 0.3) * np.minimum(1, (3 - t) / 0.5)


def dial():
    out = np.zeros(int(1.6 * SR))
    for k in range(7):
        n = int(0.02 * SR); place(out, band(rng.standard_normal(n), 1500, 6000) * env(n, 0.0003, 0.004) * 0.8, 0.1 + k * 0.09 + (k > 3) * 0.3)
    return out


def breath():
    n = int(3.0 * SR); t = tt(n); a = np.sin(np.pi * (t % 1.5) / 1.5) ** 2
    return band(rng.standard_normal(n), 300, 1800) * a * 0.22


def splash():
    n = int(0.7 * SR); return band(rng.standard_normal(n), 400, 5000) * env(n, 0.01, 0.2) * 0.5


def tick():
    out = np.zeros(int(3.0 * SR))
    for k in range(6):
        n = int(0.015 * SR); place(out, band(rng.standard_normal(n), 2000, 8000) * env(n, 0.0002, 0.003), k * 0.5)
    return out * 0.9


def scratch():
    n = int(1.2 * SR); t = tt(n); return band(rng.standard_normal(n), 2500, 8000) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t)) * env(n, 0.02, 0.8) * 0.2


def neon_buzz():
    n = int(2.5 * SR); t = tt(n); return band(saw(120, n), 100, 3000) * 0.07 * (0.7 + 0.3 * (np.sin(2 * np.pi * 13 * t) > 0))


SFX.update({"bell": bell_ding, "drip": drip, "slide": lambda: whoosh(0.4) * 0.4, "ring": phone_ring, "static": static_noise, "knock": knock,
            "engine": engine, "hum": hum, "dial": dial, "breath": breath, "splash": splash, "tick": tick, "scratch": scratch, "buzz": neon_buzz})


def jet_rumble(dur=3.2):
    """Low airliner cabin roar (filtered noise with a slow swell)."""
    n = int(dur * SR); x = lowpass_fast(rng.standard_normal(n), 380) * 2.2
    x += lowpass_fast(rng.standard_normal(n), 120) * 3.0
    return x * env(n, 0.5, dur * 0.4) * 0.5


def wind_gust(dur=2.4):
    """Air rushing past an open door."""
    n = int(dur * SR); t = tt(n); x = band(rng.standard_normal(n), 400, 3200)
    return x * (0.6 + 0.4 * np.sin(2 * np.pi * 1.3 * t)) * env(n, 0.25, dur * 0.5) * 0.8


SFX.update({"jet": jet_rumble, "wind": wind_gust})


def sum_beats(k, gap):
    hb = heartbeat_one(); out = np.zeros(int((k * gap + 0.6) * SR))
    for i in range(k):
        place(out, hb, i * gap)
    return out


# ------------------------------------------------------------------ score bed
def bed(total, tension, final_at=None):
    n = int((total + 2) * SR); t = tt(n)
    ten = np.interp(t, [0, total], tension)
    # sub drone: A1 + slightly sharp Bb1 beating, plus a fifth that comes and goes
    drone = (np.sin(2 * np.pi * 55 * t) * 0.5 + np.sin(2 * np.pi * 58.27 * t + 0.4 * np.sin(2 * np.pi * 0.07 * t)) * 0.35
             + np.sin(2 * np.pi * 82.4 * t) * 0.18 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.05 * t)))
    drone += lowpass_fast(saw(55.2, n), 260) * 0.25
    drone *= 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t) ** 2
    # wind / room tone
    noise = rng.standard_normal(n)
    wind = band(noise, 200, 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t + 1) ** 2) * 0.35
    # high glassy tone with slow vibrato, rises with tension
    glass = (np.sin(2 * np.pi * 1318.5 * t + 3 * np.sin(2 * np.pi * 4.8 * t) * 0.002 * 1318.5 / 5)
             + 0.6 * np.sin(2 * np.pi * 1396.9 * t)) * 0.035 * ten ** 2
    # heartbeat under the second half, speeding up
    hb = np.zeros(n); beat = heartbeat_one(); pos = total * 0.45
    while pos < total - 2.5:
        k = np.interp(pos, [0, total], tension)
        place(hb, beat, pos, 0.45 * k)
        pos += 1.05 - 0.45 * k
    mix = drone * (0.55 + 0.35 * ten) + wind + glass + hb
    if final_at is not None:  # the final part: drone thins out at the end card
        mix *= np.where(t < final_at, 1.0, np.maximum(0.15, 1 - (t - final_at) / 2.0))
    return mix


def bed_intense(total, tension, final_at=None, bpm=100):
    """Driving true-crime bed: low drum pulse, ticking clock, D-minor bass ostinato, tremolo strings rising with the
    tension, and braam hits every 4 bars. Louder and busier than bed()."""
    n = int((total + 2) * SR); t = tt(n); ten = np.interp(t, [0, total], tension)
    beat = 60.0 / bpm; mix = np.zeros(n)
    # drums: deep hit on 1 and the "and" of 2, softer on 3; ticking 16ths from bar 2
    hit = lowpass_fast(kick(), 900) * 1.6
    tk = band(rng.standard_normal(int(0.03 * SR)), 3000, 9000) * env(int(0.03 * SR), 0.001, 0.02)
    b = 0
    while b * beat < total:
        k = float(np.interp(b * beat, [0, total], tension))
        if b % 4 == 0: place(mix, hit, b * beat, 0.9)
        if b % 4 == 1: place(mix, hit, (b + 0.5) * beat, 0.55 * k)
        if b % 4 == 2: place(mix, hit, b * beat, 0.6)
        if b >= 4:
            for q in range(4): place(mix, tk, (b + q / 4) * beat, (0.25 if q == 0 else 0.12) * (0.5 + k))
        b += 1
    # bass ostinato in eighths: D D F D Eb D C D (D2 = 73.4 Hz)
    notes = [73.42, 73.42, 87.31, 73.42, 77.78, 73.42, 65.41, 73.42]
    e = 0
    while e * beat / 2 < total:
        f = notes[e % 8]; d = beat / 2; m = int(d * SR)
        nt = lowpass_fast(saw(f, m) + 0.5 * saw(f * 2.003, m), 420 + 600 * float(np.interp(e * d, [0, total], tension))) * env(m, 0.005, d * 0.8)
        place(mix, nt * 0.32, e * d); e += 1
    # tremolo strings: D minor cluster, rising an octave of brightness with tension
    strings = sum(saw(f, n) for f in (293.7, 349.2, 440.0, 587.3)) / 4
    strings = lowpass_fast(strings, 1800) * (0.55 + 0.45 * np.sin(2 * np.pi * 9 * t) ** 2) * (0.04 + 0.12 * ten ** 1.5)
    # braams every 4 bars (low saw chord with a falling filter)
    bm = int(2.4 * SR); bt = tt(bm)
    braam = sum(saw(f, bm) for f in (36.71, 55.0, 73.42, 87.31)) / 4
    braam = lowpass_fast(braam, 700) * np.exp(-bt * 1.1) * 1.4
    p = 0.0
    while p < total - 1:
        place(mix, braam, p, 0.55 + 0.45 * float(np.interp(p, [0, total], tension))); p += beat * 16
    mix += strings
    mix *= 0.85 + 0.3 * ten
    if final_at is not None:
        mix *= np.where(t < final_at, 1.0, np.maximum(0.15, 1 - (t - final_at) / 2.0))
    return mix


def main(events_path, out_path):
    ev = json.load(open(events_path))
    total = ev["total"]; t0, t1 = ev.get("from", 0), ev.get("to", total)
    music = (bed_intense if ev.get("music") == "intense" else bed)(total, ev.get("tension", [0.3, 1.0]), final_at=[e["t"] for e in ev["sfx"] if e["type"] == "final"][0] if ev.get("final") else None)
    sfx = np.zeros_like(music)
    for e in ev["sfx"]:
        f = SFX.get(e["type"])
        if f:
            clip = f(); lead = 0.45 if e["type"] in ("flash",) else 0.0
            place(sfx, clip, max(0.0, e["t"] - lead), e.get("gain", 1.0))
    import soundfile as sf
    voice = np.zeros_like(music)
    for v in ev["voice"]:
        x, sr = sf.read(v["file"], dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        if sr != SR:
            x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
        x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
        place(voice, x, v["t"])
    # a touch of room on the voice (short multi-tap echo) so it sits in the dark
    room = np.zeros_like(voice)
    for d, g in ((0.031, 0.18), (0.057, 0.12), (0.089, 0.08), (0.13, 0.05)):
        k = int(d * SR); room[k:] += voice[:-k] * g
    voice = voice + lowpass_fast(room, 3500)
    env_v = np.convolve(np.abs(voice), np.ones(int(0.06 * SR)) / int(0.06 * SR), mode="same")
    duck = np.where(env_v > 0.012, 0.45, 1.0)
    duck = np.convolve(duck, np.ones(int(0.15 * SR)) / int(0.15 * SR), mode="same")
    mix = music * duck * (0.8 if ev.get("music") == "intense" else 0.55) + sfx * 0.8 + voice * 1.2
    mix = mix[int(t0 * SR):int(t1 * SR)]
    mix = np.tanh(mix * 1.1)
    mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.89
    right = np.concatenate([np.zeros(int(0.014 * SR)), mix])[: len(mix)]
    stereo = np.stack([mix, mix * 0.82 + right * 0.18], axis=1)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((stereo * 32767).astype(np.int16).tobytes())
    print(f"score -> {out_path} ({len(mix) / SR:.1f}s)")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
