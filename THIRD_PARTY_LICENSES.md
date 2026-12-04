# Third-Party Licenses & Notices

`coauthored` ships with **zero npm runtime dependencies** in its Node.js CLI.
The prebuilt static web bundle (`dist/web/` and `dist/demo/`) bundles the following open-source libraries and typefaces locally for 100% offline execution:

## Runtime Frontend Bundle

- **React & React DOM** (`react`, `react-dom`) — MIT License — Copyright (c) Meta Platforms, Inc. and affiliates.

## Bundled Offline Typefaces

- **Bricolage Grotesque** (`@fontsource/bricolage-grotesque`) — SIL Open Font License 1.1 — Copyright (c) Mathieu Triay.
- **Syne** (`@fontsource/syne`) — SIL Open Font License 1.1 — Copyright (c) Bonjour Monde / Lucas Descroix.
- **Plus Jakarta Sans** (`@fontsource/plus-jakarta-sans`) — SIL Open Font License 1.1 — Copyright (c) Tokotype.
- **JetBrains Mono** (`@fontsource/jetbrains-mono`) — SIL Open Font License 1.1 — Copyright (c) JetBrains s.r.o.
- **Archivo** (film) — SIL Open Font License 1.1 — Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo). Licence text ships as `licenses/OFL-Archivo.txt`.
- **Martian Mono** (film) — SIL Open Font License 1.1 — Copyright 2021 The Martian Mono Project Authors (https://github.com/evilmartians/mono). Licence text ships as `licenses/OFL-MartianMono.txt`.
- **Dela Gothic One** (film) — SIL Open Font License 1.1 — Copyright 2020 The Dela Gothic Project Authors (https://github.com/syakuzen/DelaGothic). Licence text ships as `licenses/OFL-DelaGothic.txt`.

## Reference Texts for Written-Token Anchors

- Public-domain literary anchor measurements (e.g., *Moby-Dick*, *War and Peace*, *Complete Works of Shakespeare*) and technical RFC constants are bundled as static numeric constants only (no copyrighted text is included).

## Content analysis word lists

- [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words), © Shutterstock, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled lists are merged, trimmed and deduplicated, and normalized during matching. Used only to suppress candidates.
- [Stopwords ISO](https://github.com/stopwords-iso/stopwords-iso), MIT. Selected lists are merged and deduplicated.

```text
The MIT License (MIT)

Copyright (c) 2020 Gene Diaz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Emoji names

- [Unicode Emoji 17.0 test data](https://www.unicode.org/Public/17.0.0/emoji/emoji-test.txt), © 2025 Unicode, Inc. Includes the English names of RGI emoji with three Coauthored label edits. Distributed under the [Unicode License V3](https://www.unicode.org/license.txt).

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 1991-2026 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.
```

## Film score (music)

The film's adaptive score, *Shortcut Parade* (adaptive stems, section fills and one-shots from `production/round2/music/adaptive/`, bundled as Ogg Vorbis files in `dist/web/assets/` and `dist/demo/assets/`), is played locally and never streamed.

- **Composition, arrangement, synth voices and effects** (including the dialogue act's card, ledger tick, jar coin, review split and Why clock) — original material made for Coauthored 2026 — MIT License, as the rest of this repository.
- **Acoustic drum recordings** — *Virtuosity Drums* by Versilian Studios LLC and Karoryfer Samples, performed by Austin McMahon — CC0 1.0 Universal (public domain dedication). Pinned source revision `9f04cf9a734527edfbb0a4eee1f674e45bbf71bc` of `github.com/sfzinstruments/virtuosity_drums`; the eleven samples used and their SHA-256 hashes are listed in `production/round2/music/PROVENANCE.md`.
- The offline render tools (Python, NumPy, SciPy, FFmpeg) are not shipped; the exported audio plays without them.
