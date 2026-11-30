(function (global) {
  "use strict";

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    tone(freqStart, freqEnd, duration, type = "triangle", gainPeak = 0.16) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    noise(duration, filterFreq = 900, gainPeak = 0.18) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    }

    jump() {
      this.tone(240, 520, 0.11, "sine", 0.1);
    }

    land() {
      this.noise(0.05, 420, 0.08);
    }

    dodge() {
      this.tone(560, 220, 0.12, "triangle", 0.11);
    }

    pickup() {
      this.tone(420, 880, 0.14, "sine", 0.14);
    }

    throwWeapon() {
      this.tone(360, 170, 0.1, "sawtooth", 0.09);
    }

    hit() {
      this.noise(0.08, 1700, 0.18);
      this.tone(240, 80, 0.09, "square", 0.12);
    }

    heavyHit() {
      this.noise(0.18, 1200, 0.28);
      this.tone(180, 42, 0.22, "sawtooth", 0.22);
    }

    specialCharge(legendId) {
      if (legendId === "beerus") {
        this.tone(140, 95, 0.26, "sine", 0.14);
      } else if (legendId === "kira") {
        this.tone(110, 72, 0.42, "triangle", 0.16);
      } else if (legendId === "sasuke" || legendId === "killua") {
        this.noise(0.18, 3200, 0.14);
        this.tone(640, 980, 0.16, "sawtooth", 0.09);
      } else {
        this.tone(220, 620, 0.26, "sine", 0.14);
      }
    }

    specialFire(legendId) {
      if (legendId === "goku" || legendId === "vegeta") {
        this.noise(0.38, 1800, 0.26);
        this.tone(480, 130, 0.42, "sawtooth", 0.18);
      } else if (legendId === "beerus") {
        this.tone(180, 52, 0.34, "sawtooth", 0.18);
        this.noise(0.28, 700, 0.18);
      } else if (legendId === "kira") {
        this.tone(92, 42, 0.5, "sawtooth", 0.22);
        this.noise(0.26, 600, 0.2);
      } else if (legendId === "luffy") {
        this.tone(320, 740, 0.1, "sine", 0.14);
        this.noise(0.2, 1600, 0.2);
      } else if (legendId === "sasuke" || legendId === "killua") {
        this.noise(0.22, 3800, 0.22);
        this.tone(860, 240, 0.2, "square", 0.15);
      } else {
        this.noise(0.24, 1500, 0.22);
        this.tone(340, 90, 0.25, "sawtooth", 0.17);
      }
    }

    deathnoteKill() {
      this.tone(160, 48, 0.55, "sawtooth", 0.26);
      this.noise(0.4, 520, 0.28);
    }

    hakaiBurst() {
      this.noise(0.36, 950, 0.3);
      this.tone(150, 36, 0.38, "sawtooth", 0.24);
    }

    ko() {
      this.noise(0.45, 700, 0.34);
      this.tone(320, 40, 0.45, "sawtooth", 0.24);
    }

    victory() {
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((n, idx) => {
        setTimeout(() => this.tone(n, n * 1.01, 0.24, "triangle", 0.15), idx * 95);
      });
    }
  }

  global.BrawlAudio = new SoundFX();
})(window);
