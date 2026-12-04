# Offline render

Run from the repository root. Python 3.14 and FFmpeg 8.1 were used for this render. FFmpeg needs PCM24, FLAC and libvorbis support.

```powershell
python -m pip install --no-cache-dir --target prototypes/round2-music/deps numpy==2.5.5 scipy==1.18.1 matplotlib==3.10.9
$env:PYTHONPATH = (Join-Path (Get-Location) 'prototypes/round2-music/deps')
python prototypes/round2-music/fetch_drums.py
python prototypes/round2-music/render.py
python prototypes/round2-music/check_delivery.py
```

`score.py` holds the compositions. `session.py` defines instruments and bus routing. `render.py` writes mixes, stems, timing and plots to `production/round2/music/`. `check_delivery.py` verifies the audio and timing handoff. See [audio provenance](../../production/round2/music/PROVENANCE.md) for the sources and licenses.
