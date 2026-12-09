import './styles/main.css';
import { ParticleEngine } from './particles/ParticleEngine.js';
import { HandTracker } from './tracking/HandTracker.js';
import { GestureController } from './gestures/GestureController.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { CaptureManager } from './ui/CaptureManager.js';
import { HudController } from './ui/HudController.js';

const simCanvas = document.getElementById('simCanvas');
const overlayCanvas = document.getElementById('overlayCanvas');
const videoEl = document.getElementById('webcamVideo');

let engine = null;
let tracker = null;
let gestures = null;
let sound = null;
let capture = null;
let hud = null;

let started = false;
let lastFrameMs = performance.now();
let skeletonEnabled = false;

function initApp() {
  sound = new SoundEngine();

  hud = new HudController({
    onStart: handleStart,
    onQualityChange: (qualityKey) => {
      engine?.setQuality(qualityKey);
    },
    onToggleSound: () => sound.toggle(),
    onToggleSkeleton: () => {
      skeletonEnabled = !skeletonEnabled;
      tracker?.setShowSkeleton(skeletonEnabled);
      return skeletonEnabled;
    },
    onToggleFullscreen: () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.();
      } else {
        document.documentElement.requestFullscreen?.();
      }
    },
    onScreenshot: () => capture?.captureScreenshot(),
    onRecordClip: () => {
      if (!capture?.isRecordingSupported()) {
        hud.showToast('Video recording is not supported in this browser.');
        return;
      }
      capture.recordClip({
        durationMs: 10000,
        onTick: (secs) => hud.setRecordingState(true, secs),
        onDone: () => {
          hud.setRecordingState(false);
          hud.showToast('10s WebM clip saved.');
        },
      });
    },
  });

  try {
    engine = new ParticleEngine(simCanvas, {
      initialQuality: 'high',
      onAutoDowngrade: (newCount, fps) => {
        hud.showToast(`Adjusted to ${(newCount / 1000).toFixed(0)}k particles for smoother performance (${fps} fps).`);
      },
    });
  } catch (err) {
    hud.setStartError(`WebGL could not initialize: ${err.message}`);
    return;
  }

  tracker = new HandTracker(videoEl, overlayCanvas);
  tracker.resizeOverlay();

  capture = new CaptureManager(simCanvas, engine);

  gestures = new GestureController({
    onBurst: ({ position, power }) => {
      engine.triggerBurst(position, power);
      hud.triggerFlash(power);
      sound.triggerBoom(power);
    },
  });

  window.addEventListener('resize', () => {
    engine?.resize();
    tracker?.resizeOverlay();
  });

  requestAnimationFrame(animate);
}

async function handleStart(qualityKey) {
  if (!engine) return;
  engine.setQuality(qualityKey);
  hud.setLoading(true, 'Requesting camera permission…');

  const result = await tracker.init((msg) => hud.setLoading(true, msg));
  hud.setLoading(false);
  started = true;

  hud.enterExperience({
    cameraMode: result.mode === 'camera',
    fallbackMessage: result.message,
    quality: qualityKey,
  });
}

function animate(nowMs) {
  requestAnimationFrame(animate);
  const dt = Math.min((nowMs - lastFrameMs) / 1000, 0.05) || 0.016;
  lastFrameMs = nowMs;

  const trackingFrame = tracker.update(nowMs);
  const { width, height } = engine.getWorldDimensions();
  const simState = gestures.update(nowMs, dt, trackingFrame, width, height, started);

  engine.step(dt, nowMs * 0.001, simState);
  sound.update(simState);

  if (started) {
    hud.setGestureLabel(simState.statusLabel);
  }
}

initApp();
