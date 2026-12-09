import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { VEL_SHADER, POS_SHADER, PARTICLE_VS, PARTICLE_FS } from './shaders.js';

export const QUALITY_PRESETS = {
  low: { size: 256, label: 'Low (65k)' },
  medium: { size: 384, label: 'Medium (150k)' },
  high: { size: 512, label: 'High (262k)' },
};

export class ParticleEngine {
  constructor(canvas, { initialQuality = 'high', onAutoDowngrade = null } = {}) {
    this.canvas = canvas;
    this.onAutoDowngrade = onAutoDowngrade;
    this.texSize = QUALITY_PRESETS[initialQuality]?.size ?? 512;
    this.drawCount = this.texSize * this.texSize;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x02030a, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
    this.camera.position.z = 4.1;

    this.worldHeight = 4.7;
    this.worldWidth = 7.2;

    this.gpu = null;
    this.velVar = null;
    this.posVar = null;
    this.velUniforms = null;
    this.points = null;
    this.material = null;

    this._initSimulation(this.texSize);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    // Subtle motion trails
    this.afterimagePass = new AfterimagePass(0.78);
    this.composer.addPass(this.afterimagePass);

    // Luminous cosmic bloom
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.66,
      0.58,
      0.12
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // FPS monitoring for adaptive quality
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this._lowFpsStrikes = 0;
    this._shockElapsed = 99;
    this._shockActive = false;

    this.resize();
  }

  _initSimulation(size) {
    if (this.points) {
      this.scene.remove(this.points);
      this.points.geometry.dispose();
      this.material.dispose();
    }
    if (this.gpu) {
      this.gpu.dispose();
    }

    this.texSize = size;
    this.drawCount = size * size;

    this.gpu = new GPUComputationRenderer(size, size, this.renderer);
    if (this.renderer.capabilities.isWebGL2) {
      this.gpu.setDataType(THREE.HalfFloatType);
    }

    const posTex = this.gpu.createTexture();
    const velTex = this.gpu.createTexture();
    const data = posTex.image.data;

    for (let i = 0; i < data.length; i += 4) {
      const u = Math.random() * Math.PI * 2;
      const c = Math.random() * 2 - 1;
      const r = Math.cbrt(Math.random()) * 2.1;
      const s = Math.sqrt(1 - c * c);
      data[i] = r * s * Math.cos(u);
      data[i + 1] = r * c;
      data[i + 2] = r * s * Math.sin(u);
      data[i + 3] = 1;
    }

    this.velVar = this.gpu.addVariable('textureVelocity', VEL_SHADER, velTex);
    this.posVar = this.gpu.addVariable('texturePosition', POS_SHADER, posTex);
    this.gpu.setVariableDependencies(this.velVar, [this.posVar, this.velVar]);
    this.gpu.setVariableDependencies(this.posVar, [this.posVar, this.velVar]);

    this.velUniforms = this.velVar.material.uniforms;
    Object.assign(this.velUniforms, {
      uModeA: { value: 0 },
      uModeB: { value: 0 },
      uBlend: { value: 1 },
      uTime: { value: 0 },
      uBurst: { value: 0 },
      uShockRadius: { value: 0 },
      uShockStrength: { value: 0 },
      uScale: { value: 1 },
      uRot: { value: 0 },
      uTilt: { value: 0 },
      uDt: { value: 0.016 },
      uKm: { value: 1 },
      uC: { value: new THREE.Vector3() },
      uA: { value: new THREE.Vector3() },
      uB: { value: new THREE.Vector3() },
      uBP: { value: new THREE.Vector3() },
    });
    this.posVar.material.uniforms.uDt = { value: 0.016 };

    const err = this.gpu.init();
    if (err) {
      throw new Error(err);
    }

    const n = size * size;
    const refs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      refs[2 * i] = ((i % size) + 0.5) / size;
      refs[2 * i + 1] = (Math.floor(i / size) + 0.5) / size;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geometry.setAttribute('ref', new THREE.BufferAttribute(refs, 2));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMode: this.velUniforms.uModeA,
        uScale: this.velUniforms.uScale,
        uC: this.velUniforms.uC,
        tP: { value: null },
        tV: { value: null },
        uSize: { value: 0.0145 },
        uPix: { value: 1 },
        uFocusDist: { value: 4.1 },
        uAperture: { value: 0.16 },
        uAlpha: { value: Math.min(1, 0.42 * Math.sqrt(262144 / n)) },
      },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    this._updatePixelUniform();
  }

  setQuality(presetKey) {
    const preset = QUALITY_PRESETS[presetKey];
    if (!preset || preset.size === this.texSize) return;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this._lowFpsStrikes = 0;
    this._initSimulation(preset.size);
  }

  getActiveParticleCount() {
    return this.drawCount;
  }

  getWorldDimensions() {
    return { width: this.worldWidth, height: this.worldHeight };
  }

  _updatePixelUniform() {
    if (!this.material) return;
    const h = window.innerHeight || 1;
    this.material.uniforms.uPix.value = h * this.renderer.getPixelRatio() * 0.5;
  }

  resize() {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.worldHeight = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(30));
    this.worldWidth = this.worldHeight * this.camera.aspect;
    this._updatePixelUniform();
  }

  triggerBurst(position, power = 1.0) {
    this.velUniforms.uBurst.value = power;
    this.velUniforms.uBP.value.copy(position);
    this._shockElapsed = 0;
    this._shockActive = true;
  }

  step(dt, elapsedSec, simState) {
    const safeDt = Math.min(dt, 0.05) || 0.016;
    this.velUniforms.uDt.value = safeDt;
    this.posVar.material.uniforms.uDt.value = safeDt;
    this.velUniforms.uTime.value = elapsedSec;

    this.velUniforms.uModeA.value = simState.modeA;
    this.velUniforms.uModeB.value = simState.modeB;
    this.velUniforms.uBlend.value = simState.blend;
    this.velUniforms.uC.value.copy(simState.center);
    this.velUniforms.uA.value.copy(simState.pointA);
    this.velUniforms.uB.value.copy(simState.pointB);
    this.velUniforms.uScale.value = simState.scale;
    this.velUniforms.uRot.value = simState.rotation;
    this.velUniforms.uTilt.value = simState.tilt;
    this.velUniforms.uKm.value = simState.timeScale;

    if (this._shockActive) {
      this._shockElapsed += safeDt;
      const radius = this._shockElapsed * 4.4;
      const strength = Math.max(0, 1.0 - this._shockElapsed / 1.45);
      this.velUniforms.uShockRadius.value = radius;
      this.velUniforms.uShockStrength.value = strength;
      if (strength <= 0.005) {
        this._shockActive = false;
        this.velUniforms.uShockStrength.value = 0;
      }
    }

    this.gpu.compute();
    this.velUniforms.uBurst.value = 0;

    this.material.uniforms.tP.value = this.gpu.getCurrentRenderTarget(this.posVar).texture;
    this.material.uniforms.tV.value = this.gpu.getCurrentRenderTarget(this.velVar).texture;

    // Gentle orbital camera sway for 3D depth perception
    this.camera.position.x = Math.sin(elapsedSec * 0.14) * 0.34;
    this.camera.position.y = Math.cos(elapsedSec * 0.11) * 0.14;
    this.camera.lookAt(0, 0, 0);

    this.composer.render();

    this._monitorFps(safeDt);
  }

  _monitorFps(dt) {
    this._fpsAcc += dt;
    this._fpsFrames += 1;
    if (this._fpsFrames < 75) return;

    const fps = this._fpsFrames / this._fpsAcc;
    this._fpsAcc = 0;
    this._fpsFrames = 0;

    if (fps < 40) {
      this._lowFpsStrikes += 1;
      const minParticles = Math.max(32768, Math.floor(this.texSize * this.texSize * 0.25));
      if (this._lowFpsStrikes >= 2 && this.drawCount > minParticles) {
        this.drawCount = Math.max(minParticles, Math.floor(this.drawCount * 0.78));
        this.points.geometry.setDrawRange(0, this.drawCount);
        this.material.uniforms.uAlpha.value = Math.min(
          1,
          0.42 * Math.sqrt(262144 / this.drawCount)
        );
        this._lowFpsStrikes = 0;
        this.onAutoDowngrade?.(this.drawCount, Math.round(fps));
      }
    } else {
      this._lowFpsStrikes = Math.max(0, this._lowFpsStrikes - 1);
    }
  }

  renderNow() {
    this.composer.render();
  }

  dispose() {
    this.points?.geometry.dispose();
    this.material?.dispose();
    this.gpu?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
