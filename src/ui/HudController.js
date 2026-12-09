import { GESTURE_GUIDE_ITEMS } from './gestureIcons.js';

export class HudController {
  constructor({
    onStart,
    onQualityChange,
    onToggleSound,
    onToggleSkeleton,
    onToggleFullscreen,
    onScreenshot,
    onRecordClip,
  }) {
    this.els = {
      startScreen: document.getElementById('startScreen'),
      startBtn: document.getElementById('startBtn'),
      startStatus: document.getElementById('startStatus'),
      startQuality: document.getElementById('startQuality'),
      loadingOverlay: document.getElementById('loadingOverlay'),
      loadingText: document.getElementById('loadingText'),
      hud: document.getElementById('hud'),
      gestureLabel: document.getElementById('gestureLabel'),
      toast: document.getElementById('toast'),
      flash: document.getElementById('flash'),
      guideBtn: document.getElementById('guideBtn'),
      guideModal: document.getElementById('guideModal'),
      guideGrid: document.getElementById('guideGrid'),
      guideClose: document.getElementById('guideClose'),
      soundBtn: document.getElementById('soundBtn'),
      skeletonBtn: document.getElementById('skeletonBtn'),
      hudQuality: document.getElementById('hudQuality'),
      captureBtn: document.getElementById('captureBtn'),
      captureMenu: document.getElementById('captureMenu'),
      shotBtn: document.getElementById('shotBtn'),
      recBtn: document.getElementById('recBtn'),
      fsBtn: document.getElementById('fsBtn'),
    };

    this._toastTimer = null;
    this._renderGuideCards();
    this._bindEvents({
      onStart,
      onQualityChange,
      onToggleSound,
      onToggleSkeleton,
      onToggleFullscreen,
      onScreenshot,
      onRecordClip,
    });
  }

  _renderGuideCards() {
    this.els.guideGrid.innerHTML = GESTURE_GUIDE_ITEMS.map(
      (item) => `
      <div class="guide-card">
        <div class="guide-icon">${item.svg}</div>
        <div class="guide-copy">
          <div class="guide-head">
            <span class="guide-title">${item.title}</span>
            <span class="guide-effect">${item.effect}</span>
          </div>
          <p>${item.desc}</p>
        </div>
      </div>
    `
    ).join('');
  }

  _bindEvents(handlers) {
    this.els.startBtn.addEventListener('click', () => {
      handlers.onStart(this.els.startQuality.value);
    });

    const syncQuality = (val) => {
      this.els.startQuality.value = val;
      this.els.hudQuality.value = val;
      handlers.onQualityChange(val);
    };

    this.els.startQuality.addEventListener('change', (e) => syncQuality(e.target.value));
    this.els.hudQuality.addEventListener('change', (e) => syncQuality(e.target.value));

    this.els.soundBtn.addEventListener('click', async () => {
      const enabled = await handlers.onToggleSound();
      this.els.soundBtn.dataset.active = String(enabled);
      this.els.soundBtn.querySelector('.btn-label').textContent = enabled ? 'Sound: On' : 'Sound: Off';
    });

    this.els.skeletonBtn.addEventListener('click', () => {
      const enabled = handlers.onToggleSkeleton();
      this.els.skeletonBtn.dataset.active = String(enabled);
      this.els.skeletonBtn.querySelector('.btn-label').textContent = enabled ? 'Hands: On' : 'Hands: Off';
    });

    this.els.fsBtn.addEventListener('click', () => {
      handlers.onToggleFullscreen();
    });

    this.els.guideBtn.addEventListener('click', () => {
      this.toggleGuide();
    });

    this.els.guideClose.addEventListener('click', () => {
      this.toggleGuide(false);
    });

    this.els.guideModal.addEventListener('click', (e) => {
      if (e.target === this.els.guideModal) this.toggleGuide(false);
    });

    this.els.captureBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.els.captureMenu.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.capture-wrap')) {
        this.els.captureMenu.classList.remove('open');
      }
    });

    this.els.shotBtn.addEventListener('click', () => {
      this.els.captureMenu.classList.remove('open');
      handlers.onScreenshot();
      this.showToast('Screenshot saved.');
    });

    this.els.recBtn.addEventListener('click', () => {
      this.els.captureMenu.classList.remove('open');
      handlers.onRecordClip();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.toggleGuide(false);
        this.els.captureMenu.classList.remove('open');
      }
    });
  }

  toggleGuide(force) {
    const isOpen = this.els.guideModal.classList.contains('open');
    const next = typeof force === 'boolean' ? force : !isOpen;
    this.els.guideModal.classList.toggle('open', next);
    this.els.guideBtn.dataset.active = String(next);
  }

  setLoading(loading, message = 'Loading hand tracking…') {
    this.els.startBtn.disabled = loading;
    this.els.loadingOverlay.classList.toggle('visible', loading);
    this.els.loadingText.textContent = message;
  }

  setStartError(message) {
    this.els.startStatus.textContent = message;
  }

  enterExperience({ cameraMode, fallbackMessage, quality }) {
    this.els.startScreen.classList.add('hidden');
    this.els.hud.classList.add('visible');
    this.els.gestureLabel.classList.add('visible');
    this.els.hudQuality.value = quality;
    this.els.skeletonBtn.disabled = !cameraMode;
    if (!cameraMode && fallbackMessage) {
      this.showToast(fallbackMessage, 6000);
    }
  }

  setGestureLabel(text) {
    if (this.els.gestureLabel.textContent !== text) {
      this.els.gestureLabel.textContent = text;
    }
  }

  triggerFlash(power = 1.0) {
    const f = this.els.flash;
    f.style.transition = 'none';
    f.style.opacity = String(power > 0.85 ? 0.55 : 0.28);
    requestAnimationFrame(() => {
      f.style.transition = '';
      f.style.opacity = '0';
    });
  }

  setRecordingState(recording, secondsLeft = 10) {
    this.els.recBtn.disabled = recording;
    this.els.captureBtn.dataset.recording = String(recording);
    this.els.captureBtn.querySelector('.btn-label').textContent = recording
      ? `Recording ${secondsLeft}s…`
      : 'Capture';
  }

  showToast(message, durationMs = 3800) {
    clearTimeout(this._toastTimer);
    this.els.toast.textContent = message;
    this.els.toast.classList.add('visible');
    this._toastTimer = setTimeout(() => {
      this.els.toast.classList.remove('visible');
    }, durationMs);
  }
}
