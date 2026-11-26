// 카메라 + 손·얼굴 찾기 (MediaPipe Tasks, 아이패드 안에서만 처리 · 영상은 저장하지 않음)
// Mac 앱처럼 화면을 좌우 반전한 좌표로 바꿔서 엔진에 넣음 (x → 1 - x)
const MP = new URL("../vendor/mediapipe/vision_bundle.mjs", import.meta.url).href;
const WASM = new URL("./vendor/mediapipe/wasm", location.href).href;
const MODELS = {
  hand: ["./models/hand_landmarker.task", "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"],
  face: ["./models/blaze_face_short_range.tflite", "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"],
};

async function pickModel(list) {
  for (const u of list) {
    try { const r = await fetch(u, { method: "HEAD" }); if (r.ok) return u; } catch {}
  }
  return list[list.length - 1];
}

export class Vision {
  constructor({ engine, onFrame }) {
    this.engine = engine; this.onFrame = onFrame;
    this.video = document.createElement("video");
    this.video.playsInline = true; this.video.muted = true; this.video.autoplay = true;
    this.video.setAttribute("playsinline", "");
    // iPad Safari는 화면에 없는 video를 느리게 돌릴 수 있어서 보이지 않게 붙여 둠
    Object.assign(this.video.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", opacity: "0", pointerEvents: "none" });
    document.body.appendChild(this.video);
    this.running = false; this.ready = false; this.numHands = 1; this.fps = 0;
    this.state = "off";      // off | loading | ready | denied | error
    this.listeners = new Set();
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const f of this.listeners) f(this.state); }

  async init() {
    if (this.hl || this.loading) return this.loading;
    this.state = "loading"; this.emit();
    this.loading = (async () => {
      const { FilesetResolver, HandLandmarker, FaceDetector } = await import(MP);
      const fs = await FilesetResolver.forVisionTasks(WASM);
      const [hu, fu] = await Promise.all([pickModel(MODELS.hand), pickModel(MODELS.face)]);
      const mk = async (delegate) => HandLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: hu, delegate }, runningMode: "VIDEO", numHands: 1,
        minHandDetectionConfidence: 0.7, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.3,
      });
      try { this.hl = await mk("GPU"); } catch { this.hl = await mk("CPU"); }
      try {
        this.fd = await FaceDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: fu, delegate: "GPU" }, runningMode: "VIDEO", minDetectionConfidence: 0.5 });
      } catch { this.fd = null; }
    })();
    try { await this.loading; } catch (e) { this.state = "error"; this.error = e; this.emit(); throw e; }
    return this.loading;
  }

  async start() {
    if (this.running) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
      this.stream = stream; this.video.srcObject = stream;
      await this.video.play().catch(() => {});
    } catch (e) {
      this.state = e && e.name === "NotAllowedError" ? "denied" : "error"; this.error = e; this.emit();
      return false;
    }
    try { await this.init(); } catch { return false; }
    this.running = true; this.state = "ready"; this.emit();
    this.loop();
    return true;
  }
  stop() {
    this.running = false;
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null; this.state = "off"; this.emit();
  }

  loop() {
    const v = this.video;
    let lastTs = -1, n = 0, t0 = performance.now();
    const tick = () => {
      if (!this.running) return;
      if (v.readyState >= 2) {
        const ts = performance.now();
        if (ts > lastTs) { lastTs = ts; this.process(ts); n++; }
        if (ts - t0 > 1000) { this.fps = n * 1000 / (ts - t0); n = 0; t0 = ts; }
      }
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
    };
    tick();
  }

  process(ts) {
    const e = this.engine, now = ts / 1000;
    const want = e.wantHands(now);
    if (want !== this.numHands) { this.numHands = want; this.hl.setOptions({ numHands: want }).catch?.(() => {}); }
    const skip = e.willSkip(now);
    let hands = [], faces = [];
    if (!skip) {
      try {
        const r = this.hl.detectForVideo(this.video, ts);
        hands = (r.landmarks || []).map(h => h.map(p => ({ x: 1 - p.x, y: p.y, z: p.z })));
      } catch {}
      // 얼굴은 엔진이 쓰는 프레임(3번에 1번)에만 찾음
      if (this.fd && e.needFace()) {
        try {
          const W = this.video.videoWidth || 640, H = this.video.videoHeight || 480;
          const r = this.fd.detectForVideo(this.video, ts);
          faces = (r.detections || []).map(d => {
            const b = d.boundingBox; const s = d.categories?.[0]?.score ?? 1;
            return [1 - (b.originX + b.width) / W, b.originY / H, b.width / W, b.height / H, s];
          });
        } catch {}
      }
    }
    this.onFrame(now, hands, faces, skip);
  }
}

/** 시험용: 녹화한 손 기록(JSON)을 실제 시간대로 다시 재생 (?demo=파일) */
export class DemoVision extends Vision {
  constructor(opts, url) { super(opts); this.url = url; }
  async start() {
    if (this.running) return true;
    this.rec = await (await fetch(this.url)).json();
    this.running = true; this.state = "ready"; this.emit();
    const r = this.rec, t0 = r.t[0]; let start = performance.now() / 1000;
    let i = 0;
    const toP = h => h.map(([x, y, z]) => ({ x, y, z }));
    const tick = () => {
      if (!this.running) return;
      const now = performance.now() / 1000;
      while (i < r.t.length && r.t[i] - t0 <= now - start) {
        const e = this.engine, tt = start + (r.t[i] - t0);
        const two = e.wantHands(tt) === 2 && r.h2;
        const skip = e.willSkip(tt);
        const hands = ((two ? r.h2 : r.h1)[i] || []).map(toP);
        this.onFrame(tt, hands, r.face[i] || [], skip);
        i++;
      }
      if (i >= r.t.length) { i = 0; start = performance.now() / 1000 + 1; }   // 끝나면 처음부터
      requestAnimationFrame(tick);
    };
    tick();
    return true;
  }
  stop() { this.running = false; this.state = "off"; this.emit(); }
}
