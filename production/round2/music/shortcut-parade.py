"""Render the 180 BPM character cue using the existing Round 2 offline mixer."""

import hashlib
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np
from scipy import signal


NAME = "shortcut-parade"
TITLE = "Shortcut Parade"
MUSIC = Path(__file__).resolve().parent
TOOLCHAIN = MUSIC.parents[2] / "prototypes" / "round2-music"
BPM = 180
BEAT = 60 / BPM
V4_SILENCE = (15.3, 17.9)
V4_CLOCK_BEATS = (60, 62, 64, 66, 67, 68)


def beat(bar, offset=0):
    return (4 * (bar - 1) + offset) * BEAT


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def stage_toolchain(scratch):
    # The original tools put their plotting cache and temporary stems beside themselves.
    for file in ("render.py", "session.py", "score.py"):
        shutil.copyfile(TOOLCHAIN / file, scratch / file)
    samples = TOOLCHAIN / "samples"
    shutil.copytree(samples, scratch / "samples")
    manifest = json.loads((samples / "manifest.json").read_text(encoding="utf-8"))
    license_data = (scratch / "samples" / "LICENSE-CC0.txt").read_bytes()
    assert b"CC0 1.0 Universal" in license_data
    provenance = (MUSIC / "PROVENANCE.md").read_text(encoding="utf-8")
    assert hashlib.sha256(license_data).hexdigest() in provenance
    for alias, url, expected in manifest:
        assert url in provenance and expected in provenance, alias
        assert hashlib.sha256((scratch / "samples" / f"{alias}.flac").read_bytes()).hexdigest() == expected

    sys.path.insert(0, str(scratch))
    import render
    import session

    sample = session.sample
    used = set()

    def tracked_sample(alias):
        used.add(alias)
        return sample(alias)

    session.sample = tracked_sample
    render.BUSES = (*session.BUSES, "characters")
    render.OUT = scratch / "output"
    render.OUT.mkdir()
    return render, session, used


def joke_tick(s):
    t = s.clock(.045)
    tock = np.exp(-t * 150) * (.55 * np.sin(s.TAU * 1_180 * t) + .25 * np.sin(s.TAU * 2_010 * t))
    return tock * s.shape(t, .0009, .020, .30, .008)


def compose(s, *, v4=False, arrange=None):
    cue = s.Session("indie", 72619)
    cue.tracks["characters"] = np.zeros_like(cue.tracks["lead"])

    # Upper structures leave the bass part free to move through inversions.
    a = (33, (57, 59, 61, 64, 68))               # Amaj9
    eg = (32, (56, 59, 64, 66, 71))              # Eadd9/G-sharp
    fs = (30, (57, 61, 64, 68, 71))              # F-sharp minor 9/11
    d = (38, (54, 57, 61, 64, 69))               # Dmaj9
    bm = (35, (54, 57, 61, 62, 69))              # Bm9
    e = (40, (56, 59, 62, 66, 73))               # E13
    es = (40, (57, 59, 62, 66, 73))              # E13sus
    cs = (37, (56, 59, 64, 68, 71))              # C-sharp minor 7
    cdom = (37, (53, 56, 59, 62, 68))            # C-sharp 7 flat 9
    a69 = (33, (54, 57, 59, 61, 64))             # A6/9

    def string(note, length, drive):
        t = s.clock(length)
        phase = s.TAU * s.hz(note) * (t + .00016 * np.exp(-34 * t))
        body = np.sin(phase) + .62 * np.sin(2 * phase) + .29 * np.sin(3 * phase + .32)
        body += .20 * np.sin(5 * phase) * np.exp(-t * 9)
        pick = .12 * np.exp(-t * 55) * np.sin(7.19 * phase)
        return (s.band(np.tanh(drive * (body + pick)), (180, 4_900))
                * s.shape(t, .005, .17, .33, .034))

    def guitars(at, chord, length, level, muted=False):
        for side, shift in [(-.76, -.046), (.76, .057)]:
            for i, note in enumerate(chord[1][1:4]):
                at_note = at + i * .003 + (.009 if side > 0 else 0)
                cue.put("harmony", at_note, string(note + shift, length, 1.4 if muted else 1.9),
                        level * (1 - .16 * i), side)

    def keys(at, chord, length, level, wide=1):
        cue.chord(at, chord[1], length, level, "key", width=wide)

    def pad(at, chord, length, level, color=1):
        cue.chord(at, chord[1], length, level, "saw", color)
        cue.note("harmony", at, chord[1][-1] + 12, length, .25 * level, "pad", .68, .38)

    def bass(at, note, beats, level, patch="rubber"):
        cue.note("bass", at, note, beats * BEAT, level, patch)
        if patch == "rubber":
            cue.put("bass", at + .004, string(note + 24, beats * BEAT, .76), .105 * level)

    def drums_at(at, kicks, snares, hats, power, fill=False):
        for i, offset in enumerate(kicks):
            cue.drum("kick", at + offset * BEAT, power * (1 if i == 0 else .81), i % 2)
        for i, offset in enumerate(snares):
            cue.drum("snare", at + offset * BEAT + .004, power * (.9 if i == 0 else 1), i % 2)
        for i, offset in enumerate(hats):
            articulation = "open" if offset == 3.5 and power > .62 else "hat"
            cue.drum(articulation, at + offset * BEAT + (0 if i % 2 == 0 else .007),
                     power * (.79 if i % 2 == 0 else .48), i % 2)
        if fill:
            cue.drum("ghost", at + 2.72 * BEAT, power * .68)

    # Six-note theme and three answers. Onsets and lengths are quarter-note units.
    hook = [(0, 76, .46), (.5, 78, .46), (1, 85, .87), (2.25, 83, .48),
            (2.75, 80, .46), (3.25, 81, .65)]
    answer = [(0, 80, .70), (1, 76, .45), (1.5, 78, 1.16), (3, 73, .45), (3.5, 76, .40)]
    climb = [(0, 78, .46), (.5, 81, .46), (1, 88, .84), (2.25, 85, .48),
             (2.75, 83, .46), (3.25, 81, .67)]
    landing = [(0, 78, 1.20), (1.5, 76, .42), (2, 73, .46), (2.5, 71, .45), (3, 73, .87)]

    def theme(at, phrase, voice, level, shift=0, width=0):
        for i, (offset, note, length) in enumerate(phrase):
            time = at + offset * BEAT
            velocity = level * (1 if i in (0, 2) else .84)
            cue.note("lead", time, note + shift, length * BEAT, velocity, voice, .86, double=width)
            if width:
                cue.note("lead", time + .002, note + shift - 12, length * BEAT, .36 * velocity, "key", pan=.10)

    def character(at, slot, voice, note, level, pan, action, chibi=False, name=None):
        duration = {"vowel": .23, "rim": .13, "stab": .20, "ensemble": .25, "shutter": .14}[voice]
        duration *= .68 if chibi else 1
        t = s.clock(duration)
        f = s.hz(note + (5 if chibi else 0))
        settle = .00025 * (1 - np.exp(-t * 39))
        p = s.TAU * f * (t - settle)
        formant = 1_330 - 450 * np.exp(-t * 19)
        vowel = np.zeros_like(t)
        if voice in ("vowel", "ensemble"):
            for harmonic in range(1, 15):
                frequency = harmonic * f
                weight = .48 * np.exp(-.5 * ((frequency - 695) / 170) ** 2)
                weight += .76 * np.exp(-.5 * ((frequency - formant) / 240) ** 2)
                weight += .28 * np.exp(-.5 * ((frequency - 2_620) / 470) ** 2)
                vowel += weight * np.sin(harmonic * p + .16 * harmonic ** 1.43) / harmonic ** .44
        grit = s.band(cue.rng.normal(size=len(t)), (1_350, 5_800)) * np.exp(-t * 88)
        tuned = .65 * np.sin(p) + .26 * np.sin(2.76 * p) * np.exp(-t * 45)
        chord = .49 * np.sin(p) + .27 * np.sin(1.4983 * p + .1) + .20 * np.sin(2 * p) * np.exp(-t * 18)
        sound = {"vowel": vowel + .13 * grit, "rim": .53 * tuned + .36 * grit,
                 "stab": chord + .15 * grit, "ensemble": vowel + .52 * chord + .21 * grit,
                 "shutter": .37 * tuned + .58 * grit * (1 + .34 * np.sin(s.TAU * 93 * t))}[voice]
        envelope = s.shape(t, .006 if voice in ("vowel", "ensemble") else .002, .055, .09, .035)
        cue.put("characters", at, np.tanh(1.15 * sound) * envelope, level, pan)
        cue.marker(name or f"{slot} character hit", at, action)
        cue.markers[-1].update(kind="character-hit", character=slot, voice=voice,
                               scale="chibi" if chibi else "full", stem="characters")

    def chorus_bar(at, bar, chord, phrase, *, full=False):
        power = {10: 1.06, 11: .89, 12: .93, 13: .71}[bar]
        sustained = full or bar < 13
        pad(at, chord, 1.28 if sustained else .84, .198 * power, 1.05)
        keys(at, chord, 1.26 if sustained else .81, .080 * power)
        theme(at, phrase if sustained else phrase[:3], "reed", .405 * power, width=.40)
        kicks = {10: (0, 1.5, 2, 2.75), 11: (.75, 2.5), 12: (0, 1.5, 2, 2.75), 13: (0, .75, 2.5)}[bar]
        drums_at(at, kicks,
                 (1, 3) if sustained else (1,), (0, .5, 1, 1.5, 2, 2.5, 3, 3.5) if sustained else (0, .5, 1, 1.5, 2),
                 power, bar < 13)
        for offset, length, interval, force in [(0, 1.22, 0, 1), (1.5, .42, 12, .63),
                                                 (2, .75, 0, .90), (2.75, .49, 7, .70), (3.33, .48, 12, .62)]:
            if sustained or offset < 2.5:
                bass(at + offset * BEAT, chord[0] + interval, length, power * .335 * force)
        for offset, length, accent in [(0, .28, 1), (1.5, .11, .67), (2.5, .25, .89), (3.5, .13, .78)]:
            if sustained or offset < 2.5:
                guitars(at + offset * BEAT, chord, length, .095 * power * accent, length < .18)

    def stinger(button, level=1):
        cue.note("harmony", button, 52, .15, .146 * level, "key")
        for i, (offset, note, length) in enumerate(hook):
            at = button + offset * BEAT / 2
            duration = length * BEAT * .55 if i < 5 else .47
            cue.note("lead", at, note - 12, duration, (.288 if i in (0, 2, 5) else .239) * level, "key")
            cue.note("lead", at, note, duration, .092 * level, "glass", .73, double=.24)
            cue.marker("stinger note", at, f"Theme note {i + 1} of 6.")
            cue.markers[-1].update(kind="stinger-note", midi=note - 12, stem="lead")
        tonic = button + hook[-1][0] * BEAT / 2
        keys(tonic, a69, .38, .096 * level, .68)
        bass(tonic, a69[0], .78, .151 * level, "pulse")
        return tonic

    if arrange is not None:
        arrange(cue, chords=dict(a=a, eg=eg, fs=fs, d=d, bm=bm, e=e, es=es, cs=cs, a69=a69),
                phrases=dict(hook=hook, answer=answer, climb=climb, landing=landing),
                keys=keys, pad=pad, bass=bass, guitars=guitars, drums_at=drums_at, theme=theme,
                character=character, chorus_bar=chorus_bar, stinger=stinger)
        return cue

    # Close, precise first phrase. Start the band in steps behind the script cards.
    for bar, chord in enumerate((a, eg, fs, d, bm, es), 1):
        at = beat(bar)
        keys(at, chord, 1.20 if bar != 6 else .96, .087 if bar < 4 else .095, .56 if bar < 3 else .88)
        if bar == 1:
            continue
        if bar < 4:
            bass(at, chord[0], 2.75, .16, "pulse")
            bass(at + 2.92 * BEAT, chord[0] + 12, .58, .105, "pulse")
            drums_at(at, (0, 2.5) if bar == 3 else (2,), (), (.5, 1.5, 2.5, 3.5), .32)
            cue.drum("rim", at + 3 * BEAT, .47)
        else:
            bass(at, chord[0], 1.38, .225)
            bass(at + 1.5 * BEAT, chord[0] + 12, .43, .15)
            bass(at + 2 * BEAT, chord[0], 1.50, .207)
            guitars(at + .5 * BEAT, chord, .23, .052, True)
            guitars(at + 2.5 * BEAT, chord, .27, .057)
            drums_at(at, (0, 1.5, 2.5), (1, 3) if bar != 6 else (1,),
                     (0, .5, 1, 1.5, 2, 2.5, 3, 3.5) if bar != 6 else (0, .5, 1, 1.5, 2), .62, bar == 5)
    theme(0, hook, "key", .37)
    theme(beat(2), answer, "key", .28)
    theme(beat(3), hook[:4], "reed", .27, -12)
    theme(beat(4), landing, "key", .30)
    theme(beat(5), climb[:4], "reed", .29, -12)
    theme(beat(6), [(0, 73, .82), (1, 74, .43), (1.5, 76, .44), (2, 80, .44)], "key", .246)
    cue.rise("pre-impact rise", 7.24, 7.79, 54, .18)
    cue.drum("tom_hi", 7.417, .61)
    cue.drum("ghost", 7.583, .72)
    cue.stop("pre-impact stop", 7.79, 8.0)

    # A short, clean impact, then space for the question and two guesses.
    at = 8.0
    cue.marker("bar-5 hit", at, "Dmaj9 chord, tight kick and ensemble accent for the hours question.")
    cue.drum("kick", at, .85)
    cue.impact(at, 38, .68, False)
    pad(at, d, .41, .14, .80)
    guitars(at, d, .25, .072)
    theme(at, hook[:3], "key", .272)
    bass(at, 38, 1.60, .248)
    keys(beat(8), cs, .73, .066, .49)
    keys(beat(9), bm, .42, .054, .44)
    keys(11.32, es, .61, .063, .63)
    bass(11.50, 40, 1.1, .138, "pulse")
    cue.rise("higher-card rise", 10.87, 11.90, 58, .20)
    for at in (10.665, 11.17, 11.39, 11.58, 11.67, 11.75):
        cue.drum("ghost", at, .29 + .27 * (at - 10.665), int(at > 11.55))
    cue.drum("tom_hi", 11.667, .49)
    cue.stop("pre-reveal stop", 11.92, 12)

    # The sole full-band release. Bass anticipations and eighth-note hats keep the pace at 180.
    cue.marker("number reveal accent", 12, "Full hook on Amaj9 with wide synth, strings, kick and crash for ≈ 994 hours.")
    cue.impact(12, 33, 1.02)
    cue.drum("crash", 12, 1.09)
    chorus = [(10, a, hook), (11, fs, answer), (12, d, climb)]
    if not v4:
        chorus.append((13, bm, landing))
    for bar, chord, phrase in chorus:
        at = beat(bar)
        if v4 and bar == 12:
            # Two beats on D, with a full-band punctuation on the second.
            pad(at, chord, .64, .203, 1.05)
            keys(at, chord, .64, .079)
            theme(at, [(0, 78, .46), (.5, 81, .46), (1, 88, .91)], "reed", .400, width=.40)
            drums_at(at, (0, 1), (1,), (0, .5, 1), .93)
            bass(at, chord[0], .93, .31)
            bass(at + BEAT, chord[0] + 12, .90, .23)
            guitars(at + BEAT, chord, .24, .084)
            cue.marker("chorus stop accent", at + BEAT, "Full-band Dmaj9 punctuation on the final day cells.")
            continue
        chorus_bar(at, bar, chord, phrase)
    if v4:
        # V4.1: the band stops on the 15.0 punctuation and its tails ring out naturally. Under the joke,
        # a dark Dmaj9 bed and an "awkward silence" clock tick on every beat keep the pulse (the tick
        # foreshadows the night's clock). Dry accents on Six short (15.667) and So close (16.333).
        cue.marker("joke bed", V4_SILENCE[0], "Band out. Dark pad and a quiet beat tick hold the pulse for Six short / So close.", V4_SILENCE[1])
        cue.chord(15.0, d[1], 2.36, .016, "pad", .42, .70)
        cue.chord(beat(13, 4), e[1], 2 * BEAT - .02, .016, "pad", .45, .70)   # 17.333: E lifts into F-sharp minor
        bass(15.0, 38, 7.0, .024, "pulse")
        bass(beat(13, 4), 40, 1.94, .024, "pulse")
        tock = joke_tick(s)
        for count in range(47, 53):                # 15.667 … 17.333, one per beat
            cue.put("drums", count * BEAT, tock, .040 if count % 2 else .030, -.06)
        cue.drum("rim", 53 * BEAT, .62)            # 17.667: FORK pulls the cord
        cue.marker("cord pull", 53 * BEAT, "Dry click as FORK pulls the cord.")
        cue.rise("night pickup", beat(13, 4), 17.99, 54, .060)
    else:
        cue.stop("punchline breath", 16.965, 17)
        keys(17.33, e, .61, .066)
        cue.rise("night pickup", 17.61, 17.98, 55, .10)
        cue.stop("switch breath", 17.975, 18)

    # Beat three is the edit point. Flip to F-sharp minor and play the theme an octave down.
    cue.marker("transition switch-up", 18, "Mid-bar turn into F-sharp minor. Wide kit falls away to tight low bass and rim.")
    theme(18, hook, "key", .29, -12)
    theme(beat(16), answer, "key", .204, -12)
    theme(beat(17), [(0, 73, .93), (1.5, 76, .71), (2.5, 78, .63), (3.5, 68, .46)], "glass", .18, -12)
    night = [(18, fs, 1.91), (20, d, 1.26), (beat(17), bm, 1.21)]
    if v4:
        # V4.1: each chord sustains into the next (no holes at 19.9 / 21.3 / 22.6) and the bass bounce sits on the grid.
        night = [(18, fs, 2.03), (20, d, 1.36), (beat(17), bm, 1.61)]
    for at, chord, length in night:
        keys(at, chord, length, .054, .45)
        cue.chord(at, chord[1], length, .051, "pad", .68, .65)
        bass(at, chord[0], length / BEAT if v4 else 2.54, .198, "pulse")
        bass(at + (3 * BEAT if v4 else .97), chord[0] + 12, .76, .098, "pulse")
        cue.drum("kick", at, .40)
        cue.drum("rim", at + 2 * BEAT + .005, .54)
        cue.drum("hat", at + 2.5 * BEAT + .012, .37)
    if not v4:
        bass(19.66, 42, .77, .13, "pulse")
    if v4:
        t = s.clock(.056)
        # A short band-limited contact and a resonant spring distinguish the clock from the kit.
        strike = np.exp(-t * 116) * (.58 * np.sin(s.TAU * 1_640 * t) + .31 * np.sin(s.TAU * 2_730 * t))
        strike *= s.shape(t, .0009, .026, .35, .010)
        for hour, count in enumerate(V4_CLOCK_BEATS, 1):
            at = count * BEAT
            cue.put("characters", at, strike, .089 + .005 * hour, .07)
            cue.marker("clock tick", at, f"Elapsed hour {hour} lands. A short, dry mechanical tick.")
            cue.markers[-1].update(kind="clock-tick", hour=hour, stem="characters", clockDownbeat=True)
    else:
        for at in (22, 22.5, 22.8333333333):
            cue.drum("rim", at, .45)
            cue.marker("clock tick", at, "Dry tick in the tightening count toward 03:58.")
    cue.stop("clock catch", 22.942, 23)
    if v4:
        cue.marker("cliffhanger accent", 23, "Dry mechanical shutter on 03:58. The night pulse stops.")
        cue.marker("end-card line", 24, "A single muted C-sharp catches We need to talk about 03:58.")
        cue.note("harmony", 24, 61, .151, .108, "key")
        # V4.1: no dead air after the shutter. A low F-sharp minor bed fades in under the dark frame and a
        # filtered swell leads into the stinger, so the button lands as a release, not a jump.
        cue.chord(23.12, (42, 49, 57, 61), beat(20) - 23.12, .019, "pad", .40, .55)
        bass(23.12, 30, (beat(20) - 23.12) / BEAT, .038, "pulse")
        cue.rise("stinger swell", 24.667, beat(20) - .01, 57, .050)

        button = beat(20)
        cue.marker("final stinger", button, "FORK blink and seal stamp. The six-note theme in double time resolves to A6/9.", button + 1.4)
        tonic = stinger(button)
        # V4.1: the A6/9 rings under the end card instead of cutting to silence; two soft glass blips
        # answer FORK's later blinks (picture: end + 4 and + 6 beats).
        cue.chord(tonic, a69[1], 27.9 - tonic, .024, "pad", .50, .80)
        bass(tonic, a69[0], (27.9 - tonic) / BEAT, .034, "pulse")
        for at, note in ((button + 4 * BEAT, 88), (button + 6 * BEAT, 85)):
            cue.note("lead", at, note, .12, .034, "glass", .70, pan=.18)
        cue.marker("stinger resolution", tonic, "The final A lands with the A6/9 voicing.")
        cue.marker("tail end", button + 1.4, "End of the stinger itself. The A6/9 bed rings on under the end card to 28 s.")
    else:
        cue.marker("cliffhanger accent", 23, "Shutter snap on 03:58. C-sharp dominant shell hangs as the pulse stops.")
        bass(23, 37, 1.10, .198, "pulse")
        keys(23, cdom, .62, .084, .30)
        cue.note("lead", 23, 77, .45, .18, "glass", .78)
        cue.marker("next chapter / optional tail", 24, "24-second picture handoff. Optional tail settles F-sharp minor through Dmaj9 and E13 to A6/9.")
        theme(24, hook, "key", .25, -12)
        keys(24, fs, 1.27, .074)
        bass(24, fs[0], 2.8, .17, "pulse")
        keys(beat(20), d, .65, .067)
        keys(beat(20, 2), e, .65, .062)
        bass(beat(20), 38, 1.74, .122, "pulse")
        bass(beat(20, 2), 40, 1.76, .111, "pulse")
        theme(beat(20), [(0, 76, .82), (1, 73, .82), (2, 71, .83), (3, 68, .85)], "key", .200)
        keys(beat(21), a69, .99, .066)
        cue.chord(beat(21), a69[1], 1.09, .056, "pad", .69)
        bass(beat(21), a69[0], 2.42, .116, "pulse")
        cue.note("lead", beat(21), 69, .93, .166, "key", .81)
        cue.marker("tail tonic", beat(21), "A6/9 settles the full cue.")
        cue.marker("tail end", 28, "End of resolved audition file.")

    # Assignable roles for motion. Short, higher replies share the texture of the full hits.
    character(2 / 3, "B", "rim", 78, .112, .33, "Quiet right-side tap on the opening compression.", True)
    character(1.5, "C", "vowel", 69, .137, -.30, "Short left-side breath after the theme.", True)
    character(2, "A", "stab", 68, .16, -.23, "One clipped chord edge for the 260 card.", True)
    character(4, "A", "stab", 66, .237, -.21, "Muted synth fifth for Our turn.")
    character(5, "B", "rim", 69, .154, .32, "First compression tap on 820 sessions.", True)
    character(5.5, "C", "vowel", 69, .158, -.32, "Second compression tap on 295 days.", True)
    character(6, "A", "stab", 73, .145, -.21, "Short synth answer on One summary.", True)
    character(7.5, "B", "rim", 80, .174, .28, "Clipped pickup into the stop.", True)
    character(8, "Ensemble", "ensemble", 69, .204, 0, "Short ensemble accent for the hours question.")
    character(9.5, "B", "rim", 73, .116, .30, "Small tap while the counter waits.", True)
    character(10, "C", "vowel", 71, .172, -.30, "Filtered vowel for Go on. Guess.", name="guess card")
    character(11, "C", "vowel", 71, .178, -.28, "First Higher, short and left.", True, "higher 1")
    character(11.5, "C", "vowel", 76, .218, .25, "Second Higher, pitched up and thrown right.", True, "higher 2")
    character(12, "Ensemble", "ensemble", 76, .285, 0, "Wide-band arrival on ≈ 994, with a centered synthetic vowel attack.")
    character(14, "A", "stab", 73, .155, .23, "Short upper-register reply on ≈ 41 days.", True)
    if v4:
        character(47 * BEAT, "B", "rim", 73, .140, .26, "Small dry tap cues Six short.", True)
        character(49 * BEAT, "A", "stab", 68, .200, -.16, "Dry, isolated synth fifth for So close.", name="punchline accent")
    else:
        character(16, "B", "rim", 73, .154, .26, "Small dry tap cues Six short.", True)
        character(17, "A", "stab", 68, .230, -.16, "Dry, isolated synth fifth for So close.", name="punchline accent")
    character(18, "C", "vowel", 66, .142, -.24, "Low filtered breath on the turn to night.")
    if not v4:
        character(21, "B", "rim", 66, .142, .18, "Small tap on the first clock digits.", True)
    character(23, "B", "shutter", 61, .285, 0, "Mechanical shutter marks the clock stop.")
    return cue


def cue_sheet(cue, s, *, v4=False):
    fixed = {"bar-5 hit": 8, "guess card": 10, "higher 1": 11, "higher 2": 11.5,
             "number reveal accent": 12, "transition switch-up": 18, "cliffhanger accent": 23}
    if v4:
        fixed.update({"joke bed": 15.3, "end-card line": 24, "final stinger": beat(20)})
    else:
        fixed.update({"punchline accent": 17, "next chapter / optional tail": 24, "tail end": 28})
    assert all({e["name"]: e["seconds"] for e in cue.markers}[name] == at for name, at in fixed.items())
    events = [{"name": "downbeat", "seconds": beat(bar), "sample": round(beat(bar) * s.RATE)}
              for bar in range(1, 22)] + cue.markers
    events.sort(key=lambda event: event["sample"])
    for event in events:
        frame = event["sample"]
        assert frame == round(event["seconds"] * s.RATE)
        event["seconds"] = round(frame / s.RATE, 9)
        if v4 and "endSample" in event:
            event["endSeconds"] = round(event["endSample"] / s.RATE, 9)
        bar, frame_in_bar = divmod(frame, 64_000)
        event["bar"] = bar + 1
        event["beat"] = round(frame_in_bar / 16_000 + 1, 6)
    return {"title": TITLE, "mix": NAME + ".wav", "audition": NAME + ".ogg", "bpm": BPM,
            "timeSignature": [4, 4], "sampleRate": s.RATE, "samplesPerBeat": 16_000,
            "samplesPerBar": 64_000, "sequenceBars": 18, "tailBars": 3,
            "sequenceEndSeconds": 24, "sequenceEndSample": 24 * s.RATE, "fileLengthSeconds": s.DURATION,
            "fileLengthSamples": s.FRAMES, "tailMode": "resolve",
            "clock": "Seconds and zero-based decoded sample frames. One beat is 1/3 s and one bar is 4/3 s. Sample frames are authoritative, including the off-grid picture hits.",
            "events": events}


def render_and_check(render, s, cue, sources):
    sheet = cue_sheet(cue, s)
    tracks = cue.finish()
    tracks["characters"] = np.tanh(1.20 * tracks["characters"]) / 1.20
    hits = [e["sample"] for e in sheet["events"] if e.get("kind") == "character-hit"]
    active = np.flatnonzero(np.max(np.abs(tracks["characters"]), axis=1) > 0)
    onsets = np.r_[active[0], active[1:][np.diff(active) > s.RATE // 100]]
    assert len(onsets) == len(hits) and np.max(abs(onsets - hits)) <= 1, (onsets, hits)

    # Section trims ride all buses together so the band opens up only at the reveal.
    times = [0, 7.96, 8, 8.6, 9.33, 11.94, 12, 17.98, 18, 23.75, 24, 28]
    levels = [.93, .93, .65, .65, .83, .83, 1, 1, .56, .56, .75, .75]
    trim = np.interp(np.arange(s.FRAMES), np.asarray(times) * s.RATE, levels).astype(np.float32)
    for track in tracks.values():
        track *= trim[:, None]
    _, stems, master = render.master(tracks)
    # Preserve the opening restraint and the smaller entrances after the linked limiter.
    emphasis_times = [0, 3.90, 6.30, 7.84, 7.98, 8.28, 8.76, 17.96, 18, 23.72, 24, 28]
    emphasis_levels = [.62, .62, .86, .86, .64, .64, 1, 1, .87, .87, 1, 1]
    emphasis = np.interp(np.arange(s.FRAMES), np.asarray(emphasis_times) * s.RATE,
                         emphasis_levels).astype(np.float32)
    for stem in stems.values():
        stem *= emphasis[:, None]
    # A stem can exceed the mix ceiling where instruments cancel on the master bus.
    peak = max(np.max(np.abs(stem)) for stem in stems.values())
    export_gain = min(10 ** (.23 / 20), .99 / peak)
    for stem in stems.values():
        stem *= export_gain
    master["exportGainDb"] = render.db(export_gain)
    mix = np.sum(list(stems.values()), axis=0)
    wav, ogg, stem_sum = render.wave(NAME, TITLE, mix, stems)
    decoded, compressed = render.decode(wav), render.decode(ogg)
    report = {"wav": render.inspect(wav, decoded), "ogg": render.inspect(ogg, compressed), "mastering": master}
    delta = render.db(np.max(np.abs(decoded - stem_sum)))
    assert delta <= -115, delta
    report["stemSumMaxSampleErrorDbfs"] = delta
    report["sectionRmsDbfs"] = {label: render.rms(decoded[a*s.RATE:b*s.RATE]) for label, a, b in render.SEGMENTS}
    report["windowsRmsDbfs"] = {str(at): render.rms(decoded[round(at*s.RATE):round((at+length)*s.RATE)])
                               for at, length in [(7.84, .12), (8, .20), (10.30, .62), (12, .20),
                                                  (18, .20), (23, .20)]}
    windows = report["windowsRmsDbfs"]
    assert windows["12"] >= max(windows["8"], windows["18"], windows["23"]) + 2, windows
    assert windows["12"] - windows["10.3"] > 7 and windows["7.84"] < -58, windows
    report["introFirstFourSecondsRmsDbfs"] = render.rms(decoded[:4*s.RATE])
    assert report["sectionRmsDbfs"]["Reveal / groove"] - report["introFirstFourSecondsRmsDbfs"] >= 3.5, report
    report["stereoCorrelation"] = float(np.corrcoef(decoded.T)[0, 1])
    report["monoFoldDownRmsChangeDb"] = render.rms(decoded.mean(axis=1)) - render.rms(decoded)
    report["tailLast50msRmsDbfs"] = render.rms(decoded[-s.RATE // 20:])
    assert report["tailLast50msRmsDbfs"] < -52

    lags = []
    for at in (8, 11, 11.5, 12, 17, 18, 23, 24):
        i, pad, length = round(at * s.RATE), 192, 5760
        curve = signal.correlate(compressed[i-pad:i+length+pad].mean(axis=1),
                                 decoded[i:i+length].mean(axis=1), mode="valid")
        lags.append(int(np.argmax(curve)) - pad)
    assert max(map(abs, lags)) <= 1, lags
    report["oggAnchorLagSamples"] = lags
    report["characterHitCount"] = len(hits)
    with ZipFile(render.OUT / f"{NAME}-stems.zip") as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {f"{NAME}-{bus}.flac" for bus in render.BUSES}
        report["stemHashes"] = {name: hashlib.sha256(archive.read(name)).hexdigest() for name in archive.namelist()}
    report["sampleAliases"] = sorted(sources)
    write_json(render.OUT / f"{NAME}.cues.json", sheet)
    return report


def main():
    with TemporaryDirectory(prefix=NAME + "-") as temp:
        render, session, sources = stage_toolchain(Path(temp))
        report = render_and_check(render, session, compose(session), sources)
        for artifact in render.OUT.iterdir():
            shutil.copyfile(artifact, MUSIC / artifact.name)
    path = MUSIC / "measurements.json"
    records = json.loads(path.read_text(encoding="utf-8"))
    records[NAME] = report
    write_json(path, records)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
