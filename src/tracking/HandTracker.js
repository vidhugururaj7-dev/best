import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { HandLandmarkSmoother } from './OneEuroFilter.js';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // index
  [0, 9], [9, 10], [10, 11], [11, 12],  // middle
  [0, 13], [13, 14], [14, 15], [15, 16],// ring
  [0, 17], [17, 18], [18, 19], [19, 20],// pinky
  [5, 9], [9, 13], [13, 17],            // palm bridge
];

export class HandTracker {
  constructor(videoEl, overlayCanvas) {
    this.video = videoEl;
    this.overlay = overlayCanvas;
    this.octx = overlayCanvas.getContext('2d');

    this.landmarker = null;
    this.stream = null;
    this.mode = 'idle'; // 'camera' | 'pointer' | 'idle'
    this.cameraError = null;
    this.showSkeleton = false;

    this.lastVideoTime = -1;
    this.rawHands = [];
    this.smoothers = [
      new HandLandmarkSmoother({ minCutoff: 1.4, beta: 0.09, dCutoff: 1.0 }),
      new HandLandmarkSmoother({ minCutoff: 1.4, beta: 0.09, dCutoff: 1.0 }),
    ];

    this.pointer = {
      active: false,
      pinching: false,
      nx: 0.5,
      ny: 0.5,
      lastMoveTime: 0,
    };

    this._bindPointerFallback();
  }

  _bindPointerFallback() {
    const updatePos = (clientX, clientY) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      this.pointer.nx = Math.min(Math.max(clientX / w, 0), 1);
      this.pointer.ny = Math.min(Math.max(clientY / h, 0), 1);
      this.pointer.active = true;
      this.pointer.lastMoveTime = performance.now();
    };

    window.addEventListener('pointermove', (e) => {
      if (this.mode !== 'pointer') return;
      updatePos(e.clientX, e.clientY);
    });

    window.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'pointer') return;
      if (e.target.closest('button, select, a, .modal-card, #startScreen')) return;
      updatePos(e.clientX, e.clientY);
      this.pointer.pinching = true;
    });

    const release = () => {
      this.pointer.pinching = false;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }

  async init(onStatus = () => {}) {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera API unavailable in this browser.');
      }

      onStatus('Requesting camera permission…');
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, min: 24 },
        },
        audio: false,
      });

      this.video.srcObject = this.stream;
      await this.video.play();

      onStatus('Loading hand tracking model locally…');
      const vision = await FilesetResolver.forVisionTasks('./wasm');

      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: './models/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      } catch {
        // Fallback to CPU delegate if WebGL GPU delegate isn't available for MediaPipe
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: './models/hand_landmarker.task',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      }

      this.mode = 'camera';
      this.cameraError = null;
      return { ok: true, mode: 'camera' };
    } catch (err) {
      this.stopCamera();
      this.mode = 'pointer';
      this.cameraError = this._friendlyCameraError(err);
      this.pointer.active = true;
      this.pointer.lastMoveTime = performance.now();
      return { ok: false, mode: 'pointer', message: this.cameraError };
    }
  }

  _friendlyCameraError(err) {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Camera permission denied — using mouse/touch mode (move to steer, hold to pinch).';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No camera found — using mouse/touch mode (move to steer, hold to pinch).';
    }
    return 'Camera unavailable — using mouse/touch mode (move to steer, hold to pinch).';
  }

  setShowSkeleton(enabled) {
    this.showSkeleton = enabled;
    if (!enabled) {
      this.octx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    }
  }

  resizeOverlay() {
    this.overlay.width = window.innerWidth || 1;
    this.overlay.height = window.innerHeight || 1;
  }

  update(nowMs) {
    if (this.mode === 'camera' && this.landmarker) {
      if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime) {
        this.lastVideoTime = this.video.currentTime;
        const result = this.landmarker.detectForVideo(this.video, nowMs);
        const landmarksList = result?.landmarks || [];
        const tSec = nowMs * 0.001;

        this.rawHands = landmarksList.map((lm, idx) =>
          this.smoothers[idx].smooth(lm, tSec)
        );

        for (let i = landmarksList.length; i < 2; i++) {
          this.smoothers[i].reset();
        }
      }

      this._drawSkeleton();
      return { source: 'camera', hands: this.rawHands };
    }

    if (this.mode === 'pointer') {
      this.octx.clearRect(0, 0, this.overlay.width, this.overlay.height);
      return {
        source: 'pointer',
        pointer: {
          active: this.pointer.active,
          pinching: this.pointer.pinching,
          nx: this.pointer.nx,
          ny: this.pointer.ny,
          lastMoveTime: this.pointer.lastMoveTime,
        },
        hands: [],
      };
    }

    return { source: 'none', hands: [] };
  }

  _drawSkeleton() {
    const ctx = this.octx;
    const w = this.overlay.width;
    const h = this.overlay.height;
    ctx.clearRect(0, 0, w, h);

    if (!this.showSkeleton || this.mode !== 'camera' || !this.rawHands.length) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const lm of this.rawHands) {
      // Faint glowing bone lines (mirrored X for selfie perspective)
      ctx.strokeStyle = 'rgba(130, 190, 255, 0.42)';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(110, 175, 255, 0.85)';
      ctx.shadowBlur = 10;

      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = lm[a];
        const pb = lm[b];
        ctx.moveTo((1 - pa.x) * w, pa.y * h);
        ctx.lineTo((1 - pb.x) * w, pb.y * h);
      }
      ctx.stroke();

      // Glowing landmark joints
      ctx.fillStyle = 'rgba(220, 238, 255, 0.82)';
      for (let i = 0; i < lm.length; i++) {
        const p = lm[i];
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.beginPath();
        ctx.arc((1 - p.x) * w, p.y * h, isTip ? 4.2 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  stopCamera() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  dispose() {
    this.stopCamera();
    this.landmarker?.close();
  }
}
