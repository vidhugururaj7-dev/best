export class CaptureManager {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.engine = engine;
    this.isRecording = false;
  }

  captureScreenshot() {
    this.engine.renderNow();
    const url = this.canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `particle-universe-${Date.now()}.png`;
    a.click();
  }

  isRecordingSupported() {
    return typeof window.MediaRecorder !== 'undefined' && typeof this.canvas.captureStream === 'function';
  }

  _pickMimeType() {
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
  }

  recordClip({ durationMs = 10000, onTick = () => {}, onDone = () => {} } = {}) {
    if (this.isRecording || !this.isRecordingSupported()) {
      return false;
    }

    const stream = this.canvas.captureStream(30);
    const mimeType = this._pickMimeType();
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
      : new MediaRecorder(stream);

    const chunks = [];
    this.isRecording = true;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      clearInterval(timer);
      this.isRecording = false;
      for (const track of stream.getTracks()) track.stop();
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `particle-universe-${Date.now()}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      onDone();
    };

    const startedAt = performance.now();
    onTick(Math.ceil(durationMs / 1000));
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((durationMs - (performance.now() - startedAt)) / 1000));
      onTick(remaining);
    }, 250);

    recorder.start(250);
    setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, durationMs);

    return true;
  }
}
