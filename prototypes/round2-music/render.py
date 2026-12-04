"""Render sample-locked masters, post-fader stems, cue sheets and diagnostic plots."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

os.environ["MPLCONFIGDIR"] = str(Path(__file__).resolve().parent / "mpl-cache")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy import ndimage, signal

from score import SCORES
from session import BUSES, DURATION, FRAMES, RATE, ROOT, band

OUT = ROOT.parents[1] / "production" / "round2" / "music"
SEGMENTS = [("Opening", 0, 8), ("Impact / tease", 8, 12), ("Reveal / groove", 12, 18),
            ("Switch-up", 18, 24), ("Tail", 24, 28)]
COLORS = ["#b34b26", "#604bd6", "#26786e"]


def ffmpeg(args, audio=None):
    base = ["ffmpeg", "-hide_banner", "-nostdin"]
    if audio is not None:
        base += ["-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-"]
    process = subprocess.run(base + args, input=None if audio is None else audio.astype("<f4").tobytes(),
                             capture_output=True)
    if process.returncode:
        raise RuntimeError(process.stderr.decode(errors="replace"))
    return process


def meter(audio):
    raw = ffmpeg(["-af", "loudnorm=I=-11:TP=-1:LRA=10:print_format=json", "-f", "null", "-"], audio)
    output = raw.stderr.decode()
    block = json.loads(output[output.rfind("{"):output.rfind("}") + 1])
    return {"integratedLufs": float(block["input_i"]), "truePeakDbtp": float(block["input_tp"]),
            "loudnessRangeLu": float(block["input_lra"])}


def db(value):
    return float(20 * np.log10(max(value, 1e-8)))


def rms(audio):
    return db(np.sqrt(np.mean(audio ** 2, dtype=np.float64)))


def master(tracks):
    # Remove subsonics and use a linked look-ahead curve for peaks, shared by all stems.
    for key, y in tracks.items():
        tracks[key] = band(y, 26, "highpass").astype(np.float32)
    mixed = np.sum(list(tracks.values()), axis=0)
    raw_report = meter(mixed)
    peak_4x = signal.resample_poly(mixed, 4, 1, axis=0)
    env = np.max(np.abs(peak_4x).reshape(-1, 4, 2), axis=(1, 2))
    env = ndimage.maximum_filter1d(env, size=481)
    release = ndimage.gaussian_filter1d(env, 140, truncate=2.4)
    release = np.maximum(release, env)
    drive = 10 ** ((-10.85 - raw_report["integratedLufs"]) / 20)
    cap = 10 ** (-1.85 / 20)
    for _ in range(5):
        limiter = np.minimum(1, cap / np.maximum(env * drive, 1e-9))
        # Smoothing the gain and retaining the ceiling yields a release on each transient.
        target = np.minimum(limiter, cap / np.maximum(release * drive, 1e-9))
        gain = ndimage.minimum_filter1d(target, size=241)
        gain = ndimage.gaussian_filter1d(gain, 48)
        gain = np.minimum(gain, limiter)
        output = mixed * (gain * drive)[:, None]
        measured = meter(output)
        update = -10.85 - measured["integratedLufs"]
        if abs(update) < .12:
            break
        drive *= 10 ** (min(update, 2) / 20)
    return output, {name: audio * (gain * drive)[:, None] for name, audio in tracks.items()}, {
        "preMaster": raw_report, "gainDb": db(drive),
        "maxLimiterReductionDb": -db(np.min(gain)),
        "timeAboveOneDbReductionPercent": float(100 * np.mean(gain < 10 ** (-1/20))),
    }


def decode(path):
    raw = ffmpeg(["-v", "error", "-i", str(path), "-f", "f32le", "-"]).stdout
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2)


def wave(name, title, audio, tracks):
    wav = OUT / (name + ".wav")
    ogg = OUT / (name + ".ogg")
    tags = ["-metadata", "artist=Coauthored 2026", "-metadata", "title=" + title]
    ffmpeg(["-y", "-v", "error", "-c:a", "pcm_s24le", *tags, str(wav)], audio)
    ffmpeg(["-y", "-v", "error", "-c:a", "libvorbis", "-q:a", "6", *tags, str(ogg)], audio)
    scratch = ROOT / "stem-render"
    scratch.mkdir(exist_ok=True)
    summed = np.zeros_like(audio)
    with ZipFile(OUT / (name + "-stems.zip"), "w") as stems:
        for bus in BUSES:
            file = scratch / (name + "-" + bus + ".flac")
            ffmpeg(["-y", "-v", "error", "-c:a", "flac", "-sample_fmt", "s32",
                    "-bits_per_raw_sample", "24", str(file)], tracks[bus])
            summed += decode(file)
            stems.write(file, arcname=file.name)
            file.unlink()
    return wav, ogg, summed


def cue_sheet(name, title, session):
    fixed = {"bar-5 hit": 8, "guess card": 10, "higher 1": 11, "higher 2": 11.5,
             "number reveal accent": 12, "punchline accent": 17,
             "transition switch-up": 18, "cliffhanger accent": 23,
             "next chapter / optional tail": 24, "tail end": 28}
    markers = {entry["name"]: entry["seconds"] for entry in session.markers}
    assert all(markers[name] == at for name, at in fixed.items()), markers
    events = []
    for i in range(14):
        events.append({"name": "downbeat", "bar": i + 1, "beat": 1, "seconds": i * 2,
                       "sample": i * 2 * RATE})
    for entry in session.markers:
        at = entry["seconds"]
        events.append({**entry, "bar": int(at // 2) + 1, "beat": (at % 2) * 2 + 1})
    events.sort(key=lambda entry: entry["seconds"])
    cue = {
        "title": title, "mix": name + ".wav", "audition": name + ".ogg", "bpm": 120,
        "timeSignature": [4, 4], "sampleRate": RATE, "sequenceBars": 12, "tailBars": 2,
        "sequenceEndSeconds": 24.0, "sequenceEndSample": RATE * 24,
        "fileLengthSeconds": 28.0, "fileLengthSamples": FRAMES, "tailMode": "resolve",
        "clock": "Seconds and zero-based sample frames relative to decoded audio start. Downbeat times use the 4/4 grid. Subdivision offsets in fills and ghost notes do not move the grid.",
        "events": events,
    }
    (OUT / (name + ".cues.json")).write_text(json.dumps(cue, indent=2, ensure_ascii=False) + "\n",
                                          encoding="utf-8")


def spectral_plot(name, title, audio):
    # Combine L/R energy after the STFT so a panned part never disappears from the plot.
    f, t, z_l = signal.stft(audio[:,0], fs=RATE, nperseg=4096, noverlap=3712)
    _, _, z_r = signal.stft(audio[:,1], fs=RATE, nperseg=4096, noverlap=3712)
    z = 10 * np.log10(np.maximum((abs(z_l)**2 + abs(z_r)**2) / 2, 1e-10))
    fig, ax = plt.subplots(figsize=(12.4, 3.6), layout="constrained")
    plot = ax.pcolormesh(t, f, z, vmin=-78, vmax=-16, cmap="magma", shading="auto", rasterized=True)
    ax.set(yscale="log", ylim=(33, 16_000), xlim=(0, 28), xticks=np.arange(0, 29, 2),
           ylabel="Frequency (Hz)", xlabel="Time (s)", title=title + " · Stereo spectrogram")
    ax.set_yticks([50,100,200,500,1000,2000,5000,10000],
                  labels=["50","100","200","500","1k","2k","5k","10k"])
    for at in (8,12,18,24):
        ax.axvline(at, color="#fff4d4", linewidth=.7, linestyle="--", alpha=.8)
    fig.colorbar(plot, ax=ax, label="Spectral level (dBFS per bin)")
    fig.savefig(OUT / (name + "-spectrogram.png"), dpi=135)
    plt.close(fig)


def energy_plot(records):
    fig, axes = plt.subplots(len(records), 1, figsize=(12.4, 6.1), sharex=True, layout="constrained")
    fig.suptitle("Coauthored 2026  /  Cue dynamics", fontsize=16, fontweight="bold")
    for i, (ax, (title, energy, bars, color)) in enumerate(zip(axes, records)):
        for j, (label, left, right) in enumerate(SEGMENTS):
            ax.axvspan(left,right,color="#eaeef8" if j%2 else "#f8f7f2",zorder=0)
            if i == 0:
                ax.text((left+right)/2, -2.6, label, fontsize=9, ha="center", va="top")
        ax.plot(np.arange(len(energy)) * .1 + .05, np.maximum(energy, -36),
                color=color, linewidth=.94, alpha=.67, label="100 ms")
        ax.step(np.arange(0, 30, 2), [*bars, bars[-1]], where="post", color=color,
                linewidth=2, label="2-second bar")
        for at in (8, 10, 18, 24):
            ax.axvline(at, color="#343849", alpha=.45, linewidth=.7, linestyle="--")
        ax.set(xlim=(0,28), ylim=(-36, -1.6), yticks=[-35, -25, -15, -5], title=title)
        ax.title.set_position((.012, 1.0))
        ax.title.set_ha("left")
    axes[1].set_ylabel("Stereo RMS (dBFS)")
    axes[-1].set(xticks=np.arange(0,29,2), xlabel="Time (s) · one bar every 2 seconds")
    axes[-1].legend(loc="lower right", ncol=2, fontsize=8)
    fig.savefig(OUT / "section-energy.png", dpi=150)
    plt.close(fig)


def inspect(path, decoded):
    probe = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "a:0",
                                     "-show_entries", "stream=codec_name,channels,sample_rate,duration_ts",
                                     "-of", "json", str(path)])
    stream = json.loads(probe)["streams"][0]
    assert stream["sample_rate"] == str(RATE) and stream["channels"] == 2, stream
    assert len(decoded) == stream["duration_ts"] == FRAMES, (path, len(decoded), stream)
    data = meter(decoded)
    assert -12 <= data["integratedLufs"] <= -10, (path, data)
    assert data["truePeakDbtp"] <= -1, (path, data)
    core_data = meter(decoded[:24*RATE])
    assert -12 <= core_data["integratedLufs"] <= -10, (path, core_data)
    assert core_data["truePeakDbtp"] <= -1, (path, core_data)
    return {"format": stream["codec_name"], "frames": len(decoded), "bytes": path.stat().st_size,
            "whole": data, "core": core_data, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    reports = {}
    curves = []
    for (name, (title, create)), color in zip(SCORES.items(), COLORS):
        if len(sys.argv) > 1 and name not in sys.argv[1:]:
            continue
        print("Rendering", title, flush=True)
        session = create()
        audio, tracks, master_data = master(session.finish())
        print("Master", master_data, flush=True)
        wav, ogg, stem_sum = wave(name, title, audio, tracks)
        decoded = decode(wav)
        delta = db(np.max(np.abs(decoded - stem_sum)))
        assert delta <= -115, delta
        wav_data = inspect(wav, decoded)
        ogg_data = inspect(ogg, decode(ogg))
        bars = [rms(chunk) for chunk in np.array_split(decoded, 14)]
        energy = [rms(chunk) for chunk in np.array_split(decoded, 280)]
        pre = rms(decoded[round(7.80*RATE):round(7.97*RATE)])
        hit = rms(decoded[8*RATE:round(8.20*RATE)])
        tease = rms(decoded[round(10.30*RATE):round(10.92*RATE)])
        numbers = rms(decoded[12*RATE:round(12.2*RATE)])
        open_rms = rms(decoded[:8*RATE])
        reveal_rms = rms(decoded[12*RATE:18*RATE])
        assert reveal_rms - open_rms >= 3.5, (title, bars)
        assert pre < -60 and hit - pre > 40, (title, pre, hit)
        assert numbers - tease >= 4, (title, numbers, tease)
        assert not np.any(abs(decoded) >= 1)
        report = {"wav": wav_data, "ogg": ogg_data, "mastering": master_data,
                  "stemSumMaxSampleErrorDbfs": delta,
                  "barRmsDbfs": bars, "sectionRmsDbfs": {
                      label: rms(decoded[a*RATE:b*RATE]) for label,a,b in SEGMENTS},
                  "windowsRmsDbfs": {"preImpact_7_80_to_7_97": pre, "impact_8_00_to_8_20": hit,
                                      "tease_10_30_to_10_92": tease, "reveal_12_00_to_12_20": numbers},
                  "stereoCorrelation": float(np.corrcoef(decoded.T)[0,1]),
                  "monoFoldDownRmsChangeDb": rms(decoded.mean(axis=1))-rms(decoded)}
        reports[name] = report
        curves.append((title, energy, bars, color))
        print(title, wav_data["whole"], ogg_data["whole"],
              report["sectionRmsDbfs"], report["windowsRmsDbfs"], flush=True)
        cue_sheet(name, title, session)
        spectral_plot(name, title, decoded)
    if len(curves) == 3:
        energy_plot(curves)
        (OUT / "measurements.json").write_text(json.dumps(reports, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
