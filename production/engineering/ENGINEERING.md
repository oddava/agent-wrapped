# Coauthored 2026 engineering recommendation

Use React for the semantic story and controls, a small TypeScript transport for scene time, WAAPI for seekable DOM tracks, Canvas2D for dense data marks, SVG for sparse or accessible vector art, and synthesized Web Audio for the score. Draw the share card from its own allowlisted scene description. **Keep the existing CSP.** Raw WebGL is an option for a specific shot that misses budget in Canvas2D.

The first implementation should prove one continuous handoff across two actual story scenes, including an interactive hold, a seek with audio enabled, a reduced-motion rendition, and one downloadable card. That slice tests the shared transport, the persistent stage and the privacy boundary before the design grows to nine scenes.

**Verified** means observed in this checkout, browser run or linked primary source. **Assumed** marks an implementation proposal, a budget or a behavior that still needs device validation.

## Baseline

**Verified.** `npm run build:demo`, `npm run build` and `npm test` passed. The latter ran 48 tests, including the clean-room packed Chromium flow with an authenticated local server, consent, scan, shutdown, zero external requests and CSP checks. The test runner emitted Node `DEP0190` from a test helper spawning a process with `shell: true`.

| Build | Initial JS raw / gzip | Deferred JS raw / gzip | CSS raw / gzip | WOFF2 files raw / gzip |
| --- | ---: | ---: | ---: | ---: |
| Demo | 383.12 / 125.26 kB | 0 / 0 kB | 35.27 / 8.53 kB | 163.57 / 163.82 kB |
| CLI-served UI | 302.89 / 96.44 kB | 91.46 / 33.58 kB | 35.33 / 8.54 kB | 163.57 / 163.82 kB |
| Node CLI output | 342.06 / 103.98 kB across 41 JS files | — | — | — |

Sizes are decimal kB and gzip is Node zlib's default applied per file. These are compression estimates. The local server sends the original bytes with `Content-Length`. The font column totals all ten shipped WOFF2 files. See [per-file sizes](../baseline/build-sizes.json).

**Verified.** The packaged static demo ran in Playwright 1.65.2 with Chromium 159.0.8154.6, Windows 11 Pro, i7-11800H and Intel UHD graphics. The 390×844 result is a viewport on that host. Both runs used the CLI's exact CSP header, real-time autoplay, default sound off, and one answer to release the clock quiz. Each finished all nine scenes. Check-in through Studio is visible in both native-size 25 fps recordings. A trailing idle tail was cut without re-encoding. The rail and story were timed while capture and tracing were active.

| Playback | rAF story p50 / p95 / p99 | rAF transition p50 / p95 / p99 | Transition gaps >20 ms | Long tasks ≥50 ms, full page | Layout shifts without recent input, summed | JS heap hook / Studio / Studio after GC |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| [1440×900 video](../baseline/1440x900-night-owl.webm) | 6.2 / 23.9 / 30.2 ms | 12.2 / 30.3 / 48.5 ms | 107 / 548 | 5, max 1,477 ms | 0.03426 | 46.59 / 6.48 / 6.37 MB |
| [390×844 video](../baseline/390x844-night-owl.webm) | 6.1 / 6.2 / 12.2 ms | 6.1 / 12.2 / 18.2 ms | 6 / 1,172 | 4, max 1,438 ms | 0.01278 | 50.09 / 8.33 / 6.59 MB |

- `scene:*` marks locate each cut. The delivered traces retain startup and events from −100 ms to +1,200 ms around each cut. The numeric window is −50 ms to +1,000 ms for the eight cuts after Hook. Recording overhead, browser compositor work and dropped frames can all affect rAF delivery. The shift column sums Layout Instability entries without recent input across the run. Heap values measure V8 used bytes at three points. [Desktop trace](../baseline/1440x900-chromium-trace.json.gz) · [Desktop samples](../baseline/1440x900-metrics.json) · [Mobile trace](../baseline/390x844-chromium-trace.json.gz) · [Mobile samples](../baseline/390x844-metrics.json)
- The two dominant tasks hit during scan completion and the first story render, 1,477 and 1,338 ms on desktop and 1,438 and 1,392 ms on mobile. The next-largest story-transition task was the Studio arrival at 106 and 111 ms, respectively. `DemoExperience` calls `getDemoReport()` when the simulated scan completes, then calls it again when `ritualDone` remounts `App`. The getter rebuilds the report from raw synthetic events each time. That code path and the timing make it the first place to remove client-side work. The trace lacks a sampled call stack to apportion each task precisely. [DemoExperience](../../src/web/DemoExperience.tsx) · [Demo fixture builder](../../src/analytics/demo-fixtures.ts)
- Each playback had 0 failed HTTP responses, 0 page or console errors, 0 CSP violations and 0 external request attempts in the routed Playwright context.

### Current experience bugs

| Priority | Evidence and reproduction |
| --- | --- |
| P1 | **Pause keeps running the artwork and sound.** Pause immediately on Hook with sound on. The rail matrix stays at `scaleX(0.0265)` during 2.5 s, while the count moves from `0` to `994` and two oscillator starts occur. On Craft, SMIL advances 430 ms across a 400 ms wait while paused. Resuming does advance on the rail. CSS, SMIL, rAF and sound timers need the same clock. [Browser checks](../baseline/checks.json) · [App](../../src/web/App.tsx) · [Hooks](../../src/web/lib/hooks.ts) |
| P1 | **Receipt allows focus behind the modal.** Open with `R`. After three Tabs, focus leaves the `aria-modal` dialog for underlying controls. Escape does dismiss it. Make the background inert, trap or use native modal focus handling, and restore the initiating focus. [Browser checks](../baseline/checks.json) · [Receipt](../../src/web/components/Receipt.tsx) |
| P1 | **Initial demo scan stalls twice.** The synthetic playback surfaced two consecutive >1.3 s tasks. Reuse one report per profile or generate the fictional DTOs ahead of time and lazy-load each locally. Store the signed result that completed the ritual instead of replacing it on remount. [Desktop samples](../baseline/1440x900-metrics.json) · [DemoExperience](../../src/web/DemoExperience.tsx) |
| P2 | **First static demo visit loses the optional signature.** Enter `@SyntheticName` at check-in and open Studio. “Add my name” is unchecked and the signed value is lost when `DemoExperience` replaces `App` with a fresh unsigned fixture. For the signed local path, Studio also overrides the projection's opt-in handle default. Preserve the input for opt-in without putting it into the default image. [Browser checks](../baseline/checks.json) · [DemoExperience](../../src/web/DemoExperience.tsx) · [Studio](../../src/web/share/Studio.tsx) |
| P2 | **Share formats and exported typography diverge.** Feed downloads as 2160×2700 PNG vs 1080×1350 SVG layout. SVG contains font-family references, so another machine can choose different glyph widths and wrapping. The X choice says 16:9, while the actual design canvas is 1200×630. [Browser checks](../baseline/checks.json) · [Share projection](../../src/report/share.ts) · [Poster renderers](../../src/web/share/poster.ts) |
| P2 | **Studio title focus disables document navigation.** End reaches Studio, then Home on its automatically focused title is swallowed by the containing `[data-own-keys]` panel. Home works after moving focus to the chrome. Scope form-specific key ownership to the controls that need it. [Browser checks](../baseline/checks.json) · [Studio](../../src/web/share/Studio.tsx) |
| P2 | **CLI demo Cancel opens the report.** Reproduced with a compiled local server and the starter fixture. The simulated CLI-demo loop exits on cancellation and then still calls `api.report()`. The receipt's shutdown control subsequently showed the closed notice. [Browser checks](../baseline/checks.json) · [Local demo source](../../src/web/main.tsx) |

The reduced-motion probe started paused, rendered `994` immediately, and computed `animation-name: none` on Hook's title. The Session EKG retained `animation-name: draw` in the same session. ArrowRight, ArrowLeft, End and Home from chrome worked, and focus followed to the quiz heading. [Browser checks](../baseline/checks.json) · [Reduced-motion CSS](../../src/web/styles/base.css) · [EKG CSS](../../src/web/styles/slides.css)

## Technology evaluation

**Verified.** The production build of the [micro-prototypes](../../prototypes/engineering/index.html) used the repository Vite configuration and a tiny loopback server that extracts the exact CSP string from `src/cli/server.ts`. Every response carried that CSP. The tests confirmed actual transform changes, all 12 View Transition `ready`/`finished` pairs, font loading, a completed oscillator voice, the blocked worker's error event and the `regl` CSP rejection. There were zero external request attempts and zero uncaught page errors. [Harness](benchmark.mjs) · [Raw results, chunks and request paths](benchmark-results.json)

The 48 DOM tracks drive transform and opacity from a sampled time. Tests had 24 warm-up frames and 100 measured updates per continuous case. Graphics use the same 3×3 pixel marks and helicorder data on a 960×540 DPR 1 surface. JS p95 is synchronous update/submission time. The browser's `TaskDuration` mean also reflects main-thread work outside that callback, including style and layout. GPU completion time is outside both counters. Idle rAF p95 was 6.2 ms on a 165 Hz panel. The 60/120 tests pace draw updates against that panel, so a healthy paced run alternates quantized rAF intervals and can report 18.3/12.2 ms p95 with zero missed targets. Physical 60/120 Hz displays and mobile GPUs are field checks. Chunk weights exclude the common 4.78 kB gzip harness. Built-ins have zero dependency weight and still need in-app code. Decimal kB throughout.

### Motion and transitions

| Technology | Exact CSP | Incremental JS gzip | Measured cost | License and maintenance | Recommendation |
| --- | --- | ---: | --- | --- | --- |
| Native WAAPI | Pass | 0 kB | 0.1 ms JS p95, 6.2 ms frame p95, 0.90 ms mean main-thread work | Browser platform, no dependency license | Default. Sample paused WAAPI animations from transport time. Compose scene change with persistent stage elements. [WAAPI](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime) |
| Motion vanilla mini 14.14.0 | Pass | 3.70 kB | 0.2 ms JS p95, 6.1 ms frame p95, 0.96 ms mean main-thread work | MIT. Tested release November 13, 2026. | Optional if spring or sequencing authoring earns the dependency. [Motion source and license](https://github.com/motiondivision/motion) · [Animate API](https://motion.dev/docs/animate) |
| Motion vanilla hybrid 14.14.0 | Pass | 26.18 kB | 0.2 ms JS p95, 6.2 ms frame p95, 1.07 ms mean main-thread work | MIT. Same release. | Hybrid adds support for richer sequence and SVG/object targets. Add only for a specific authoring gap. [Animate API](https://motion.dev/docs/animate) |
| Motion React `useAnimate` mini 14.14.0 | Pass | 3.61 kB over React + WAAPI control, 71.75 kB standalone with React | 0.2 ms JS p95, 6.1 ms frame p95, 0.91 ms mean main-thread work | MIT. Same release. | Scoped component lifecycle is convenient. Story transport should still supply the time. This result covers the mini hook. Full layout and gesture bundles are outside the probe. [React bundle guide](https://motion.dev/docs/react-reduce-bundle-size) |
| GSAP core 3.15.1 | Pass | 27.27 kB | 0.3 ms JS p95, 6.2 ms frame p95, 0.99 ms mean main-thread work | Webflow Standard No Charge License. Tested release November 4, 2026. | Keep out of this MIT-distributed package given its permissive-only policy. The probe covered the core timeline and CSS transforms. [Webflow terms](https://gsap.com/community/standard-license/) |
| Same-document View Transitions | Pass | 0 kB | 1 shared tile: 9.6 ms `ready` / 163.9 ms `finished` p95, 6.2 ms frame p95. 48 tiles: 78.7 / 296.1 ms, 54.5 ms frame p95 and 1 long task. CSS duration 150 ms. | Browser platform, no dependency license. Feature-detect `document.startViewTransition`. | Consider a single optional untimed UI handoff. Snapshot setup and browser lifecycle make it a poor fit for the score's main timeline. Feature-gate it with a direct update and treat `skipTransition()` and ready rejection as ordinary paths. [CSS View Transitions specification](https://www.w3.org/TR/css-view-transitions-1/) · [Browser API guidance](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API/Using) |

**GSAP redistribution decision.** The terms effective April 30, 2025 and modified May 30, 2025 allow commercial digital interface use, grant reproduction for defined uses, require the proprietary notices and restrict uses related to competing visual animation builders. Coauthored's animation use appears to fit the defined use. Downstream copies of bundled GSAP would still be governed by the Webflow terms and their use restrictions. That fails the brief's permissive redistribution rule. [Standard No Charge License, sections I–III](https://gsap.com/community/standard-license/) · [Webflow's announcement](https://webflow.com/blog/gsap-becomes-free)

### Art, type and score

| Technology | Exact CSP | Dependency gzip | JS p95 at 512 marks / 4,096 at 60 / 4,096 at 120 | 4,096-mark frame p95, 60 / 120 | License, maintenance and use |
| --- | --- | ---: | ---: | ---: | --- |
| Canvas2D | Pass | 0 kB | 0.3 / 1.6 / 1.6 ms | 18.3 / 12.2 ms, 0 missed each | Browser platform. Default for dense marks and exports. Precompute geometry and cap DPR. |
| Main-thread OffscreenCanvas + `drawImage` | Pass | 0 kB | 0.7 / 2.2 / 2.8 ms | 18.3 / 12.2 ms, 0 missed each | Browser platform. Use an offscreen cache only when keyed reuse cuts draw work. The per-frame copy increased submission cost in this test. Worker-backed rendering failed the negative control under `worker-src 'none'`. [OffscreenCanvas API](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) |
| SVG DOM | Pass | 0 kB | 2.6 / 14.7 / 12.8 ms | 36.3 / 30.4 ms, 57 / 195 missed | Browser platform. Use a few paths or groups and transform them. Thousands of animated DOM nodes exceed the budget. |
| Raw WebGL | Pass | 0 kB | 0.1 / 0.2 / 0.1 ms | 18.3 / 12.2 ms, 0 missed each | Browser platform. Native shader and one static buffer on Intel UHD via ANGLE D3D11. Defer for a shot that needs the measured margin. Own GL recovery and provide Canvas2D/still fallback. |
| OGL 1.0.11 | Pass | 12.84 kB | 0.2 / 0.2 / 0.3 ms | 18.3 / 12.2 ms, 0 missed each | Unlicense. Tested release January 27, 2025. The wrapper currently buys scene/geometry helpers. The raw GPU probe has a simpler distribution and dependency path for this workload. [OGL source and Unlicense](https://github.com/oframe/ogl#unlicense) |
| regl 2.1.1 | Blocked at initialization by `script-src` | 39.47 kB | — | — | MIT. Tested release November 12, 2024. Its runtime command compiler calls `Function`. Choose an alternative for production. [regl source](https://github.com/regl-project/regl/blob/gh-pages/lib/util/codegen.js) · [MIT license](https://github.com/regl-project/regl) |

- **Variable type.** The self-hosted Bricolage Grotesque `standard` Latin WOFF2 passed CSP and weighed 131.55 kB raw, versus 41.34 kB for the package's weight-only Latin file and 44.22 kB for the current build's two static Bricolage weights together. For 12 headlines, continuously changing `wght` + `wdth` at target 120 produced 0.3 ms JS p95, 18.2 ms frame p95, 6.85 ms mean layout per update and 37 missed targets. The uncapped transform control averaged 0.18 ms layout. Keep axis changes to a few hero glyphs or discrete beats, reserve layout space, and use transform for whole blocks. Bricolage is OFL-1.1 and the tested file came from Fontsource 5.3.0. [Font source and license](https://fontsource.org/fonts/bricolage-grotesque/about)
- **Web Audio.** No library or sample asset. The oscillator completed its scheduled voice under CSP. Clock advance was 0 ms while suspended and 61 ms across a 60 ms resumed wait. Reported base/output latency was 10/40 ms on this host. A recorded ≥50 ms task during initialization is in the raw result. This verifies scheduling and suspension. Audible sync, densely voiced score load and output latency across devices remain field checks. [Web Audio timing](https://www.w3.org/TR/webaudio/#dom-audiocontext-getoutputtimestamp)
- **Maintenance dates.** The dates above are the publish dates of the tested versions returned by the [npm registry for Motion](https://registry.npmjs.org/motion), [GSAP](https://registry.npmjs.org/gsap), [OGL](https://registry.npmjs.org/ogl) and [regl](https://registry.npmjs.org/regl). Browser APIs trade dependency maintenance for explicit fallback and browser coverage.

## Runtime architecture

**Assumed.** Keep `buildStory(report)` as the eligibility and copy boundary. Compile its output and the approved production cues into a linear timeline. A scene has a finite enter/exit and either a timed or explicitly released hold. A released hold starts its own local reveal track from zero, independent of time the viewer spent reading choices. Studio and Empty can remain indefinitely interactive. Cues bind to semantic data and a typed parameter set, with absent data staying absent. Seed from `statsSeedHex` and a stable scene/art version. Use indexed randomness or fixed precomputation so any frame can be rendered directly from time.

```ts
type Ms = number;
type PauseReason = 'user' | 'pointer' | 'receipt' | 'hidden' | 'audio-interruption';

interface StoryScene {
  id: SlideId;
  enterMs: Ms;
  hold: { kind: 'timed'; durationMs: Ms } | { kind: 'gate'; revealMs: Ms } | { kind: 'indefinite' };
  exitMs: Ms;
  tracks: readonly StageTrack[];
  score: readonly ScoreCue[];
  reducedFrameMs: Ms;
}

interface StageTrack {
  target: StageElementId;
  fromMs: Ms;
  toMs: Ms;
  keyframes: readonly Keyframe[];
}

interface StoryFrame {
  scene: SlideId;
  phase: 'enter' | 'hold' | 'exit';
  localMs: Ms;
  presentationMs: Ms;
  nextScene: SlideId | null;
}

interface StoryTransport {
  snapshot(): StoryFrame;
  setPaused(reason: PauseReason, active: boolean): void;
  show(scene: SlideId, localMs?: Ms): void;
  releaseGate(): void;
  replay(): void;
  setSound(enabled: boolean): Promise<void>;
  dispose(): void;
}

interface StageRenderer {
  render(frame: StoryFrame): void;
  resize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
}
```

- **One stage and one sampled time.** Mount the stage outside the keyed semantic scene. An element keeps its stable ID through position, scale, mask and color changes. Use an explicit pose on each side of a cut so a jump can reconstruct the destination without playing skipped scenes. For DOM restyles, batch layout reads, compute shared-element poses once, and apply transform/opacity tracks through paused WAAPI animations sampled with `currentTime`. Cache start and end geometry until resize or font load. Equal-topology vector morphs can interpolate precomputed points. Retain one Canvas2D surface for dense layers and update from typed arrays. Use SVG paths and a DOM text equivalent for sparse charts. Run `requestAnimationFrame` only while a visible scene needs continuous updates. React sees scene/gate/transport changes and DOM focus. Canvas draws and progress transforms stay outside React's per-frame render cycle. [WAAPI currentTime](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime)
- **Audio transport.** Keep one lazily created `AudioContext` per live story after a user gesture. Use the audio rendering clock to schedule notes, with an anchor pair `{ storyMs, contextSec }`, and use `getOutputTimestamp()` to map audible context time to the same timeline when the timestamp is valid. Derive presentation time from `performance.now()` when silent or when the device cannot play. Re-anchor at the current frame whenever switching clocks. If output timestamping is unavailable, start with rendering time, measure device offset and avoid an unsupported guarantee about speaker latency. Use about 100 ms of look-ahead on a 25 ms wake-up, with score cue IDs, a generation counter and cancellable nodes. Web Audio schedules the actual attacks/envelopes. Capture the frame and lead-in together when enabling sound or starting a new segment. [Web Audio timing](https://www.w3.org/TR/webaudio/#dom-audiocontext-getoutputtimestamp)
- **Transport commands.** User pause, pointer hold, receipt and hidden state are independent reasons. On pause, sample one logical position, ramp the audio bus down in 5–15 ms, cancel pending notes, and stop scheduling and visual updates. Resume from that position when all active pause reasons clear. On seek, previous, next or replay, invalidate the old generation before scheduling again. Recreate in-progress score segments from their phase/offset or compose short notes/fades designed for re-entry. Forward skips cross no intervening audio cues. Back starts the previous scene at its declared entry point. Replay resets data-driven state such as quiz/flip, reuses the chosen report and keeps user preferences. Studio and receipt share controls can retain form state across a brief pause. `visibilitychange`, `pagehide` and `AudioContext` state changes trigger the same transport, with no catch-up sequence when the tab returns. Resume only if the story had been playing and browser policy permits it. Expose the same keyboard and pointer semantics through accessible buttons, and commit focus and one announcement per scene.
- **Reduced motion and scaling.** Start reduced motion in manual advance, use composed static poses with the final text and data visible, and offer an explicit Play control. Preserve the quiz, persona evidence and silent mode. Avoid autoplaying camera travel, oscillation, animated font layout and flashes in that mode. Interpolation uses elapsed time at any refresh rate. A full tier can render to a maximum of DPR 1.5 and ≈1.2 million backing pixels. If measured work persistently misses refresh budget, step once per scene down to DPR 1, then drop expensive texture/mark detail and update art at 30 Hz. Leave semantic content, transport and audio timing intact. Use sustained overruns as the quality signal and reset the decision on a new playback. A context loss or repeated overrun uses the stable still for that scene.
- **Ownership and cleanup.** Story mount owns the transport, stage, rAF, `ResizeObserver`, visibility listeners, Web Audio nodes and scene disposers. Each cut stops outgoing scene-local resources after its bounded exit, while persistent stage elements live until the report changes. On profile switch or shutdown invalidate asynchronous work, cancel the frame and audio scheduling, close audio, delete buffers/textures, revoke download object URLs and release report-derived references. Handle volume changes with gain ramps. Build strict-mode setup/cleanup as repeatable operations. Defer receipt JSON serialization until requested and draw only one export surface at a time.
- **Integration.** Keep the `ExperienceSource` API and the CheckIn → Scanning → Story → Closed boundary in `App`. `buildStory` remains the only scene-selection policy. Start transport once the validated report is accepted. Attach the receipt as a pause reason and restore focus on close. Preserve the demo switcher and source authorization. A switched profile gets its own seeded stage and cancels the previous one. Preserve Studio colorway, formats, caption and explicit privacy options. Keep the local close endpoint and closed notice, and dispose the client before/while the server exits. The initial demo compile should emit the five signed-off fictional DTOs as local per-profile assets to eliminate runtime synthetic-log aggregation.

## Share rendering and asset provenance

**Assumed.** Keep the poster's existing primitive scene graph and projection boundary. Tighten the renderer input to fields actually drawn. Pre-aggregate eligible rhythm observations into unlabeled, normalized geometry whose source dates, event timestamps, paths, project names, receipt identifiers and cost never reach the default output or its alt/caption text. Use a separate authored empty composition when rhythm is absent. Protect sparse data from apparent precision. Add sensitive options explicitly and test both projected and rendered output. The Studio preview, PNG, SVG, alt text and caption should all use the same share-safe input.

```ts
interface ShareRenderInput {
  data: PublicShareCardData;
  layout: 'story' | 'feed' | 'square' | 'link';
  colorway: ColorwayId;
  seed: string;
  renderVersion: number;
}

interface ShareRenderer {
  prepare(input: ShareRenderInput): Promise<PosterScene>;
  png(scene: PosterScene): Promise<Blob>;
  svg(scene: PosterScene): Blob;
}
```

| Layout | Pixel dimensions | RGBA backing store |
| --- | ---: | ---: |
| Story | 1080×1920 | 8.29 MB |
| Feed | 1080×1350 | 5.83 MB |
| Square | 1080×1080 | 4.67 MB |
| Link | 1200×630 | 3.02 MB |

Render one fixed sRGB Canvas2D at 1×, independent of device scale, viewport, system clock, locale and previous playback. Explicitly load the bundled faces and required glyph ranges before layout. Embed the approved font subset in standalone SVG exports, or generate outlines from the same licensed sources if the creative direction needs portable vector geometry. Preview can use the same Canvas scene scaled with CSS and a DOM accessible name. Fixed inputs and pinned fonts make the layout repeatable. Canvas text rasterization and PNG encoding vary between browsers and operating systems. Test byte identity on one pinned environment and visual equivalence across engines. If cross-browser byte identity becomes a requirement, a fully specified font/shaping/raster/PNG path needs its own budget and CSP evaluation. Keep the aspect and layout naming consistent with the actual pixels.

Track asset path, authored source/version, subset settings, glyph coverage, source URL, license, SHA-256 and attribution in `THIRD_PARTY_LICENSES.md` or a checked-in asset manifest. Package OFL license texts with font files and respect reserved font names on modifications. Use one hero subset plus one legible text face if the chosen identity allows it, and keep bundled glyphs for any supported handle language. Synthetic score code stays under the project license and uses no downloaded samples. If a later score needs samples, document the original source and redistribution license, trim and encode the stems, add only the required MIME allowlist entry for a same-origin `fetch`/`decodeAudioData` path, and account for decoded PCM. The server currently serves neither WAV nor compressed audio file extensions. [Current static MIME allowlist](../../src/cli/server.ts) · [Current asset notices](../../THIRD_PARTY_LICENSES.md) · [Bricolage Grotesque license](https://fontsource.org/fonts/bricolage-grotesque/about)

## Release gates

**Assumed.** Use the current unit and packed-CLI suites as the regression boundary. Add deterministic, fake-clock tests for eligibility (including all five fixtures and empty), phase edges, same-tick competing inputs, hold/release, audio on/off and clock rebasing, rapid replay/back/seek, interleaved pause reasons, and hide/restore. Validate async cancellation and disposal by counting scheduled voices, active animations, observers and object URLs. Test dimensions and text privacy at the serialized scene and artifact levels. Decode PNGs to check dimensions and use repeated exports on a pinned Chromium/font environment.

For Playwright visual regression, freeze at enter, pre-cut, cross-scene midpoint, hold and Studio for each fixture at 1440×900 and 390×844. Exercise reduced motion, keyboard-only focus and 200% text zoom. Test Chromium, Firefox and WebKit for behavior and basic rendered output, and sample real mobile at 60 Hz and 120 Hz. Use a reference trace on a pinned runner for hard frame and memory gates. Track compositor/long-task/GC evidence alongside JS cost. A high-refresh runner should treat an 8.33 ms cadence as a real device check. On variable hosted runners, use deterministic JS/module budgets as hard limits and compare performance to a calibrated reference before failing a release.

| Metric | Proposed gate |
| --- | --- |
| Local initial JS gzip | ≤115 kB total, with timeline + renderer glue ≤12 kB added. Keep demo fixtures/loaders and any optional GL off the initial path. |
| Demo entry JS gzip | ≤120 kB excluding the selected synthetic report data. ≤155 kB compressed JS + data through the first scene. |
| Optional WebGL | ≤8 kB gzip for deferred shader + raw binding code. Ship only when a scene demonstrates a measured need. |
| CSS and first-scene fonts | ≤15 kB gzip CSS and ≤100 kB WOFF2 actually requested for the first scene. |
| Frame work p95 | ≤8 ms at 60 Hz and ≤4 ms at 120 Hz for main-thread frame work, with art submission ≤3 and ≤2 ms respectively. |
| Frame delivery | On calibrated runners, p95 rAF gap ≤17.5 ms at 60 Hz and ≤9 ms at 120 Hz. ≤1 dropped refresh per 100 frames through the most expensive cut. No ≥50 ms task during playback and no uncontrolled layout shift. |
| Memory | ≤30 MB V8 live heap after theme/profile settles on the largest fixture, ≤60 MB allocation peak during normal playback, ≤16 MiB explicitly owned art surfaces and textures on the mobile tier, plus one ≤8.3 MB export backing surface. After 10 replay/switch cycles and GC, live heap rises ≤5 MB. |
| Score sync | Engine/rebase drift ≤1 display period against the mapped audio clock. On real hardware, check audible alignment with display latency and headphone/speaker routing, target absolute skew ≤35 ms during marked cue beats. |
| Network and CSP | 0 external requests, 0 violations during production feature paths, 0 added runtime CLI dependencies. Keep negative controls in the research harness. |

## Privacy audit

**Verified.** The existing localhost boundary delivers a validated browser DTO and serves bundled assets. The production build tests intercept and count cross-origin attempts. The proposed primitives themselves have no external dependencies. Our native rendering and audio probes ran under the exact production CSP with zero external request attempts. The prototype fetched only its own JS/CSS/font/fixture and the deliberately blocked cases never reached a remote server. GLSL compilation is regular WebGL, distinct from JS source evaluation. OffscreenCanvas on the main thread works without a worker. The worker negative control tests the explicit `worker-src 'none'` boundary. The `media-src 'none'` control blocked a media element and a real oscillator played without media fetch. [Server headers](../../src/cli/server.ts) · [Packed flow assertions](../../test/e2e-packed.test.ts) · [CSP Level 3](https://www.w3.org/TR/CSP3/)

**Assumed.** Limit production requests to the existing loopback API and bundled same-origin assets. Load assets by fixed URL or a Vite import and keep shaders, style definitions and score tables in the bundle. CSP is a defense in depth. Audit the packed build for cross-origin destinations and exercise sound, all branches, every fixture and SVG/PNG downloads under an exact-header egress guard. Share using a local Blob download. Keep linkable identifiers and sensitive fields out of the poster export model. **Retain the current CSP directives.**

## Risks and validation boundaries

| Risk | Proof needed before the full production pass |
| --- | --- |
| Parallel clocks and stale audio after transport commands | Run the two-scene slice on real speakers and headphones. Trace pause, in-flight cut reversal, visibility change and profile switch while a cue is pending. Match output timestamps to the visual cue and assert old generations stop. |
| Main-thread startup and snapshot spikes | Remove duplicate fixture generation before tuning shot details. Compare the two-scene slice with capture disabled and enabled. Budget the highest pixel count and slowest supported refresh target. |
| Layout work from typography, text overflow and sparse data | Test all five fixtures, empty output, long titles, expanded text and a real 390 px phone. Keep reduced-motion visual frames deliberate and give focus an explicit owner through a morph. |
| Share output drift and sensitive fields | Test signed reports and opted-in versus default data with sentinel values, dimensions and font coverage. Compare exports on multiple engines and a clean offline viewer. |
| GPU and browser behavior | Establish hardware and browser fallback coverage with WebKit, Firefox and physical 60/120 Hz devices before committing a GL-only shot or claiming mobile battery and sync performance. The probes measured one Chromium host. |

## Reproduce

Run from the repository root. The experiment installs pinned packages into the prototype's own ignored `node_modules` without editing the project manifests. The measured font was `bricolage-grotesque-latin-standard-normal.woff2`, SHA-256 `a756882d8a7802ebd4663b4544a62ebedafc7227c1c159ab95eea61393af3f8e`. The artifacts use synthetic reports only.

```sh
npm run build:demo
npm run build
node production/engineering/baseline.mjs
node production/engineering/baseline.mjs --checks
python production/engineering/focus_trace.py production/baseline/1440x900-chromium-trace.json.gz production/baseline/390x844-chromium-trace.json.gz
npm install --prefix prototypes/engineering --no-save --no-package-lock --ignore-scripts motion@14.14.0 gsap@3.15.1 ogl@1.0.11 regl@2.1.1 @fontsource-variable/bricolage-grotesque@5.3.0
node production/engineering/benchmark.mjs
npx vite --config vite.config.ts --port 5315 --strictPort
```

Open `/prototypes/engineering/index.html?case=canvas&count=4096&hz=120` on the Vite server and run the benchmark. The interactive dev server serves the fixture locally. The production harness supplies the strict header for CSP tests. This checkout had another Vite server on port 5314 during the experiment, so the port 5315 smoke test used Vite's `--bypass-lock` flag. It returned HTTP 200 for the page, JS module and fixture. The benchmark and baseline harnesses closed their servers in `finally`, and the port 5315 server was stopped after the smoke test.
