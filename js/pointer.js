// Handrl for iPad – 터치 화면: 파란 포인터 · 멈추면 클릭 · 두 손가락 스크롤 (Mac의 Touch.swift 와 같은 동작)
//  - 판단은 touch.js(TouchScroll)가 하고 {"t":"touch"} 메시지로 알려 줌 → 여기서 포인터를 움직이고 누르고 스크롤함
//  - 아이패드는 시스템 마우스가 없어서 "Handrl 화면 안"에서만 동작 (버튼 · 목록 · 설정 · 보기 화면의 버튼)
//  - 카메라는 초당 15~30장 → 받은 움직임을 그대로 쓰면 뚝뚝 끊김 → 120Hz 계산으로 목표까지 부드럽게 따라감
import { T as TC } from "./touch.js";

const DWELL = 1.5, DWELL_SHOW = 0.5, DWELL_R = 30, REARM = 60;   // 1.5초 멈추면 클릭 (Mac과 같음)
const CLICKABLE = 'button, a[href], input, select, textarea, summary, label, [data-act], [role="button"], .btn';
const RING_C = 2 * Math.PI * 24.25;

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

export class TouchUI {
  constructor({ onExport } = {}) {
    this.mode = "off"; this.pinch = 0; this.down = false; this.arming = 0; this.dwell = 0; this.onTarget = false;
    this.cur = { x: innerWidth / 2, y: innerHeight / 2 }; this.target = { ...this.cur }; this.lastTarget = { ...this.cur };
    this.pending = 0; this.momentum = 0; this.drain = 0; this.scrollTouching = false; this.scrollDir = 0; this.thumb = 0.5;
    this.moveSpeed = 0; this.handSpeed = 0; this.lastMove = performance.now() / 1000;
    this.dwellAt = { ...this.cur }; this.dwellStart = performance.now() / 1000; this.dwellArmed = false; this.lastDwellClick = { x: -9999, y: -9999 };
    this.snapRect = null; this.dwellRect = null; this.lastSnap = 0; this.scrollEl = null;
    this.acc = 0; this.last = 0; this.running = false; this.hudKey = ""; this.shown = false; this.rip = 1; this.ripT = -9;
    this.clicks = 0;
    // 화면에 뜨는 것 (피그마 Mac ⑥ Pointer · Scroll Indicator · HUD)
    this.ptr = el("div", "tptr", `<i class="rip"></i><i class="ring"></i><svg class="prog" viewBox="0 0 52 52"><circle class="bg" cx="26" cy="26" r="24.25"/><circle class="fg" cx="26" cy="26" r="24.25"/></svg><i class="dot"></i>`);
    this.hud = el("div", "thud");
    this.sc = el("div", "tscroll", `<b class="up"></b><div class="bar"><i></i></div><b class="dn"></b>`);
    this.exp = el("button", "texport hide", "터치 기록 보내기");
    this.exp.dataset.act = "touch-export";
    this.exp.addEventListener("click", e => { e.preventDefault(); onExport?.(); });
    document.body.append(this.ptr, this.hud, this.sc, this.exp);
    this.fg = this.ptr.querySelector(".fg"); this.fg.style.strokeDasharray = RING_C;
    this.frame = this.frame.bind(this);
  }
  get reduceMotion() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
  setExportVisible(v) { this.exp.classList.toggle("hide", !v); }

  // ------------------------------------------------------------ 엔진 메시지
  handle(m) {
    const ev = m.ev, mode = m.mode, num = k => +m[k] || 0;
    if (ev === "arming") return this.setArming(num("p"));
    if (ev === "start") this.start(mode);
    if (ev === "end") { this.end(m.was || this.mode, num("vel")); return; }
    if (this.mode === "off") return;
    if (mode === "pointer") {
      const dx = num("dx"), dy = num("dy"), now = performance.now() / 1000;
      const dt = Math.max(now - this.lastMove, 0.01); this.lastMove = now;
      this.moveSpeed = this.moveSpeed * 0.6 + 0.4 * (Math.hypot(dx, dy) / dt);
      const curve = 0.5 + 0.5 * Math.pow(Math.min(this.moveSpeed / 0.3, 4), 0.8);   // 느리면 정밀 · 빠르면 멀리 (Mac 트랙패드와 같은 모양)
      this.target.x += dx * curve * innerWidth; this.target.y += dy * curve * innerHeight;
      this.clamp();
      this.pinch = num("pinch");
      if (ev === "down") { this.cur = { ...this.target }; this.click(); }
      else if (ev === "center") {
        // 엄지를 중지에 터치 → 포인터를 화면 가운데로 (다시 어디로든 가기 편하게)
        this.target = { x: innerWidth / 2, y: innerHeight / 2 }; this.cur = { ...this.target };
        this.dwellAt = { ...this.cur }; this.dwellStart = performance.now() / 1000; this.dwellArmed = false; this.lastDwellClick = { ...this.cur }; this.dwell = 0;
      }
    } else if (mode === "scroll" && ev === "touch") {
      this.momentum = 0; this.pending += this.drain; this.drain = 0; this.scrollTouching = true;
      this.scrollEl = this.findScroller();
    } else if (mode === "scroll" && ev === "lift") {
      this.drain += this.pending; this.pending = 0; this.scrollTouching = false;
      const v = num("vel");
      if (Math.abs(v) > 300 && !this.reduceMotion) this.momentum = v / 120.0 * 0.3;
      this.scrollDir = 0;
    } else if (mode === "scroll") {
      const d = num("scroll");
      this.pending += d;
      if (Math.abs(d) > 0.5) this.scrollDir = d > 0 ? -1 : 1;
      this.thumb = Math.min(1, Math.max(0, this.thumb - d / 3000));
      this.showScroll();
    }
    this.kick();
  }
  setArming(p) {
    if (this.mode !== "off") return;
    this.arming = p;
    if (p <= 0) { this.hidePointer(); this.setHud(null); return; }
    this.showPointer(); this.setHud("세 손가락(엄지 · 검지 · 중지)을 펴고 그대로 있으면 터치가 켜져요");
    this.kick();
  }
  start(mode) {
    this.mode = mode; this.down = false; this.pinch = 0; this.momentum = 0; this.pending = 0; this.drain = 0;
    this.dwellAt = { ...this.cur }; this.dwellStart = performance.now() / 1000; this.dwellArmed = false;   // 켜자마자 가만히 있어도 클릭되지 않게
    this.lastDwellClick = { ...this.cur }; this.dwell = 0; this.arming = 0; this.onTarget = false; this.snapRect = null; this.dwellRect = null;
    this.handSpeed = 0; this.target = { ...this.cur }; this.lastTarget = { ...this.cur }; this.scrollTouching = false;
    if (mode === "pointer") { this.showPointer(); this.setHud("터치 중 · 1.5초 멈추면 클릭 · 엄지를 중지에 터치하면 가운데로 · 손바닥을 펴면 꺼져요"); }
    else { this.hidePointer(); this.thumb = 0.5; this.scrollEl = this.findScroller(); this.showScroll(); this.setHud("스크롤 중 · 두 손가락을 올리면 아래로 · 세 손가락을 펴면 포인터로 돌아가요"); }
    this.kick();
  }
  end(was, vel) {
    this.mode = "off"; this.pinch = 0; this.dwell = 0; this.arming = 0; this.onTarget = false; this.snapRect = null; this.down = false;
    if (was === "scroll") {
      this.drain += this.pending; this.pending = 0;
      if (!this.reduceMotion && Math.abs(vel) > 0) this.momentum = vel / 120.0;
      this.scrollTouching = false;
    }
    this.hidePointer(); this.setHud(null);
    clearTimeout(this.scHide); this.scHide = setTimeout(() => { if (this.mode !== "scroll") { this.scrollDir = 0; this.sc.classList.remove("show"); } }, this.momentum === 0 ? 400 : 1000);
    this.kick();
  }
  /** 화면이 바뀌거나 꺼질 때 눌린 채로 남지 않게 */
  reset() { if (this.mode !== "off") this.end(this.mode, 0); this.setArming(0); }

  // ------------------------------------------------------------ 120Hz 계산 (프레임마다 몇 번씩)
  kick() { if (!this.running) { this.running = true; this.last = performance.now() / 1000; requestAnimationFrame(this.frame); } }
  frame() {
    const now = performance.now() / 1000;
    this.acc += Math.min(now - this.last, 0.1) * 120; this.last = now;
    if (this.mode === "pointer") this.snapTick(now);
    while (this.acc >= 1) { this.acc -= 1; this.tick(); }
    if (this.mode === "pointer") this.dwellTick(now);
    this.paint(now);
    const alive = this.mode !== "off" || this.arming > 0 || Math.abs(this.momentum) > 0.3 || Math.abs(this.drain) >= 1 || Math.abs(this.pending) >= 1;
    if (alive) requestAnimationFrame(this.frame); else this.running = false;
  }
  tick() {
    if (this.mode === "pointer") {
      this.handSpeed = this.handSpeed * 0.85 + 0.15 * Math.hypot(this.target.x - this.lastTarget.x, this.target.y - this.lastTarget.y) * 120;
      this.lastTarget = { ...this.target };
      // 자석: 버튼 안에서 손이 느리게 움직이면 가운데로 조금씩 (빠르게 움직이면 손을 그대로 따라감)
      const r = this.snapRect;
      if (r && !this.down && this.handSpeed < 250 && this.target.x > r.left - 6 && this.target.x < r.right + 6 && this.target.y > r.top - 6 && this.target.y < r.bottom + 6) {
        const pull = 0.06 * (1 - this.handSpeed / 250);
        this.target.x += ((r.left + r.right) / 2 - this.target.x) * pull; this.target.y += ((r.top + r.bottom) / 2 - this.target.y) * pull;
      }
      const k = this.down ? 0.55 : 0.45;
      this.cur.x += (this.target.x - this.cur.x) * k; this.cur.y += (this.target.y - this.cur.y) * k;
    }
    if (this.mode === "scroll" && Math.abs(this.pending) >= 1) {
      const part = this.pending * 0.25; this.applyScroll(part); this.pending -= part;
    }
    if ((this.mode === "off" || (this.mode === "scroll" && !this.scrollTouching)) && (Math.abs(this.momentum) > 0.3 || Math.abs(this.drain) >= 1)) {
      const part = this.drain * 0.25; this.drain -= part; if (Math.abs(this.drain) < 1) this.drain = 0;
      this.applyScroll(this.momentum + part);
      this.momentum *= 0.975;
      if (Math.abs(this.momentum) <= 0.3 && this.drain === 0) this.momentum = 0;
    }
  }
  clamp() {
    this.target.x = Math.min(Math.max(this.target.x, 0), innerWidth - 1); this.target.y = Math.min(Math.max(this.target.y, 0), innerHeight - 1);
  }

  // ------------------------------------------------------------ 자석 · 멈춰서 클릭
  snapTick(now) {
    if (now - this.lastSnap < 0.12 || this.handSpeed >= 500) return;
    this.lastSnap = now;
    const e = document.elementFromPoint(this.cur.x, this.cur.y);
    const c = e && e.closest(CLICKABLE);
    let rect = null;
    if (c && !c.closest(".tptr, .thud, .tscroll")) {
      const r = c.getBoundingClientRect();
      if (r.width < 700 && r.height < 300 && r.width > 4 && r.height > 4) rect = r;
    }
    this.snapRect = rect;
    if (this.onTarget !== !!rect) this.onTarget = !!rect;
  }
  dwellTick(now) {
    if (this.down) { this.dwell = 0; this.dwellStart = now; this.dwellAt = { ...this.cur }; return; }
    const r = this.snapRect;
    const inside = r ? this.cur.x > r.left - 4 && this.cur.x < r.right + 4 && this.cur.y > r.top - 4 && this.cur.y < r.bottom + 4 : false;
    const moved = inside ? this.dwellRect !== r : Math.hypot(this.cur.x - this.dwellAt.x, this.cur.y - this.dwellAt.y) > DWELL_R;
    if (moved) {
      this.dwellAt = { ...this.cur }; this.dwellRect = inside ? r : null; this.dwellStart = now;
      if (Math.hypot(this.cur.x - this.lastDwellClick.x, this.cur.y - this.lastDwellClick.y) > REARM) this.dwellArmed = true;
    }
    if (!this.dwellArmed) { this.dwell = 0; return; }
    const t = now - this.dwellStart;
    this.dwell = Math.max(0, Math.min(1, (t - DWELL_SHOW) / (DWELL - DWELL_SHOW)));
    if (t >= DWELL) { this.click(); this.dwellArmed = false; this.lastDwellClick = { ...this.cur }; this.dwell = 0; }
  }

  // ------------------------------------------------------------ 누르기 · 스크롤
  click() {
    const { x, y } = this.cur;
    this.clicks += 1; this.ripT = performance.now() / 1000;
    this.lastDwellClick = { x, y }; this.dwellArmed = false;
    const e = document.elementFromPoint(x, y);
    if (!e) return;
    const t = e.closest(CLICKABLE) || e;
    if (t.matches?.("input, textarea, select")) t.focus();
    const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window, button: 0 };
    t.dispatchEvent(new MouseEvent("mousedown", o));
    t.dispatchEvent(new MouseEvent("mouseup", o));
    t.dispatchEvent(new MouseEvent("click", o));
  }
  /** 포인터 아래(없으면 가운데)에서 스크롤되는 가장 가까운 영역 */
  findScroller() {
    let e = document.elementFromPoint(this.cur.x, this.cur.y);
    while (e && e !== document.body && e !== document.documentElement) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2) return e;
      e = e.parentElement;
    }
    const m = document.getElementById("main");
    if (m && m.scrollHeight > m.clientHeight + 2) return m;
    return document.scrollingElement;
  }
  /** px: 엔진 휠 값 (음수 = 아래쪽 보기, 손을 올릴 때) */
  applyScroll(px) {
    const s = this.scrollEl || (this.scrollEl = this.findScroller());
    if (s) s.scrollTop -= px;
  }

  // ------------------------------------------------------------ 그리기
  showPointer() { this.shown = true; this.ptr.classList.add("show"); }
  hidePointer() { this.shown = false; if (this.arming > 0 || this.mode === "pointer") return; this.ptr.classList.remove("show"); }
  showScroll() { clearTimeout(this.scHide); this.sc.classList.add("show"); }
  setHud(text) {
    if (text === this.hudKey) return; this.hudKey = text;
    if (!text) { this.hud.classList.remove("show"); return; }
    this.hud.textContent = text; this.hud.classList.add("show");
  }
  paint(now) {
    if (this.shown || this.arming > 0 || this.mode === "pointer") {
      const p = this.down ? 1 : this.pinch, rip = Math.min(1, (now - this.ripT) / 0.25);
      const ring = (48 - 14 * p) * (this.onTarget ? 1.15 : 1), dot = 22 - 4 * p;
      const st = this.ptr.style;
      st.transform = `translate3d(${this.cur.x - 44}px, ${this.cur.y - 44}px, 0)`;
      st.setProperty("--ring", ring + "px"); st.setProperty("--dot", dot + "px"); st.setProperty("--ringa", 0.18 + 0.17 * p);
      st.setProperty("--rip", 34 + 40 * rip + "px"); st.setProperty("--ripa", 0.6 * (1 - rip));
      const arming = this.mode === "off" && this.arming > 0;
      const prog = arming ? this.arming : this.dwell;
      this.ptr.classList.toggle("arming", arming);
      this.ptr.classList.toggle("hasprog", prog > 0);
      this.fg.style.strokeDashoffset = RING_C * (1 - prog);
      st.setProperty("--dota", arming ? 0.35 + 0.65 * this.arming : 1);
    }
    if (this.sc.classList.contains("show")) {
      this.sc.classList.toggle("up-on", this.scrollDir < 0); this.sc.classList.toggle("dn-on", this.scrollDir > 0);
      this.sc.querySelector(".bar i").style.transform = `translateY(${this.thumb * 52}px)`;
    }
  }
}

/** 터치 · 스크롤을 쓰는 동안 손 관절 기록 (영상 아님, 최근 90초 · 켤 때마다 새 기록) → 실제로 쓸 때 문제를 그대로 분석 */
export class LiveRec {
  constructor() { this.sessions = []; this.cur = null; }
  add(now, lm, mode, msgs) {
    const evs = (msgs || []).map(m => m.ev).filter(Boolean);
    const active = mode !== "off" || (msgs && msgs.length > 0);
    if (active && !this.cur) { this.cur = { start: new Date().toISOString(), t: [], h1: [], mode: [], ev: [] }; this.sessions.push(this.cur); if (this.sessions.length > 4) this.sessions.shift(); }
    if (!this.cur) return;
    const c = this.cur;
    c.t.push(+now.toFixed(4));
    c.h1.push(lm ? [lm.map(p => [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)])] : []);
    c.mode.push(mode); c.ev.push(evs);
    while (c.t.length && now - c.t[0] > 90) { c.t.shift(); c.h1.shift(); c.mode.shift(); c.ev.shift(); }
    if (!active && mode === "off") this.cur = null;
  }
  json(extra = {}) { return JSON.stringify({ app: "handrl-ipad", ...extra, sessions: this.sessions }); }
  get count() { return this.sessions.length; }
}
