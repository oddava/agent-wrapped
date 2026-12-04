"""Offline instrument, drum and mix voices for the three Round 2 cues."""
from functools import lru_cache
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parent
RATE = 48_000
DURATION = 28
FRAMES = RATE * DURATION
STEP = 0.125
BUSES = ("drums", "bass", "harmony", "lead", "fx")
TAU = 2 * np.pi


def clock(duration):
    return np.arange(round(duration * RATE), dtype=np.float64) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def shape(t, attack=.006, decay=.21, sustain=.6, release=.036):
    return (np.minimum(t / attack, 1) * (sustain + (1 - sustain) * np.exp(-t / decay))
            * np.minimum((t[-1] - t) / release, 1))


def band(x, freqs, kind="bandpass"):
    return signal.sosfilt(signal.butter(2, freqs, btype=kind, fs=RATE, output="sos"), x, axis=0)


def pan_stereo(x, pan):
    if x.ndim == 1:
        x = np.column_stack((x, x))
    return x * np.sqrt([1 - pan, 1 + pan])


def voice(note, length, patch, color=1):
    t = clock(length)
    f = hz(note)
    if patch in ("rubber", "growl", "pulse"):
        bend = .0028 * (1 - np.exp(-t * 49))
        p = TAU * f * (t - bend)
        sub = np.sin(p)
        if patch == "rubber":
            top = np.sin(2 * p + (1.65 * np.exp(-t * 6) + .22) * np.sin(2 * p + .12))
            x = .69 * sub + .30 * top + .12 * np.sin(3 * p) * np.exp(-t * 8)
        elif patch == "growl":
            grit = np.tanh(1.65 * (np.sin(2 * p) + .44 * np.sin(5 * p + 1.1 * np.sin(19 * t))))
            x = .68 * sub + .24 * grit + .10 * np.sin(3 * p + .1)
        else:
            x = .76 * sub + .23 * np.sin(2 * p) + .12 * np.sin(3 * p) * np.exp(-t * 8)
        return x * shape(t, .010, .16, .69, .043)
    if patch == "key":
        p = TAU * f * t
        bell = np.sin(p + (1.12 * np.exp(-t * 9) + .18) * np.sin(2 * p))
        x = .68 * bell + .17 * np.sin(2 * p + .026 * f * t) + .12 * np.sin(3.004 * p) * np.exp(-t * 11)
        return x * shape(t, .004, .12, .36, .048)
    # The harmonics follow a moving spectral envelope, like a filter pluck.
    settings = {
        "brass": (13, .87, .019, .18, .51, 4.5, .0),
        "saw":   (17, .95, .009, .23, .57, 5.2, .0),
        "pad":   (10, 1.24, .072, .60, .78, 2.4, .0),
        "reed":  (11, 1.19, .012, .24, .73, 4.9, .65),
        "chip":  (12, 1.06, .004, .14, .56, 6.8, .83),
        "pluck": (14, 1.17, .004, .09, .26, 8.0, .38),
        "glass": (9, 1.39, .007, .19, .46, 4.6, .23),
    }
    partials, slope, attack, decay, sustain, brightness, odd = settings[patch]
    if patch in ("reed", "brass"):
        p = TAU * f * (t - .0007 * (1 - np.exp(-t * 90))) + .19 * np.sin(TAU * 5.4 * t) * (1 - np.exp(-t * 3.3))
    else:
        p = TAU * f * t
    cutoff = color * (1.43 + brightness * np.exp(-t / (decay * 1.3))) + .7
    body = np.zeros_like(t)
    for harmonic in range(1, min(partials, int(17_000 / f)) + 1):
        amp = (1 - odd * (harmonic % 2 == 0)) / harmonic ** slope
        amp = amp / np.sqrt(1 + (harmonic / cutoff) ** 5)
        phase = .09 * harmonic ** 1.5
        body += amp * np.sin(harmonic * p + phase)
    return .73 * body * shape(t, attack, decay, sustain, min(.11, length * .24))


@lru_cache
def sample(name):
    src = ROOT / "samples" / (name + ".flac")
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1",
                                   "-ar", str(RATE), "-f", "f32le", "-"])
    audio = np.frombuffer(raw, dtype="<f4").copy()
    onset = np.flatnonzero(np.abs(audio) > .04 * np.max(np.abs(audio)))[0]
    audio = audio[max(0, onset - 20):]
    return audio


@lru_cache
def drum_layer(name, tone, kit):
    audio = sample(name)
    length = {"kick": .22, "kick_alt": .22, "hat": .10, "hat_alt": .086,
              "half": .18, "open": .29, "crash": 1.38, "room": .26,
              "snare": .27, "snare_alt": .25, "ghost": .16, "rim": .13}.get(name, .32)
    if tone != 1:
        cursor = np.arange(int(len(audio) / tone)) * tone
        audio = np.interp(cursor, np.arange(len(audio)), audio)
    audio = audio[:round(length * RATE)]
    t = clock(len(audio) / RATE)
    cutoff = 40 if name.startswith("kick") else (1400 if name in ("hat", "hat_alt", "half", "open", "crash") else 86)
    audio = band(audio, cutoff, "highpass")
    if kit == "break" and name not in ("hat", "hat_alt", "half", "open", "crash"):
        audio = np.tanh(2.4 * audio / np.max(np.abs(audio)))
    fade = min(.065, length * .22)
    audio = audio * np.minimum(t / .0005, 1) * np.minimum((t[-1] - t) / fade, 1)
    return audio / max(.0001, np.max(np.abs(audio)))


@lru_cache
def kick_synth(kit):
    t = clock(.32)
    base, sweep, decay = {"disco": (52, 118, .059), "break": (49, 133, .048), "indie": (53, 89, .072)}[kit]
    phase = TAU * (base * t + sweep * .014 * (1 - np.exp(-t / .014)))
    low = np.sin(phase) * np.exp(-t / decay)
    return np.tanh(1.35 * low) * shape(t, .002, .2, 1, .046)


@lru_cache
def clap(seed):
    rng = np.random.default_rng(seed)
    t = clock(.22)
    noise = band(rng.normal(size=len(t)), (750, 7300))
    hits = np.zeros_like(t)
    for at, gain in [(0, .55), (.010, .75), (.022, .9)]:
        local = np.maximum(t - at, 0)
        hits += gain * (t >= at) * np.minimum(local / .0015, 1) * np.exp(-local / .009)
    hits += .46 * np.minimum(t / .018, 1) * np.exp(-t / .058)
    return noise * hits * np.minimum((t[-1] - t) / .035, 1) * .65


def trim_window(start, end, fade=.020):
    """Smooth band of zeros across a deliberate break in all buses."""
    t = clock(DURATION)
    cut = np.minimum(np.clip((t - start + fade) / fade, 0, 1),
                     np.clip((end - t) / fade, 0, 1))
    return .5 + .5 * np.cos(np.pi * cut)


class Session:
    def __init__(self, kit, seed):
        self.kit = kit
        self.rng = np.random.default_rng(seed)
        self.tracks = {k: np.zeros((FRAMES, 2), dtype=np.float32) for k in BUSES}
        self.kicks = []
        self.cuts = []
        self.markers = []

    def put(self, track, at, audio, level, pan=0):
        first = round(at * RATE)
        assert first >= 0 and first < FRAMES, (track, at)
        count = min(FRAMES - first, len(audio))
        self.tracks[track][first:first + count] += level * pan_stereo(audio[:count], pan)

    def marker(self, name, at, detail, end=None):
        entry = {"name": name, "seconds": at, "sample": round(at * RATE), "detail": detail}
        if end is not None:
            entry.update(endSeconds=end, endSample=round(end * RATE))
        self.markers.append(entry)

    def stop(self, name, start, end):
        self.cuts.append((start, end))
        self.marker(name, start, "Full arrangement pause. End is the next musical entry.", end)

    def drum(self, kind, at, velocity=1, alt=0):
        tone = 1.0
        name = kind
        pan = 0
        level = .34
        if kind == "kick":
            name = "kick_alt" if alt else "kick"
            self.kicks.append((at, velocity))
            self.put("drums", at, kick_synth(self.kit), velocity * (.55 if self.kit != "break" else .40))
            level = .16 if self.kit != "break" else .42
        elif kind == "snare":
            name = "snare_alt" if alt else "snare"
            level = {"disco": .34, "break": .53, "indie": .39}[self.kit]
            if self.kit == "break":
                self.put("drums", at + .003, drum_layer("room", .95, self.kit), .19 * velocity, .24)
            else:
                self.put("drums", at, clap(51 + alt), velocity * (.34 if self.kit == "disco" else .25), -.21)
                self.put("drums", at + .006, clap(38 + alt), .18 * velocity, .36)
        elif kind in ("ghost", "rim"):
            level = .22 if self.kit == "break" else .13
            tone = 1.025 if alt else .975
            pan = .13 if kind == "ghost" else -.28
        elif kind in ("hat", "open", "half"):
            name = "hat_alt" if alt and kind == "hat" else kind
            pan = (.28 if alt else .16) if kind == "hat" else -.37
            level = .17 if kind == "hat" else .21
        elif kind == "crash":
            pan = .42
            level = .21
        elif kind in ("tom_low", "tom_hi"):
            pan = .36 if kind == "tom_low" else -.39
            level = .37
        self.put("drums", at, drum_layer(name, tone, self.kit), velocity * level, pan)

    def note(self, track, at, note, length, level, patch, color=1, pan=0, double=0):
        audio = voice(note, length, patch, color)
        self.put(track, at, audio, level, pan)
        if double:
            self.put(track, at + .005, voice(note + .106, length, patch, color * .91), double * level, .68)
            self.put(track, at + .010, voice(note - .096, length, patch, color * .85), double * level, -.68)

    def chord(self, at, notes, length, level, patch, color=1, width=1):
        pans = [-.55, .44, -.29, .60, .02]
        for i, note in enumerate(notes):
            self.note("harmony", at + .0022 * i, note, length, level * (1 if i < 4 else .65),
                      patch, color, width * pans[i])

    def rise(self, name, at, end, note, level, down=False):
        t = clock(end - at)
        fraction = t / t[-1]
        n = self.rng.normal(size=(len(t), 2))
        dark = band(n, (370, 2400))
        bright = band(n, (2100, 10500))
        base = hz(note) * (1.8 if down else .67)
        interval = -.59 if down else .69
        phase = TAU * np.cumsum(base * 2 ** (interval * fraction)) / RATE
        stereo_arc = np.column_stack((np.sin(phase), np.sin(phase + .65 * fraction)))
        mix = dark * (1 - fraction[:, None]) + bright * fraction[:, None] * .72
        amp = (fraction ** 1.45 if not down else np.exp(-fraction * 2.3))
        env = amp * np.minimum(t / .022, 1) * np.minimum((t[-1] - t) / .016, 1)
        self.put("fx", at, (mix * .58 + stereo_arc * .28) * env[:, None], level)
        self.marker(name, at, "Falling pitch and filtered air." if down else "Filtered air and pitch rise.", end)

    def impact(self, at, root, level=1, bright=True):
        t = clock(.73)
        phase = TAU * (hz(root) * t + .90 * (1 - np.exp(-t / .032)))
        env = shape(t, .004, .09, .14, .08)
        self.put("fx", at, np.sin(phase) * env, .29 * level)
        freq = (1750, 10200) if bright else (580, 4500)
        hit = band(self.rng.normal(size=(len(t), 2)), freq)
        self.put("fx", at, hit * (shape(t, .004, .084, .075, .14)[:, None]), .22 * level)

    def finish(self):
        pump = np.ones(FRAMES, dtype=np.float32)
        t = clock(.36)
        envelope = (1 - np.exp(-t / .0028)) * np.exp(-t / (.055 if self.kit == "break" else .104))
        for at, velocity in self.kicks:
            i = round(at * RATE)
            n = min(len(t), FRAMES - i)
            pump[i:i+n] = np.minimum(pump[i:i+n], 1 - min(velocity, 1) * envelope[:n])
        for track, depth in {"bass": .54, "harmony": .53, "lead": .14}.items():
            self.tracks[track] *= (1 - depth + depth * pump)[:, None]

        for key, drive in {"drums": 1.45, "harmony": 1.22, "lead": 1.12}.items():
            # Take the edge off individual bus peaks before they sum at a downbeat.
            self.tracks[key] = np.tanh(drive * self.tracks[key]) / drive

        send = .19 * self.tracks["lead"] + .18 * self.tracks["harmony"] + .065 * self.tracks["drums"]
        source = band(send, (410, 7000)).astype(np.float32)
        delay_source = band(.12 * self.tracks["lead"], (560, 5700)).astype(np.float32)
        fx = self.tracks["fx"]
        for seconds, gain, cross in [(.375, .52, True), (.625, .30, False), (.75, .18, False),
                                     (1.125, .092, True)]:
            offset = round(seconds * RATE)
            taps = delay_source[:-offset, ::-1] if cross else delay_source[:-offset]
            fx[offset:] += gain * taps
        t_room = clock(.92)
        ir = band(self.rng.normal(size=(len(t_room), 2)), (800, 8400))
        ir *= (np.minimum(t_room / .033, 1) * np.exp(-t_room / .123))[:, None]
        ir[:round(.021 * RATE)] = 0
        ir *= .53 / np.sqrt(np.sum(ir ** 2, axis=0))
        fx += signal.fftconvolve(source, ir.astype(np.float32), axes=0)[:FRAMES]
        for track in self.tracks.values():
            for start, end in self.cuts:
                track *= trim_window(start, end)[:, None]
            track[:96] *= np.linspace(0, 1, 96)[:, None]
            track[-14_400:] *= ((.5 + .5 * np.cos(np.linspace(0, np.pi, 14_400)))[:, None])
        return self.tracks

