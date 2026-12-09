# Particle Universe

A hand-controlled 3D GPGPU particle simulation built with **Vite**, **Vanilla JavaScript**, **Three.js**, and **MediaPipe Hand Landmarker** (`@mediapipe/tasks-vision`). Runs 100% client-side in your browser — no backend, no uploads, and no runtime CDN dependencies.

## Features

- **262k+ GPU Particles**: FBO ping-pong simulation (`GPUComputationRenderer`) with additive blending, soft bokeh depth of field, motion trails (`AfterimagePass`), and bloom (`UnrealBloomPass`).
- **Offline-Ready Hand Tracking**: MediaPipe WASM runtime and `hand_landmarker.task` bundled locally in `public/`, tracking up to 2 hands with **One Euro Filter** smoothing and optional glowing skeleton overlay.
- **8 Smoothly Morphed Gestures + Idle Mode**:
  - **Open Palm**: Rotating spiral galaxy following your hand
  - **Closed Fist**: Black hole with relativistic accretion disk
  - **Fist → Open**: Supernova explosion with shockwave ring and screen flash
  - **Pinch (Thumb + Index)**: Controllable star stream / beam
  - **Two Hands**: Scale, stretch, and 3D rotate the universe
  - **Peace Sign**: Saturn with multi-band rings
  - **Pointing Finger**: 3D light-painting comet
  - **Clap**: Expanding shockwave burst
  - **Idle (3s no hands)**: Slowly drifting cosmic galaxy with *"Show me your hands."*
- **Mouse / Touch Fallback**: Works without a camera (move to steer, click/touch-and-hold to pinch).
- **Procedural WebAudio**: Optional ambient cosmic drone reacting to hand height and energy, plus sub-bass booms on supernova and clap.
- **Capture & Adaptive Quality**: Save PNG screenshots, record 10-second WebM clips via `MediaRecorder`, switch between Low (65k) / Medium (150k) / High (262k), and automatically lower particle count if FPS drops below 40.

## Project Structure

```text
particle-universe/
├── public/
│   ├── models/hand_landmarker.task
│   └── wasm/                  # Bundled MediaPipe WASM files
├── src/
│   ├── audio/SoundEngine.js
│   ├── gestures/GestureController.js
│   ├── particles/
│   │   ├── ParticleEngine.js
│   │   └── shaders.js
│   ├── styles/main.css
│   ├── tracking/
│   │   ├── HandTracker.js
│   │   └── OneEuroFilter.js
│   ├── ui/
│   │   ├── CaptureManager.js
│   │   ├── HudController.js
│   │   └── gestureIcons.js
│   └── main.js
├── .github/workflows/deploy.yml
├── index.html
├── package.json
└── vite.config.js
```

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (use `https://` or `localhost` so the browser allows webcam access).

## Build for Production

```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

1. Push the contents of `particle-universe/` as your repository root (or adjust `working-directory` / `path` in `.github/workflows/deploy.yml` if kept in a subdirectory).
2. In your GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` — the included workflow (`.github/workflows/deploy.yml`) builds `dist/` and deploys it using `actions/deploy-pages`.
