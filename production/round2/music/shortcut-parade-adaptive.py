"""Render Shortcut Parade's adaptive score and its night-owl walkthrough."""

import argparse
from functools import partial
from importlib import import_module
import json
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory

import numpy as np
from scipy import ndimage, signal


score = import_module("shortcut-parade")
OUT = score.MUSIC / "adaptive"
RATE = 48_000
BEAT = RATE // 3
BAR = 4 * BEAT
LOOP = 16 * BAR
GUARD = 2_048
LOOKAHEAD = round(.02 * RATE)
SECTION_TAIL = round(.22 * RATE)
STEMS = ("drums", "bass", "harmony", "lead")

# Each row is one four-bar phrase. Bars 9–16 add countermelodies and change the articulation.
SECTIONS = {
    "intro": (-15.4, ("a eg fs d", "a es fs d", "bm e fs d", "a eg fs d")),
    "groove": (-14.1, ("d bm fs es", "a bm d e", "d bm fs es", "a bm d es")),
    "tension": (-15.8, ("cs cs bm bm", "d d cs es", "cs cs bm d", "fs d bm cs")),
    "chorus": (-11.5, ("a fs d bm",) * 4),
    "night": (-15.8, ("fs fs d bm", "fs fs d bm", "fs fs d bm", "fs fs d bm")),
}

# Night-owl order. In-slide accents follow the picture or quiz event.
SLIDES = {
    "compact": ("intro", (.74, .95, 1, .85), None),
    "ourturn": ("intro", (.91, .98, 1, .94), "ourturn"),
    "summary": ("intro", (1, 1, .98, .92), "stomp"),
    "harnesses": ("groove", (.86, .94, 1, .79), None),
    "quiz": ("tension", (.87, 1, 1, .44), None),
    "reveal": ("chorus", (1, 1, 1, 1), "reveal"),
    "soclose": ("tension", (.69, 1, 1, .16), None),
    "crew": ("groove", (1, 1, .95, .92), None),
    "orchestra": ("groove", (1, .98, .97, 1), None),
    "pilot": ("groove", (.86, 1, 1, .78), None),
    "bounce": ("groove", (1, 1, .96, .78), None),
    "mainevent": ("tension", (.88, .97, 1, .66), None),
    "nightshift": ("night", (.9, 1, 1, .82), None),
    "night": ("night", (.93, 1, 1, .86), None),
    "talk": ("night", (.85, 1, 1, .54), None),
    "identity": ("chorus", (1, 1, 1, 1), None),
    "share": ("chorus", (.87, .96, 1, .87), None),
}

# Duration in samples, then true-peak target.
SHOTS = {
    "ourturn": (24_000, -17), "stomp": (22_400, -16), "guess-low": (15_840, -17),
    "guess-high": (18_240, -17), "higher": (21_120, -15), "reveal": (72_000, -15),
    "soclose": (19_200, -17), "shutter": (11_520, -16), "stinger": (65_760, -15),
    "identity": (53_760, -15),
}
PICTURE_CUES = {"summary": ("stomp", 3), "soclose": ("soclose", 3),
                "night": ("shutter", 20), "talk": ("stinger", 3), "identity": ("identity", 7)}
DIALOGUE = {
    "phrases": ("groove", (.59, .99, 1, .29)),
    "c0": ("groove", (.70, .99, 1, .42)),
    "c1": ("tension", (.63, .99, 1, .19)),
    "c1b": ("tension", (.63, .99, 1, .19)),
    "c2": ("tension", (.47, 1, 1, .08)),
    "c3": ("tension", (.62, .99, 1, .33)),
    "c4": ("tension", (.60, 1, 1, .13)),
    "c5": ("tension", (.68, 1, 1, .14)),
    "c6": ("tension", (.49, 1, 1, .10)),
}
DIALOGUE_CUES = {
    "c0": (("dialogue-card", 0),),
    "c2": tuple(("ledger-tick", 2 + row / 2) for row in range(11)),
    "c4": (("jar-coin", 4),),
    "c5": (("review-split", 0),),
    "c6": (("why-clock", 4),),
}
STARTER = ("ourturn", "summary", "harnesses", "quiz", "reveal", "crew", "pilot",
           "mainevent", "talk", "identity", "share")


def arrangement(s, name, cue, *, chords, phrases, keys, pad, bass, guitars, drums_at,
                theme, chorus_bar, **_):
    tick = score.joke_tick(s)
    progression = " ".join(SECTIONS[name][1]).split()
    loud = name in ("intro", "groove")
    for j in range(33):  # one pre-roll pass, one kept pass, and the next downbeat for the codec
        bar = j % 16
        group, beat_bar = divmod(bar, 4)
        at = j * BAR / RATE
        chord = chords[progression[bar]]
        root, notes = chord
        phrase = ("hook", "answer", "climb", "landing")[beat_bar]
        if name == "chorus":
            main = phrases[phrase]
            if group % 2 and beat_bar == 1:
                main = [(0, 80, .70), (1, 76, .45), (1.5, 78, 1.16), (3, 81, .40)]
            chorus_bar(at, 10 + beat_bar, chord, main, full=True)
            if group >= 2 and beat_bar in (0, 2):
                cue.note("harmony", at + 2 * score.BEAT, notes[-2] + 12, .43, .079, "glass", .79, pan=.29)
        elif loud:
            intro = name == "intro"
            power = (.35, .44, .51, .56)[group] if intro else (.68, .73, .70, .77)[group]
            cue.chord(at, notes, 1.46, .102 if intro else .076, "pad", .62, .82)
            keys(at, chord, 1.21, .092 if intro else .105, .84)
            bass(at, root, 1.41, .236)
            bass(at + 1.5 * score.BEAT, root + 12, .39, .149)
            bass(at + 2 * score.BEAT, root, 1.40, .222)
            if group >= 2 and beat_bar % 2 == 1:
                bass(at + 3.5 * score.BEAT, root + 7, .40, .122)
            if group or not intro:
                guitars(at + .5 * score.BEAT, chord, .23, .072, True)
                guitars(at + 2.5 * score.BEAT, chord, .26, .078)
            kicks = (0, 1.5, 2.5) if (bar + group) % 2 == 0 else (0, 2.75)
            hats = (.5, 1.5, 2.5, 3.5) if intro else (0, .5, 1.5, 2, 2.5, 3.5)
            drums_at(at, kicks, (1, 3) if group or not intro else (3,), hats, power)
            if intro and group == 0:
                cue.drum("rim", at + score.BEAT, .35)
            line = phrases[phrase] if intro or beat_bar % 2 == 0 else phrases[phrase][:3]
            theme(at, line, "reed" if group == 3 else "key", .247,
                  -12 if intro and group == 2 else 0)
        else:
            night = name == "night"
            cue.chord(at, notes, 1.66, .096, "pad", .53 if night else .39, .67)
            keys(at, chord, 1.25, .052 if night else .064, .52)
            bass(at, root, 4.12, .178, "pulse")
            if night or group >= 2:
                bass(at + 2.5 * score.BEAT, root + 12, 1.04, .064, "pulse")
            for count in (0, 2) if night or group < 2 else (0, 1, 2, 3):
                level = (.048 if night else .063) * (1 if count % 2 == 0 else .62)
                cue.put("drums", at + count * score.BEAT, tick, level, -.07)
            cue.drum("kick", at, .32 if night else .24)
            if night:
                cue.drum("rim", at + 2 * score.BEAT + .005, .38)
                theme(at, phrases[phrase][:3 + group % 2], "key", .167, -12)
                if group >= 2 and beat_bar % 2 == 1:
                    cue.note("harmony", at + 2.5 * score.BEAT, notes[-2] + 12, .40,
                             .039, "glass", .67, pan=.25)
            elif beat_bar % 2 == 1:
                theme(at, phrases[phrase][:2], "glass" if group >= 2 else "key", .076, -12)
        if beat_bar == 3:
            power = {"intro": .47, "groove": .62, "tension": .29, "chorus": .59, "night": .30}[name]
            offsets = ((3.25, 3.75), (3, 3.5, 3.75), (3.25, 3.5), (3, 3.5, 3.75))[group]
            last = "rim" if name in ("tension", "night") else ("tom_hi", "tom_low")[group % 2]
            for i, offset in enumerate(offsets):
                kind = last if i == len(offsets) - 1 else "ghost"
                cue.drum(kind, at + offset * score.BEAT, power * (.78 + .15 * i), i % 2)


def build_stems(s, name):
    s.FRAMES = 2 * LOOP + 2 * BAR
    tracks = score.compose(s, arrange=partial(arrangement, s, name)).finish()
    stems = {}
    for bus in STEMS:
        dry = s.band(tracks[bus], 26, "highpass").astype(np.float32)
        if bus == "drums" and name in ("tension", "night"):
            dry = s.band(dry, 3_900 if name == "night" else 2_750, "lowpass").astype(np.float32)
        if bus in ("harmony", "lead") and name in ("tension", "night"):
            dry = s.band(dry, 3_400 if name == "night" else 2_150, "lowpass").astype(np.float32)
        wet = dry.copy()
        if bus != "bass":
            room = s.band(dry, (410, 7_000)).astype(np.float32)
            for delay, gain in [(0.027, .029), (.046, .024), (.075, .018), (.117, .014)]:
                offset = round(delay * RATE)
                wet[offset:] += gain * room[:-offset, ::-1]
        if bus == "lead":
            echo = s.band(dry, (560, 5_700)).astype(np.float32)
            for delay, gain in [(.375, .0624), (.625, .036), (.75, .0216), (1.125, .011)]:
                offset = round(delay * RATE)
                wet[offset:] += gain * echo[:-offset, ::-1]
        stems[bus] = wet[LOOP - BAR:2 * LOOP + BAR].copy()
    return stems


def loudness_curve(render, audio):
    log = render.ffmpeg(["-loglevel", "verbose", "-af", "ebur128=framelog=verbose",
                         "-f", "null", "-"], audio).stderr.decode(errors="replace")
    rows = np.array([(float(t), float(lufs)) for t, lufs in
                     re.findall(r"t:\s*([\d.]+).*?S:\s*(-?[\d.]+)\s+I:", log)])
    return rows[rows[:, 0] >= 3]


def summed(stems, layers):
    return np.sum([stems[bus] * gain for bus, gain in layers.items()], axis=0)


def mix_loudness(render, audio):
    # The leading three seconds warm the meter with the tail from the same loop.
    primed = np.concatenate((audio[-3 * RATE:], audio))
    return loudness_curve(render, primed)[:, 1]


def master_stems(render, name, stems):
    target = SECTIONS[name][0]
    source = np.sum(list(stems.values()), axis=0)
    start, end = BAR, BAR + LOOP
    drive = 10 ** ((target - np.median(mix_loudness(render, source[start:end]))) / 20)
    # Bound the coherent sum for every layer ramp as well as the all-on mix.
    up = signal.resample_poly(source, 4, 1, axis=0)
    upper, lower = up.copy(), up
    for i, bus in enumerate(STEMS):
        minimum = min(layers[i] for section, layers, _ in SLIDES.values() if section == name)
        if minimum < 1:
            delta = signal.resample_poly(stems[bus], 4, 1, axis=0) * (1 - minimum)
            upper -= np.minimum(delta, 0)
            lower -= np.maximum(delta, 0)
    peak = np.maximum(upper, -lower).reshape(-1, 8).max(axis=1)
    envelope = ndimage.maximum_filter1d(peak, size=481)
    ceiling = 10 ** (-3.6 / 20)
    for _ in range(6):
        gain = np.minimum(1, ceiling / np.maximum(envelope * drive, 1e-9))
        softened = ndimage.gaussian_filter1d(ndimage.minimum_filter1d(gain, size=241), 87)
        applied = (drive * np.minimum(gain, softened))[:, None]
        found = np.median(mix_loudness(render, (source * applied)[start:end]))
        if abs(found - target) <= .13:
            break
        drive *= 10 ** ((target - found) / 20)
    assert abs(found - target) <= .22, (name, found, target)
    return {bus: ((stem * applied)[start - GUARD:end + GUARD]) for bus, stem in stems.items()}


def encode(render, path, audio):
    tags = ["-metadata", "artist=Coauthored 2026", "-metadata", f"title=Shortcut Parade · {path.stem}"]
    page_duration = "1000" if len(audio) < RATE // 8 else "100000"
    render.ffmpeg(["-y", "-v", "error", "-c:a", "libvorbis", "-q:a", "8",
                   "-page_duration", page_duration, *tags, str(path)], audio)
    decoded = render.decode(path)
    assert len(decoded) == len(audio) and np.isfinite(decoded).all(), (path, len(decoded), len(audio))
    return decoded


def true_peak(render, audio):
    peak = render.meter(audio)["truePeakDbtp"]
    assert peak <= -1, peak
    return peak


def check_seam(render, name, audio):
    loop = audio[GUARD:GUARD + LOOP]
    repeated = np.tile(loop, (4, 1))
    width = RATE // 50
    before = audio[GUARD - width:GUARD]
    after = audio[GUARD + LOOP:GUARD + LOOP + width]
    # Compare the downbeat with its real continuation. Absolute error guards quiet tails.
    def rms(window):
        return max(-45, render.rms(window))

    refs = (abs(rms(before) - rms(loop[-width:])), abs(rms(after) - rms(loop[:width])))
    native = (loop[0] - before[-1], after[0] - loop[-1])
    steps, step_errors, rms_drift = [], [], []
    for index in (LOOP, 2 * LOOP, 3 * LOOP):
        step = repeated[index] - repeated[index - 1]
        steps.append(render.db(np.max(abs(step))))
        step_errors.append(min(render.db(np.max(abs(step - ref))) for ref in native))
        head_in = rms(repeated[index:index + width])
        tail_out = rms(repeated[index - width:index])
        rms_drift.append(abs((head_in - tail_out) - (rms(after) - rms(before))))
    rms_error = max(render.rms(before - loop[-width:]), render.rms(after - loop[:width]))
    assert max(step_errors) <= -44 and max(refs) <= 1 and rms_error <= -38, (name, steps, step_errors, refs, rms_error)
    return max(steps), max(rms_drift), max(step_errors)


def arrange_cues(cue, *, character, stinger, keys, chords, **_):
    def hit(at, voice, note, level, pan=0, chibi=False):
        character(at, "A", voice, note, level, pan, "adaptive accent", chibi)

    for i, name in enumerate(SHOTS):
        at = 3 * i
        if name == "stomp":
            cue.impact(at, 38, .54, False)
            cue.drum("tom_low", at, .75)
            hit(at, "rim", 69, .16, .24, True)
        elif name == "reveal":
            cue.impact(at, 33, 1.02)
            cue.drum("crash", at, 1.09)
            hit(at, "ensemble", 76, .285)
        elif name == "stinger":
            stinger(at)
        elif name == "identity":
            hit(at, "ensemble", 69, .24)
            cue.drum("crash", at, .68)
            for delay, note in [(0, 81), (.5, 83), (1, 85), (1.5, 88)]:
                cue.note("lead", at + delay * score.BEAT, note, .26, .15, "glass", .83, double=.18)
            keys(at + 1.5 * score.BEAT, chords["a69"], .52, .094)
        else:
            voice, note, level, pan, chibi = {
                "ourturn": ("stab", 66, .237, -.21, False),
                "guess-low": ("vowel", 71, .178, -.28, True),
                "guess-high": ("stab", 68, .177, .22, True),
                "higher": ("vowel", 76, .218, .25, True),
                "soclose": ("stab", 68, .200, -.16, False),
                "shutter": ("shutter", 61, .285, 0, False),
            }[name]
            hit(at, voice, note, level, pan, chibi)

    for i, name in enumerate(SECTIONS):
        at = 33 + i
        events = {
            "intro": ((0, "rim", .39), (.55, "hat", .40), (.78, "ghost", .30)),
            "groove": ((0, "ghost", .40), (.40, "tom_hi", .45), (.71, "tom_low", .66)),
            "tension": ((0, "rim", .38), (.55, "ghost", .27), (.77, "rim", .30)),
            "chorus": ((0, "ghost", .41), (.25, "ghost", .56), (.52, "tom_hi", .68), (.77, "tom_low", .83)),
            "night": ((0, "rim", .39), (.52, "tom_low", .25), (.75, "rim", .35)),
        }[name]
        for offset, drum, gain in events:
            cue.drum(drum, at + offset * score.BEAT, gain)


def write_cues(render, s, out, manifest):
    s.FRAMES = 39 * RATE
    tracks = score.compose(s, arrange=arrange_cues).finish()
    audio = s.band(np.sum(list(tracks.values()), axis=0), 26, "highpass").astype(np.float32)
    (out / "fills").mkdir()
    (out / "oneshots").mkdir()
    results = {}
    for group, names in [("oneshots", SHOTS), ("fills", SECTIONS)]:
        for i, name in enumerate(names):
            start, (duration, target) = (3 * i * RATE, SHOTS[name]) if group == "oneshots" else (
                (33 + i) * RATE, (BEAT, -18 if name in ("tension", "night") else -17))
            clip = audio[start:start + duration].copy()
            fade = min(duration // 4, 1_440)
            clip[:96] *= np.linspace(0, 1, 96)[:, None]
            clip[-fade:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, fade)))[:, None]
            peak = render.meter(clip)["truePeakDbtp"]
            clip *= 10 ** ((target - peak) / 20)
            file = f"{group}/{name}.ogg"
            output = encode(render, out / file, clip)
            results[file] = true_peak(render, output)
            assert results[file] <= target + .6, (file, results[file])
            manifest[group][name] = dict(file=file, hitSample=0) if group == "oneshots" else file
    return results


def quantize(sample, step):
    return ((sample + step - 1) // step) * step


def walkthrough_safety(render, mix):
    # Model the calibrated player safety stage's headroom without adding makeup gain or latency.
    filters = ("aresample=192000,alimiter=limit=0.84139514:attack=1:release=80:level=0:latency=1,"
               "aresample=48000")
    pcm = render.ffmpeg(["-v", "error", "-af", filters, "-f", "f32le", "-"], mix).stdout
    out = np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)
    assert out.shape == mix.shape, (out.shape, mix.shape)
    return out


def load_bank(render, out):
    manifest = json.loads((out / "adaptive.json").read_text(encoding="utf-8"))
    sections = {}
    for name, entry in manifest["sections"].items():
        take = slice(entry["loopStartSample"], entry["loopEndSample"])
        sections[name] = {bus: render.decode(out / file)[take].copy() for bus, file in entry["stems"].items()}
    fills = {name: render.decode(out / file) for name, file in manifest["fills"].items()}
    shots = {name: (render.decode(out / shot["file"]), shot["hitSample"])
             for name, shot in manifest["oneshots"].items()}
    return manifest, sections, fills, shots


def simulate(render, out, bank, *, label="night-owl", order=tuple(SLIDES), picture_cues=None):
    manifest, sections, fills, shots = bank
    if picture_cues is None:
        picture_cues = {slide: (cue,) for slide, cue in PICTURE_CUES.items()}

    rng = np.random.default_rng(72619)
    events, cues = [], []
    tap = 0
    previous = None
    for name in order:
        slide = manifest["slides"][name]
        section = slide["section"]
        changed = previous != section
        picture = quantize(tap + LOOKAHEAD, BEAT) if previous else 0
        when = quantize(tap + LOOKAHEAD, BAR) if changed and previous else picture
        if changed and when - tap >= BEAT - RATE // 1_000:
            start_fill = when - len(fills[section])
            cues.append((max(start_fill, tap), fills[section][max(0, tap - start_fill):], f"fill → {section}"))
        accent = slide["accent"]
        if accent:
            clip, hit = shots[accent]
            cues.append((when - hit, clip, accent))
        for cue, beats in picture_cues.get(name, ()):
            clip, hit = shots[cue]
            cues.append((when + round(beats * BEAT) - hit, clip, cue))
        event = dict(slide=name, section=section, tap=tap, picture=picture, apply=when,
                     changed=changed, accent=accent, layers=slide["layers"])
        events.append(event)
        previous = section
        if name == "quiz":
            verdict = when + 6 * RATE
            clip, hit = shots["guess-high"]
            cues.append((verdict - hit, clip, "guess-high"))
            tap = verdict + round(.52 * RATE)
        elif name == "night":
            tap = when + round(6.84 * RATE)
        else:
            tap = when + round(rng.uniform(3.39, 5.43) * RATE)

    total = tap
    dwells = np.diff([event["apply"] for event in events] + [total]) / RATE
    assert np.all((dwells >= 3) & (dwells <= 7)), dwells
    mix = np.zeros((total, 2), dtype=np.float32)
    phase_zero = 0
    current_section = None
    current_layers = None
    for i, event in enumerate(events):
        start = event["apply"]
        end = events[i + 1]["apply"] if i + 1 < len(events) else total
        section = event["section"]
        layers = event["layers"]
        old_phase = phase_zero
        if event["changed"]:
            phase_zero = start if section == "chorus" else 0
        frames = (np.arange(start, end) - phase_zero) % LOOP
        transition = min(BEAT, end - start)
        for bus, gain in layers.items():
            stem = sections[section][bus][frames]
            if not event["changed"]:
                ramp = np.linspace(current_layers[bus], gain, transition, endpoint=False)
                mix[start:start + transition] += stem[:transition] * ramp[:, None]
                mix[start + transition:end] += stem[transition:] * gain
            else:
                mix[start:end] += stem * gain
        if event["changed"] and current_section is not None:
            fade = min(SECTION_TAIL, end - start)
            old_frames = (np.arange(start, start + fade) - old_phase) % LOOP
            old = sum(sections[current_section][bus][old_frames] * gain for bus, gain in current_layers.items())
            mix[start:start + fade] += (1 - np.arange(fade, dtype=np.float32)[:, None] / SECTION_TAIL) * old
        current_section, current_layers = section, layers

    for when, clip, _ in cues:
        mix[when:when + len(clip)] += clip

    raw_peak = render.meter(mix)["truePeakDbtp"]
    if label != "night-owl" and raw_peak > -1.5:
        mix = walkthrough_safety(render, mix)
    curve = loudness_curve(render, mix)
    t, lufs = curve.T
    jumps = []
    for i, event in enumerate(events[1:], 1):
        when = event["apply"] / RATE
        after = min(when + 3.0, events[i + 1]["apply"] / RATE) if i + 1 < len(events) else when + 3
        baseline = lufs[np.searchsorted(t, when, side="left") - 1]
        following = lufs[(t >= when) & (t < after)]
        delta = float(np.max(abs(following - baseline)))
        event_shot = any(event["apply"] <= at < after * RATE and not label.startswith("fill")
                         for at, _, label in cues)
        jumps.append((event["slide"], delta, bool(event["accent"] or event_shot)))
    plain = max((row for row in jumps if not row[2]), key=lambda row: row[1])
    peak = true_peak(render, mix)
    low, high = lufs.min(), lufs.max()
    print(f"{label} simulation {total / RATE:.2f}s, {low:.1f}–{high:.1f} LUFS-S, "
          f"{plain[1]:.1f} LU worst unaccented change ({plain[0]}), {peak:.2f} dBTP "
          f"({raw_peak:.2f} before safety)", flush=True)
    assert plain[1] <= 4 and high - low <= 6 and low >= -18, (jumps, low, high)

    dest = out / "sim"
    dest.mkdir(exist_ok=True)
    render.ffmpeg(["-y", "-v", "error", "-c:a", "pcm_s24le", str(dest / f"{label}.wav")], mix)
    fig, ax = render.plt.subplots(figsize=(max(15, len(events) * .87), 4.2), layout="constrained")
    colors = dict(zip(SECTIONS, ("#e7ebfa", "#daefe8", "#f2e6ed", "#fff1bd", "#dfdcf3")))
    for i, event in enumerate(events):
        start = event["apply"] / RATE
        end = events[i + 1]["apply"] / RATE if i + 1 < len(events) else total / RATE
        ax.axvspan(start, end, color=colors[event["section"]], zorder=0)
        ax.text((start + end) / 2, -10.0, event["slide"], fontsize=8, ha="center")
    for at, _, cue_name in cues:
        if not cue_name.startswith("fill"):
            ax.axvline(at / RATE, lw=.6, color="#866779", alpha=.55)
    ax.axhline(-18, ls="--", color="#8a7591", lw=.8)
    ax.plot(t, lufs, color="#37245a", lw=1.25)
    ax.set(xlim=(0, total / RATE), ylim=(min(-18.7, low - .4), -9.5),
           xlabel="Transport time (s)", ylabel="3 s LUFS", title=f"Shortcut Parade · {label} walkthrough")
    fig.savefig(dest / f"{label}-loudness.png", dpi=150)
    render.plt.close(fig)
    result = {
        "seed": 72619, "sampleRate": RATE, "durationSamples": int(total),
        "transitions": events, "cues": [{"sample": int(at), "name": label} for at, _, label in cues],
        "loudnessLufsShort": [float(low), float(high)], "truePeakDbtp": peak,
        "transitionDeltaLu": [{"slide": name, "maxDeltaLu": delta, "accent": accent} for name, delta, accent in jumps],
    }
    if label != "night-owl":
        result["truePeakBeforeSafetyDbtp"] = raw_peak
    score.write_json(dest / f"{label}-events.json", result)
    return total / RATE, float(low), float(high), peak, plain


def document(out, sections, states, cue_peaks, sim, used):
    length, low, high, peak, plain = sim
    lines = [
        "# Shortcut Parade adaptive score",
        "",
        "One transport at 180 BPM and 48 kHz. Twenty stereo Vorbis stems share five 16-bar loops. "
        "Every loop starts on a downbeat and lasts 1,024,000 frames. The 2,048 frames on either side "
        "give the encoder context. Use the manifest’s loop start as local bar 1.",
        "",
        "Intro grows from FM keys and rim into guitars. Groove moves the hook into syncopated bass and backbeat. "
        "Tension keeps the pulse in a filtered pad and restrained tick. Chorus carries the full A / F♯m / D / Bm hook. "
        "Night keeps the F♯m / D / Bm voicings, low theme and soft clock. All five develop their second eight bars, "
        "with a different turnaround every fourth bar.",
        "",
        "| Section | Median LUFS-S, all stems | 3 s range | Max stem dBTP | Max seam step dBFS | Max added step dBFS | Max seam RMS drift dB |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for name, (loudness, minimum, maximum, peaks, seam) in sections.items():
        lines.append(f"| {name} | {loudness:.1f} | {minimum:.1f} to {maximum:.1f} | {max(peaks):.2f} "
                     f"| {max(item[0] for item in seam):.1f} | {max(item[2] for item in seam):.1f} "
                     f"| {max(item[1] for item in seam):.2f} |")
    lines += [
        "",
        "The short-term windows include the wrap. Each stem is decoded, tiled four times and checked at every join. "
        "Added step and RMS drift compare the join with the uninterrupted render because a musical downbeat can naturally change the signal. "
        "It uses 20 ms windows with a −45 dBFS floor and also checks absolute RMS error. "
        "Room reflections and delay are printed to their source stems with a full pre-roll pass.",
        "",
        "| Slide state | Median LUFS-S | Lowest 3 s window |",
        "| --- | ---: | ---: |",
    ]
    for name in SLIDES:
        median, minimum = states[name]
        lines.append(f"| {name} | {median:.1f} | {minimum:.1f} |")
    lines += [
        "",
        f"The ten accents and five one-beat, target-specific fills peak at or below {max(cue_peaks.values()):.2f} dBTP. "
        "Play the summary stomp at 0 and 1 s. The quiz verdict, “So close”, night shutter, talk stinger, "
        "and identity landing are event cues. "
        "All manifest accents fire once, with the section downbeat taking precedence when the section changes.",
        "",
        f"The seeded night-owl walkthrough runs {length:.2f} s. Its 3 s curve spans {low:.1f} to {high:.1f} LUFS-S "
        f"({high - low:.1f} LU) and peaks at {peak:.2f} dBTP. The largest unaccented slide-change delta is "
        f"{plain[1]:.1f} LU at {plain[0]}. Each delta compares the last pre-change short-term reading with the "
        "largest departure in the next three seconds, stopping at the next slide change.",
        "",
        "The simulator starts the picture on the next beat. In-section changes ramp over one beat. A new section lands "
        "on the next global bar and keeps the global bar index, with chorus entries starting at local bar 1. A fill fits "
        "in the final beat when there is time for it. The previous section fades out for 220 ms over the incoming downbeat. "
        "The simulation uses the player’s 20 ms scheduling lookahead and checks the resulting sum before its safety compressor. "
        "The quiz waits six seconds before its first verdict. The event log records requests, picture beat targets, "
        "audio boundaries, and cue onsets.",
        "",
        "Source samples and the CC0 license are hash-verified against [PROVENANCE.md](../PROVENANCE.md). "
        f"This score uses {', '.join(sorted(used))}.",
        "",
        "```sh",
        "uv run -q --with numpy --with scipy --with matplotlib python -B production/round2/music/shortcut-parade-adaptive.py",
        "```",
        "",
        "Use `--simulate` to rerun just the walkthrough from the delivered files.",
        "",
        "The optional dialogue act shares the groove and tension stems. Its cue timing, state levels, "
        "and two fixture walkthroughs are documented separately. [Dialogue act music](DIALOGUE.md)",
        "",
    ]
    (out / "README.md").write_text("\n".join(lines), encoding="utf-8")


def dialogue_shots(render, s, out):
    rng = np.random.default_rng(608)
    tick_time = s.clock(.055)
    tap = s.band(rng.normal(size=len(tick_time)), (950, 4_200))
    tap = (.25 * tap + np.sin(s.TAU * 880 * tick_time)) * np.exp(-190 * tick_time)
    tap *= s.shape(tick_time, .0007, .026, .28, .012)

    coin_time = s.clock(.13)
    modes = .61 * np.sin(s.TAU * 1_620 * coin_time) + .32 * np.sin(s.TAU * 3_583 * coin_time)
    modes += .16 * np.sin(s.TAU * 5_147 * coin_time) + .21 * s.band(rng.normal(size=len(coin_time)), (900, 7_200))
    strike = modes * np.exp(-62 * coin_time) * s.shape(coin_time, .0008, .020, .50, .016)
    coin = np.zeros((round(.26 * RATE), 2))
    for at, gain, pan in [(0, 1, -.07), (.043, .45, .10), (.091, .21, -.15)]:
        start = round(at * RATE)
        coin[start:start + len(strike)] += s.pan_stereo(strike * gain, pan)

    def chord(notes, patch, duration, pan):
        return sum(s.pan_stereo(s.voice(note, duration, patch, .64), pan + width)
                   for note, width in zip(notes, (-.16, .05, .16)))

    card = chord((57, 64, 71), "key", .34, -.06)
    card[:len(tap)] += .5 * s.pan_stereo(tap, .11)
    split = np.zeros((BEAT + round(.37 * RATE), 2))
    split[:round(.24 * RATE)] = chord((57, 61, 64), "glass", .24, -.21)
    split[BEAT:] = .89 * chord((54, 62, 69), "key", .37, .21)
    clock = score.joke_tick(s)
    clock = np.pad(clock, (0, len(tap) - len(clock))) + .33 * tap
    clips = {
        "dialogue-card": (card, -16.5),
        "ledger-tick": (s.pan_stereo(tap, 0), -22),
        "jar-coin": (coin, -17),
        "review-split": (split, -16.5),
        "why-clock": (s.pan_stereo(clock, -.05), -19),
    }
    peaks = {}
    for name, (clip, target) in clips.items():
        clip = s.band(clip, 70, "highpass")
        clip[-240:] *= np.linspace(1, 0, 240)[:, None]
        clip *= 10 ** ((target - render.meter(clip)["truePeakDbtp"]) / 20)
        wave = encode(render, out / "oneshots" / f"{name}.ogg", clip)
        peaks[name] = true_peak(render, wave)
    return peaks


def dialogue_simulations(render, out, bank):
    cue_times = {slide: (cue,) for slide, cue in PICTURE_CUES.items()}
    index = tuple(SLIDES).index("mainevent")
    full = tuple(SLIDES)[:index] + tuple(DIALOGUE) + tuple(SLIDES)[index:]
    return {
        "night-owl-dialogue": simulate(render, out, bank, label="night-owl-dialogue", order=full,
                                       picture_cues=cue_times | DIALOGUE_CUES),
        "starter": simulate(render, out, bank, label="starter", order=STARTER,
                            picture_cues=cue_times | {"identity": (("identity", 4.5),)}),
    }


def extend_dialogue(render, s, out):
    path = out / "adaptive.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    peaks = dialogue_shots(render, s, out)
    for name in peaks:
        manifest["oneshots"][name] = dict(file=f"oneshots/{name}.ogg", hitSample=0)
    manifest["slides"].update({
        name: dict(section=section, layers=dict(zip(STEMS, layers)), accent=None)
        for name, (section, layers) in DIALOGUE.items()
    })
    score.write_json(path, manifest)

    bank = load_bank(render, out)
    _, sections, _, _ = bank
    states = {}
    for name, (section, layers) in DIALOGUE.items():
        mix = summed(sections[section], dict(zip(STEMS, layers)))
        windows = mix_loudness(render, mix)
        states[name] = np.median(windows), windows.min()
        assert windows.min() >= -18, (name, states[name])
        true_peak(render, mix)

    seams = []
    for section in ("groove", "tension"):
        for file in manifest["sections"][section]["stems"].values():
            seams.append(check_seam(render, file, render.decode(out / file)))
    simulations = dialogue_simulations(render, out, bank)
    lines = [
        "# Dialogue act music",
        "",
        "The drawer and act card stay in groove after bounce. Catchphrase takes the next bar into tension. "
        "The remaining dialogue keeps that section running, with less lead and percussion under the words. "
        "The Why clock hands the same bar clock to mainevent. The drawer and phrase-of-the-year use the same opt-in gates as the picture.",
        "",
        "| State | Section | Median LUFS-S | Lowest 3 s window |",
        "| --- | --- | ---: | ---: |",
    ]
    lines.extend(f"| {name} | {DIALOGUE[name][0]} | {median:.1f} | {low:.1f} |" for name, (median, low) in states.items())
    lines += [
        "",
        "| Picture cue | Slot and timing | Decoded peak dBTP |",
        "| --- | --- | ---: |",
        f"| dialogue-card | C0 at zero | {peaks['dialogue-card']:.2f} |",
        f"| ledger-tick | C2 per visible row, from ⅔ s every eighth note | {peaks['ledger-tick']:.2f} |",
        f"| jar-coin | C4 on the real jar total at 1⅓ s, with a coin to drop | {peaks['jar-coin']:.2f} |",
        f"| review-split | C5 at zero, second chord one beat later | {peaks['review-split']:.2f} |",
        f"| why-clock | C6 at 1⅓ s on the clock landing | {peaks['why-clock']:.2f} |",
        "",
        "All dialogue accents are picture-owned. The instruction and question fallbacks hold their layer states. "
        "The one-word and undo variants leave the jar cue unplayed.",
        "",
        f"All eight reused groove and tension files passed four-copy seam checks. Maximum added step "
        f"{max(row[2] for row in seams):.1f} dBFS and maximum 20 ms RMS drift {max(row[1] for row in seams):.2f} dB.",
        "",
        "| Walkthrough | Time | LUFS-S range | Span (LU) | Worst unaccented move (LU) | Peak dBTP |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for label, (duration, low, high, peak, plain) in simulations.items():
        lines.append(f"| [{label}](sim/{label}.wav) | {duration:.2f} s | {low:.1f} to {high:.1f} | "
                     f"{high-low:.1f} | {plain[1]:.1f} ({plain[0]}) | {peak:.2f} |")
    lines += [
        "",
        "The night-owl pass keeps one phrase at the drawer and plays eleven ledger ticks. "
        "The starter pass follows the 11-slide v2 order, including its shorter identity lead-in. "
        "The reports include the raw sum’s true peak. Walkthroughs over −1.5 dBTP use an offline safety limiter "
        "with the player’s threshold, attack and release settings. The offline limiter keeps the schedule and "
        "models peak protection. The browser uses its own compressor.",
        "",
        "The five cues are synthesized. The renderer checks the inherited CC0 sample and license hashes. "
        "[Provenance](../PROVENANCE.md)",
        "",
        "Run the adaptive renderer with `--dialogue` to extend an existing pack, or `--simulate` to rerun the walkthroughs.",
        "",
    ]
    (out / "DIALOGUE.md").write_text("\n".join(lines), encoding="utf-8")
    return peaks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--simulate", action="store_true", help="rerender the walkthrough from the existing pack")
    parser.add_argument("--dialogue", action="store_true", help="extend the existing pack using its rendered stems")
    args = parser.parse_args()
    assert score.BPM == 180 and BAR == 64_000
    with TemporaryDirectory(prefix="shortcut-parade-adaptive-") as temp:
        render, s, used = score.stage_toolchain(Path(temp))
        assert s.RATE == RATE
        out = render.OUT
        if args.simulate:
            bank = load_bank(render, OUT)
            simulate(render, OUT, bank)
            if all(name in bank[0]["slides"] for name in DIALOGUE):
                dialogue_simulations(render, OUT, bank)
            return
        if args.dialogue:
            shutil.copytree(OUT, out, dirs_exist_ok=True, ignore=shutil.ignore_patterns("sim"))
            peaks = extend_dialogue(render, s, out)
            for name in peaks:
                file = Path("oneshots") / f"{name}.ogg"
                shutil.copyfile(out / file, OUT / file)
            shutil.copytree(out / "sim", OUT / "sim", dirs_exist_ok=True)
            shutil.copyfile(out / "DIALOGUE.md", OUT / "DIALOGUE.md")
            with TemporaryDirectory(prefix="dialogue-manifest-", dir=OUT.parent) as staging:
                pending = Path(staging) / "adaptive.json"
                shutil.copyfile(out / "adaptive.json", pending)
                pending.replace(OUT / "adaptive.json")
            return
        manifest = dict(bpm=180, sampleRate=RATE, barSamples=BAR, sections={},
                        slides={name: dict(section=section, layers=dict(zip(STEMS, layers)), accent=accent)
                                for name, (section, layers, accent) in SLIDES.items()},
                        fills={}, oneshots={})
        sections, states = {}, {}
        for name in SECTIONS:
            print(f"Rendering {name}", flush=True)
            stems = master_stems(render, name, build_stems(s, name))
            peaks, seams, decoded, paths = [], [], {}, {}
            for bus, stem in stems.items():
                file = f"{name}-{bus}.ogg"
                wave = encode(render, out / file, stem)
                peaks.append(true_peak(render, wave))
                seams.append(check_seam(render, file, wave))
                decoded[bus] = wave[GUARD:GUARD + LOOP]
                paths[bus] = file
            full = mix_loudness(render, np.sum(list(decoded.values()), axis=0))
            sections[name] = (np.median(full), full.min(), full.max(), peaks, seams)
            manifest["sections"][name] = dict(bars=16, stems=paths, loopStartSample=GUARD, loopEndSample=GUARD + LOOP)
            for slide, entry in manifest["slides"].items():
                if entry["section"] == name:
                    take = summed(decoded, entry["layers"])
                    curve = mix_loudness(render, take)
                    states[slide] = (np.median(curve), curve.min())
                    true_peak(render, take)
                    assert curve.min() >= -18, (slide, states[slide])
            print(name, sections[name][:3], {slide: state for slide, state in states.items()
                                             if manifest["slides"][slide]["section"] == name}, flush=True)
        assert -12 <= sections["chorus"][0] <= -11
        cue_peaks = write_cues(render, s, out, manifest)
        score.write_json(out / "adaptive.json", manifest)
        result = simulate(render, out, load_bank(render, out))
        document(out, sections, states, cue_peaks, result, used)
        extend_dialogue(render, s, out)
        shutil.copytree(out, OUT, dirs_exist_ok=True)


if __name__ == "__main__":
    main()
