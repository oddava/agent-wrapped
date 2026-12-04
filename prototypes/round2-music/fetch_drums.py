import concurrent.futures
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

root = Path(__file__).resolve().parent
samples = root / "samples"
samples.mkdir(exist_ok=True)
repo = "https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/"
files = {
    "kick": "kickmic/kick/kickmic_kick_snon_vl4_rr1.flac",
    "kick_alt": "kickmic/kick/kickmic_kick_snon_vl4_rr2.flac",
    "snare": "snaremic/snare/snaremic_snare_center_vl15.flac",
    "snare_alt": "snaremic/snare/snaremic_snare_center_vl9.flac",
    "ghost": "snaremic/snare/snaremic_snare_center_vl3.flac",
    "room": "lofi/snare/lofi_snare_center_vl15.flac",
    "rim": "snaremic/snare/snaremic_snare_crossstick_vl9.flac",
    "hat": "oh/hh/oh_hh_closed_vl3_rr1.flac",
    "hat_alt": "oh/hh/oh_hh_closed_vl3_rr2.flac",
    "half": "oh/hh/oh_hh_half_vl3_rr1.flac",
    "open": "oh/hh/oh_hh_open_vl3_rr1.flac",
    "crash": "oh/crash/oh_crash_crash_vl3_rr1.flac",
    "tom_low": "lofi/ltom/lofi_ltom_center_vl12.flac",
    "tom_hi": "lofi/htom/lofi_htom_center_vl12.flac",
}
license_data = urlopen(repo + "LICENSE", timeout=20).read()
assert b"CC0" in license_data and b"1.0 Universal" in license_data
(samples / "LICENSE-CC0.txt").write_bytes(license_data)
def fetch(item):
    name, relative = item
    url = repo + "Samples/" + relative
    data = urlopen(Request(url, headers={"User-Agent": "Coauthored-audio-production"}), timeout=25).read()
    assert data.startswith(b"fLaC"), url
    (samples / (name + ".flac")).write_bytes(data)
    return [name, url, hashlib.sha256(data).hexdigest()]
with concurrent.futures.ThreadPoolExecutor(max_workers=7) as pool:
    manifest = list(pool.map(fetch, files.items()))
(samples / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(f"Verified CC0 at pinned revision and fetched {len(manifest)} FLAC one-shots.")
