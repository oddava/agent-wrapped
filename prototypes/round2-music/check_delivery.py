"""Independent checks on the final audio and handoff files."""
import json
import wave
from zipfile import ZipFile

import numpy as np
from scipy.signal import correlate

from render import OUT, decode, meter, rms
from score import SCORES
from session import RATE, FRAMES, BUSES


for name in SCORES:
    wav = OUT / f"{name}.wav"
    cue = json.loads((OUT / f"{name}.cues.json").read_text(encoding="utf-8"))
    assert cue["sequenceEndSample"] == 24 * RATE and cue["fileLengthSamples"] == FRAMES
    assert cue["fileLengthSeconds"] == 28 and cue["bpm"] == 120
    events = cue["events"]
    assert [e["sample"] for e in events if e["name"] == "downbeat"] == list(range(0, FRAMES, 2 * RATE))
    for event in events:
        assert event["sample"] == round(event["seconds"] * RATE)
        if "endSample" in event:
            assert event["sample"] < event["endSample"] == round(event["endSeconds"] * RATE)
    with wave.open(str(wav), "rb") as handle:
        assert (handle.getnchannels(), handle.getsampwidth(), handle.getframerate(), handle.getnframes()) == (2, 3, RATE, FRAMES)
    with ZipFile(OUT / f"{name}-stems.zip") as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {f"{name}-{bus}.flac" for bus in BUSES}
    m = decode(wav)
    c = decode(OUT / f"{name}.ogg")
    m_mono, c_mono = m.mean(axis=1), c.mean(axis=1)
    lags = []
    for at in [2, 8, 11, 11.5, 12, 17, 18, 23, 24]:
        i = round(at * RATE)
        # Search +/- 4 ms around a 120 ms transient-bearing window.
        n, pad = 5760, 192
        lag = int(np.argmax(correlate(c_mono[i-pad:i+n+pad], m_mono[i:i+n], mode="valid"))) - pad
        lags.append(lag)
    assert max(map(abs,lags)) <= 1, lags
    metrics = meter(m)
    assert -12 <= metrics["integratedLufs"] <= -10 and metrics["truePeakDbtp"] <= -1
    ramp = c_mono[FRAMES - RATE // 20:FRAMES]
    assert rms(ramp) < -44, (name, rms(ramp))
    print(f"{name}: sample grid, WAV header, stems, Ogg sync and resolved tail verified; Ogg lags {lags}", flush=True)
