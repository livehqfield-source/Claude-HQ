#!/usr/bin/env python3
"""Turn a Piper Afrikaans (female) voice into an old grandpa ("Oupa") voice.

WORLD vocoder: lower the pitch (F0), stretch the spectral envelope down so the voice sounds like a
larger (male) vocal tract, then add age: a slow pitch tremble, small jitter, a little breath noise
and a warm EQ. Pace is set when synthesising (Piper length_scale).

    python3 oupa_voice.py in.wav out.wav [--f0 0.58] [--formant 0.84] [--tremble 0.03]
"""
import argparse
import numpy as np
import pyworld as pw
import soundfile as sf


def oupa(x, sr, f0_ratio=0.58, formant=0.84, tremble=0.03, breath=0.06, seed=7):
    x = x.astype(np.float64)
    f0, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=450, frame_period=5.0)
    sp = pw.cheaptrick(x, f0, t, sr)
    ap = pw.d4c(x, f0, t, sr)
    rng = np.random.default_rng(seed)
    n = len(f0)
    tt = np.arange(n) * 0.005
    # older voice: lower, slightly unsteady pitch (5.5 Hz tremble + small random jitter)
    wobble = 1 + tremble * np.sin(2 * np.pi * 5.5 * tt) + 0.012 * rng.standard_normal(n)
    f0n = np.where(f0 > 0, f0 * f0_ratio * wobble, 0)
    # formant shift: read the envelope at frequency/formant (pushes resonances down)
    bins = sp.shape[1]
    src = np.clip(np.arange(bins) * formant, 0, bins - 1)
    lo = np.floor(src).astype(int); hi = np.minimum(lo + 1, bins - 1); w = src - lo
    spn = sp[:, lo] * (1 - w) + sp[:, hi] * w
    # a bit breathier
    apn = np.clip(ap + breath, 0, 1)
    y = pw.synthesize(np.ascontiguousarray(f0n), np.ascontiguousarray(spn), np.ascontiguousarray(apn), sr, frame_period=5.0)
    # warm EQ: gentle low boost, soften the top
    Y = np.fft.rfft(y); fr = np.fft.rfftfreq(len(y), 1 / sr)
    # warmth at ~180 Hz, cut the 'blocked nose' band (~900-1300 Hz), add clarity/presence at ~3 kHz
    gain = (1 + 0.30 * np.exp(-((fr - 180) / 160) ** 2) - 0.30 * np.exp(-((fr - 1100) / 260) ** 2)
            + 0.30 * np.exp(-((fr - 3000) / 900) ** 2) - 0.15 * np.clip((fr - 7500) / 3000, 0, 1))
    y = np.fft.irfft(Y * gain, n=len(y))
    return y / (np.max(np.abs(y)) + 1e-9) * 0.92


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("inp"); ap.add_argument("out")
    ap.add_argument("--f0", type=float, default=0.58); ap.add_argument("--formant", type=float, default=0.84)
    ap.add_argument("--tremble", type=float, default=0.03); ap.add_argument("--breath", type=float, default=0.06)
    a = ap.parse_args()
    x, sr = sf.read(a.inp)
    if x.ndim > 1: x = x.mean(1)
    sf.write(a.out, oupa(x, sr, a.f0, a.formant, a.tremble, a.breath), sr)
