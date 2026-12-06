// src/services/cprMetronome.js
// Audible + visual + haptic beat for CPR chest compressions.
// Uses the Web Audio clock for accurate timing (a plain setInterval drifts and
// gets slowed down by the browser). Works offline: the beep is generated in code.

class CprMetronome {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.beatTimeouts = new Set();
    this.running = false;
    this.interval = 0;
    this.nextBeat = 0;
    this.onBeat = null;
  }

  isRunning() {
    return this.running;
  }

  now() {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  start(bpm = 105, onBeat = null) {
    this.stop();
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (AudioCtx) {
      try {
        this.ctx = this.ctx || new AudioCtx();
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch {
        this.ctx = null; // fall back to visual + vibration only
      }
    }

    this.running = true;
    this.interval = 60 / bpm;
    this.onBeat = onBeat;
    this.nextBeat = this.now() + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  // Look ahead ~120 ms and schedule every beat that falls inside that window
  schedule() {
    while (this.running && this.nextBeat < this.now() + 0.12) {
      const at = this.nextBeat;
      this.playClick(at);
      const delayMs = Math.max(0, (at - this.now()) * 1000);
      const id = setTimeout(() => {
        this.beatTimeouts.delete(id);
        if (!this.running) return;
        if (this.onBeat) this.onBeat();
        if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(30);
      }, delayMs);
      this.beatTimeouts.add(id);
      this.nextBeat += this.interval;
    }
  }

  playClick(when) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.9, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(when);
    osc.stop(when + 0.1);
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.beatTimeouts.forEach((id) => clearTimeout(id));
    this.beatTimeouts.clear();
  }
}

export const cprMetronome = new CprMetronome();
