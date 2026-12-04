import { createMixer } from './audio.js';

const leadTime = 0.045;

export class Transport {
  constructor(score) {
    this.score = score;
    this.cursor = 0;
    this.entryFloor = 0;
    this.displayCursor = 0;
    this.level = 1;
    this.muted = true;
    this.playing = false;
    this.busy = false;
  }

  wallTime() { return performance.now() / 1000; }

  time() {
    const time = this.context?.currentTime ?? this.wallTime();
    return this.playing ? Math.min(this.score.duration, this.cursor + Math.max(0, time - this.anchor)) : this.cursor;
  }

  view() {
    const time = this.time();
    let position = time;
    let ready = true;
    if (this.playing && this.context && !this.muted) {
      const timestamp = this.context.getOutputTimestamp?.();
      const presentation = timestamp?.performanceTime > 0
        ? Math.min(this.context.currentTime, timestamp.contextTime + (performance.now() - timestamp.performanceTime) / 1000)
        : this.context.currentTime;
      ready = presentation >= this.anchor;
      position = Math.min(time, this.cursor + Math.max(0, presentation - this.anchor));
      position = Math.max(position, this.displayCursor);
    }
    this.displayCursor = position;
    const scene = this.score.scenes.findLastIndex(cue => position >= cue.time);
    if (position >= this.score.duration && this.playing) this.pause(this.score.duration);
    return { scene, position, revealed: ready && position >= this.score.scenes[scene].reveal };
  }

  async enable() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return false;
    this.busy = true;
    let context;
    let timer;
    try {
      context = this.context ?? new Audio();
      // resume() must be reached in the initiating click/keydown.
      await Promise.race([
        context.resume(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Audio unavailable')), 600); }),
      ]);
      if (context.state !== 'running') throw new Error('Audio unavailable');
      if (!this.context) {
        const mixer = createMixer(context, this.score, this.level);
        const position = this.time();
        const wasPlaying = this.playing;
        this.pause(position);
        this.context = context;
        this.mixer = mixer;
        context.addEventListener('statechange', () => {
          if (context === this.context && context.state !== 'running') this.pause();
        });
        this.muted = false;
        if (wasPlaying && !document.hidden) this.start();
      }
      this.setMute(false);
      return true;
    } catch {
      if (context && context !== this.context) void context.close().catch(() => {});
      return false;
    } finally {
      clearTimeout(timer);
      this.busy = false;
    }
  }

  start() {
    if (this.playing || document.hidden) return;
    if (this.cursor === this.score.duration) this.cursor = this.entryFloor = 0;
    this.displayCursor = this.cursor;
    this.anchor = this.context ? this.context.currentTime + leadTime : this.wallTime();
    this.playing = true;
    if (!this.mixer) return;
    this.segment = this.mixer.passage(this.anchor);
    this.next = this.score.events.findIndex(event => event.time >= this.entryFloor);
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 35);
  }

  schedule() {
    const now = this.context.currentTime;
    const { events } = this.score;
    while (this.next < events.length) {
      const event = events[this.next];
      const at = this.anchor + event.time - this.cursor;
      if (at > now + 0.24) break;
      this.next++;
      const when = Math.max(at, this.anchor, now);
      if (when - at < event.duration) this.segment.play(event, when, when - at);
    }
  }

  pause(position = this.viewPosition()) {
    this.cursor = position;
    this.displayCursor = position;
    this.playing = false;
    clearInterval(this.timer);
    this.segment?.stop();
    this.segment = null;
  }

  viewPosition() { return this.muted || !this.context ? this.time() : this.displayCursor; }

  seek(scene) {
    const cue = this.score.scenes[scene];
    if (!cue) return;
    const wasPlaying = this.playing;
    this.entryFloor = cue.time;
    this.pause(cue.time);
    if (wasPlaying) this.start();
  }

  setMute(muted) {
    this.muted = muted;
    this.mixer?.setLevel(muted ? 0 : this.level);
  }

  setLevel(level) {
    this.level = level;
    this.setMute(this.muted);
  }

  useSilentClock() {
    this.pause();
    const context = this.context;
    this.context = this.mixer = null;
    this.muted = true;
    if (context) void context.close().catch(() => {});
  }
}
