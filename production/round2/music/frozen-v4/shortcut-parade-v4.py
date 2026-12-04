"""Render the V4 picture edit from the Shortcut Parade score."""

import hashlib
from importlib import import_module
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np
from scipy import signal


score = import_module("shortcut-parade")
NAME = "shortcut-parade-v4"
TITLE = "Shortcut Parade · V4"
SILENCE, PICKUP = score.V4_SILENCE
BUTTON = score.beat(20)
TAIL_END = BUTTON + 1.4
SECTIONS = [
    ("Opening", 0, 8), ("Impact / guess", 8, 12), ("Chorus", 12, SILENCE),
    ("Joke silence", SILENCE, PICKUP), ("Night / clock", 18, 23),
    ("Shutter / line", 23, BUTTON), ("Stinger", BUTTON, TAIL_END),
    ("End hold", TAIL_END, 28),
]


def mix_tracks(render, s, cue):
    tracks = cue.finish()
    tracks["characters"] = np.tanh(1.20 * tracks["characters"]) / 1.20
    frames = np.arange(s.FRAMES)

    def curve(times, levels):
        return np.interp(frames, np.asarray(times) * s.RATE, levels).astype(np.float32)[:, None]

    trim = curve([0, 7.96, 8, 8.6, 9.33, 11.94, 12, 17.99, 18, 23, 24, BUTTON, TAIL_END],
                 [.93, .93, .65, .65, .83, .83, 1, 1, .55, .55, .75, .85, .85])
    joke_cut = curve([0, 15.225, SILENCE, PICKUP - 1 / s.RATE, PICKUP],
                     [1, 1, 0, 0, 1])
    dry_shutter = curve([0, 22.915, 22.942, 23.99, 24], [1, 1, 0, 0, 1])
    tail_fade = curve([0, TAIL_END - .19, TAIL_END], [1, 1, 0])
    for bus, track in tracks.items():
        track *= trim * joke_cut
        if bus != "characters":
            track *= dry_shutter
    _, stems, report = render.master(tracks)

    # Keep the show-wide contrast after limiting and gate the filtered returns at picture cuts.
    emphasis = curve([0, 3.90, 6.30, 7.84, 7.98, 8.28, 8.76, 17.99, 18, 23, 24, BUTTON],
                     [.73, .73, .94, .94, .70, .70, 1, 1, .84, .84, 1, 1])
    for bus, stem in stems.items():
        stem *= emphasis * tail_fade
        stem[round(SILENCE * s.RATE):round(PICKUP * s.RATE)] = 0
        if bus != "characters":
            stem[23 * s.RATE:round(23.99 * s.RATE)] = 0
    stem_peak = max(np.max(np.abs(stem)) for stem in stems.values())
    export_gain = min(10 ** (.27 / 20), .99 / stem_peak)
    for stem in stems.values():
        stem *= export_gain
    report["exportGainDb"] = render.db(export_gain)
    return stems, report


def section_energy(render, audio, filename):
    rate = render.RATE
    step = rate // 20
    rms = np.sqrt(np.mean(audio.reshape(-1, step, 2) ** 2, axis=(1, 2), dtype=np.float64))
    curve = 20 * np.log10(np.maximum(rms, 1e-5))
    fig, ax = render.plt.subplots(figsize=(12, 3.4), layout="constrained")
    for i, (label, start, end) in enumerate(SECTIONS):
        color = ("#eaeef8", "#f8f7f2")[i % 2]
        if label == "Chorus":
            color = "#fff4cc"
        ax.axvspan(start, end, color=color, zorder=0)
        ax.text((start + end) / 2, -2, label, ha="center", va="top", fontsize=8)
    for at in (8, 12, 18, 23, 24, BUTTON):
        ax.axvline(at, color="#2c3857", alpha=.38, linewidth=.75)
    for at in score.V4_CLOCK_BEATS:
        ax.axvline(at / 3, ymin=.12, ymax=.22, color="#457477", linewidth=1.05)
    ax.plot((np.arange(len(curve)) + .5) * step / rate, np.maximum(curve, -90),
            color="#5543ab", linewidth=1.2, label="50 ms stereo RMS")
    ax.set(xlim=(0, 28), ylim=(-94, 1), xticks=np.arange(0, 29, 2),
           xlabel="Time (s)", ylabel="Stereo RMS (dBFS)", title="Shortcut Parade V4 · Section energy")
    ax.grid(axis="y", alpha=.17)
    ax.legend(loc="lower left", fontsize=8)
    fig.savefig(filename, dpi=150)
    render.plt.close(fig)


def export(render, s, cue, sources):
    sheet = score.cue_sheet(cue, s, v4=True)
    sheet.update(title=TITLE, mix=NAME + ".wav", audition=NAME + ".ogg",
                 sequenceBars=21, sequenceEndSeconds=28, sequenceEndSample=s.FRAMES,
                 tailBars=0, tailMode="button",
                 clockDownbeatMeter=[
                     {"startSample": score.V4_CLOCK_BEATS[0] * 16_000, "timeSignature": [2, 4]},
                     {"startSample": score.V4_CLOCK_BEATS[3] * 16_000, "timeSignature": [1, 4]},
                 ])
    sheet["clock"] += " Global bar and beat labels keep the original 4/4 grid. The clock accents use local 2/4 for the first three ticks and 1/4 for the final three."
    cues = sheet["events"]
    tick_frames = [tick["sample"] for tick in cues if tick.get("kind") == "clock-tick"]
    assert tick_frames == [count * 16_000 for count in score.V4_CLOCK_BEATS]
    assert all(frame % 1_600 == 0 for frame in tick_frames + [round(BUTTON * s.RATE)])
    stems, master = mix_tracks(render, s, cue)
    mix = np.sum(list(stems.values()), axis=0)
    wav, ogg, stem_sum = render.wave(NAME, TITLE, mix, stems)
    decoded, compressed = render.decode(wav), render.decode(ogg)
    report = {"wav": render.inspect(wav, decoded), "ogg": render.inspect(ogg, compressed),
              "mastering": master}
    delta = render.db(np.max(np.abs(decoded - stem_sum)))
    assert delta <= -115, delta
    report["stemSumMaxSampleErrorDbfs"] = delta

    def section(audio, start, end):
        return audio[round(start * s.RATE):round(end * s.RATE)]

    section_rms = {label: render.rms(section(decoded, start, end)) for label, start, end in SECTIONS}
    report["sectionRmsDbfs"] = section_rms
    assert section_rms["Chorus"] >= section_rms["Opening"] + 2.5, section_rms
    assert section_rms["Chorus"] >= section_rms["Night / clock"] + 6
    assert np.max(np.abs(section(decoded, SILENCE, PICKUP))) == 0
    assert np.max(np.abs(section(decoded, TAIL_END, 28))) == 0
    assert render.rms(section(compressed, SILENCE + .05, PICKUP - .05)) < -80
    assert render.rms(section(compressed, TAIL_END + .05, 28)) < -80
    hits = (8, 12, 15, 18, 23, 24, BUTTON)
    rms_at = {str(round(at, 9)): render.rms(section(decoded, at, at + .20)) for at in hits}
    assert rms_at["12"] >= max(rms_at["8"], rms_at["18"], rms_at["23"]) + 2, rms_at
    report["hitRmsDbfs"] = rms_at
    side_ratio = {}
    for at in (8, 12, 18, 23):
        left, right = section(decoded, at, at + .20).T
        side_ratio[str(at)] = render.rms(left - right) - render.rms(left + right)
    assert side_ratio["12"] > max(side_ratio["8"], side_ratio["18"], side_ratio["23"])
    report["anchorSideToMidDb"] = side_ratio

    character_bus = stems["characters"]
    tick_levels = []
    for frame in tick_frames:
        window = character_bus[frame:frame + 1_440]
        assert np.max(abs(character_bus[frame - 96:frame])) < 1e-7
        assert abs(window[1]).max() > 0
        tick_levels.append(render.db(np.max(abs(window))))
    assert all(-34 < level < -12 for level in tick_levels), tick_levels
    report["clockTickStemPeakDbfs"] = tick_levels
    report["characterHitCount"] = sum(event.get("kind") == "character-hit" for event in cues)
    lags = {}
    for at in (*hits, *(frame / s.RATE for frame in tick_frames)):
        first, pad, size = round(at * s.RATE), 192, 3_840
        comparison = compressed[first-pad:first+size+pad].mean(axis=1)
        reference = decoded[first:first+size].mean(axis=1)
        lags[str(round(at, 9))] = int(np.argmax(signal.correlate(comparison, reference, mode="valid"))) - pad
    assert max(map(abs, lags.values())) <= 1, lags
    report["oggHitLagSamples"] = lags

    with ZipFile(render.OUT / (NAME + "-stems.zip")) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {f"{NAME}-{bus}.flac" for bus in render.BUSES}
        report["stemHashes"] = {name: hashlib.sha256(archive.read(name)).hexdigest()
                                for name in archive.namelist()}
    manifest = json.loads((s.ROOT / "samples" / "manifest.json").read_text(encoding="utf-8"))
    report["pinnedSampleSha256"] = {alias: digest for alias, _, digest in manifest if alias in sources}
    assert set(report["pinnedSampleSha256"]) == sources
    score.write_json(render.OUT / (NAME + ".cues.json"), sheet)
    section_energy(render, decoded, render.OUT / (NAME + "-section-energy.png"))
    return report


def main():
    with TemporaryDirectory(prefix=NAME + "-", dir=score.MUSIC) as temp:
        render, session, sources = score.stage_toolchain(Path(temp))
        report = export(render, session, score.compose(session, v4=True), sources)
        for artifact in render.OUT.iterdir():
            shutil.copyfile(artifact, score.MUSIC / artifact.name)
    path = score.MUSIC / "measurements.json"
    measurements = json.loads(path.read_text(encoding="utf-8"))
    measurements[NAME] = report
    score.write_json(path, measurements)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
