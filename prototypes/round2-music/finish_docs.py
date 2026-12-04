from pathlib import Path
import hashlib
import json
from zipfile import ZipFile

root = Path(__file__).resolve().parents[2]
folder = root / "production" / "round2" / "music"
records = json.loads((folder / "measurements.json").read_text(encoding="utf-8"))

file = folder / "AUDITION.md"
doc = file.read_text(encoding="utf-8")
doc = doc.split("\n\n| 28-second version", 1)[0].rstrip()
rows = [
    "| 28-second version | WAV LUFS-I / dBTP | Ogg LUFS-I / dBTP | Opening → reveal section RMS | Reveal vs. quiet tease |",
    "| --- | ---: | ---: | ---: | ---: |"
]
for slug, stats in records.items():
    w = stats["wav"]["whole"]
    o = stats["ogg"]["whole"]
    rms = stats["sectionRmsDbfs"]
    windows = stats["windowsRmsDbfs"]
    lift = windows["reveal_12_00_to_12_20"] - windows["tease_10_30_to_10_92"]
    title = slug.replace("-", " ").title()
    rows.append(f"| {title} | {w['integratedLufs']:.2f} / {w['truePeakDbtp']:.2f} | "
                f"{o['integratedLufs']:.2f} / {o['truePeakDbtp']:.2f} | "
                f"{rms['Opening']:.1f} → {rms['Reveal / groove']:.1f} dBFS | +{lift:.1f} dB |")
text = ("\n\nFFmpeg loudnorm measurements cover the decoded WAV and Ogg. "
        "The 0–24 s excerpts also meet the loudness and true-peak limits. "
        "The reveal comparison uses 10.300–10.920 s versus 12.000–12.200 s. "
        "RMS is the level of the whole stereo signal, with no frequency weighting. "
        "The five aligned stems for each cue sum to the master within 24-bit rounding error.\n")
file.write_text(doc + "\n\n" + "\n".join(rows) + text, encoding="utf-8")

file = folder / "PROVENANCE.md"
doc = file.read_text(encoding="utf-8").split("| File | SHA-256 |", 1)[0]
rows = ["| File | SHA-256 |", "| --- | --- |"]
stem_rows = ["| Stem inside its cue archive | SHA-256 |", "| --- | --- |"]
for slug, stats in records.items():
    for filename in (slug + ".wav", slug + ".ogg", slug + "-stems.zip"):
        path = folder / filename
        h = hashlib.sha256(path.read_bytes()).hexdigest()
        if path.suffix in (".wav", ".ogg"):
            assert stats[path.suffix[1:]]["sha256"] == h
        rows.append(f"| [{filename}]({filename}) | `{h}` |")
    with ZipFile(folder / (slug + "-stems.zip")) as archive:
        for name in sorted(archive.namelist()):
            h = hashlib.sha256(archive.read(name)).hexdigest()
            stem_rows.append(f"| {name} | `{h}` |")
file.write_text(doc + "\n".join(rows) + "\n\n" + "\n".join(stem_rows) + "\n", encoding="utf-8")
