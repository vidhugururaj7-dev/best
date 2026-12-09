class LowPassFilter {
  constructor(alpha, initVal = 0) {
    this.y = initVal;
    this.s = initVal;
    this.initialized = false;
    this.alpha = alpha;
  }

  filterWithAlpha(value, alpha) {
    this.alpha = alpha;
    if (!this.initialized) {
      this.s = value;
      this.initialized = true;
    } else {
      this.s = alpha * value + (1 - alpha) * this.s;
    }
    this.y = value;
    return this.s;
  }

  lastRaw() {
    return this.y;
  }

  reset() {
    this.initialized = false;
  }
}

/**
 * One Euro Filter (Casiez et al., CHI 2012) for low-latency jitter-free tracking.
 */
export class OneEuroFilter {
  constructor({ minCutoff = 1.4, beta = 0.08, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.x = new LowPassFilter(1);
    this.dx = new LowPassFilter(1);
    this.lastTime = null;
  }

  _alpha(cutoff, dt) {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / Math.max(dt, 1e-4));
  }

  filter(value, timestampSec) {
    if (this.lastTime === null) {
      this.lastTime = timestampSec;
      return this.x.filterWithAlpha(value, 1.0);
    }

    const dt = Math.max(timestampSec - this.lastTime, 1 / 240);
    this.lastTime = timestampSec;

    const dValue = this.x.initialized ? (value - this.x.lastRaw()) / dt : 0;
    const edValue = this.dx.filterWithAlpha(dValue, this._alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.x.filterWithAlpha(value, this._alpha(cutoff, dt));
  }

  reset() {
    this.x.reset();
    this.dx.reset();
    this.lastTime = null;
  }
}

/**
 * Smooths 21 3D hand landmarks using independent One Euro filters per axis.
 */
export class HandLandmarkSmoother {
  constructor(options = {}) {
    this.options = options;
    this.filters = Array.from({ length: 21 }, () => ({
      x: new OneEuroFilter(options),
      y: new OneEuroFilter(options),
      z: new OneEuroFilter(options),
    }));
  }

  smooth(landmarks, timestampSec) {
    return landmarks.map((lm, i) => {
      const f = this.filters[i];
      return {
        x: f.x.filter(lm.x, timestampSec),
        y: f.y.filter(lm.y, timestampSec),
        z: f.z.filter(lm.z ?? 0, timestampSec),
      };
    });
  }

  reset() {
    for (const f of this.filters) {
      f.x.reset();
      f.y.reset();
      f.z.reset();
    }
  }
}
