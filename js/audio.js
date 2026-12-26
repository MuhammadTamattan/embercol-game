/* ==========================================================================
   EMBER COLLIMATOR (G1582) — Procedural Blacksmith Audio Engine
   Uses Web Audio API with zero external asset dependencies & safe fallback.
   ========================================================================== */
(function (global) {
  'use strict';

  class ForgeAudio {
    constructor() {
      this.ctx = null;
      this.sfxEnabled = true;
      this.musicEnabled = true;
      this.noiseBuffer = null;

      this.ambienceNodes = null;
      this.ambienceGain = null;
      this.lastGearSoundTime = 0;
      this.lastWidthSoundTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.noiseBuffer = this._createNoiseBuffer(2.0);
        this._setupAmbience();
      } catch (err) {
        this.ctx = null;
      }
    }

    unlock() {
      if (!this.ctx) this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._updateAmbienceGain();
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      this._updateAmbienceGain();
    }

    _createNoiseBuffer(seconds) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * seconds);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Brown-ish warm furnace noise
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.8;
      }
      return buffer;
    }

    _setupAmbience() {
      if (!this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;

      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(0.0, now);
      masterGain.connect(this.ctx.destination);
      this.ambienceGain = masterGain;

      // Furnace fire rumble (filtered noise)
      const fireSrc = this.ctx.createBufferSource();
      fireSrc.buffer = this.noiseBuffer;
      fireSrc.loop = true;

      const fireFilter = this.ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.setValueAtTime(210, now);

      const fireGain = this.ctx.createGain();
      fireGain.gain.setValueAtTime(0.18, now);

      // Slow bellows breathing LFO modulating fire volume
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.22, now);
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(0.045, now);
      lfo.connect(lfoGain);
      lfoGain.connect(fireGain.gain);

      fireSrc.connect(fireFilter);
      fireFilter.connect(fireGain);
      fireGain.connect(masterGain);

      // Deep metallic anvil/forge harmonic drone
      const droneOsc = this.ctx.createOscillator();
      droneOsc.type = 'triangle';
      droneOsc.frequency.setValueAtTime(55, now); // Low A1
      const droneFilter = this.ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(140, now);
      const droneGain = this.ctx.createGain();
      droneGain.gain.setValueAtTime(0.055, now);

      droneOsc.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(masterGain);

      fireSrc.start(now);
      lfo.start(now);
      droneOsc.start(now);

      this.ambienceNodes = { fireSrc, lfo, droneOsc };
      this._updateAmbienceGain();
    }

    _updateAmbienceGain() {
      if (!this.ctx || !this.ambienceGain) return;
      const target = this.musicEnabled ? 0.55 : 0.0;
      const now = this.ctx.currentTime;
      this.ambienceGain.gain.cancelScheduledValues(now);
      this.ambienceGain.gain.setTargetAtTime(target, now, 0.25);
    }

    _canPlaySfx() {
      this.unlock();
      return Boolean(this.ctx && this.sfxEnabled && this.ctx.state === 'running');
    }

    playSelect() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.07);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playGearTick(coupledCount = 1) {
      if (!this._canPlaySfx()) return;
      const nowMs = performance.now();
      if (nowMs - this.lastGearSoundTime < 65) return;
      this.lastGearSoundTime = nowMs;

      const coupled = coupledCount > 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = coupled ? 'sawtooth' : 'square';
      const baseFreq = coupled ? 165 : 210;
      osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.045);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620 + (coupledCount - 1) * 70, now);
      filter.Q.setValueAtTime(2.5, now);

      gain.gain.setValueAtTime(coupled ? 0.09 : 0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);

      // Add deeper brass gear-train harmonic when 3+ coupled gears mesh together
      if (coupledCount >= 3) {
        const subOsc = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(110, now);
        subOsc.frequency.exponentialRampToValueAtTime(64, now + 0.065);
        subGain.gain.setValueAtTime(0.055, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        subOsc.connect(subGain);
        subGain.connect(this.ctx.destination);
        subOsc.start(now);
        subOsc.stop(now + 0.075);
      }
    }

    playWidthAdjust(narrower, normWidth = 0.5) {
      if (!this._canPlaySfx()) return;
      const nowMs = performance.now();
      if (nowMs - this.lastWidthSoundTime < 75) return;
      this.lastWidthSoundTime = nowMs;

      const now = this.ctx.currentTime;
      const focusBoost = (1 - Math.max(0, Math.min(1, normWidth))) * 550;
      // Bellows air hiss + slit-focus pitch glide
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime((narrower ? 850 : 480) + focusBoost, now);
        filter.frequency.exponentialRampToValueAtTime((narrower ? 1450 : 320) + focusBoost, now + 0.09);
        filter.Q.setValueAtTime(3.2, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.11);
      }
    }

    playBeamTest() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      // Energetic plasma-ember surge
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.55);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(650, now + 0.55);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    }

    playAlignSuccess() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880]; // A major resonant anvil chime
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.065;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    }

    playAlignFail() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.24);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    playDraftWarning() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;
      // Low bellows warning horn double-pulse
      [0, 0.22].forEach((offset) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + offset;
        osc.frequency.setValueAtTime(145, t);
        osc.frequency.linearRampToValueAtTime(118, t + 0.16);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.19);
      });
    }

    playDraftGust() {
      if (!this._canPlaySfx() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.55);
      filter.Q.setValueAtTime(1.8, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.62);
    }

    playLevelComplete() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const chord = [293.66, 369.99, 440, 587.33, 739.99]; // D major forge fanfare
      chord.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        const t = now + i * 0.08;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 1.2);
      });
    }
  }

  global.EmberCollimator = global.EmberCollimator || {};
  global.EmberCollimator.ForgeAudio = ForgeAudio;
})(window);

