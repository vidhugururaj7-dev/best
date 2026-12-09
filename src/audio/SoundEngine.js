export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.filter = null;
    this.oscMain = null;
    this.oscFifth = null;
    this.oscSub = null;
    this.noiseBuffer = null;
  }

  _init() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 260;
    this.filter.Q.value = 2.4;

    this.oscMain = this.ctx.createOscillator();
    this.oscMain.type = 'sawtooth';
    this.oscMain.frequency.value = 55;

    this.oscFifth = this.ctx.createOscillator();
    this.oscFifth.type = 'triangle';
    this.oscFifth.frequency.value = 82.4;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = 'sine';
    this.oscSub.frequency.value = 27.5;

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;

    const fifthGain = this.ctx.createGain();
    fifthGain.gain.value = 0.35;

    this.oscMain.connect(this.filter);
    this.oscFifth.connect(fifthGain).connect(this.filter);
    this.oscSub.connect(subGain).connect(this.filter);
    this.filter.connect(this.masterGain).connect(this.ctx.destination);

    this.oscMain.start();
    this.oscFifth.start();
    this.oscSub.start();

    // Pre-generate 1.5s noise buffer for boom impact texture
    const length = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  async toggle() {
    if (!this.ctx) {
      this._init();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.085 : 0, now, 0.25);
    return this.enabled;
  }

  update(simState) {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const baseFreq = 46 + simState.handHeightNorm * 68;
    const energyBoost =
      (simState.gesture === 'fist' ? 360 : 0) +
      (simState.gesture === 'pinch' ? 220 : 0) +
      simState.burstEnergy * 620;
    const cutoff = Math.min(2600, 140 + simState.scale * 240 + energyBoost);

    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.12);
    this.oscFifth.frequency.setTargetAtTime(baseFreq * 1.498, now, 0.12);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.14);
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.1);
  }

  triggerBoom(power = 1.0) {
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 1.35);

    gain.gain.setValueAtTime(0.45 * power, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.55);

    // Filtered cosmic shockwave whoosh
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(950, now);
      bp.frequency.exponentialRampToValueAtTime(110, now + 1.2);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * power, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

      noise.connect(bp).connect(nGain).connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 1.3);
    }
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}
