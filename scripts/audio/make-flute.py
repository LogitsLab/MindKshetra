"""
An original background loop for MindKshetra: a slow bansuri-style alaap in
Raag Bhupali (Sa Re Ga Pa Dha) over a tanpura drone. Synthesised from scratch,
so it is free of anyone else's recording or composition.

Writes a seamless loop: the drone cycles divide the length exactly, and every
tail (notes, reverb) wraps round to the start.

    python3 make_flute.py out.wav
"""
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
rng = np.random.default_rng(108)

SA = 293.66  # D4: a medium bansuri's Sa
RATIO = {"S": 1.0, "R": 9 / 8, "G": 5 / 4, "P": 3 / 2, "D": 5 / 3}

CYCLE = 4.4               # one tanpura round: Pa . Sa' Sa' Sa
LENGTH = CYCLE * 27       # 118.8 s, a whole number of rounds
N = int(round(LENGTH * SR))


def freq(tok):
    """'S', 'D_' (lower), "S'" (upper) -> Hz."""
    base = RATIO[tok[0]] * SA
    if tok.endswith("_"):
        base /= 2
    if tok.endswith("'"):
        base *= 2
    return base


# The alaap: (note, seconds). None = a breath of silence (drone only).
PHRASES = [
    [("S", 2.4), ("D_", 0.9), ("S", 3.0), (None, 2.2)],
    [("S", 0.7), ("R", 0.7), ("G", 2.6), ("R", 0.8), ("S", 2.6), (None, 2.0)],
    [("G", 0.9), ("P", 0.9), ("G", 1.1), ("R", 0.7), ("S", 1.6), ("D_", 0.9), ("S", 3.0), (None, 2.6)],
    [("G", 0.8), ("P", 0.8), ("D", 2.4), ("P", 0.9), ("G", 0.9), ("P", 2.8), (None, 2.0)],
    [("P", 0.7), ("D", 0.7), ("S'", 3.0), ("D", 0.9), ("P", 1.1), ("G", 0.9), ("R", 0.8), ("G", 2.8), (None, 2.6)],
    [("G", 0.7), ("R", 0.7), ("S", 0.7), ("D_", 0.7), ("P_", 1.2), ("D_", 1.0), ("S", 3.4), (None, 3.4)],
    [("P", 0.8), ("D", 0.8), ("S'", 1.4), ("R'", 0.9), ("S'", 2.8), ("D", 0.9), ("P", 2.4), (None, 2.0)],
    [("G", 0.9), ("P", 0.9), ("G", 0.9), ("R", 0.9), ("S", 3.0), (None, 2.2)],
    [("S", 0.8), ("R", 0.8), ("G", 2.2), ("P", 0.8), ("G", 0.8), ("R", 1.0), ("S", 3.8)],
]
RATIO["R'"] = RATIO["R"]  # "R'" handled by the suffix rule below


def freq_tok(tok):
    if tok == "R'":
        return RATIO["R"] * SA * 2
    return freq(tok)


def flute_track(start_s, end_s):
    """Render the alaap between start_s and end_s, legato within a phrase."""
    events = []  # (t0, dur, f) and rests
    t = start_s
    total = sum(d for ph in PHRASES for _, d in ph)
    scale = (end_s - start_s) / total
    for ph in PHRASES:
        notes = []
        for tok, d in ph:
            d *= scale
            if tok is None:
                if notes:
                    events.append(notes)
                    notes = []
            else:
                notes.append((t, d, freq_tok(tok)))
            t += d
        if notes:
            events.append(notes)

    out = np.zeros(N)
    for phrase in events:
        p0 = phrase[0][0]
        p1 = phrase[-1][0] + phrase[-1][1]
        rel = 0.45
        i0, i1 = int(p0 * SR), int((p1 + rel) * SR)
        n = i1 - i0
        tt = np.arange(n) / SR
        # pitch path with meend: glide into each note over 140 ms
        f = np.empty(n)
        prev = phrase[0][2]
        for (nt, nd, nf) in phrase:
            a = int((nt - p0) * SR)
            b = min(n, int((nt - p0 + nd) * SR) if (nt, nd, nf) != phrase[-1] else n)
            seg = np.arange(b - a) / SR
            glide = np.clip(seg / 0.14, 0, 1)
            glide = 0.5 - 0.5 * np.cos(np.pi * glide)
            f[a:b] = prev + (nf - prev) * glide
            prev = nf
        # delayed vibrato, a little deeper on long notes
        vib_env = np.zeros(n)
        for (nt, nd, nf) in phrase:
            a = int((nt - p0) * SR)
            b = min(n, int((nt - p0 + nd) * SR))
            seg = np.arange(b - a) / SR
            depth = 0.0045 if nd > 1.5 else 0.0025
            vib_env[a:b] = depth * np.clip((seg - 0.35) / 0.6, 0, 1)
        vib = 1 + vib_env * np.sin(2 * np.pi * 5.1 * tt + rng.uniform(0, 6))
        drift = 1 + 0.0012 * np.sin(2 * np.pi * 0.23 * tt)
        inst = f * vib * drift
        phase = 2 * np.pi * np.cumsum(inst) / SR
        tone = (
            1.00 * np.sin(phase)
            + 0.30 * np.sin(2 * phase + 0.3)
            + 0.10 * np.sin(3 * phase + 0.9)
            + 0.04 * np.sin(4 * phase + 1.4)
            + 0.015 * np.sin(5 * phase + 2.0)
        )
        # breath: band-limited noise that follows the tone
        noise = rng.standard_normal(n)
        sos = butter(2, [900, 5200], btype="band", fs=SR, output="sos")
        breath = sosfilt(sos, noise) * 0.10
        # amplitude: soft attack, a breath swell per note, release
        amp = np.ones(n)
        att = int(0.16 * SR)
        amp[:att] = np.linspace(0, 1, att) ** 1.6
        relN = int(rel * SR)
        amp[-relN:] *= np.linspace(1, 0, relN) ** 1.4
        for (nt, nd, nf) in phrase:
            a = int((nt - p0) * SR)
            b = min(n, int((nt - p0 + nd) * SR))
            seg = np.linspace(0, 1, max(1, b - a))
            amp[a:b] *= 0.82 + 0.18 * np.sin(np.pi * seg) ** 0.8
            # a small tongue "chiff" at each note
            k = min(int(0.05 * SR), b - a)
            breath[a:a + k] *= 1 + 2.2 * np.linspace(1, 0, k)
        sig = (tone + breath) * amp
        end = min(N, i0 + n)
        out[i0:end] += sig[: end - i0]
    return out


def tanpura():
    """Pa . Sa' Sa' Sa, plucked and left ringing, wrapped round the loop."""
    out = np.zeros(N)
    pluck_f = [SA * 3 / 4, SA, SA, SA / 2]  # Pa(low), Sa, Sa, Sa(low)
    dur = 6.5
    n = int(dur * SR)
    tt = np.arange(n) / SR
    for c in range(int(LENGTH / CYCLE)):
        for j, f0 in enumerate(pluck_f):
            t0 = c * CYCLE + j * CYCLE / 4
            sig = np.zeros(n)
            for h in range(1, 15):
                # jawari: upper partials bloom after the pluck
                bloom = 1 - np.exp(-tt / (0.25 + 0.05 * h))
                a = (1 / h) * (0.35 + 0.65 * bloom if h > 3 else 1)
                det = 1 + rng.uniform(-0.0006, 0.0006)
                sig += a * np.sin(2 * np.pi * f0 * h * det * tt + rng.uniform(0, 6))
            sig *= np.exp(-tt / 2.4) * np.minimum(1, tt / 0.01)
            i0 = int(t0 * SR)
            idx = (np.arange(n) + i0) % N
            np.add.at(out, idx, sig)
    sos = butter(2, 3800, btype="low", fs=SR, output="sos")
    return sosfilt(sos, out)


def reverb(x, seconds=2.6, seed=0):
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / seconds)
    ir = sosfilt(butter(1, 5000, btype="low", fs=SR, output="sos"), ir)
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = fftconvolve(np.concatenate([x, x[: n]]), ir)[: N + n]
    wet[: n] += wet[N: N + n]  # wrap the tail round
    return wet[:N]


def main(path):
    flute = flute_track(6.0, LENGTH - 7.0)
    drone = tanpura()
    flute /= np.max(np.abs(flute)) + 1e-9
    drone /= np.max(np.abs(drone)) + 1e-9
    dry_l = 0.62 * flute + 0.30 * drone
    dry_r = 0.60 * flute + 0.32 * drone
    left = 0.78 * dry_l + 0.42 * reverb(dry_l, seed=1)
    right = 0.78 * dry_r + 0.42 * reverb(dry_r, seed=2)
    st = np.stack([left, right], axis=1)
    st /= np.max(np.abs(st)) + 1e-9
    st *= 10 ** (-3 / 20)  # peak at -3 dBFS; the site sets its own volume
    from scipy.io import wavfile
    wavfile.write(path, SR, (st * 32767).astype(np.int16))
    print(f"wrote {path}: {LENGTH:.1f} s")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "flute.wav")
