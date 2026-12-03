// Handrl for iPad – 프리미엄 터치(포인터 · 클릭) · 두 손가락 스크롤 판단
// Mac 엔진(handrl_touch.py)을 그대로 옮김: 같은 손 좌표를 넣으면 같은 메시지가 나옴 (test/touch_parity.mjs 로 확인)
// 메시지: {t:"touch", mode:"pointer"|"scroll"|"off", ev:null|"start"|"end"|"arming"|"center"|"touch"|"lift", dx, dy, pinch, scroll, vel, rate, p}

export const T = {
  POINT_HOLD: 0.7, POINT_STILL: 0.18, EXIT_LOST: 1.5, EXIT_PALM: 0.5,
  PINCH_ON: 0.36, PINCH_ARM: 0.5, PINCH_ARM_T: 0.8, PINCH_FRAMES: 2, DOWN_MAX: 4.0,
  DEAD: 0.004, SIZE_WIN: 1.0, PINCH_OFF: 0.48, PINCH_FAR: 0.9, REWIND: 0.3, DOWN_FREEZE: 0.15,
  GAIN: [0.55, 0.85, 1.20],
  SCROLL_HOLD: 0.3, SCROLL_LOST: 0.8,
  FLICK_V_ON: 3.0, FLICK_V_OFF: 1.5, FLICK_AMP: 0.30, FLICK_PEAK: 5.0, FLICK_RETURN_T: 0.8, FLICK_RETURN_X: 1.25,
  FLICK_GAIN: 500.0, FLICK_VEL_K: 0.5, FLICK_VEL_MAX: 4000.0,
  POINT_TIP_Y: 0.8, DRAG_SLOP: 0.04, EXT: 1.1,
  SCROLL_PAIR_GAP: 0.28, SCROLL_THUMB: 0.65, SCROLL_THUMB_LOOSE: 0.95,
  L_THUMB: 0.6, POINT_FINGER_X: 1.5, FILTER_BETA: 10.0,
  TRIG_CENTER: true, TRIG_OPEN: 0.5, TRIG_CLOSE: 0.2, TRIG_CW: 0.4, TRIG_MOVE: 0.3, TRIG_GAP: 1.0,
  BACK_TO_POINTER: true, BACK_HOLD: 0.35, CENTER_HOLD: 1.5,
  TAP_CLICK: false, THREE_GAP: 0.32, STRONG_EXT: 1.2, L_INDEX_UP: -30.0,
};

const d3 = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const deg = r => r * 180 / Math.PI;
const r5 = v => Math.round(v * 1e5) / 1e5;
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const median = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export const fingers = lm => [8, 12, 16, 20].map(k => d3(lm[0], lm[k]) > d3(lm[0], lm[k - 2]) * T.EXT);
export const strongExt = (lm, k) => d3(lm[0], lm[k]) > d3(lm[0], lm[k - 2]) * T.STRONG_EXT;

/** 포인터 손 = 엄지 · 검지 · 중지를 폄 (약지 · 새끼 접음) */
export function isThree(lm) {
  const e = fingers(lm);
  if (!(e[0] && e[1] && !strongExt(lm, 16) && !strongExt(lm, 20))) return false;
  const palm = d2(lm[0], lm[9]) || 1e-6;
  if (d2(lm[8], lm[12]) / palm < T.THREE_GAP) return false;
  if (Math.min(d2(lm[4], lm[11]), d2(lm[4], lm[12]), d2(lm[4], lm[14])) / palm < T.L_THUMB) return false;
  const up = deg(Math.atan2(-(lm[8].y - lm[5].y), Math.abs(lm[8].x - lm[5].x)));
  return lm[4].y > lm[8].y && up > T.L_INDEX_UP;
}
/** 검지 · 중지를 붙여서 편 손 (스크롤 손) */
export function isTwo(lm) {
  const e = fingers(lm);
  const palm = d2(lm[0], lm[9]) || 1e-6;
  const m = Math.min(d2(lm[4], lm[10]), d2(lm[4], lm[14])) / palm;
  const thumbOk = m < T.SCROLL_THUMB || m < T.SCROLL_THUMB_LOOSE;
  return e[0] && e[1] && !strongExt(lm, 16) && !strongExt(lm, 20) && d2(lm[8], lm[12]) / palm < T.SCROLL_PAIR_GAP && thumbOk;
}
export const midRatio = lm => Math.min(d2(lm[4], lm[12]), d2(lm[4], lm[11])) / (d2(lm[0], lm[9]) || 1e-6);
export function tipsTogether(lm) {
  const palm = d2(lm[0], lm[9]) || 1e-6;
  return Math.max(d2(lm[4], lm[8]), d2(lm[4], lm[12]), d2(lm[8], lm[12])) / palm;
}
export function midShape(lm) { const e = fingers(lm); return e[0] && !e[2] && !e[3]; }
export const handSize = lm => Math.max(d2(lm[0], lm[9]), 1.25 * d2(lm[5], lm[17])) || 1e-6;
export const anchor = lm => [(lm[5].x + lm[9].x) / 2, (lm[5].y + lm[9].y) / 2];

/** 손 떨림 거르기 */
class OneEuro {
  constructor(mincut = 1.2, beta = 0.04, dcut = 1.0) { this.mincut = mincut; this.beta = beta; this.dcut = dcut; this.x = this.dx = this.t = null; }
  static a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  reset() { this.x = this.dx = this.t = null; }
  call(x, t) {
    if (this.t === null) { this.x = x; this.dx = 0.0; this.t = t; return x; }
    const dt = Math.max(t - this.t, 1e-3);
    this.t = t;
    const dx = (x - this.x) / dt;
    let a = OneEuro.a(this.dcut, dt);
    this.dx = a * dx + (1 - a) * this.dx;
    const cut = this.mincut + this.beta * Math.abs(this.dx);
    a = OneEuro.a(cut, dt);
    this.x = a * x + (1 - a) * this.x;
    return this.x;
  }
}

export class TouchScroll {
  constructor() { this.mode = "off"; this.reset(); }
  reset() {
    this.mode = "off";
    this.cand = null; this.lastSeen = null; this.palmSince = null; this.prev = null;
    this.fx = new OneEuro(); this.fy = new OneEuro();
    this.down = false; this.downT = 0.0;
    this.moves = [];            // [시각, dx, dy]
    this.sy = null; this.svel = []; this.scrollSeen = 0.0; this.startT = 0.0;
    this.prs = []; this.closeN = 0;
    this.tq = []; this.trig = null; this.trigLast = -9.0;
    this.sizes = [];
    this.fax = new OneEuro(1.2, T.FILTER_BETA); this.fay = new OneEuro(1.2, T.FILTER_BETA);
    this.fox = new OneEuro(1.2, 5.0);
    this.armSent = 0.0; this.sTouch = false; this.spos = 0.0; this.st = 0.0; this.slop = null;
    this.flPrev = null; this.fl = null; this.flLast = null; this.flR = null;
    this.entries = 0;
  }
  get active() { return this.mode !== "off"; }
  seekOk() { return false; }
  cancel(now) { return this._end(now); }
  _msg(ev = null, kw = {}) { return { t: "touch", mode: this.mode, ev, ...kw }; }
  _svel() {
    if (this.svel.length < 2) return 0.0;
    const [t0, y0] = this.svel[0], [t1, y1] = this.svel[this.svel.length - 1];
    return t1 - t0 > 0.03 ? (y1 - y0) / (t1 - t0) : 0.0;
  }
  /** 손이 안 보이는 프레임 */
  lost(now) {
    if (this.mode === "off") {
      this.cand = null;
      if (this.armSent > 0) { this.armSent = 0.0; return [this._msg("arming", { p: 0.0 })]; }
      return null;
    }
    if (this.lastSeen !== null && now - this.lastSeen > (this.mode === "scroll" ? T.SCROLL_LOST : T.EXIT_LOST)) return this._end(now);
    return null;
  }
  _end(now) {
    const out = [];
    if (this.down) { out.push(this._msg("up")); this.down = false; }
    const vel = this.mode === "scroll" && this.sTouch ? this._svel() : 0.0;
    this.sTouch = false;
    const mode = this.mode;
    this.mode = "off";
    out.push({ t: "touch", mode: "off", ev: "end", was: mode, vel: r1(vel), rate: true });
    this.cand = null; this.prev = null; this.sy = null; this.st = 0.0; this.spos = 0.0; this.sTouch = false;
    this.svel.length = 0; this.moves.length = 0; this.prs.length = 0; this.closeN = 0;
    this.tq.length = 0; this.trig = null;
    this.fx.reset(); this.fy.reset();
    return out;
  }
  /** 손이 보이는 프레임 → 앱에 보낼 메시지 목록 (없으면 null) */
  update(now, lm, ready, allowTouch, allowScroll, speed = 1) {
    const palm = d2(lm[0], lm[9]) || 1e-6;
    this.lastSeen = now;
    const point = isThree(lm);
    let two = isTwo(lm);
    if (this.mode === "pointer" && (midRatio(lm) < T.PINCH_OFF || tipsTogether(lm) < 0.35 || now - this.trigLast < T.CENTER_HOLD)) two = false;
    const e = fingers(lm);
    const out = [];

    // 손바닥을 펴면 끔
    if (this.mode !== "off") {
      if (e.filter(Boolean).length === 4 && strongExt(lm, 16) && strongExt(lm, 20) && !this.down) {
        if (this.palmSince === null) this.palmSince = now;
        if (now - this.palmSince >= T.EXIT_PALM) { this.palmSince = null; return this._end(now); }
      } else this.palmSince = null;
    }

    // 포인터 중 두 손가락 → 스크롤, 스크롤 중 세 손가락 → 포인터
    if (this.mode === "off" || (this.mode === "pointer" && two && !this.down) || (this.mode === "scroll" && point)) {
      const want = two && allowScroll ? "scroll" : (point && allowTouch ? "pointer" : null);
      if (want === null || !ready) {
        this.cand = null;
        if (this.armSent > 0 && this.mode === "off") { this.armSent = 0.0; return [this._msg("arming", { p: 0.0 })]; }
      } else {
        const [x, y] = anchor(lm);
        if (this.cand === null || this.cand[0] !== want) this.cand = [want, now, x, y];
        else {
          const still = Math.hypot(x - this.cand[2], y - this.cand[3]) / palm;
          if (still > T.POINT_STILL && !(this.mode === "scroll" && want === "pointer" && T.BACK_TO_POINTER)) {
            this.cand = [want, now, x, y];
            if (this.armSent > 0 && this.mode === "off") { this.armSent = 0.0; return [this._msg("arming", { p: 0.0 })]; }
          } else if (this.mode === "off" && want === "pointer" && now - this.cand[1] < T.POINT_HOLD) {
            const pr = Math.max(0.0, (now - this.cand[1] - 0.15) / (T.POINT_HOLD - 0.15));
            if (pr > 0 && Math.abs(pr - this.armSent) >= 0.05) { this.armSent = pr; return [this._msg("arming", { p: r2(pr) })]; }
          } else if (now - this.cand[1] >= (want === "pointer" ? (this.mode === "scroll" && T.BACK_TO_POINTER ? T.BACK_HOLD : T.POINT_HOLD) : T.SCROLL_HOLD)) {
            if (this.mode !== "off") out.push(...this._end(now));
            this.mode = want;
            this.armSent = 0.0; this.startT = now; this.entries += 1;
            this.cand = null; this.prev = null;
            this.fx.reset(); this.fy.reset(); this.fax.reset(); this.fay.reset(); this.fox.reset();
            this.sizes.length = 0; this.down = false;
            out.push(this._msg("start"));
          }
        }
      }
      if (this.mode === "off" || out.length) return out.length ? out : null;
    }

    if (this.mode === "pointer") {
      const g = T.GAIN[Math.max(0, Math.min(2, Math.trunc(speed)))];
      this.sizes.push([now, handSize(lm)]);
      while (this.sizes.length && now - this.sizes[0][0] > T.SIZE_WIN) this.sizes.shift();
      const size = median(this.sizes.map(v => v[1]));
      let [ax, ay] = anchor(lm);
      ax = lm[5].x;
      ay = ay * (1 - T.POINT_TIP_Y) + lm[7].y * T.POINT_TIP_Y;
      ax = ax + T.POINT_FINGER_X * this.fox.call(lm[7].x - lm[5].x, now);
      const x = this.fax.call(ax, now), y = this.fay.call(ay, now);
      let dx = 0.0, dy = 0.0;
      if (this.prev !== null) {
        const ddx = (x - this.prev[0]) / size, ddy = (y - this.prev[1]) / size;
        const step = Math.hypot(ddx, ddy);
        const acc = 1.0;
        const soft = Math.min(1.0, step / T.DEAD);
        dx = ddx * g * acc * soft; dy = ddy * g * acc * soft;
      }
      this.prev = [x, y, now];
      const pr = midRatio(lm);
      this.prs.push([now, pr]);
      while (this.prs.length && now - this.prs[0][0] > T.PINCH_ARM_T) this.prs.shift();
      const pinch = Math.max(0.0, Math.min(1.0, (T.PINCH_FAR - pr) / (T.PINCH_FAR - T.PINCH_ON)));
      this.closeN = (T.TAP_CLICK && pr < T.PINCH_ON && midShape(lm)) ? this.closeN + 1 : 0;
      const armed = this.prs.some(v => v[1] > T.PINCH_ARM);
      let ev = null; const kw = {};
      if (!this.down && this.closeN >= T.PINCH_FRAMES && armed) {
        this.down = true; this.downT = now; ev = "down"; this.slop = 0.0;
        const rw = [-this.moves.filter(m => now - m[0] <= T.REWIND).reduce((s, m) => s + m[1], 0),
                    -this.moves.filter(m => now - m[0] <= T.REWIND).reduce((s, m) => s + m[2], 0)];
        kw.rewind = [r5(rw[0]), r5(rw[1])];
        dx = dy = 0.0;
      } else if (this.down && (pr > T.PINCH_OFF || now - this.downT > T.DOWN_MAX)) { this.down = false; ev = "up"; }
      if (this.down && now - this.downT < T.DOWN_FREEZE) dx = dy = 0.0;
      if (this.down && this.slop !== null) {
        this.slop += Math.hypot(dx, dy);
        if (this.slop < T.DRAG_SLOP) dx = dy = 0.0; else this.slop = null;
      }
      this.moves.push([now, dx, dy]);
      // 엄지를 중지에 터치 = 포인터를 화면 가운데로
      if (T.TRIG_CENTER && !this.down) {
        const mr = midRatio(lm);
        const tv = Math.min(mr, tipsTogether(lm));
        const an = anchor(lm);
        this.tq.push([now, mr, an[0] / palm, an[1] / palm]);
        while (this.tq.length && now - this.tq[0][0] > T.TRIG_CW + 0.2) this.tq.shift();
        if (tv <= T.TRIG_CLOSE && now - this.trigLast > T.TRIG_GAP && this.tq.some(q => now - q[0] <= T.TRIG_CW && q[1] >= T.TRIG_OPEN)) {
          const win = this.tq.filter(q => q[0] >= now - T.TRIG_CW);
          const mv = Math.max(...win.map(q => Math.hypot(q[2] - win[0][2], q[3] - win[0][3])));
          if (mv <= T.TRIG_MOVE && ev === null) {
            this.trigLast = now; this.tq.length = 0; this.moves.length = 0;
            out.push(this._msg("center", { dx: 0.0, dy: 0.0, pinch: 0.0, down: false }));
            return out;
          }
        }
      }
      while (this.moves.length && now - this.moves[0][0] > 1.0) this.moves.shift();
      out.push(this._msg(ev, { dx: r5(dx), dy: r5(dy), pinch: r2(pinch), down: this.down, ...kw }));
      return out;
    }

    if (this.mode === "scroll") { const r = this._flick(now, lm, e); return r && r.length ? r : null; }
    return null;
  }

  /** 손가락 휙 스크롤 */
  _flick(now, lm, e) {
    let out = [];
    if (e.filter(Boolean).length <= 2 && !e[3]) this.scrollSeen = now;
    else if (now - this.scrollSeen > T.SCROLL_LOST) return this._end(now);
    this.sizes.push([now, handSize(lm)]);
    while (this.sizes.length && now - this.sizes[0][0] > T.SIZE_WIN) this.sizes.shift();
    const size = median(this.sizes.map(v => v[1]));
    let r = ((lm[8].y + lm[12].y) / 2 - (lm[5].y + lm[9].y) / 2) / size;
    this.flR = this.flR === null ? r : 0.6 * r + 0.4 * this.flR;
    r = this.flR;
    if (this.flPrev === null || now - this.flPrev[0] > 0.25) {
      if (this.fl !== null) { out = out.concat(this._flickEnd(now, this.fl)); this.fl = null; }
      this.flPrev = [now, r];
      return out;
    }
    const [t0, r0] = this.flPrev;
    this.flPrev = [now, r];
    const dt = Math.max(now - t0, 1e-3);
    const dr = r - r0;
    const v = dr / dt;
    const sgn = v > 0 ? 1 : -1;
    let st = this.fl;
    if (st !== null && (Math.abs(v) < T.FLICK_V_OFF || sgn !== st.s)) {
      this.fl = null;
      out = out.concat(this._flickEnd(now, st));
      st = null;
      if (Math.abs(v) < T.FLICK_V_ON) return out;
    }
    if (st === null) {
      if (Math.abs(v) < T.FLICK_V_ON) return out;
      const last = this.flLast;
      const ret = last !== null && now - last[0] < T.FLICK_RETURN_T && sgn !== last[1];
      this.fl = st = { s: sgn, amp: 0.0, peak: 0.0, live: false, ret, need: ret ? last[2] * T.FLICK_RETURN_X : 0.0, vs: [] };
    }
    st.amp += Math.abs(dr);
    st.peak = Math.max(st.peak, Math.abs(v));
    st.vs.push([now, dr]);
    while (st.vs.length && now - st.vs[0][0] > 0.12) st.vs.shift();
    if (!st.live && st.peak >= st.need && st.peak >= T.FLICK_V_ON) {
      st.live = true;
      out.push(this._msg("touch"));
      out.push(this._msg(null, { scroll: r1(st.s * st.amp * T.FLICK_GAIN), rate: true }));
    } else if (st.live) {
      const d = dr * st.s > 0 ? dr : 0.0;
      out.push(this._msg(null, { scroll: r1(d * T.FLICK_GAIN), rate: true }));
    }
    return out;
  }
  _flickEnd(now, st) {
    const out = [];
    if (st.live) {
      const vs = st.vs;
      const span = vs.length > 1 ? vs[vs.length - 1][0] - vs[0][0] : 0.0;
      const v = span > 0.03 ? vs.reduce((s, x) => s + x[1], 0) / span : 0.0;
      let vel = Math.max(-T.FLICK_VEL_MAX, Math.min(T.FLICK_VEL_MAX, v * T.FLICK_GAIN * T.FLICK_VEL_K));
      if (st.amp < T.FLICK_AMP || st.peak < T.FLICK_PEAK) vel = 0.0;
      out.push(this._msg("lift", { vel: r1(vel) }));
    }
    if (st.amp >= T.FLICK_AMP && st.peak >= T.FLICK_PEAK && st.live) this.flLast = [now, st.s, st.peak];
    else if (st.ret && this.flLast !== null) this.flLast = [now, this.flLast[1], this.flLast[2]];
    return out;
  }
}
