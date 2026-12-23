// Procedural Web Audio API synthesizer for Tiny Ascent.
// Produces tactile toy-plastic snaps, slips, chalk puffs, birds, critters,
// wind/storm ambience, thunder, falling whistle, dino snores, roar, and fanfare.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.masterVolume = 0.72;
    this.sfxVolume = 0.85;
    this.fallOsc = null;
    this.fallGain = null;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.windGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.windGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Reusable 2s white-ish noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8 + white * 0.25;
    }

    // Continuous looping wind bed
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 1.4;
    this.windGain.gain.value = 0.0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    windSrc.start();

    this.initialized = true;
    this.applySettings({
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      muted: this.muted,
    });
  }

  applySettings({ masterVolume, sfxVolume, muted }) {
    if (Number.isFinite(masterVolume)) this.masterVolume = masterVolume;
    if (Number.isFinite(sfxVolume)) this.sfxVolume = sfxVolume;
    if (typeof muted === 'boolean') this.muted = muted;
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
  }

  updateWind(intensity = 0, stormAmt = 0) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const targetGain = Math.min(0.32, 0.015 + intensity * 0.08 + stormAmt * 0.14);
    const freq = 260 + intensity * 260 + stormAmt * 380;
    this.windGain.gain.setTargetAtTime(targetGain, now, 0.18);
    this.windFilter.frequency.setTargetAtTime(freq, now, 0.2);
  }

  _tone(type, freqStart, freqEnd, dur, gainVal = 0.14, delay = 0) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noiseBurst(dur, filterFreq, gainVal = 0.12, type = 'bandpass', delay = 0) {
    if (!this.initialized || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.8, dur);
  }

  playSnap(isGold = false) {
    this._tone('triangle', isGold ? 660 : 380, isGold ? 980 : 540, 0.075, isGold ? 0.15 : 0.09);
    if (isGold) this._tone('sine', 1320, 1580, 0.14, 0.09, 0.04);
  }

  playSlip() {
    this._tone('sine', 640, 290, 0.14, 0.075);
  }

  playChalk() {
    this._noiseBurst(0.22, 2200, 0.16, 'highpass');
    this._tone('sine', 420, 560, 0.1, 0.06);
  }

  playLunge() {
    this._noiseBurst(0.14, 900, 0.12, 'bandpass');
    this._tone('triangle', 220, 520, 0.13, 0.11);
  }

  playLedgeChime() {
    this._tone('triangle', 523.25, 523.25, 0.25, 0.13, 0);
    this._tone('triangle', 659.25, 659.25, 0.28, 0.13, 0.09);
    this._tone('triangle', 783.99, 783.99, 0.42, 0.15, 0.18);
  }

  playBirdCall() {
    this._tone('sawtooth', 1480, 920, 0.22, 0.075);
    this._tone('sawtooth', 1360, 860, 0.18, 0.06, 0.16);
  }

  playCritterChitter() {
    this._tone('square', 720, 1120, 0.07, 0.045, 0);
    this._tone('square', 880, 620, 0.08, 0.045, 0.08);
    this._tone('square', 960, 1280, 0.07, 0.045, 0.16);
  }

  playRivalWhistle() {
    this._tone('sine', 660, 990, 0.14, 0.09, 0);
    this._tone('sine', 990, 740, 0.16, 0.08, 0.14);
  }

  playHit() {
    this._noiseBurst(0.14, 420, 0.22, 'lowpass');
    this._tone('sawtooth', 190, 72, 0.18, 0.18);
  }

  playKick() {
    this._tone('triangle', 290, 610, 0.09, 0.14);
    this._noiseBurst(0.08, 1200, 0.1, 'bandpass');
  }

  playThunder(intensity = 0.8) {
    this._noiseBurst(1.6, 180, 0.26 * intensity, 'lowpass');
    this._tone('sawtooth', 72, 34, 0.9, 0.09 * intensity);
  }

  setFallWhistle(active, speed = 0) {
    if (!this.initialized || this.muted) {
      this.stopFallWhistle();
      return;
    }
    if (active) {
      if (!this.fallOsc) {
        this.fallOsc = this.ctx.createOscillator();
        this.fallGain = this.ctx.createGain();
        this.fallOsc.type = 'sine';
        this.fallOsc.frequency.value = 900;
        this.fallGain.gain.value = 0.0001;
        this.fallOsc.connect(this.fallGain);
        this.fallGain.connect(this.sfxGain);
        this.fallOsc.start();
      }
      const freq = Math.max(190, 940 - speed * 14);
      this.fallOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
      this.fallGain.gain.setTargetAtTime(0.055, this.ctx.currentTime, 0.05);
    } else {
      this.stopFallWhistle();
    }
  }

  stopFallWhistle() {
    if (this.fallOsc) {
      try {
        this.fallGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
        const o = this.fallOsc;
        setTimeout(() => { try { o.stop(); } catch {} }, 120);
      } catch {}
      this.fallOsc = null;
      this.fallGain = null;
    }
  }

  playImpact() {
    this.stopFallWhistle();
    this._noiseBurst(0.26, 520, 0.3, 'lowpass');
    this._tone('triangle', 150, 48, 0.22, 0.22);
    // Comedic plastic scatter clatter
    this._tone('triangle', 760, 420, 0.05, 0.07, 0.08);
    this._tone('triangle', 580, 340, 0.05, 0.06, 0.14);
    this._tone('triangle', 840, 500, 0.05, 0.05, 0.2);
  }

  playUpgrade() {
    this._tone('triangle', 440, 660, 0.1, 0.13, 0);
    this._tone('triangle', 660, 880, 0.18, 0.14, 0.08);
  }

  playFootstep(loud = false) {
    if (loud) {
      this._noiseBurst(0.09, 980, 0.14, 'bandpass');
      this._tone('triangle', 180, 110, 0.06, 0.08);
    } else {
      this._noiseBurst(0.04, 1600, 0.035, 'highpass');
    }
  }

  playSnore() {
    this._noiseBurst(0.95, 190, 0.12, 'lowpass');
    this._tone('sawtooth', 62, 46, 0.85, 0.055);
  }

  playSwordGrab() {
    this._tone('sine', 1046, 1568, 0.28, 0.13, 0);
    this._tone('triangle', 1318, 1976, 0.34, 0.09, 0.06);
  }

  playSwordPlace() {
    this._tone('triangle', 880, 1180, 0.18, 0.12, 0);
    this._noiseBurst(0.12, 2400, 0.12, 'bandpass', 0.02);
  }

  playPoke() {
    this._tone('sawtooth', 320, 880, 0.14, 0.16, 0);
    this._tone('sine', 960, 380, 0.22, 0.14, 0.08);
  }

  playDinoRoar() {
    this._noiseBurst(1.1, 460, 0.34, 'lowpass');
    this._tone('sawtooth', 145, 58, 0.95, 0.26, 0);
    this._tone('square', 92, 44, 0.8, 0.14, 0.05);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this._tone('triangle', f, f, idx === notes.length - 1 ? 0.72 : 0.24, 0.15, idx * 0.11);
    });
  }
}
