// Handrl 제스처 엔진 (아이패드 웹용)
// Mac 앱의 handrl.py 판단 코드를 그대로 옮김 (10일차). 숫자·순서·조건을 바꾸지 않았음.
//   검증: test/parity.mjs 가 Mac 기록 20개를 넣어서 파이썬 결과와 비교함
// 입력: 손 관절 21개 [{x,y,z}] (좌우 반전된 화면 기준, 0~1), 얼굴 상자 [xmin, ymin, w, h, score]
// 출력: "next" "prev" "play" "seek+" "seek-" "vol+" "vol-" "desk" "undesk"

export const C = {
  READY_TIME: 0.5, LOST_GRACE: 0.25, STABLE_TIME: 0.2,
  HOLD_TIME: 0.5, FIST_ENTER: 0.9, FIST_SMOOTH: 0.15, THUMB_FOLD: 0.445, FIST_EXIT: 1.15,
  FIST_COOLDOWN: 1.0, FIST_STILL: 0.35, SEEK_STILL: 0.189, SEEK_STILL_WIN: 0.5,
  FIST_TIGHT: 0.799, FIST_TIGHT_HOLD: 0.6, MOUTH_X: 0.5, MOUTH_Y: 0.25,
  FIST_REARM: 1.55, FIST_FROM_OPEN: 1.225,
  SWIPE_WINDOW: 0.443, SWIPE_DIST: 0.63, SWIPE_STRAIGHT: 2.0, ARM_STILL: 0.336, ARM_RANGE: 0.3,
  STILL_MAX_GAP: 0.12, WAVE_WINDOW: 1.2, WAVE_TURNS: 3, WAVE_AMP: 0.3,
  RELAX_MIN: 0.15, RELAX_WINDOW: 0.6, ARM_STILL_RELAXED: 0.27, ARM_RANGE_RELAXED: 0.53,
  SWIPE_MIN_SPEED: 0.381, SPEED_DT: 0.06, RETURN_ONCE: 0.0, TIP_SHAPE: true,
  LEFT_DIST: 0.51, TIP_STILL_RANGE: 0.65, TIP_DIST: 0.91, RIGHT_MIN_ANGLE: 21.447, RIGHT_MAX_ANGLE: 69,
  LEFT_MAX_TILT: 60, RETURN_PASS: 0.14, SWIPE_ARM_ENTER: 0.6, RETURN_TIME: 3.2, RETURN_AWAY: 0.301,
  SWIPE_OPP_MAX: 0.521, ATTEMPT_GUARD: true, SWIPE_COOLDOWN: 0.53, PALM_PERCENTILE: 75, PALM_MEMORY: 1.0,
  OPEN_GRACE: 0.3, SWIPE_LEFT_IS_NEXT: false,
  PINCH_GATHER: 0.217, PINCH_THUMB: 0.28, PINCH_REACH: 0.95, PINCH_REACH_MAX: 1.45,
  SPREAD_GATHER: 0.569, SPREAD_REACH: 1.5, PS_HOLD: 0.03, PS_GAP: 0.231, PS_MOVE: 0.36,
  PS_COOLDOWN: 0.5, PS_TIP_MOVE: 1.3, SWIPE_PS_BLOCK: 0.8, DESKTOP_MIN_GAP: 0.4, DESKTOP_REOPEN: 15.0,
  SEEK_WINDOW: 0.2, SEEK_ANGLE: 19, SEEK_HAND_STILL: 0.206, SEEK_CONFIRM: 0.07, SEEK_MIN_GAP: 0.29,
  SEEK_LOCK: 0.87, INDEX_HOLD: 0.268, INDEX_AFTER_PALM: 0.167, SEEK_SECONDS: 5,
  SEEK_ATTEMPT: 0.68, SEEK_RETURN_T: 0.68, IDX_MIN: 1.0, IDX_MARGIN: 0.077, SEEK_SMOOTH: 2,
  VOL_ON: true, VOL_CURL: 1.4, VOL_THUMB_AWAY: 0.7, VOL_THUMB_AWAY_DOWN: 0.45, VOL_THUMB_LEN: 0.4,
  VOL_ANGLE: 50, VOL_DOWN_ANGLE: 118, VOL_START: 0.35, VOL_SLOW: 0.55, VOL_ACCEL: 0.8, VOL_FAST: 0.15,
  VOL_GRACE: 0.3, VOL_DOWN_IDX_GAP: 0.175, VOL_DOWN_CURL: 0.88, VOL_DOWN_ANGLE_OLD: 80, VOL_WIDE_FRAMES: 3,
  VOL_DOWN_BELOW_HOLD: -0.05, VOL_DOWN_ANGLE_HOLD: 120, VOL_DOWN_BELOW: 0.0,
  OWNER_ONLY: true, FACE_EVERY: 3, OWNER_LOCK_TIME: 3.0, OWNER_FOLLOW: 1.0, FACE_MEMORY: 1.5,
  OWNER_REACH_X: 2.0, OWNER_REACH_UP: 1.2, OWNER_REACH_DOWN: 2.5, SEARCH_TIME: 2.0,
  OWNER_MIN_HAND: 0.35, OWNER_KEEP_HAND: 0.2, IDLE_AFTER: 5.0,
  // (10일차) 휙 준비 동작 바로잡기
  WINDUP_DELAY: 0.3, WINDUP_BACK: 0.5, WINDUP_SPEED: 1.3,
  RETURN2_DIST: 0.9, RETURN2_WIN: 1.0, RETURN2_FAST: 0.5, RETURN2_RATIO: 1.6,
};
export const BASE = { TIP_DIST: C.TIP_DIST, LEFT_DIST: C.LEFT_DIST, PS_MOVE: C.PS_MOVE, VOL_START: C.VOL_START,
  FIST_TIGHT_HOLD: C.FIST_TIGHT_HOLD, SWIPE_DIST: C.SWIPE_DIST, SEEK_ANGLE: C.SEEK_ANGLE, HOLD_TIME: C.HOLD_TIME };

// ---------- 수학 (numpy와 같은 결과)
const hypot = Math.hypot;
const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180;
export function median(a) {
  const s = [...a].sort((x, y) => x - y), n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
function percentile(a, p) {
  const s = [...a].sort((x, y) => x - y), n = s.length;
  const k = (n - 1) * p / 100, f = Math.floor(k), c = Math.min(f + 1, n - 1);
  return s[f] + (s[c] - s[f]) * (k - f);
}
function diff(a) { const o = []; for (let i = 1; i < a.length; i++) o.push(a[i] - a[i - 1]); return o; }
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
const dist3 = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
const maxOf = a => a.reduce((m, v) => (v > m ? v : m), -Infinity);
const minOf = a => a.reduce((m, v) => (v < m ? v : m), Infinity);

export function fingerScores(lm) {
  const wrist = lm[0], ratios = [], extended = [];
  for (const tip of [8, 12, 16, 20]) {
    ratios.push(dist3(wrist, lm[tip]) / (dist3(wrist, lm[tip - 3]) || 1e-6));
    extended.push(dist3(wrist, lm[tip]) > dist3(wrist, lm[tip - 2]) * 1.1);
  }
  const palm3 = dist3(lm[0], lm[9]) || 1e-6;
  const thumb = Math.min(dist3(lm[4], lm[6]), dist3(lm[4], lm[10])) / palm3;
  return [maxOf(ratios), extended.filter(Boolean).length, extended, thumb];
}

function thumbPose(lm, curl, away, holding, info) {
  if (curl >= C.VOL_CURL || away < Math.min(C.VOL_THUMB_AWAY, C.VOL_THUMB_AWAY_DOWN)) return null;
  const palm = dist3(lm[0], lm[9]) || 1e-6;
  if (dist3(lm[2], lm[4]) / palm < C.VOL_THUMB_LEN) return null;
  const vx = lm[4].x - lm[2].x, vy = lm[4].y - lm[2].y;
  const ln = hypot(vx, vy) || 1e-6;
  const upness = -vy / ln;
  const lim = Math.cos(rad(C.VOL_ANGLE));
  const ys = []; for (let k = 5; k < 21; k++) ys.push(lm[k].y);
  if (upness >= lim && lm[4].y < minOf(ys) && away >= C.VOL_THUMB_AWAY) return "up";
  const hold = holding === "down";
  if (upness <= -Math.cos(rad(hold ? C.VOL_DOWN_ANGLE_HOLD : C.VOL_DOWN_ANGLE)) && lm[4].y > maxOf(ys) && away >= C.VOL_THUMB_AWAY_DOWN) {
    const r = [8, 12, 16, 20].map(k => dist3(lm[0], lm[k]) / (dist3(lm[0], lm[k - 3]) || 1e-6));
    if (curl >= C.VOL_DOWN_CURL || (lm[4].y - maxOf(ys)) / palm < (hold ? C.VOL_DOWN_BELOW_HOLD : C.VOL_DOWN_BELOW)) return null;
    if (r[0] - maxOf(r.slice(1)) > C.VOL_DOWN_IDX_GAP) return null;
    if (info) info.wide = upness > -Math.cos(rad(C.VOL_DOWN_ANGLE_OLD));
    return "down";
  }
  return null;
}

class Stabilizer {
  constructor(hold) { this.hold = hold; this.reset(); }
  reset() { this.candidate = null; this.since = 0; this.value = null; }
  update(raw, now) {
    if (raw !== this.candidate) { this.candidate = raw; this.since = now; }
    if (now - this.since >= this.hold) this.value = this.candidate;
    return this.value;
  }
}

function pinchShape(lm) {
  const palm = hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) || 1e-6;
  const tips = [4, 8, 12, 16, 20].map(k => lm[k]);
  const cx = tips.reduce((s, p) => s + p.x, 0) / 5, cy = tips.reduce((s, p) => s + p.y, 0) / 5;
  const gather = tips.reduce((s, p) => s + hypot(p.x - cx, p.y - cy), 0) / 5 / palm;
  const reach = [8, 12, 16, 20].reduce((s, k) => s + hypot(lm[k].x - lm[0].x, lm[k].y - lm[0].y), 0) / 4 / palm;
  const thumb = Math.min(hypot(lm[4].x - lm[12].x, lm[4].y - lm[12].y), hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y)) / palm;
  if (gather < C.PINCH_GATHER && thumb < C.PINCH_THUMB && C.PINCH_REACH < reach && reach < C.PINCH_REACH_MAX) return ["pinch", gather];
  if (gather > C.SPREAD_GATHER && reach > C.SPREAD_REACH) return ["open", gather];
  return [null, gather];
}

class PinchSpread {
  constructor() { this.reset(); this.lastFire = -999; }
  reset() { this.cur = null; this.since = 0; this.ended = new Map(); }
  update(now, lm, ready, want) {
    const [shape, g] = pinchShape(lm); this.gather = g;
    const wrist = [lm[9].x, lm[9].y];
    const palm = hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) || 1e-6;
    if (shape !== this.cur) {
      if (this.cur !== null && now - this.since >= C.PS_HOLD) this.ended.set(this.cur, [now, wrist, [lm[12].x, lm[12].y]]);
      this.cur = shape; this.since = now;
    }
    for (const [k, e] of [...this.ended]) {
      if (hypot(wrist[0] - e[1][0], wrist[1] - e[1][1]) / palm > C.PS_MOVE || hypot(lm[12].x - e[2][0], lm[12].y - e[2][1]) / palm > C.PS_TIP_MOVE)
        this.ended.delete(k);
    }
    if (!ready || shape === null || now - this.since < C.PS_HOLD || now - this.lastFire < C.PS_COOLDOWN) return null;
    const before = shape === "open" ? "pinch" : "open";
    const e = this.ended.get(before);
    if (!e || this.since - e[0] > C.PS_GAP) return null;
    if (hypot(wrist[0] - e[1][0], wrist[1] - e[1][1]) / palm > C.PS_MOVE) return null;
    const ev = shape === "open" ? "spread" : "pinch";
    if (ev !== want) return null;
    this.ended.delete(before);
    this.lastFire = now;
    return ev;
  }
}

class SwipeDetector {
  constructor(need = null, straight = null, only = 0) {
    this.handSince = -999;
    this.need = need ?? C.SWIPE_DIST;
    this.straight = straight ?? C.SWIPE_STRAIGHT;
    this.only = only;
    this.history = []; this.palms = []; this.track = []; this.stillHist = [];
    this.lastTime = -999; this.lastDir = 0; this.lastOrigin = 0; this.lastTimeFire = -999;
    this.tipOrigin = null; this.ext = [0, 0];
    this.reset();
  }
  reset() {
    this.history.length = 0; this.palms.length = 0; this.track.length = 0;
    this.progress = 0; this.armed = false; this.origin = null; this.depart = null; this.peakSpeed = 0;
  }
  waveStrokes(now, palm) {
    const th = C.WAVE_AMP * palm;
    let d = 0;
    const [t0, x0] = this.track[0];
    let hi = x0, lo = x0, hiT = t0, loT = t0, ext = x0, extT = t0;
    const starts = [];
    for (const [t, xv] of this.track) {
      if (d === 0) {
        if (xv > hi) { hi = xv; hiT = t; }
        if (xv < lo) { lo = xv; loT = t; }
        if (xv - lo >= th) { d = 1; ext = xv; extT = t; starts.push(loT); }
        else if (hi - xv >= th) { d = -1; ext = xv; extT = t; starts.push(hiT); }
      } else if ((xv - ext) * d > 0) { ext = xv; extT = t; }
      else if ((ext - xv) * d >= th) { starts.push(extT); d = -d; ext = xv; extT = t; }
    }
    return starts.filter(s0 => now - C.WAVE_WINDOW <= s0 && s0 < now).length;
  }
  update(now, x, y, palmSize, openHand, blocked = false, relaxed = false, tip = null, stillXY = null) {
    this.palms.push([now, palmSize]);
    while (now - this.palms[0][0] > C.PALM_MEMORY) this.palms.shift();
    const palm = percentile(this.palms.map(p => p[1]), C.PALM_PERCENTILE) || 1e-6;
    this.history.push([now, x, y]);
    const sxy = stillXY ?? [x, y];
    this.stillHist.push([now, sxy[0], sxy[1]]);
    const keep = Math.max(C.ARM_STILL, C.SWIPE_WINDOW) + 0.1;
    while (this.stillHist.length && now - this.stillHist[0][0] > keep) this.stillHist.shift();
    this.track.push([now, x]);
    while (now - this.track[0][0] > C.WAVE_WINDOW + 0.8) this.track.shift();
    while (this.history.length && now - this.history[0][0] > keep) this.history.shift();

    const needStill = relaxed ? C.ARM_STILL_RELAXED : C.ARM_STILL;
    const rng = relaxed ? C.ARM_RANGE_RELAXED : C.ARM_RANGE;
    const recent = this.stillHist.filter(p => now - p[0] <= needStill);
    const recentXY = this.history.filter(p => now - p[0] <= needStill);
    const tsAll = this.stillHist.map(p => p[0]);
    const dt = tsAll.length > 2 ? median(diff(tsAll.slice(-8))) : 0;
    const covered = now - recent[0][0] >= Math.min(needStill * 0.9, needStill - Math.min(dt, 0.1));
    const xs = recent.map(p => p[1]), ys = recent.map(p => p[2]);
    let still = covered && (maxOf(xs) - minOf(xs)) / palm < rng && (maxOf(ys) - minOf(ys)) / palm < rng * 1.5;
    if (still && stillXY !== null && recentXY.length) {
      const txs = recentXY.map(p => p[1]), tys = recentXY.map(p => p[2]);
      if (Math.max(maxOf(txs) - minOf(txs), maxOf(tys) - minOf(tys)) / palm > C.TIP_STILL_RANGE) still = false;
    }
    if (still && recent.length > 2) {
      const ts = recent.map(p => p[0]);
      const gaps = diff(ts);
      const typical = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
      if (maxOf(gaps) > Math.max(C.STILL_MAX_GAP, typical * 2.2)) still = false;
    }
    if (still && !this.only && this.waveStrokes(now, palm) >= C.WAVE_TURNS) still = false;
    if (still && openHand && now - this.lastTime >= C.SWIPE_COOLDOWN && now - this.handSince >= C.SWIPE_ARM_ENTER) {
      this.armed = true;
      this.origin = [median(recentXY.map(p => p[1])), median(recentXY.map(p => p[2]))];
      this.tipOrigin = tip;
      this.depart = null; this.peakSpeed = 0; this.ext = [0, 0];
    }
    if (!this.armed || this.origin === null) { this.progress = 0; return null; }

    const dx = (x - this.origin[0]) / palm, dy = (y - this.origin[1]) / palm;
    this.progress = Math.abs(dx);
    this.ext = [Math.min(this.ext[0], dx), Math.max(this.ext[1], dx)];
    let prev = null;
    for (let i = this.history.length - 1; i >= 0; i--) { if (now - this.history[i][0] >= C.SPEED_DT) { prev = this.history[i]; break; } }
    if (prev) this.peakSpeed = Math.max(this.peakSpeed, Math.abs(x - prev[1]) / palm / (now - prev[0]));

    if (this.depart === null && hypot(dx, dy) > C.ARM_RANGE) this.depart = now;
    if (this.depart !== null && now - this.depart > C.SWIPE_WINDOW) { this.armed = false; return null; }

    let shapeOk = null;
    if (C.TIP_SHAPE && !this.only && tip !== null && this.tipOrigin !== null) {
      const tdx = (tip[0] - this.tipOrigin[0]) * 4 / 3, tdy = -(tip[1] - this.tipOrigin[1]);
      const ang = deg(Math.atan2(tdy, tdx));
      this.tipAngle = ang;
      shapeOk = dx > 0 ? (C.RIGHT_MIN_ANGLE <= ang && ang <= C.RIGHT_MAX_ANGLE) : Math.abs(Math.abs(ang) - 180) <= C.LEFT_MAX_TILT;
    }
    const need = shapeOk !== null ? (dx > 0 ? C.TIP_DIST : C.LEFT_DIST) : this.need;
    if (blocked || Math.abs(dx) < need) return null;
    if (shapeOk === null) {
      if (Math.abs(dx) < Math.abs(dy) * this.straight) return null;
    } else if (!shapeOk) {
      if (C.ATTEMPT_GUARD && this.peakSpeed >= C.SWIPE_MIN_SPEED) {
        this.lastDir = dx > 0 ? 1 : -1; this.lastOrigin = this.origin[0]; this.lastTimeFire = now;
      }
      return null;
    }
    if (!this.only && this.peakSpeed < C.SWIPE_MIN_SPEED) return null;
    const direction = dx > 0 ? 1 : -1;
    if (!this.only && (direction > 0 ? this.ext[0] : -this.ext[1]) < -C.SWIPE_OPP_MAX) { this.armed = false; return null; }
    this.armed = false;
    if (this.only && direction !== this.only) return null;
    if (this.lastDir === -direction && now - this.lastTimeFire < C.RETURN_TIME
        && (this.origin[0] - this.lastOrigin) * this.lastDir / palm > C.RETURN_AWAY
        && (this.only || (x - this.lastOrigin) * this.lastDir / palm > -C.RETURN_PASS)) {
      if (this.only || C.RETURN_ONCE > 0.5) this.lastDir = 0;
      return null;
    }
    this.lastTime = now; this.lastDir = direction; this.lastOrigin = this.origin[0]; this.lastTimeFire = now;
    return direction > 0 ? "right" : "left";
  }
}

class SwipeGuard extends SwipeDetector {
  constructor() { super(); this.hx = []; this.pend = null; this.fired = []; }
  reset() { super.reset(); this.pend = null; }
  update2(now, x, palmSize, r) {
    this.hx.push([now, x]); if (this.hx.length > 90) this.hx.shift();
    const palm = Math.max(1e-6, palmSize);
    if (r === "left") {
      const pts = this.hx.filter(([t]) => now - C.RETURN2_WIN - 0.45 <= t && t <= now - 0.2);
      let amp = 0, psp = 0;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          if (pts[j][0] - pts[i][0] > C.RETURN2_FAST) break;
          amp = Math.max(amp, (pts[j][1] - pts[i][1]) / palm);
        }
        for (let j = i + 1; j < pts.length; j++) {
          const dt = pts[j][0] - pts[i][0];
          if (dt >= 0.05) { psp = Math.max(psp, (pts[j][1] - pts[i][1]) / palm / dt); break; }
        }
      }
      const rightFired = this.fired.some(([t, d]) => d === "right" && now - t <= C.RETURN2_WIN + 0.45);
      if (amp >= C.RETURN2_DIST && psp >= C.RETURN2_RATIO * this.peakSpeed && !rightFired) return null;
    }
    const p = this.pend;
    if (p !== null) {
      p.ext = Math.max(p.ext, p.x0 - x);
      const peak = p.x0 - p.ext;
      const back = (x - peak) / palm;
      let sp = 0;
      for (let i = this.hx.length - 1; i >= 0; i--) {
        const [t0, x0] = this.hx[i];
        if (now - t0 >= 0.06) { sp = (x - x0) / palm / (now - t0); break; }
      }
      p.bspd = Math.max(p.bspd, sp);
      if (back >= C.WINDUP_BACK && p.bspd >= C.WINDUP_SPEED * p.spd) {
        this.pend = null; this.lastDir = 1; this.lastOrigin = peak;
        this.lastTimeFire = this.lastTime = now; this.armed = false;
        return "right";
      }
      if (now - p.t >= C.WINDUP_DELAY) { this.pend = null; return "left"; }
      return null;
    }
    if (r === "left" && C.WINDUP_DELAY > 0) { this.pend = { t: now, x0: x, ext: 0, spd: this.peakSpeed, bspd: 0 }; return null; }
    return r;
  }
  update(now, x, y, palmSize, openHand, blocked, relaxed, tip, stillXY) {
    const r = super.update(now, x, y, palmSize, openHand, blocked, relaxed, tip, stillXY);
    const out = this.update2(now, x, palmSize, r);
    if (out) { this.fired.push([now, out]); if (this.fired.length > 6) this.fired.shift(); }
    return out;
  }
}

class SeekDetector {
  constructor() {
    this.history = []; this.raw = []; this.times = [];
    this.lastTime = -999; this.lastDir = null; this.combo = 0; this.progress = 0; this.pending = null;
    this.attempt = [null, -999];
  }
  reset() { this.history.length = 0; this.raw.length = 0; this.progress = 0; this.pending = null; }
  update(now, angle, active, base, handPalm) {
    if (!active) { this.reset(); return null; }
    handPalm = handPalm || 1e-6;
    if (this.pending !== null) {
      const [direction, t0, base0] = this.pending;
      const mv = hypot(base[0] - base0[0], base[1] - base0[1]) / handPalm;
      if (mv > C.SEEK_HAND_STILL) { this.pending = null; this.history.length = 0; return null; }
      if (now - t0 < C.SEEK_CONFIRM) return null;
      this.pending = null;
      return this.fire(now, direction);
    }
    this.raw.push(angle);
    while (this.raw.length > Math.max(1, Math.trunc(C.SEEK_SMOOTH))) this.raw.shift();
    angle = median(this.raw);
    this.history.push([now, angle, base]);
    this.times.push(now); if (this.times.length > 8) this.times.shift();
    const dt = this.times.length > 2 ? median(diff(this.times)) : 0;
    const win = Math.max(C.SEEK_WINDOW, Math.min(dt, 0.12) * 2.5);
    while (this.history.length && now - this.history[0][0] > win) this.history.shift();
    const angles = this.history.map(p => p[1]);
    const toRight = angle - minOf(angles), toLeft = maxOf(angles) - angle;
    const d = toRight >= toLeft ? toRight : -toLeft;
    this.progress = Math.abs(d);
    if (Math.abs(d) >= C.SEEK_ANGLE * C.SEEK_ATTEMPT) {
      const dirNow = d < 0 ? "left" : "right";
      if (this.attempt[0] !== null && this.attempt[0] !== dirNow && now - this.attempt[1] < C.SEEK_RETURN_T) {
        this.history.length = 0; this.history.push([now, angle, base]); return null;
      }
      if (Math.abs(d) < C.SEEK_ANGLE) this.attempt = [dirNow, now];
    }
    if (Math.abs(d) < C.SEEK_ANGLE) return null;
    const direction = d < 0 ? "left" : "right";
    const since = now - this.lastTime;
    if (since < C.SEEK_MIN_GAP) return null;
    if (this.lastDir && direction !== this.lastDir && since < C.SEEK_LOCK) { this.history.length = 0; return null; }
    const startBase = this.history[0][2];
    if (hypot(base[0] - startBase[0], base[1] - startBase[1]) / handPalm > C.SEEK_HAND_STILL) { this.history.length = 0; return null; }
    this.pending = [direction, now, startBase];
    this.history.length = 0;
    return null;
  }
  fire(now, direction) {
    const since = now - this.lastTime;
    if (direction === this.lastDir && since < C.SEEK_LOCK + C.SEEK_CONFIRM) this.combo += 1; else this.combo = 1;
    this.lastDir = direction; this.lastTime = now; this.attempt = [direction, now];
    return direction;
  }
}

class FaceTracker {
  constructor() { this.face = null; this.others = []; this.seen = -999; this.count = 0; this.size = null; }
  update(raw, now) {
    this.count += 1;
    if (this.count % C.FACE_EVERY) return;
    const faces = (raw || []).map(b => [b[0] + b[2] / 2, b[1] + b[3] / 2, b[2], b[3]]);
    if (!faces.length) { this.others = []; return; }
    let mine = null;
    if (this.face !== null && now - this.seen < C.OWNER_LOCK_TIME) {
      const [fx, fy, fw] = this.face;
      let near = faces[0], best = Infinity;
      for (const f of faces) { const d = hypot(f[0] - fx, f[1] - fy); if (d < best) { best = d; near = f; } }
      if (hypot(near[0] - fx, near[1] - fy) < fw * C.OWNER_FOLLOW) mine = near;
    }
    if (mine === null && (this.face === null || now - this.seen >= C.OWNER_LOCK_TIME)) {
      let bv = -Infinity;
      for (const f of faces) { const v = f[2] * (1.0 - 0.8 * Math.abs(f[0] - 0.5)); if (v > bv) { bv = v; mine = f; } }
    }
    if (mine !== null && this.size !== null && mine[2] < this.size * 0.6) mine = null;
    if (mine !== null) {
      this.face = mine; this.others = faces.filter(f => f !== mine); this.seen = now;
      this.size = this.size === null ? mine[2] : this.size * 0.9 + mine[2] * 0.1;
    } else this.others = faces;
  }
  current(now) { return now - this.seen < C.FACE_MEMORY ? this.face : null; }
}

const handInfo = lm => [lm[0].x, lm[0].y, dist(lm[0], lm[9])];
function isOwnerHand(lm, face, others, prev) {
  const [wx, wy, palm] = handInfo(lm);
  const [fx, fy, fw, fh] = face;
  const keeping = prev !== null && hypot(wx - prev[0], wy - prev[1]) < 0.1;
  if (palm < fw * (keeping ? C.OWNER_KEEP_HAND : C.OWNER_MIN_HAND)) return false;
  const dx = (wx - fx) / fw, dy = (wy - fy) / fh;
  if (Math.abs(dx) > C.OWNER_REACH_X || dy < -C.OWNER_REACH_UP || dy > C.OWNER_REACH_DOWN) return false;
  const mine = hypot(dx, dy * 0.7);
  for (const [ox, oy, ow, oh] of others) {
    if (hypot((wx - ox) / ow, (wy - oy) / oh * 0.7) < mine && (palm < fw * 0.5 || ow >= fw * 0.6)) return false;
  }
  return true;
}
function chooseHand(found, face, others, prev, faceSize) {
  if (!found.length) return [null, []];
  let mine;
  if (C.OWNER_ONLY && face !== null) mine = found.filter(h => isOwnerHand(h, face, others, prev));
  else if (C.OWNER_ONLY && faceSize !== null) {
    mine = found.filter(h => {
      const [wx, wy, palm] = handInfo(h);
      const keeping = prev !== null && hypot(wx - prev[0], wy - prev[1]) < 0.1;
      return palm >= faceSize * (keeping ? C.OWNER_KEEP_HAND : C.OWNER_MIN_HAND);
    });
  } else if (C.OWNER_ONLY) mine = [];
  else mine = [...found];
  const ignored = found.filter(h => !mine.includes(h));
  if (!mine.length) return [null, ignored];
  let biggest = mine[0];
  for (const h of mine) if (handInfo(h)[2] > handInfo(biggest)[2]) biggest = h;
  if (prev !== null) {
    let best = mine[0], bd = Infinity;
    for (const h of mine) { const i = handInfo(h); const d = hypot(i[0] - prev[0], i[1] - prev[1]); if (d < bd) { bd = d; best = h; } }
    const bi = handInfo(best);
    if (hypot(bi[0] - prev[0], bi[1] - prev[1]) < 0.25 && bi[2] >= handInfo(biggest)[2] * 0.6) return [best, ignored];
  }
  return [biggest, ignored];
}

function moved(hist, now, win) {
  const pts = hist.filter(p => now - p[0] <= win);
  if (pts.length < 2) return 0;
  const xs = pts.map(p => p[1]), ys = pts.map(p => p[2]), ps = pts.map(p => p[3]);
  return Math.max(maxOf(xs) - minOf(xs), maxOf(ys) - minOf(ys)) / (median(ps) || 1e-6);
}

// ---------------------------------------------------------------
// 맞춤 조정 (Mac Adapter와 같은 배수: 단계당 4%, -3(너그럽게) ~ +5(엄격하게))
export function applyLevels(levels = {}, settings = {}) {
  const m = k => 1 + 0.04 * (levels[k] || 0);
  C.TIP_DIST = BASE.TIP_DIST * m("swipe");
  C.LEFT_DIST = BASE.LEFT_DIST * m("swipe");
  C.SEEK_ANGLE = (settings.seekAngle ?? BASE.SEEK_ANGLE) * m("seek");
  C.HOLD_TIME = (settings.holdTime ?? BASE.HOLD_TIME) * m("play");
  C.FIST_TIGHT_HOLD = BASE.FIST_TIGHT_HOLD * m("play");
  C.PS_MOVE = BASE.PS_MOVE / m("desktop");
  C.VOL_START = BASE.VOL_START * m("volume");
  if (settings.ownerOnly !== undefined) C.OWNER_ONLY = !!settings.ownerOnly;
  if (settings.swipeReverse !== undefined) C.SWIPE_LEFT_IS_NEXT = !!settings.swipeReverse;
  if (settings.volSpeed !== undefined) C.VOL_ACCEL = [0.9, 0.8, 0.68][settings.volSpeed] ?? 0.8;
  if (settings.powerSave !== undefined) C.IDLE_AFTER = settings.powerSave ? 5.0 : 1e9;
}

// ---------------------------------------------------------------
export class Engine {
  constructor() {
    this.stab = new Stabilizer(C.STABLE_TIME);
    this.swipe = new SwipeGuard();
    this.pinch = new PinchSpread();
    this.seek = new SeekDetector();
    this.face = new FaceTracker();
    this.enabled = { play: true, swipe: true, seek: true, volume: true, desktop: true };
    this.recog = true;
    this.frames = 0; this.fpsTimer = -1e9; this.startTime = -1e9;
    this.searchUntil = 0;
    this.s = {
      swipeTime: -999, desktopShown: false, desktopTime: -999, lastIndex: -999, indexStart: null,
      handSince: null, holdStart: null, holdNeed: C.HOLD_TIME, fistReleased: true, armed: false,
      lastPalm: -999, lastFist: -999, rawWasFist: false, fistScore: null, thumbScore: null,
      volDir: null, volSince: null, volLastOk: -999, volNext: 0, volSteps: 0, volBlock: false,
      lastSeen: -999, lastOpen: -999, curlStart: null, lastRelax: -999, prevWrist: null, wideN: 0,
      fistPeak: 0, seekPeak: 0, lastSeekT: -999, swipePeak: 0,
    };
    this.fistHist = []; this.openHist = []; this.moveHist = [];
    // 화면 표시용 (매 프레임 갱신)
    this.view = { hand: null, ignored: [], status: "손을 보여주세요", progress: 0, ready: false, readyDot: false, vol: null, face: null, pose: null };
    this.onAlmost = null;   // (종류) → 거의 됐는데 실행 안 됨 (맞춤·신호용)
  }
  /** 이번 프레임에 손을 몇 개 찾아야 하는지 (다른 사람 손이 보이면 잠깐 2개) */
  wantHands(now) { return C.OWNER_ONLY && now < this.searchUntil ? 2 : 1; }
  /** 이번 프레임에 얼굴을 찾아야 하는지 (FaceTracker는 3프레임에 한 번만 씀) */
  needFace() { return C.OWNER_ONLY && (this.face.count + 1) % C.FACE_EVERY === 0; }
  /** 절전: 손이 한동안 안 보이면 2프레임에 한 번만 찾음 → true면 이번 프레임은 건너뜀 */
  willSkip(now) {
    const s = this.s;
    const idle = now - s.lastSeen > C.IDLE_AFTER && now - this.startTime > C.IDLE_AFTER;
    return (idle && this.frames % 2 === 1) || !this.recog;
  }
  /**
   * 한 프레임 처리.  found: 찾은 손들 (각 21점), faces: 얼굴 상자들 (없으면 []), skip: willSkip() 결과
   * allow(detail): 실행해도 되는지 (튜토리얼·알림 카드 등) → 반환: 실행된 제스처 목록
   */
  step(now, found, faces, skip, allow = () => true) {
    const s = this.s, out = [];
    const fire = d => { if (allow(d)) out.push(d); };
    if (skip) found = [];
    if (C.OWNER_ONLY && !skip) this.face.update(faces, now);
    const face = C.OWNER_ONLY ? this.face.current(now) : null;
    let progress = 0, readyDot = false;
    const [hand, ignored] = chooseHand(found, face, this.face.others, s.prevWrist, this.face.size);
    if (ignored.length) this.searchUntil = now + C.SEARCH_TIME;
    let status = this.view.status, pose = null;
    if (hand) {
      const lm = hand;
      if (s.prevWrist !== null && hypot(lm[0].x - s.prevWrist[0], lm[0].y - s.prevWrist[1]) > 0.25) {
        this.swipe.reset(); this.pinch.reset(); this.seek.reset();
        this.fistHist.length = 0; this.moveHist.length = 0; this.stab.reset(); s.handSince = now;
      }
      s.prevWrist = [lm[0].x, lm[0].y];
      if (s.handSince === null) s.handSince = now;
      const ready = now - s.handSince >= C.READY_TIME;
      this.touchHook?.(now, lm, ready);   // (15일차) 프리미엄 터치: Mac 엔진과 같은 자리에서 먼저 판단
      s.lastSeen = now;
      this.moveHist.push([now, lm[9].x, lm[9].y, dist(lm[0], lm[9])]);
      while (now - this.moveHist[0][0] > 1.2) this.moveHist.shift();
      const [rawScore, nExt, ext, rawThumb] = fingerScores(lm);
      this.fistHist.push([now, rawScore, rawThumb]);
      while (now - this.fistHist[0][0] > C.FIST_SMOOTH) this.fistHist.shift();
      s.fistScore = median(this.fistHist.map(v => v[1]));
      this.openHist.push([now, [8, 12, 16, 20].reduce((a, k) => a + dist3(lm[0], lm[k]) / (dist3(lm[0], lm[k - 3]) || 1e-6), 0) / 4]);
      while (now - this.openHist[0][0] > C.FIST_SMOOTH) this.openHist.shift();
      const openScore = median(this.openHist.map(v => v[1]));
      s.thumbScore = median(this.fistHist.map(v => v[2]));
      const thumbOk = s.thumbScore < (s.rawWasFist ? C.THUMB_FOLD + 0.15 : C.THUMB_FOLD);
      let rawPose;
      if (s.fistScore < (s.rawWasFist ? C.FIST_EXIT : C.FIST_ENTER) && thumbOk) rawPose = "fist";
      else if (nExt === 4) rawPose = "palm";
      else rawPose = "other";
      s.rawWasFist = rawPose === "fist";
      pose = this.stab.update(rawPose, now);

      const idxR = [8, 12, 16, 20].map(k => dist3(lm[0], lm[k]) / (dist3(lm[0], lm[k - 2]) || 1e-6));
      const indexLike = idxR[0] >= C.IDX_MIN && idxR[0] - maxOf(idxR.slice(1)) >= C.IDX_MARGIN;
      if ((ext[0] && !ext.slice(1).some(Boolean)) || indexLike) { if (s.indexStart === null) s.indexStart = now; s.lastIndex = now; }
      else if (now - s.lastIndex >= C.OPEN_GRACE) s.indexStart = null;
      let indexPose = s.indexStart !== null && now - s.indexStart >= C.INDEX_HOLD && now - s.lastOpen >= C.INDEX_AFTER_PALM
        && now - s.lastIndex < C.OPEN_GRACE && nExt <= 2 && rawPose !== "fist";
      const tpInfo = {};
      let tp = C.VOL_ON && ready ? thumbPose(lm, s.fistScore, s.thumbScore, s.volSteps >= 1 ? s.volDir : null, tpInfo) : null;
      if (tp === "down" && tpInfo.wide && s.volDir !== "down") { s.wideN += 1; if (s.wideN < C.VOL_WIDE_FRAMES) tp = null; }
      else s.wideN = 0;
      if (tp !== null) indexPose = false;

      if (nExt <= 1) { if (s.curlStart === null) s.curlStart = now; if (now - s.curlStart >= C.RELAX_MIN) s.lastRelax = now; }
      else s.curlStart = null;
      const relaxed = now - s.lastRelax <= C.RELAX_WINDOW;

      // ② 손바닥 휙
      if (nExt >= 3) s.lastOpen = now;
      const openHand = now - s.lastOpen < C.OPEN_GRACE && rawPose !== "fist" && !indexPose;
      this.swipe.handSince = s.handSince;
      const blocked = !ready || rawPose === "fist" || indexPose;
      const [sx, sy] = C.TIP_SHAPE ? [lm[12].x, lm[12].y] : [lm[9].x, lm[9].y];
      const direction = this.swipe.update(now, sx, sy, dist(lm[0], lm[9]), openHand && ready, blocked, relaxed && nExt >= 3, [lm[12].x, lm[12].y], [lm[9].x, lm[9].y]);
      if (direction) s.swipePeak = 0;
      else if (this.swipe.armed) s.swipePeak = Math.max(s.swipePeak, this.swipe.progress);
      else if (s.swipePeak > 0) { if (s.swipePeak >= 0.6 * Math.min(C.TIP_DIST, C.LEFT_DIST)) this.onAlmost?.("swipe", now); s.swipePeak = 0; }
      if (direction) {
        s.swipeTime = now;
        const isNext = (direction === "left") === C.SWIPE_LEFT_IS_NEXT;
        if (this.enabled.swipe) fire(isNext ? "next" : "prev");
        s.holdStart = null;
      }

      // 모았다 펴기 = 바탕화면(아이패드: 닫고 홈으로) / 다시 모으기 = 돌아오기
      const want = now - s.desktopTime < C.DESKTOP_MIN_GAP || now - s.swipeTime < C.SWIPE_PS_BLOCK ? null
        : (s.desktopShown && now - s.desktopTime <= C.DESKTOP_REOPEN ? "pinch" : "spread");
      const ps = this.pinch.update(now, lm, ready, want);
      if (ps === "spread") {
        if (this.enabled.desktop && allow("desk")) { out.push("desk"); s.desktopShown = true; s.desktopTime = now; }
        s.holdStart = null; this.swipe.reset();
      } else if (ps === "pinch") {
        if (this.enabled.desktop && allow("undesk")) { out.push("undesk"); s.desktopShown = false; s.desktopTime = now; }
        s.holdStart = null; this.swipe.reset();
      }

      // ③ 검지 까딱 = 5초 앞/뒤
      const indexAngle = deg(Math.atan2(lm[8].x - lm[5].x, -(lm[8].y - lm[5].y)));
      let seekDir = this.seek.update(now, indexAngle, indexPose && ready, [lm[5].x, lm[5].y], dist(lm[0], lm[9]));
      if (seekDir && moved(this.moveHist, now, C.SEEK_STILL_WIN) > C.SEEK_STILL) seekDir = null;
      if (seekDir) {
        s.seekPeak = 0; s.lastSeekT = now;
        if (this.enabled.seek) fire(seekDir === "right" ? "seek+" : "seek-");
      } else if (indexPose && now - s.lastSeekT > 1.0) {
        s.seekPeak = Math.max(s.seekPeak, this.seek.progress);
        if (s.seekPeak >= C.SEEK_ANGLE * 0.7 && this.seek.progress < C.SEEK_ANGLE * 0.3) { this.onAlmost?.("seek", now); s.seekPeak = 0; }
      } else s.seekPeak = 0;

      // ① 주먹 = 재생/정지
      if (pose === "palm" || openScore >= C.FIST_REARM) { s.armed = true; s.lastPalm = now; s.volBlock = false; }
      if (pose !== "fist") { s.holdStart = null; s.fistReleased = true; }
      const nearMouth = face !== null && Math.abs(lm[9].x - face[0]) < face[2] * C.MOUTH_X && lm[9].y - face[1] > face[3] * C.MOUTH_Y;
      if (nearMouth) s.holdStart = null;
      if (ready && pose === "fist" && !s.volBlock && !nearMouth && now - s.lastFist >= C.FIST_COOLDOWN) {
        if (s.holdStart === null) {
          if (s.armed && now - s.lastPalm <= C.FIST_FROM_OPEN) { s.holdStart = now; s.holdNeed = C.HOLD_TIME; }
          else if (s.fistReleased && s.fistScore < C.FIST_TIGHT) { s.holdStart = now; s.holdNeed = C.FIST_TIGHT_HOLD; }
        } else if (s.holdNeed === C.FIST_TIGHT_HOLD && s.fistScore >= C.FIST_TIGHT + 0.03) s.holdStart = null;
        if (s.holdStart !== null) {
          progress = Math.min((now - s.holdStart) / s.holdNeed, 1.0);
          if (progress >= 1.0 && moved(this.moveHist, now, now - s.holdStart) > C.FIST_STILL) { s.holdStart = now; progress = 0; }
          if (progress >= 1.0) {
            if (this.enabled.play) fire("play");
            s.lastFist = now; s.armed = false; s.fistReleased = false; s.holdStart = null;
          }
        }
      }
      if (s.holdStart !== null) s.fistPeak = Math.max(s.fistPeak, progress);
      else if (s.fistPeak > 0) { if (s.fistPeak >= 0.5 && now - s.lastFist > 0.3) this.onAlmost?.("play", now); s.fistPeak = 0; }

      // ⑥ 엄지 위/아래 = 볼륨 (들고 있는 동안 계속, 점점 빠르게)
      if (tp !== null) {
        s.volLastOk = now;
        if (tp !== s.volDir) { s.volDir = tp; s.volSince = now; s.volSteps = 0; s.volNext = now + C.VOL_START; }
      } else if (s.volDir !== null && now - s.volLastOk > C.VOL_GRACE) { s.volDir = null; s.volSince = null; s.volSteps = 0; }
      if (s.volDir !== null) {
        s.holdStart = null; s.armed = false; s.volBlock = true;
        if (s.volSteps === 0) progress = Math.min((now - s.volSince) / C.VOL_START, 1.0);
        if (now >= s.volNext && now - s.volLastOk <= C.VOL_GRACE) {
          if (this.enabled.volume) fire(s.volDir === "up" ? "vol+" : "vol-");
          s.volSteps += 1;
          s.volNext = now + Math.max(C.VOL_FAST, C.VOL_SLOW * C.VOL_ACCEL ** (s.volSteps - 1));
          progress = 0;
        }
      }
      readyDot = ready && openHand && this.swipe.armed && this.swipe.depart === null && progress === 0;
      if (!ready) status = "인식 중...";
      else if (s.volDir !== null) status = s.volDir === "up" ? "볼륨 올리는 중" : "볼륨 내리는 중";
      else if (pose === "fist" && s.holdStart === null && s.fistReleased && now - s.lastFist >= C.FIST_COOLDOWN) status = "주먹을 꽉 쥐거나, 손을 폈다가 쥐면 재생/정지돼요";
      else status = "준비됨";
      this.view.ready = ready;
    } else if (now - s.lastSeen > C.LOST_GRACE) {
      s.prevWrist = null; s.handSince = null; s.holdStart = null; s.armed = false; s.fistReleased = true;
      s.curlStart = null; s.rawWasFist = false; s.fistScore = null; this.fistHist.length = 0; this.openHist.length = 0;
      s.thumbScore = null; s.volDir = null; s.volSince = null; s.volSteps = 0; s.volBlock = false;
      this.stab.reset(); this.swipe.reset(); this.pinch.reset(); this.seek.reset();
      s.fistPeak = 0; s.seekPeak = 0;
      status = "손을 보여주세요"; this.view.ready = false;
    }
    if (!hand) this.touchHook?.(now, null, false);
    if (C.OWNER_ONLY && this.face.size === null) status = "얼굴을 보여 주세요 (처음 한 번, 내 얼굴을 확인해요)";
    if (!this.recog) status = "제스처 인식이 꺼져 있어요";
    this.frames += 1;
    if (now - this.fpsTimer >= 1.0) { this.frames = 0; this.fpsTimer = now; }
    Object.assign(this.view, { hand, ignored, status, progress, readyDot, vol: s.volDir, face, pose });
    return out;
  }
}
