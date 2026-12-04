# Audio provenance

The original compositions, arrangements, synth voices and authored effects were made for Coauthored 2026 by Codex with the Coauthored production brief. The original project material follows the [repository MIT license](../../../LICENSE). The acoustic drum recordings remain CC0 1.0 Universal. The delivered mixes and stems combine those recordings with the original score. That combination is suitable for redistribution with an MIT npm package. [CC0 1.0 legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode)

The cue scores and renderer are in [the local production workspace](../../../prototypes/round2-music/render.py). Python, NumPy, SciPy, Matplotlib and FFmpeg are offline render tools. The exported audio plays independently of that tooling. Stems are 48 kHz, stereo, 24-bit FLACs. All start at frame zero, include the tail and sum at unity to the mastered WAV. The FX stem contains the room and delay returns, transitions and impacts.

## Acoustic one-shots used in the renders

**Verified.** Virtuosity Drums, by **Versilian Studios LLC and Karoryfer Samples**, performed by **Austin McMahon**. The pinned upstream repository includes the CC0 1.0 Universal instrument license. Each hash covers the original downloaded FLAC bytes before trimming, filtering or layering. [Instrument and performer](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/README.md) · [Pinned license](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/LICENSE)

| Part | Source file at pinned revision | SHA-256 |
| --- | --- | --- |
| kick | [kickmic_kick_snon_vl4_rr1.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/kickmic/kick/kickmic_kick_snon_vl4_rr1.flac) | `3b9026557c757edeccd26467ff420fceb787902dd94f7f9b2b12b2581faa17e5` |
| kick_alt | [kickmic_kick_snon_vl4_rr2.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/kickmic/kick/kickmic_kick_snon_vl4_rr2.flac) | `662ac9d76024ecc6390b4c98172fb529c65a8a4e617d7b74096eeded84556856` |
| snare | [snaremic_snare_center_vl15.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_center_vl15.flac) | `e9cb0a3088373993c6cfa8dc75e198714ed849ffa41a152cef92e52269dd781d` |
| snare_alt | [snaremic_snare_center_vl9.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_center_vl9.flac) | `5c694b953d917065ed34a3a7eaebc024875f4d70b23ba2c6d8551f20d7a78d8a` |
| ghost | [snaremic_snare_center_vl3.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_center_vl3.flac) | `54216f08de419b5ba466d5755ead8712a7dd77fc08710b0cc525e9a1fecdab52` |
| room | [lofi_snare_center_vl15.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/lofi/snare/lofi_snare_center_vl15.flac) | `1743feed48fac12e53dfd64056039de0401c2d0d393761d943dc2d25e203a0b9` |
| rim | [snaremic_snare_crossstick_vl9.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_crossstick_vl9.flac) | `ec99989552829a11054a6f9c1cae3a70fe9139d9244e660621b5786f0ce4145f` |
| hat | [oh_hh_closed_vl3_rr1.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_closed_vl3_rr1.flac) | `328a4d33daf15c72362db234312eba56eda60c1668f5c39a5527d61279793fef` |
| hat_alt | [oh_hh_closed_vl3_rr2.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_closed_vl3_rr2.flac) | `53727d06a33fc153df450657aeeba08dd66fa9059825f92227b1c963fd2136b3` |
| half | [oh_hh_half_vl3_rr1.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_half_vl3_rr1.flac) | `34de5087e14ef8f9d2acaa907dfa5581c1976c0a7311f89df71b7f7bcc874a7f` |
| open | [oh_hh_open_vl3_rr1.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_open_vl3_rr1.flac) | `046d72bfece4891ba114e090961cde55c7a42e9805a5a2a1b8f5f57e76a190fc` |
| crash | [oh_crash_crash_vl3_rr1.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/crash/oh_crash_crash_vl3_rr1.flac) | `28ac4dc5c130175555ef54009f9186e418a664c544c1f996058b5acd3b85ccb9` |
| tom_low | [lofi_ltom_center_vl12.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/lofi/ltom/lofi_ltom_center_vl12.flac) | `7cfce772b6a3cd0854f92418701acfd87c836f0c662735a382a7d8c34d733415` |
| tom_hi | [lofi_htom_center_vl12.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/lofi/htom/lofi_htom_center_vl12.flac) | `fdae86be40e90e584bb135bbebac82c9090cac3e56ad64f47b22e6d0dcae8681` |

## Shortcut Parade source and render

Shortcut Parade uses the existing Virtuosity Drums files `kick`, `kick_alt`, `snare`, `snare_alt`, `ghost`, `rim`, `hat`, `hat_alt`, `open`, `crash` and `tom_hi`. For all eleven files, the local and freshly downloaded upstream FLACs matched the source SHA-256 listed above. The local CC0 license matched the upstream file byte for byte, with SHA-256 `a2010f343487d3f7618affe54f789f5487602331c0a8d03f49e9a7c547cf0499`. [License at the sampled revision](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/LICENSE)

All pitches, guitar-like layers, vowel chops, character effects and transitions are generated in the offline session. The six aligned stems include a dedicated `characters` bus. The source score reuses the Round 2 instrument and mastering tools. With the existing renderer's Python dependencies, FFmpeg and local samples installed, run `python production/round2/music/shortcut-parade.py` from the repo root. [Shortcut Parade score and render checks](shortcut-parade.py) · [Toolchain setup](../../../prototypes/round2-music/README.md)

Shortcut Parade V4 reuses the eleven acoustic recordings above. The render checks the original FLAC bytes against all fourteen pinned sample hashes in the local manifest and this page, and checks the CC0 license hash. The clock ticks and final button are synthesized. The V4 delivery contains 48 kHz stereo PCM24 WAV, Vorbis Ogg and six aligned 24-bit FLAC stems. Run `python -B production/round2/music/shortcut-parade-v4.py` with the same dependencies. [V4 render](shortcut-parade-v4.py) · [V4 cue sheet](shortcut-parade-v4.cues.json) · [Measurements and hashes](measurements.json)

## Dialogue act

The act reuses the adaptive groove and tension stems and their pinned CC0 drum recordings. The act card, ledger tick, jar coin, review split, and Why clock are original project synth effects. Their oscillators, envelopes, and filtered noise are generated in the adaptive renderer. The coin uses three decaying strikes to model a drop and two bounces. The renderer checks the existing acoustic sample and CC0 license hashes before exporting. [Dialogue notes](adaptive/DIALOGUE.md) · [Adaptive renderer](shortcut-parade-adaptive.py)

## Existing tracks to audition

**Verified.** The individual release pages below identify the artist and mark the public release CC0. These are external audition links. Their files are absent from the cue assets. The fit notes are hypotheses based on the creators' descriptions and release tags. Each choice would need a fresh cut against the 120 BPM picture grid.

| Existing track | License and source | Where to try it |
| --- | --- | --- |
| Make Funk — HoliznaCC0 | CC0 1.0 Universal, stated on the track page. [Play and verify on Free Music Archive](https://freemusicarchive.org/index.php/music/holiznacc0/bassic/make-funk/) | Bass-led funk option for the opening swagger. Check whether an edit of the groove can give the number enough lift. |
| Shortcuts — Zane Little Music | CC0 1.0 Universal, in the artist upload's license field. [Play and verify on OpenGameArt](https://opengameart.org/node/156740) | Fast breakbeat and repeated hooks for the most kinetic visual direction. Look for one phrase that can be retimed without crowding the words. |
| Bright Stars — Gena Sealov | CC0 1.0 Universal, in the artist upload's license field. [Play and verify on OpenGameArt](https://opengameart.org/content/bright-stars) | Upbeat synth-pop loop. Try the opening and the night transition, then check if the number can carry a separate accent. |
| Rhythm Factory — Zane Little Music | CC0 1.0 Universal, on both public releases. [Play and verify on OpenGameArt](https://opengameart.org/node/155214) · [Track license on Free Music Archive](https://freemusicarchive.org/index.php/music/zane-little/digital-cocktail/rhythm-factory/) | Funk and digital jazz fusion for a comic reveal. Look for a phrase with a clean stop before the hook. |

## Delivered audio hashes

The hashes identify the delivered mix masters, compressed audition files and stem archives. Creator and license provenance follow the original and CC0 sources above.

| File | SHA-256 |
| --- | --- |
| [shortcut-parade-v4.wav](shortcut-parade-v4.wav) | `fb739607ee3daa99b96f7d28a22370c73221a10a64edb7d1e4a178fbf6348a2f` |
| [shortcut-parade-v4.ogg](shortcut-parade-v4.ogg) | `360ef1570c4aeb815cb0a97ac801c2bcf4ef7eb9ebb0fc89a215b4c9a4f9f615` |
| [shortcut-parade-v4-stems.zip](shortcut-parade-v4-stems.zip) | `7f1a27c5082e595cedf16908c00377ad2afc4e5dc742e4db7682861270a64104` |
| [shortcut-parade.wav](shortcut-parade.wav) | `17fb8b287a83a088ede9d9d40094f008fa54e8ebc9f5ad1679c542f19195a19e` |
| [shortcut-parade.ogg](shortcut-parade.ogg) | `3deb56155e1706a0b80cac2645825692d20de471ea54c7c3e158a27caf8f5f12` |
| [shortcut-parade-stems.zip](shortcut-parade-stems.zip) | `b48e3cbb15f33ea63e06175d20de8115c5bb12cac5c3f853ce589000838a763e` |
| [pocket-change.wav](pocket-change.wav) | `4ab8fe387d8d01a2accb3a1432c5460cae0db7c6fa9cbccc484faac5287f577d` |
| [pocket-change.ogg](pocket-change.ogg) | `a81f41118925571491aa293d44d2a42b15afd2a83c28c67847580b5e3b4db6fd` |
| [pocket-change-stems.zip](pocket-change-stems.zip) | `66afdec272cbb48e40ce40952f4d2772f9242ac9cfb8f0facc659539be95d613` |
| [fast-hands.wav](fast-hands.wav) | `86299ce61df514cf8c7d8608784f57d6165417f471fe40f6c55a072ecb0d0650` |
| [fast-hands.ogg](fast-hands.ogg) | `3df9a3fc1ee87ff8c1010b9cd319001c8ad566888b4bfbafbfa99b37c8cbe721` |
| [fast-hands-stems.zip](fast-hands-stems.zip) | `1cfcf2f4f68355e5a83b56e21e13031a1f121dc495ae9c3505fc8e1e2a27a4e2` |
| [double-take.wav](double-take.wav) | `215704d60ff5ed59289a128a18595513c274e102841b1f285d6477011a8dc145` |
| [double-take.ogg](double-take.ogg) | `aa90b5e7ff4f1ccab90b74139465e41ecf25e622d2fdd1594202eab39fc46a8b` |
| [double-take-stems.zip](double-take-stems.zip) | `4e1c408a8bdd2a5cedc676858d74f4a1f90d07aed93fd8b9f9045131faec4e01` |

| Stem inside its cue archive | SHA-256 |
| --- | --- |
| shortcut-parade-bass.flac | `675839a0fd807b11329ffd3e4d45b7b12d750ed0ae5418a754c6b98db6d65d15` |
| shortcut-parade-characters.flac | `16203f7920364e2af7041174733306ff24f7a4903573e6ced9239a2c490350d1` |
| shortcut-parade-drums.flac | `eee3ed503ba530236536dade62ce643d972540fede6b29d1705fd54ff8f52f13` |
| shortcut-parade-fx.flac | `1ce06dc63fff3316735af1ecfa6dbdd36853b141f2f482b75999fd833772cfe6` |
| shortcut-parade-harmony.flac | `0239160d41ec6ec4fa13c6e144422c5e9fdfffbbbdcb9ddf36859b01946574ea` |
| shortcut-parade-lead.flac | `13650cb5cc4237a87e538c8e1a96afdbdbe825234db540893e0d0fc59abc4e99` |
| pocket-change-bass.flac | `6993d770bdf57f9e9bbf616cbbb32403e3a8428b9e5881c6abab0b6933f37d96` |
| pocket-change-drums.flac | `e4047873f879eeb945cbebf6b4a107275222794914ae03b87c26557e376a2816` |
| pocket-change-fx.flac | `4222bb4d7e3d3ed124a1161703f994b067c6b89527cbccac052ec983b9b0fb9a` |
| pocket-change-harmony.flac | `1fe8fb27e71b09a0befa4e29360502796f92c5e1ed628ea482dd18afc45650d1` |
| pocket-change-lead.flac | `f56aef4672e01f386baa0ab8a6a423e8e0380fc75b07b0d1b837c3fe654f48f0` |
| fast-hands-bass.flac | `81f454f4ec9ffeaac395335695f185597ec39e55dbeffb234d8497a8179572bc` |
| fast-hands-drums.flac | `c41f00127ff41c36b6710e13c8b2a0659e1956eda3c8c27cbe4ac6e63b9f0ecd` |
| fast-hands-fx.flac | `477ec4feea0256e7dab9ea4f60383932e3a02e5340bb0c8bf5b00f53d99d38a4` |
| fast-hands-harmony.flac | `0e5f1d916fb8bbf8dfa59b926dc30f59b5b43f33f4a0d98044599728940b64b0` |
| fast-hands-lead.flac | `0ff71ffbbecf634d2ef5ba9436af14f7e3d3c89d0943c6918d8a5db397d33b42` |
| double-take-bass.flac | `abe854aefb294fb7404a2da88126b3f08d185ab640e13bde2991f10a4c2bc7b8` |
| double-take-drums.flac | `78da102f7b9dacc70cb06650824fcd73710a5224e923021e9ce5cef80702c588` |
| double-take-fx.flac | `6cdf5ba841035d74fd690563ff2f7a98376b830fbc25a3e4bada23ef00474686` |
| double-take-harmony.flac | `3e95076255ce5643006a27f58f5db38ab8ef6163a148548300ea21fe48e8afa1` |
| double-take-lead.flac | `acac0dc31a4da0f4d585a55d40eebc47a4cbe8d779393c022827189f124a5a11` |
