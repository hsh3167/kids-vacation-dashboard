/**
 * Tactile Web Audio synthesizer & Korean TTS voice announcer.
 * Zero external audio dependencies — works 100% offline on Galaxy Tab.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.voiceEnabled = true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = Boolean(enabled);
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, startOffset, duration, type = 'sine', volume = 0.14, slideTo = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    this._tone(520, 0, 0.09, 'triangle', 0.12, 740);
  }

  playUncheck() {
    this._tone(420, 0, 0.09, 'sine', 0.08, 300);
  }

  playCheck(combo = 1) {
    const boost = Math.min(combo, 8) * 28;
    this._tone(523.25 + boost, 0, 0.12, 'triangle', 0.14);
    this._tone(659.25 + boost, 0.065, 0.16, 'triangle', 0.15);
  }

  playPetTap() {
    this._tone(620, 0, 0.08, 'sine', 0.12, 880);
    this._tone(880, 0.07, 0.14, 'triangle', 0.13, 1046);
  }

  playBlockClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, i * 0.07, 0.22, 'triangle', 0.15);
    });
  }

  playFanfare() {
    const seq = [
      { f: 523.25, t: 0.0, d: 0.14 },
      { f: 659.25, t: 0.1, d: 0.14 },
      { f: 783.99, t: 0.2, d: 0.16 },
      { f: 1046.5, t: 0.32, d: 0.38 },
      { f: 783.99, t: 0.48, d: 0.14 },
      { f: 1046.5, t: 0.6, d: 0.45 },
    ];
    seq.forEach((s) => {
      this._tone(s.f, s.t, s.d, 'triangle', 0.16);
      this._tone(s.f * 0.5, s.t, s.d, 'sine', 0.07);
    });
  }

  playGachaSpin() {
    const ticks = [440, 494, 554, 622, 698, 784, 880, 1046.5];
    ticks.forEach((f, i) => {
      this._tone(f, i * 0.065, 0.09, 'triangle', 0.12);
    });
  }

  playAlarm() {
    [0, 0.32, 0.64].forEach((offset) => {
      this._tone(880, offset, 0.15, 'sine', 0.16);
      this._tone(1174.66, offset + 0.12, 0.18, 'triangle', 0.16);
    });
  }

  playError() {
    this._tone(260, 0, 0.12, 'sawtooth', 0.07, 190);
    this._tone(190, 0.12, 0.14, 'sawtooth', 0.07, 150);
  }

  speak(text) {
    if (this.muted || !this.voiceEnabled) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ko-KR';
      utter.rate = 1.02;
      utter.pitch = 1.12;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech errors on restricted devices
    }
  }
}

export const sound = new SoundEngine();
