import * as THREE from 'three';

export const GESTURE_MODE = {
  idle: 0,
  open: 1,
  fist: 2,
  pinch: 3,
  peace: 4,
  point: 5,
};

export const GESTURE_LABELS = {
  idle: 'Show me your hands.',
  open: 'Galaxy',
  fist: 'Black hole',
  pinch: 'Star stream',
  peace: 'Saturn',
  point: 'Comet',
};

const HYSTERESIS_FRAMES = 4;
const IDLE_DELAY_MS = 3000;
const MORPH_DURATION_SEC = 0.55;

export class GestureController {
  constructor({ onBurst = null } = {}) {
    this.onBurst = onBurst;

    this.committed = 'idle';
    this.candidate = 'idle';
    this.candidateCount = 0;

    // Smooth shader morphing state
    this.modeA = GESTURE_MODE.idle;
    this.modeB = GESTURE_MODE.idle;
    this.blend = 1.0;

    // Spatial targets smoothed every frame
    this.center = new THREE.Vector3();
    this.pointA = new THREE.Vector3();
    this.pointB = new THREE.Vector3();
    this._targetCenter = new THREE.Vector3();
    this._targetA = new THREE.Vector3();
    this._targetB = new THREE.Vector3();

    this.scale = 1.0;
    this.rotation = 0.0;
    this.tilt = 0.0;
    this._targetScale = 1.0;
    this._targetRot = 0.0;
    this._targetTilt = 0.0;

    // Timing / triggers
    this._lastHandSeenAt = 0;
    this._fistEnteredAt = 0;
    this._lastClapAt = 0;
    this._prevTwoHandDist = null;
    this._lastBurstAt = -10000;
    this._bannerUntil = 0;
    this._bannerText = '';
  }

  _toWorld(lm, worldWidth, worldHeight, zOffset = 0) {
    return new THREE.Vector3(
      (0.5 - lm.x) * worldWidth,
      (0.5 - lm.y) * worldHeight,
      zOffset
    );
  }

  _classifySingleHand(lm, worldWidth, worldHeight) {
    const dist2D = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const palmSize = dist2D(0, 9) || 0.001;

    // Finger extension check comparing tip-to-wrist vs PIP-to-wrist distance
    const extended = [
      [8, 6],
      [12, 10],
      [16, 14],
      [20, 18],
    ].map(([tip, pip]) => dist2D(0, tip) > dist2D(0, pip) * 1.05);

    const extCount = extended.filter(Boolean).length;
    const pinchRatio = dist2D(4, 8) / palmSize;

    let gesture = 'open';
    if (pinchRatio < 0.34 && extCount >= 1) {
      gesture = 'pinch';
    } else if (extCount === 0 && pinchRatio > 0.32) {
      gesture = 'fist';
    } else if (extended[0] && extended[1] && !extended[2] && !extended[3]) {
      gesture = 'peace';
    } else if (extended[0] && extCount === 1) {
      gesture = 'point';
    } else if (extCount >= 3) {
      gesture = 'open';
    } else if (extCount === 0) {
      gesture = 'fist';
    }

    const z = THREE.MathUtils.clamp((palmSize - 0.13) * 8.5, -1.0, 1.4);
    const center = this._toWorld(lm[9], worldWidth, worldHeight, z);
    const tip = this._toWorld(lm[8], worldWidth, worldHeight, z);
    const thumbTip = this._toWorld(lm[4], worldWidth, worldHeight, z);
    const pinchMid = new THREE.Vector3().addVectors(thumbTip, tip).multiplyScalar(0.5);

    return { gesture, palmSize, center, tip, thumbTip, pinchMid };
  }

  _commitGesture(nextGesture, nowMs) {
    if (nextGesture === this.committed) {
      this.candidate = nextGesture;
      this.candidateCount = 0;
      return;
    }
    if (nextGesture !== this.candidate) {
      this.candidate = nextGesture;
      this.candidateCount = 1;
      return;
    }

    this.candidateCount += 1;
    if (this.candidateCount < HYSTERESIS_FRAMES) return;

    // Detect fist -> open supernova release
    if (this.committed === 'fist' && nextGesture === 'open' && nowMs - this._fistEnteredAt > 280) {
      this._fireBurst(nowMs, this.center, 1.0, 'Supernova!');
    }
    if (nextGesture === 'fist') {
      this._fistEnteredAt = nowMs;
    }

    // Smooth morph transition from current blended state to new target
    const currentEffectiveMode = this.blend >= 0.5 ? this.modeB : this.modeA;
    this.modeA = currentEffectiveMode;
    this.modeB = GESTURE_MODE[nextGesture];
    this.blend = 0.0;

    this.committed = nextGesture;
    this.candidateCount = 0;
  }

  _fireBurst(nowMs, position, power, label) {
    this._lastBurstAt = nowMs;
    this._bannerText = label;
    this._bannerUntil = nowMs + 1350;
    this.onBurst?.({ position: position.clone(), power, label });
  }

  update(nowMs, dt, trackingFrame, worldWidth, worldHeight, isStarted) {
    let rawGesture = this.committed;
    let twoHandsActive = false;

    if (!isStarted) {
      rawGesture = 'idle';
      this._targetCenter.set(0, 0, 0);
      this._targetScale = 1.0;
      this._targetRot = 0.0;
      this._targetTilt = 0.0;
      this._prevTwoHandDist = null;
    } else if (trackingFrame.source === 'camera') {
      const landmarks = trackingFrame.hands;
      if (landmarks.length > 0) {
        this._lastHandSeenAt = nowMs;
        const parsed = landmarks.map((lm) =>
          this._classifySingleHand(lm, worldWidth, worldHeight)
        );
        const primary = parsed[0];
        rawGesture = primary.gesture;

        this._targetCenter.copy(primary.center);
        this._targetScale = 1.0;
        this._targetRot = 0.0;
        this._targetTilt = 0.0;

        if (rawGesture === 'point') {
          this._targetCenter.copy(primary.tip);
        } else if (rawGesture === 'pinch') {
          // Single-hand lightsaber beam extends dynamically from thumb-index pinch
          this._targetA.copy(primary.pinchMid);
          const beamDir = new THREE.Vector3()
            .subVectors(primary.tip, primary.center)
            .normalize();
          if (beamDir.lengthSq() < 0.01) beamDir.set(0, 1, 0);
          this._targetB.copy(primary.pinchMid).addScaledVector(beamDir, 2.2);
          this._targetA.addScaledVector(beamDir, -0.75);
        }

        if (parsed.length > 1) {
          twoHandsActive = true;
          const secondary = parsed[1];
          const dist = primary.center.distanceTo(secondary.center);

          this._targetCenter.addVectors(primary.center, secondary.center).multiplyScalar(0.5);
          this._targetScale = THREE.MathUtils.clamp(dist / (worldWidth * 0.28), 0.52, 2.65);

          const dx = primary.center.x - secondary.center.x;
          const dy = primary.center.y - secondary.center.y;
          const dz = primary.center.z - secondary.center.z;
          this._targetRot = Math.atan2(dy, dx);
          this._targetTilt = THREE.MathUtils.clamp(dz * 0.55, -0.85, 0.85);

          if (rawGesture === 'pinch' || secondary.gesture === 'pinch') {
            rawGesture = 'pinch';
            this._targetA.copy(primary.pinchMid);
            this._targetB.copy(secondary.pinchMid);
          }

          // Clap detection: two palms approaching rapidly within close proximity
          if (
            this._prevTwoHandDist !== null &&
            dist < worldWidth * 0.14 &&
            this._prevTwoHandDist - dist > worldWidth * 0.045 &&
            nowMs - this._lastClapAt > 950
          ) {
            this._lastClapAt = nowMs;
            this._fireBurst(nowMs, this._targetCenter, 0.72, 'Shockwave!');
          }
          this._prevTwoHandDist = dist;
        } else {
          this._prevTwoHandDist = null;
        }
      } else {
        this._prevTwoHandDist = null;
        if (this._lastHandSeenAt === 0) this._lastHandSeenAt = nowMs;
        if (nowMs - this._lastHandSeenAt >= IDLE_DELAY_MS) {
          rawGesture = 'idle';
          this._targetCenter.set(0, 0, 0);
          this._targetScale = 1.0;
          this._targetRot = 0.0;
          this._targetTilt = 0.0;
        }
      }
    } else if (trackingFrame.source === 'pointer') {
      const p = trackingFrame.pointer;
      const wx = (p.nx - 0.5) * worldWidth;
      const wy = (0.5 - p.ny) * worldHeight;
      this._targetCenter.set(wx, wy, 0);
      this._targetScale = 1.0;
      this._targetRot = (p.nx - 0.5) * 0.6;
      this._targetTilt = (0.5 - p.ny) * 0.35;

      if (p.pinching) {
        rawGesture = 'pinch';
        this._targetA.set(wx - 0.9, wy - 0.35, 0);
        this._targetB.set(wx + 0.9, wy + 0.35, 0);
      } else {
        rawGesture = 'open';
      }
    }

    this._commitGesture(rawGesture, nowMs);

    // Advance smooth morph blend
    if (this.blend < 1.0) {
      this.blend = Math.min(1.0, this.blend + dt / MORPH_DURATION_SEC);
      if (this.blend >= 1.0) {
        this.modeA = this.modeB;
      }
    }

    // Smooth spatial vectors
    const posAlpha = 1 - Math.exp(-dt * 12);
    this.center.lerp(this._targetCenter, posAlpha);
    this.pointA.lerp(this._targetA, posAlpha * 1.15);
    this.pointB.lerp(this._targetB, posAlpha * 1.15);

    const xformAlpha = 1 - Math.exp(-dt * 7.5);
    this.scale += (this._targetScale - this.scale) * xformAlpha;

    // Shortest-angle interpolation for 2-hand rotation
    let rotDiff = this._targetRot - this.rotation;
    while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
    while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
    this.rotation += rotDiff * xformAlpha;
    this.tilt += (this._targetTilt - this.tilt) * xformAlpha;

    // Time dilation recovery curve right after supernova/shockwave burst
    const burstAge = (nowMs - this._lastBurstAt) * 0.001;
    const recovery = THREE.MathUtils.clamp((burstAge - 0.14) / 1.5, 0, 1);
    const timeScale = 0.05 + 0.95 * recovery * recovery * (3 - 2 * recovery);

    const handHeightNorm = THREE.MathUtils.clamp(
      this.center.y / Math.max(worldHeight, 0.1) + 0.5,
      0,
      1
    );

    let statusLabel = GESTURE_LABELS[this.committed];
    if (nowMs < this._bannerUntil) {
      statusLabel = this._bannerText;
    } else if (trackingFrame.source === 'pointer') {
      statusLabel = this.committed === 'pinch'
        ? 'Star stream (release to orbit)'
        : 'Galaxy (move to steer · hold to pinch)';
    } else if (twoHandsActive && this.committed === 'open') {
      statusLabel = 'Galaxy · Stretch & Rotate';
    }

    return {
      modeA: this.modeA,
      modeB: this.modeB,
      blend: this.blend,
      center: this.center,
      pointA: this.pointA,
      pointB: this.pointB,
      scale: this.scale,
      rotation: this.rotation,
      tilt: this.tilt,
      timeScale,
      gesture: this.committed,
      statusLabel,
      handHeightNorm,
      burstEnergy: Math.max(0, 1 - burstAge / 1.4),
    };
  }
}
