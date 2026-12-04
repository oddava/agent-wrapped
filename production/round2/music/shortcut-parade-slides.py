"""Arrange and verify the 180 BPM slide music from the Shortcut Parade score."""

from functools import partial
from importlib import import_module
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory

import numpy as np
from scipy import ndimage, signal


score = import_module("shortcut-parade")
RATE = 48_000
BEAT = score.BEAT
BAR = round(4 * BEAT * RATE)
GUARD = 2_048

# Bars, approximate seam time, median short-term LUFS, and arrangement notes.
SLIDES = {
    "compact": (4, 2.38, -18, "FM hook at 0, compression taps at ⅔ and 2 s. Restrained A / E/G♯ / F♯m / D opening groove."),
    "ourturn": (4, 1.26, -15.5, "Muted “Our turn” fifth at 0. D / Bm / F♯m / Esus groove opens into guitars and backbeat."),
    "summary": (4, 2.34, -13.5, "820 and 295 stomp at 0 and 1 s. Cube tap at 1⅔ s, then the driving F♯m / D / Bm / E groove."),
    "quiz": (2, 1.26, -25, "D question impact at 0. Sparse C♯m / Bm suspense bed with a soft half-time tick."),
    "reveal": (4, 1.26, -11, "Film’s 12 s impact, crash and ensemble at 0. Full A / F♯m / D / Bm chorus with the wide reed hook."),
    "soclose": (2, 2.38, -25.5, "Dry “Six short” tap at 0 and “So close” stab at 1 s. Dark Dmaj9 pad with a quiet tick on every beat."),
    "night": (4, 1.28, -21, "Cord click at 0, turn at ⅓ s. Low hook and quiet ticks across F♯m / F♯m / D / Bm."),
    "talk": (2, 2.38, -24, "Shutter at 0 and hanko stinger at 1 s. The double-time hook resolves to a quiet A6/9 bed."),
}

# File duration in seconds and nominal peak in dBTP.
SHOTS = {
    "guess-low": (.33, -13),
    "guess-high": (.38, -14),
    "higher": (.44, -10),
    "shutter": (.24, -12),
    "stinger": (1.37, -9),
    "skip": (.24, -19),
}


def loop_score(s, name, cue, *, chords, phrases, keys, pad, bass, guitars, drums_at,
               theme, character, chorus_bar, stinger):
    progressions = {
        "compact": ("a", "eg", "fs", "d"),
        "ourturn": ("d", "bm", "fs", "es"),
        "summary": ("fs", "d", "bm", "e"),
        "quiz": ("cs", "bm"),
        "reveal": ("a", "fs", "d", "bm"),
        "soclose": ("d", "d"),
        "night": ("fs", "fs", "d", "bm"),
        "talk": ("a69", "a69"),
    }
    tick = score.joke_tick(s)

    def pulse(at, level, pan=-.06):
        cue.put("drums", at, tick, level, pan)

    def hit(at, voice, note, level, pan, chibi=False):
        character(at, "A", voice, note, level, pan, name, chibi)

    for cycle in range(4):
        for i, chord_name in enumerate(progressions[name]):
            at = (cycle * len(progressions[name]) + i) * 4 * BEAT
            chord = chords[chord_name]
            root, notes = chord

            if name == "compact":
                keys(at, chord, 1.20, .087, .56)
                phrase = ("hook", "answer", "hook", "landing")[i]
                theme(at, phrases[phrase][:4] if i == 2 else phrases[phrase],
                      "reed" if i == 2 else "key", (.33, .25, .19, .26)[i], -12 if i == 2 else 0)
                bass(at, root, 2.75, .142, "pulse")
                bass(at + 3 * BEAT, root + 12, .60, .076, "pulse")
                drums_at(at, (2,) if i < 2 else (0, 2.5), (), (.5, 1.5, 2.5, 3.5), .30)
                cue.drum("rim", at + 3 * BEAT, .33)
            elif name in ("ourturn", "summary"):
                open_up = name == "ourturn"
                first_bar = open_up and cycle == i == 0
                power = .56 if open_up else .75
                keys(at, chord, 1.23, .090, .81)
                phrase = ("landing", "climb", "answer", "hook")[i]
                theme(at, phrases[phrase], "key" if i % 2 == 0 else "reed",
                      .235 if open_up else .255, -12 if i % 2 else 0)
                bass(at, root, 1.36, .233)
                bass(at + 1.5 * BEAT, root + 12, .40, .135)
                bass(at + 2 * BEAT, root, 1.49, .22)
                guitars(at + .5 * BEAT, chord, .23, .060, True)
                guitars(at + 2.5 * BEAT, chord, .26, .069)
                kicks = (0, 2.75) if i == 1 else (0, 1.5, 2.5)
                drums_at(at, kicks[1:] if first_bar else kicks, (3,) if first_bar else (1, 3),
                         (0, .5, 1.5, 2, 2.5, 3.5), power, not open_up and i == 3)
            elif name == "quiz":
                cue.chord(at, notes, 1.46, .036, "pad", .43, .54)
                bass(at, root, 2.8, .078, "pulse")
                for beat in (0, 2):
                    pulse(at + beat * BEAT, .021 if beat == 0 else .013)
                if i == 1:
                    cue.note("harmony", at + 1.5 * BEAT, 66, .22, .019, "key", pan=-.18)
            elif name == "reveal":
                phrase = ("hook", "answer", "climb", "landing")[i]
                chorus_bar(at, 10 + i, chord, phrases[phrase], full=True)
            elif name == "soclose":
                cue.chord(at, notes, 1.52, .027, "pad", .42, .70)
                bass(at, root, 4.28, .036, "pulse")
                for beat in range(4):
                    pulse(at + beat * BEAT, .024 if beat % 2 == 0 else .018)
            elif name == "night":
                at += BEAT
                if i != 1:
                    length = (8 if i == 0 else 4) * BEAT + .08
                    cue.chord(at, notes, length, .044, "pad", .63, .61)
                    keys(at, chord, 1.22, .044, .53)
                    bass(at, root, length / BEAT, .157, "pulse")
                    cue.drum("kick", at, .27)
                bass(at + 3 * BEAT, root + 12, .68, .074, "pulse")
                phrase = ("hook", "answer", "answer", "landing")[i]
                theme(at, phrases[phrase][:3], "key", .17 if i == 0 else .104, -12)
                for beat in (0, 2):
                    pulse(at + beat * BEAT, .026)
            elif cycle > 0:
                if i == 0:
                    cue.chord(at, notes, 2.80, .041, "pad", .48, .74)
                    bass(at, root, 8.24, .049, "pulse")
                cue.note("lead", at + 2 * BEAT, 88 if i == 0 else 85, .15, .022, "glass", .70, pan=.18)

    if name == "compact":
        hit(2 * BEAT, "rim", 78, .112, .33, True)
        hit(6 * BEAT, "stab", 68, .18, -.23, True)
    elif name == "ourturn":
        hit(0, "stab", 66, .237, -.21)
        cue.drum("kick", 0, .28)
    elif name == "summary":
        for at, voice, side in [(0, "rim", .32), (3 * BEAT, "vowel", -.32)]:
            cue.impact(at, 38, .46, False)
            cue.drum("tom_low", at, .64)
            hit(at, voice, 69, .16, side, True)
        hit(5 * BEAT, "stab", 73, .16, -.21, True)
    elif name == "quiz":
        cue.drum("kick", 0, .37)
        cue.impact(0, 38, .33, False)
        pad(0, chords["d"], .41, .063, .80)
        guitars(0, chords["d"], .25, .030)
        theme(0, phrases["hook"][:3], "key", .094)
        hit(0, "ensemble", 69, .106, 0)
    elif name == "reveal":
        cue.impact(0, 33, 1.02)
        cue.drum("crash", 0, 1.09)
        hit(0, "ensemble", 76, .285, 0)
    elif name == "soclose":
        hit(0, "rim", 73, .140, .26, True)
        hit(3 * BEAT, "stab", 68, .200, -.16)
    elif name == "night":
        cue.drum("rim", 0, .62)
        cue.rise("night pickup", .012, BEAT, 54, .062)
        hit(BEAT, "vowel", 66, .142, -.24)
    else:
        hit(0, "shutter", 61, .285, 0)
        cue.chord(.12, (42, 49, 57, 61), .91, .030, "pad", .40, .55)
        cue.rise("stinger swell", 2 * BEAT, 3 * BEAT - .01, 57, .05)
        tonic = stinger(3 * BEAT, .55)
        cue.chord(tonic, chords["a69"][1], 1.32, .046, "pad", .48, .74)
        bass(tonic, chords["a69"][0], 3.6, .049, "pulse")


def shot_score(cue, *, character, stinger, **_):
    # The one-shots are far enough apart for the score's room and delay to decay.
    for i, name in enumerate(SHOTS):
        at = 3 * i
        if name == "stinger":
            stinger(at)
            continue
        voice, note, level, pan, chibi = {
            "guess-low": ("vowel", 71, .178, -.28, True),
            "guess-high": ("stab", 68, .177, .22, True),
            "higher": ("vowel", 76, .218, .25, True),
            "shutter": ("shutter", 61, .285, 0, False),
            "skip": ("rim", 78, .112, .05, True),
        }[name]
        character(at, "C", voice, note, level, pan, name, chibi)


def mix(s, cue):
    tracks = cue.finish()
    tracks["characters"] = np.tanh(1.20 * tracks["characters"]) / 1.20
    return s.band(np.sum(list(tracks.values()), axis=0), 26, "highpass").astype(np.float32)


def levels(render, audio, section):
    samples = np.tile(audio[section], (4, 1)) if section else audio
    if section is None:
        samples = np.pad(samples, ((0, max(0, RATE // 2 - len(samples))), (0, 0)))
    output = render.ffmpeg(["-loglevel", "verbose", "-af", "ebur128=framelog=verbose",
                            "-f", "null", "-"], samples).stderr.decode(errors="replace")
    rows = re.findall(r"t:\s*([\d.]+).*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)", output)
    if section:
        short = [float(value) for time, _, value in rows if float(time) >= 3.0]
        return float(np.median(short))
    return max(float(value) for _, value, _ in rows)


def limit(audio, drive):
    # Linked lookahead from the offline mixer, with extra room for Vorbis reconstruction.
    up = signal.resample_poly(audio, 4, 1, axis=0)
    peak = np.max(np.abs(up).reshape(-1, 4, 2), axis=(1, 2))
    ceiling = 10 ** (-2.1 / 20)
    env = ndimage.maximum_filter1d(peak, size=481) * drive
    gain = np.minimum(1, ceiling / np.maximum(env, 1e-9))
    smooth = ndimage.gaussian_filter1d(ndimage.minimum_filter1d(gain, size=241), 90)
    return audio * (drive * np.minimum(smooth, gain))[:, None]


def seam_position(audio, nominal):
    # Prefer a low-slope frame with similar local energy on both sides.
    width = RATE // 50
    candidates = np.arange(nominal - width, nominal + width, 24)
    energy = np.r_[0, np.cumsum(np.mean(audio ** 2, axis=1), dtype=np.float64)]
    before = energy[candidates] - energy[candidates - width]
    after = energy[candidates + width] - energy[candidates]
    drift = abs(10 * np.log10(np.maximum(after, 1e-12) / np.maximum(before, 1e-12)))
    jump = np.max(abs(audio[candidates] - audio[candidates - 1]), axis=1)
    return int(candidates[np.argmin(drift + 300 * jump)])


def seam_check(render, decoded, section):
    cycle = decoded[section]
    repeated = np.tile(cycle, (4, 1))
    seams = np.arange(1, 4) * len(cycle)
    jump = max(np.max(abs(repeated[i] - repeated[i - 1])) for i in seams)
    width = RATE // 50
    drift = max(abs(render.rms(repeated[i:i + width]) - render.rms(repeated[i - width:i])) for i in seams)
    assert render.db(jump) <= -44 and drift <= 2.5, (render.db(jump), drift)
    # Compare the repeat join with the real continuation encoded after loopEnd.
    guard = decoded[section.stop:section.stop + width]
    error = render.rms(guard - cycle[:width])
    assert error <= -37, error
    return render.db(jump), drift


def export(render, path, audio, section=None):
    tags = ["-metadata", "artist=Coauthored 2026", "-metadata", f"title=Shortcut Parade · {path.stem}"]
    vorbis = ["-c:a", "libvorbis", "-q:a", "8"]
    # Short clips need an intermediate granule position for exact decoded length.
    variants = [("wav", ["-c:a", "pcm_s24le"]), ("ogg", vorbis if section else vorbis + ["-page_duration", "100000"])]
    readings = {}
    for ext, codec in variants if section else variants[1:]:
        file = path.with_suffix("." + ext)
        render.ffmpeg(["-y", "-v", "error", *codec, *tags, str(file)], audio)
        decoded = render.decode(file)
        assert len(decoded) == len(audio) and np.isfinite(decoded).all(), (file, len(decoded), len(audio))
        peak = render.meter(decoded)["truePeakDbtp"]
        assert peak <= -1, (file, peak)
        readings[ext] = (levels(render, decoded, section), peak, seam_check(render, decoded, section) if section else None)
    return readings


def write_readme(path, manifest, readings, used):
    lines = [
        "# Shortcut Parade for slides",
        "",
        "Stereo at 48 kHz and 180 BPM. One bar is 64,000 decoded frames. The ranges in the manifest are zero-based and exclude the end frame. Every entrance and one-shot starts at frame 0. Each slide file carries 2,048 frames of natural continuation after its loop end for the Vorbis encoder. The player loops only the marked range.",
        "",
        "The renderer uses the instruments, chord voicings and theme from the v4.1 score. The held bars run four times through the mix. The third pass supplies the loop with the previous pass’s room and delay already present. The entrance blends into that same phase before the loop starts.",
        "",
        "| Slide | Entrance and hold | Bars | Loop frames | LUFS-S WAV / OGG | True peak dBTP WAV / OGG | Seam jump dBFS WAV / OGG | 20 ms seam RMS Δ dB WAV / OGG |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for name, (bars, _, _, description) in SLIDES.items():
        item = manifest["slides"][name]
        wav, ogg = (readings[name][ext] for ext in ("wav", "ogg"))
        lines.append(f"| {name} | {description} | {bars} | {item['loopStartSample']:,}–{item['loopEndSample']:,} "
                     f"| {wav[0]:.1f} / {ogg[0]:.1f} | {wav[1]:.2f} / {ogg[1]:.2f} "
                     f"| {wav[2][0]:.1f} / {ogg[2][0]:.1f} | {wav[2][1]:.2f} / {ogg[2][1]:.2f} |")
    lines += [
        "",
        "LUFS-S is the median of the 3-second BS.1770 windows over four concatenated copies of each decoded loop. The seam check measures the largest adjacent sample jump and the RMS difference between the 20 ms windows immediately before and after all three joins. It also checks the repeating head against the decoded continuation after the loop end.",
        "",
        "| One-shot (OGG) | Duration (s) | Max LUFS-M | True peak dBTP |",
        "| --- | ---: | ---: | ---: |",
    ]
    for name, (duration, _) in SHOTS.items():
        loudness, peak, _ = readings[name]["ogg"]
        lines.append(f"| {name} | {duration:.2f} | {loudness:.1f} | {peak:.2f} |")
    lines += [
        "",
        "LUFS-M uses 400 ms windows, with silence appended for clips shorter than the measurement window. True peaks are measured over each entire decoded file.",
        "",
        "Source sample and CC0 license hashes are verified against [PROVENANCE.md](../PROVENANCE.md) before rendering. "
        f"This pack uses {', '.join(sorted(used))}. FFmpeg with libvorbis must be on PATH.",
        "",
        "```sh",
        "uv run -q --with numpy --with scipy --with matplotlib python production/round2/music/shortcut-parade-slides.py",
        "```",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")


def main():
    assert (score.BPM, BAR) == (180, 64_000)
    manifest = {"bpm": score.BPM, "sampleRate": RATE, "slides": {}, "oneshots": {}}
    readings = {}
    with TemporaryDirectory(prefix="shortcut-parade-slides-") as temp:
        render, s, used = score.stage_toolchain(Path(temp))
        assert s.RATE == RATE
        out = render.OUT
        (out / "oneshots").mkdir()
        for name, (bars, nominal, target, _) in SLIDES.items():
            arrangement = partial(loop_score, s, name)
            audio = mix(s, score.compose(s, arrange=arrangement))
            size = bars * BAR
            # The third cycle is clear of both the artificial session start and entrance effects.
            steady = audio[2 * size:4 * size]
            start = seam_position(steady, round(nominal * RATE))
            end = start + size
            section = slice(start, end)
            drive = 10 ** ((target - levels(render, steady, section)) / 20)
            for _ in range(4):
                mastered = limit(audio[:4 * size + GUARD], drive)
                steady = mastered[2 * size:2 * size + end + GUARD].copy()
                loudness = levels(render, steady, section)
                if abs(loudness - target) <= .2:
                    break
                drive *= 10 ** ((target - loudness) / 20)
            assert abs(loudness - target) <= .25, (name, loudness, target)
            fade_end = start - RATE // 50
            fade_start = fade_end - RATE // 5
            blend = (.5 - .5 * np.cos(np.linspace(0, np.pi, fade_end - fade_start)))[:, None]
            steady[:fade_start] = mastered[:fade_start]
            steady[fade_start:fade_end] = ((1 - blend) * mastered[fade_start:fade_end]
                                           + blend * steady[fade_start:fade_end])
            assert np.max(abs(steady[:RATE // 50])) > .005, name
            readings[name] = export(render, out / name, steady, section)
            assert all(abs(lufs - target) <= .4 for lufs, _, _ in readings[name].values()), (name, readings[name])
            manifest["slides"][name] = dict(file=f"{name}.ogg", entryHitSample=0,
                                             loopStartSample=start, loopEndSample=end)
            print(name, start, end, readings[name], flush=True)

        shots = mix(s, score.compose(s, arrange=shot_score))
        for i, (name, (duration, target_peak)) in enumerate(SHOTS.items()):
            start = 3 * i * RATE
            clip = shots[start:start + round(duration * RATE)].copy()
            clip[:96] *= np.linspace(0, 1, 96)[:, None]
            clip[-960:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, 960)))[:, None]
            peak = render.meter(clip)["truePeakDbtp"]
            clip *= 10 ** ((target_peak - peak) / 20)
            readings[name] = export(render, out / "oneshots" / name, clip)
            manifest["oneshots"][name] = dict(file=f"oneshots/{name}.ogg", hitSample=0)
            print(name, readings[name], flush=True)

        assert used
        score.write_json(out / "slides.json", manifest)
        write_readme(out / "README.md", manifest, readings, used)
        shutil.copytree(out, score.MUSIC / "slides", dirs_exist_ok=True)


if __name__ == "__main__":
    main()
