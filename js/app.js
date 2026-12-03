// Handrl for iPad – 앱 흐름 (처음 실행 → 튜토리얼 → 메인 → 보기)
import { Engine, applyLevels, C } from "./engine.js";
import { Vision, DemoVision } from "./camera.js";
import { store, today } from "./store.js";
import { drawHands, playExample } from "./draw.js";
import { Tutorial, STEPS, calibration, DETAIL_KIND, DETAIL_KO } from "./tutorial.js";
import { YouTubeView, parseYouTube } from "./youtube.js";
import { PdfView } from "./pdfview.js";
import { icon, glyph } from "./icons.js";
import * as P from "./pages.js";
import { TouchScroll } from "./touch.js";
import { TouchUI, LiveRec } from "./pointer.js";

const S = store.s;
const root = document.getElementById("app");
const qs = new URLSearchParams(location.search);

// ---------------------------------------------------------------- 엔진 · 카메라
const engine = new Engine();
function applySettings() {
  applyLevels(S.levels, { ownerOnly: S.ownerOnly, swipeReverse: S.swipeReverse, volSpeed: S.volSpeed, powerSave: S.powerSave });
  engine.enabled = { ...S.enabled };
  engine.recog = S.recog;
}
applySettings();
// (15일차) 프리미엄 터치(베타): 주소 뒤에 ?touch=1 을 붙이면 켜지고(이 iPad에 저장), ?touch=0 이면 꺼짐. 설정 화면의 스위치는 피그마 먼저라 아직 없음
if (qs.get("touch") === "1") store.set({ touchBeta: true });
if (qs.get("touch") === "0") store.set({ touchBeta: false });
const touch = new TouchScroll(), live = new LiveRec();
const touchUI = new TouchUI({ onExport: () => exportTouchLive() });
const touchOn = () => !!S.touchBeta;
engine.touchHook = (now, lm, ready) => {
  const premium = touchOn() && S.recog && ["main", "viewer"].includes(app.route) && !(app.tut && app.tut.active);
  let msgs = null;
  if (lm === null) msgs = touch.lost(now);
  else if (premium || touch.active) msgs = premium ? touch.update(now, lm, ready, true, true, 1) : touch._end(now);
  for (const m of msgs || []) touchUI.handle(m);
  if (touchOn()) live.add(now, lm, touch.mode, msgs);
};
const vision = qs.get("demo") ? new DemoVision({ engine, onFrame }, qs.get("demo")) : new Vision({ engine, onFrame });
vision.on(() => { updatePill(); if (app.route === "main") refreshCamCard(); if (app.route === "setup") render(); });

// ---------------------------------------------------------------- 앱 상태
const app = {
  route: "welcome",     // welcome | setup | login | tutStart | tut | tutEnd | main | viewer
  page: "home",         // home | modes | gestures | history | smart | settings | account
  period: "today",
  tut: null, practice: null, calib: {},
  view: null, mode: null, yt: null, pdf: null, queue: [], qi: 0,
  lastGesture: null,    // {d, t} 터치 신호용
  almost: {},           // 종류 → [시각]
};
let examples = {};
fetch("./assets/examples.json").then(r => r.json()).then(j => { examples = j; }).catch(() => {});

// ---------------------------------------------------------------- 한 프레임
let lastNow = 0, cardBlockUntil = 0;
const nowS = () => performance.now() / 1000;
function onFrame(now, hands, faces, skip) {
  lastNow = now;
  const t = app.tut && app.tut.active && app.route === "tut" ? app.tut : null;
  if (t && !skip) t.record(now, hands, faces);
  const fired = engine.step(now, hands, faces, skip, d => allow(d, now, t));
  for (const d of fired) dispatch(d, now);
  if (t) {
    t.hand(now, !!engine.view.hand);
    if (t.ver !== app.tutVer) { app.tutVer = t.ver; onTutChange(now); }
  }
  drawLive(now, t);
  updatePill();
}

function allow(d, now, t) {
  if (touch.active) return false;   // (15일차) 터치 · 스크롤 중에는 다른 제스처를 쉼 (Mac과 같음)
  // 알림 카드에 엄지로 대답 → 볼륨은 바꾸지 않음 (대답한 뒤 1.5초도 막음)
  if (d === "vol+" || d === "vol-") {
    if (notice.open) { const yes = d === "vol+"; notice.answer(yes); cardBlockUntil = now + 1.5; return false; }
    if (now < cardBlockUntil) return false;
  }
  if (t) { t.hit(d, now); return false; }
  if (!S.recog) return false;
  return true;
}

// ---------------------------------------------------------------- 제스처 실행
async function dispatch(d, now) {
  store.addHistory(d);
  app.lastGesture = { d, t: now };
  const v = app.view;
  if (app.route === "viewer" && v) {
    if (v.type === "pdf") return pdfGesture(d);
    return ytGesture(d);
  }
  // 메인 화면: 보는 것이 없음
  if (d === "undesk" || d === "play") {
    if (app.lastView) { openView(app.lastView, app.lastMode, { resume: true }); toast(d, d === "play" ? "이어서 보기" : "다시 열기"); return; }
  }
  // 보는 것이 없을 때는 30초에 한 번만 안내 (계속 뜨면 귀찮음)
  if (now - (app.hintAt || -99) > 30) { app.hintAt = now; toast(d, null, "Handrl 안에서 영상이나 PDF를 열면 손으로 조작해요"); }
}

function ytGesture(d) {
  const yt = app.yt; if (!yt) return;
  switch (d) {
    case "play": { const r = yt.toggle(); toast(d, r === "pause" ? "일시정지" : "재생"); break; }
    case "seek+": yt.seek(5); toast(d, "5초 앞으로"); break;
    case "seek-": yt.seek(-5); toast(d, "5초 뒤로"); break;
    case "vol+": { const v = yt.volume(+10); toast(d, v === null ? "볼륨 올리기" : `볼륨 ${v}`); break; }
    case "vol-": { const v = yt.volume(-10); toast(d, v === null ? "볼륨 내리기" : `볼륨 ${v}`); break; }
    case "next": if (yt.next()) toast(d, "다음 영상"); else if (!queueStep(1)) toast(d, "다음 영상이 없어요"); break;
    case "prev": { if (!yt.hasList() && yt.time() <= 3 && queueStep(-1)) break; const r = yt.prev(); toast(d, r === "restart" ? "처음부터" : "이전 영상"); break; }
    case "desk": closeView(true); break;
  }
}
async function pdfGesture(d) {
  const p = app.pdf; if (!p) return;
  if (d === "next" || d === "seek+") { if (await p.next()) toast(d, "다음 쪽"); else toast(d, "마지막 쪽이에요"); }
  else if (d === "prev" || d === "seek-") { if (await p.prev()) toast(d, "이전 쪽"); else toast(d, "첫 쪽이에요"); }
  else if (d === "play") { await p.go(1); toast(d, "첫 쪽으로"); }
  else if (d === "desk") closeView(true);
  else if (d === "vol+" || d === "vol-") toast(d, "PDF에서는 볼륨이 없어요");
  const n = document.getElementById("pdfnum"); if (n) n.textContent = `${p.page} / ${p.pages}쪽`;
  if (app.view) { app.view.pos = p.page; }
}
function queueStep(dir) {
  const q = app.queue; if (q.length < 2) return false;
  const i = app.qi + dir; if (i < 0 || i >= q.length) return false;
  app.qi = i; openView(q[i], app.mode, { keepQueue: true });
  toast(dir > 0 ? "next" : "prev", dir > 0 ? "다음 영상" : "이전 영상");
  return true;
}

// ---------------------------------------------------------------- 그리기 (카메라 패널 · 작은 카메라)
function drawLive(now, t) {
  const V = engine.view;
  const prog = t ? Math.max(t.progress(now), V.progress) : V.progress;
  const cv = document.getElementById(app.route === "viewer" ? "pipcv" : "handcv");
  if (cv) drawHands(cv, V.hand, { ignored: V.ignored, progress: prog, readyDot: V.readyDot });
  const chip = document.getElementById("handchip");
  if (chip) chip.innerHTML = V.hand ? `<span class="dot"></span>손 인식됨` : V.face === null && C.OWNER_ONLY && engine.face.size === null ? "얼굴을 보여 주세요" : "손을 찾는 중";
  const empty = document.getElementById("camempty");
  if (empty && vision.state === "ready") empty.remove();
  if (t) {
    const c = document.getElementById("tutcount");
    if (c) c.textContent = `지금까지 ${t.results.filter(r => r[1] === "성공").length}개 성공 · ${t.results.filter(r => r[1] === "건너뜀").length}개 지나감`;
    // 5초 안에 안 되면 예시 영상
    const help = document.getElementById("needhelp");
    const need = !t.done && t.stepStart !== null && now - t.stepStart >= 5;
    if (help) help.classList.toggle("hide", !need);
    if (need && !document.getElementById("excard")) showExample(t.step[6]);
    if (!need) document.getElementById("excard")?.remove();
  }
}
function showExample(key) {
  const fr = examples[key]; const panel = document.getElementById("campanel");
  if (!fr || !panel) return;
  const d = document.createElement("div"); d.className = "example fade-in"; d.id = "excard";
  d.innerHTML = `<div class="lab"><i></i>예시 · 이렇게 해 보세요</div><canvas></canvas>`;
  panel.appendChild(d); playExample(d.querySelector("canvas"), fr);
}

// ---------------------------------------------------------------- 위에 뜨는 것: 상태 · 알림 · 카드
const pill = document.createElement("button"); pill.className = "status-pill hide"; pill.dataset.act = "pill"; document.body.appendChild(pill);
function updatePill() {
  const on = ["main", "viewer"].includes(app.route);
  touchUI.setExportVisible(on && touchOn());
  if (!on || !touchOn()) touchUI.reset();
  pill.classList.toggle("hide", !on);
  if (!on) return;
  pill.classList.toggle("ondark", app.route === "viewer" && app.view?.type !== "pdf");
  let dot = "", txt = "제스처 켜짐";
  const st = vision.state;
  if (st === "loading") { dot = "wait"; txt = "카메라 준비 중"; }
  else if (st === "denied") { dot = "off"; txt = "카메라 권한이 필요해요"; }
  else if (st !== "ready") { dot = "off"; txt = "카메라 꺼짐 · 눌러서 켜기"; }
  else if (!S.recog) { dot = "off"; txt = "제스처 꺼짐"; }
  else if (C.OWNER_ONLY && engine.face.size === null) { dot = "wait"; txt = "얼굴을 보여 주세요"; }
  else if (engine.view.vol) txt = engine.view.vol === "up" ? "볼륨 올리는 중" : "볼륨 내리는 중";
  else if (!engine.view.hand) txt = "제스처 켜짐 · 손을 보여 주세요";
  const html = `<span class="dot ${dot}"></span>${glyph("hand", 18, "#fff")}${txt}`;
  if (pill._h !== html) { pill.innerHTML = html; pill._h = html; }
}
const toastEl = document.createElement("div"); toastEl.className = "toast"; document.body.appendChild(toastEl);
let toastTimer = null;
function toast(d, label, sub) {
  const big = app.route === "viewer" && app.mode === "cook";
  toastEl.className = "toast" + (big ? " big" : "");
  toastEl.innerHTML = `<div class="tile">${glyph(P.GLYPH_OF[d] || "hand", big ? 42 : 28)}</div><div class="col"><span>${label || DETAIL_KO[d] || ""}</span>${sub ? `<small style="font-size:13px;font-weight:500;color:#6B7290">${sub}</small>` : ""}</div>`;
  requestAnimationFrame(() => toastEl.classList.add("show"));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), sub ? 2200 : 1300);
}
function msg(text) {   // 아이콘 없는 짧은 안내
  toastEl.className = "toast"; toastEl.innerHTML = `<div class="tile">${icon("info", 24, "#3D5AFE")}</div><span>${P.esc(text)}</span>`;
  requestAnimationFrame(() => toastEl.classList.add("show"));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

// 알림 카드 (하루 1번 · 엄지 위 = 네 / 엄지 아래 = 괜찮아요)
const notice = {
  el: Object.assign(document.createElement("div"), { className: "notice" }), open: false, cb: null, timer: null,
  show({ g, title, sub, yes, onYes, seconds = 7 }) {
    this.cb = onYes; this.open = true;
    this.el.innerHTML = `<div class="box"><div class="tile">${glyph(g, 32)}</div><div class="grow"><b>${P.esc(title)}</b><small>${P.esc(sub)}</small></div>
      <button class="btn ghost small" data-act="notice-no">${glyph("volume_down", 18, "#6B7290")}괜찮아요</button>
      <button class="btn primary small" data-act="notice-yes">${glyph("volume", 18, "#fff")}${P.esc(yes)}</button></div>
      <div class="timer"><i style="transition:width ${seconds}s linear"></i></div>`;
    this.el.classList.add("show");
    requestAnimationFrame(() => requestAnimationFrame(() => { const i = this.el.querySelector(".timer i"); if (i) i.style.width = "0%"; }));
    clearTimeout(this.timer); this.timer = setTimeout(() => this.answer(false), seconds * 1000);
  },
  answer(yes) {
    if (!this.open) return;
    this.open = false; clearTimeout(this.timer); this.el.classList.remove("show");
    const cb = this.cb; this.cb = null;
    if (yes) cb?.();
  },
};
document.body.appendChild(notice.el);

engine.onAlmost = (kind, now) => {
  if (app.tut?.active) return;
  store.signal(kind, "almost");
  const a = (app.almost[kind] = (app.almost[kind] || []).filter(t => now - t < 600));
  a.push(now);
  if (a.length >= 3 && S.lastCardDay !== today() && !(S.snooze[kind] > Date.now()) && app.route !== "tut") {
    app.almost[kind] = [];
    store.set({ lastCardDay: today() });
    const K = P.KINDS.find(k => k[0] === kind);
    notice.show({ g: kind === "swipe" ? "next" : K[3], title: `${K[1]}가 잘 안 되나요?`, sub: "10초만 연습하면 내 손에 맞게 맞춰요 · 엄지로 대답해도 돼요", yes: "연습하기",
      onYes: () => startTutorial(kind) });
    S.snooze[kind] = Date.now() + 7 * 864e5; store.save();
  }
};

// ---------------------------------------------------------------- 화면 바꾸기
function go(route, extra = {}) { Object.assign(app, extra, { route }); render(); }
let stopExtras = [];
function render() {
  for (const f of stopExtras) f(); stopExtras = [];
  const r = app.route;
  if (r === "welcome") root.innerHTML = P.welcome();
  else if (r === "setup") root.innerHTML = P.setup(vision.state);
  else if (r === "login") root.innerHTML = P.login();
  else if (r === "tutStart") root.innerHTML = P.tutStart(app.practice);
  else if (r === "tut") root.innerHTML = P.tutRun(app.tut);
  else if (r === "tutEnd") root.innerHTML = P.tutEnd(app.tut, app.calib);
  else if (r === "main") root.innerHTML = P.shell(app.page, pageHtml(), vision.state);
  else if (r === "viewer") { root.innerHTML = P.viewer(app.view, app.mode); mountViewer(); }
  attachVideo();
  updatePill();
  keepAwake();
}
function pageHtml() {
  const p = app.page;
  return p === "home" ? P.home() : p === "modes" ? P.modes() : p === "gestures" ? P.gestures(app.gOpen) : p === "history" ? P.history(app.period)
    : p === "smart" ? P.smart() : p === "settings" ? P.settings() : p === "account" ? P.account() : P.home();
}
function refreshMain() { const m = document.getElementById("main"); if (m) { const y = m.scrollTop; m.innerHTML = pageHtml(); m.scrollTop = y; } else render(); }
function refreshCamCard() { if (app.route === "main") { const y = document.getElementById("main")?.scrollTop; render(); const m = document.getElementById("main"); if (m && y) m.scrollTop = y; } }
function attachVideo() {
  const v = document.getElementById("camvideo");
  if (v && vision.video?.srcObject) { v.srcObject = vision.video.srcObject; v.play().catch(() => {}); }
}

// 튜토리얼
function startTutorial(only = null) {
  app.practice = only;
  go("tutStart");
  ensureCamera();
}
function beginTutorial() {
  app.tut = new Tutorial({ only: app.practice, keepData: true });
  app.tut.start(nowS());
  app.tutVer = app.tut.ver;
  go("tut");
}
let autoNext = null;
function onTutChange(now) {
  const t = app.tut;
  if (!t.active) return finishTutorial();
  const card = document.getElementById("tutcard"), big = document.getElementById("bigtitle");
  if (card) card.innerHTML = P.tutCard(t);
  if (big) big.textContent = t.step[1];
  document.getElementById("excard")?.remove();
  clearTimeout(autoNext);
  if (t.done && t.i + 1 < t.total) {
    // 성공하면 1.2초 뒤 자동으로 다음 (화면을 안 만져도 되게)
    // (11일차) 완료 버튼이 1.2초 동안 차오르고(프로그레스 버튼) → 체크로 바뀐 뒤 넘어감
    const i = t.i; autoNext = setTimeout(() => { if (app.tut === t && t.i === i && t.done) doneMorph(() => { if (app.tut === t && t.i === i && t.done) { t.complete(nowS()); app.tutVer = t.ver; onTutChange(nowS()); } }); }, 1200);
  }
}
function doneMorph(then) {   // 누르면 버튼이 체크로 바뀌었다가 다음으로 (전송 버튼)
  const b = document.getElementById("donebtn");
  if (!b || b.classList.contains("sent")) return then();
  b.classList.add("sent"); b.querySelector(".lbl").innerHTML = icon("check", 26, "#fff", 3.2);
  setTimeout(then, 320);
}
function finishTutorial() {
  const t = app.tut;
  const cal = t.only ? {} : calibration(t.results);
  // 사용자가 직접 바꾼 단계는 그대로 두고, 너그럽게만 (Mac과 같음)
  const L = { ...S.levels };
  for (const [k, v] of Object.entries(cal)) if (!(k in S.levelsUser)) L[k] = Math.max(-3, Math.min(L[k] || 0, v));
  store.set({ levels: L, calib: cal, tutorialResults: t.results, tutorialDone: true, onboarded: true });
  applySettings();
  app.calib = cal;
  go("tutEnd");
}
async function exportTouchLive() {
  if (!live.count) return msg("아직 터치 기록이 없어요. 터치나 스크롤을 한 번 써 보세요");
  const d = new Date(), name = `handrl_ipad_touch_${d.toISOString().slice(0, 10).replace(/-/g, "")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}.json`;
  const blob = new Blob([live.json({ ver: "0.13.0", w: innerWidth, h: innerHeight })], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Handrl 터치 기록" }); return; } }
  catch (e) { if (e?.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function exportTutorial() {
  const t = app.tut; if (!t) return;
  const d = new Date(), name = `handrl_ipad_${d.toISOString().slice(0, 10).replace(/-/g, "")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}.json`;
  const blob = new Blob([JSON.stringify({ ...t.data, results: t.results })], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Handrl 실험 결과" }); return; }
  } catch (e) { if (e?.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// 보기
function openView(v, mode = null, { resume = false, keepQueue = false } = {}) {
  closeViewerObjects();
  app.view = { ...v }; app.mode = mode;
  if (!keepQueue) { app.queue = v.type === "yt" ? [v, ...S.recent.filter(r => r.type === "yt" && r.id !== v.id).slice(0, 10)] : []; app.qi = 0; }
  go("viewer");
  ensureCamera();
}
function mountViewer() {
  const v = app.view;
  if (v.type === "pdf") {
    app.pdf = new PdfView(document.getElementById("pdfcv"));
    if (!v.data) { msg("PDF를 다시 골라 주세요"); return closeView(); }
    app.pdf.open(v.data.slice(0)).then(n => {
      v.pages = n; if (v.pos > 1) app.pdf.go(v.pos);
      const el = document.getElementById("pdfnum"); if (el) el.textContent = `${v.pos || 1} / ${n}쪽`;
      store.addRecent({ type: "pdf", id: v.title, title: v.title, pages: n, t: Date.now() });
    }).catch(() => { msg("PDF를 열지 못했어요"); closeView(); });
  } else {
    const el = document.getElementById("player");
    app.yt = new YouTubeView(el, {
      onTitle: (title, id) => { const t = document.getElementById("vtitle"); if (t) t.textContent = title; if (app.view) { app.view.title = title; if (id) app.view.vid = id; } saveRecent(); },
      onError: m => msg(m),
      onState: s => { const b = document.querySelector('[data-act="v-toggle"]'); if (b) b.innerHTML = icon(s === 1 ? "pause" : "play", 20); },
    });
    app.yt.open({ video: v.id && v.type === "yt" ? v.id : null, list: v.list, start: v.pos || v.start || 0 });
  }
  // 범례는 4초 뒤 흐리게 (화면을 누르면 다시)
  setTimeout(() => { const l = document.getElementById("legend"); if (l) l.style.opacity = ".0"; }, 4500);
}
function saveRecent() {
  const v = app.view; if (!v || v.type === "pdf") return;
  const pos = app.yt ? Math.floor(app.yt.time()) : 0;
  store.addRecent({ type: v.list && !v.id ? "list" : "yt", id: v.vid || v.id || v.list, list: v.list, title: v.title, t: Date.now(), pos: pos > 5 ? pos : 0 });
}
function closeViewerObjects() {
  if (app.view && app.view.type !== "pdf" && app.yt) saveRecent();
  app.yt?.destroy(); app.yt = null; app.pdf = null;
}
function closeView(byGesture = false) {
  if (app.view) { app.lastView = { ...app.view }; if (app.yt) app.lastView.pos = Math.floor(app.yt.time()); app.lastMode = app.mode; }
  closeViewerObjects(); app.view = null;
  go("main", { page: "home" });
  if (byGesture) toast("desk", "닫고 홈으로", "손가락을 다시 모으면 방금 보던 걸 열어요");
}

// 화면 켜 두기
let wakeLock = null;
async function keepAwake() {
  const want = S.keepAwake && vision.running && document.visibilityState === "visible";
  try {
    if (want && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener?.("release", () => { wakeLock = null; }); }
    else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && S.onboarded && !vision.running && vision.state !== "denied") ensureCamera();
  keepAwake();
});
async function ensureCamera() { if (!vision.running) { await vision.start(); attachVideo(); keepAwake(); } }

// ---------------------------------------------------------------- 터치 신호 (제스처 바로 뒤 화면 버튼 = 되돌림)
const OPP = { next: "prev", prev: "next", play: "play", "seek+": "seek-", "seek-": "seek+", "vol+": "vol-", "vol-": "vol+" };
function touchSignal(action) {
  if (!S.touchSignal) return;
  const g = app.lastGesture;
  if (g && lastNow - g.t < 3 && OPP[g.d] === action) store.signal(DETAIL_KIND[g.d], "undo");
}

// ---------------------------------------------------------------- 버튼
const A = {
  "go-setup": () => go("setup"),
  "onb-close": () => go("main", { page: "home" }),
  "cam-allow": async () => { await ensureCamera(); render(); },
  "setup-no-signal": () => { store.set({ touchSignal: false }); go("login"); },
  "go-login": () => go("login"),
  "setup-next": () => P.SHOW_LOGIN ? go("login") : A["go-tutstart"](),
  "g-open": el => { const k = el.dataset.k; app.gOpen = app.gOpen === k ? null : k; refreshMain(); },
  "open-smart": () => { const v = document.getElementById("linkin")?.value?.trim(); if (v) openLink(v); else A.paste(); },
  login: () => msg("로그인은 아직 준비 중이에요. 지금은 이 iPad에만 저장돼요"),
  "go-tutstart": () => { if (S.onboarded && S.tutorialDone) return go("main", { page: "home" }); store.set({ onboarded: true }); startTutorial(null); },
  "tut-later": () => { store.set({ onboarded: true }); go("main", { page: "home" }); },
  "tut-begin": () => beginTutorial(),
  "tut-skip": () => { const t = app.tut; if (!t) return; t.skip(nowS()); app.tutVer = t.ver; onTutChange(nowS()); },
  "tut-done": () => { const t = app.tut; if (!t || !t.done) return; clearTimeout(autoNext); const i = t.i;
    doneMorph(() => { if (app.tut !== t || t.i !== i || !t.complete(nowS())) return; app.tutVer = t.ver; onTutChange(nowS()); }); },
  "tut-finish": () => { app.tut = null; go("main", { page: "home" }); },
  "tut-again": () => startTutorial(null),
  practice: el => startTutorial(el.dataset.k),
  export: () => exportTutorial(),
  "replay-welcome": () => go("welcome"),
  nav: el => { app.page = el.dataset.page; if (app.route !== "main") go("main"); else render(); },
  recog: () => { store.set({ recog: !S.recog }); applySettings(); if (app.route === "main") refreshMain(); else document.querySelectorAll('[data-act="recog"]').forEach(b => b.classList.toggle("on", S.recog)); },
  toggle: el => { const k = el.dataset.key; store.set({ [k]: !S[k] }); applySettings(); keepAwake(); if (app.route === "main") refreshMain(); else if (app.route === "setup") render(); },
  enable: el => { const k = el.dataset.k; S.enabled[k] = !S.enabled[k]; store.save(); applySettings(); refreshMain(); },
  volspeed: el => { store.set({ volSpeed: +el.dataset.v }); applySettings(); refreshMain(); },
  period: el => { app.period = el.dataset.p; refreshMain(); },
  level: el => { const k = el.dataset.k; const v = Math.max(-3, Math.min(5, (S.levels[k] || 0) + +el.dataset.d)); S.levels[k] = v; S.levelsUser[k] = v; store.save(); applySettings(); refreshMain(); },
  "level-reset": () => { store.set({ levels: { play: 0, swipe: 0, seek: 0, volume: 0, desktop: 0 }, levelsUser: {} }); applySettings(); refreshMain(); },
  "card-preview": () => notice.show({ g: "next", title: "다음 / 이전이 잘 안 되나요?", sub: "10초만 연습하면 내 손에 맞게 맞춰요 · 엄지로 대답해도 돼요", yes: "연습하기", onYes: () => startTutorial("swipe") }),
  "notice-yes": () => notice.answer(true),
  "notice-no": () => notice.answer(false),
  "wipe-history": () => { if (confirmTwice("wipe-history")) { store.reset(["history"]); refreshMain(); msg("사용 기록을 지웠어요"); } },
  "wipe-hand": () => { if (confirmTwice("wipe-hand")) { store.reset(["levels", "levelsUser", "signals", "calib", "tutorialResults"]); applySettings(); refreshMain(); msg("손 데이터를 지웠어요"); } },
  "cam-retry": () => ensureCamera(),
  pill: () => { if (vision.state !== "ready") { if (vision.state === "denied") msg("설정 › Safari › 카메라에서 허용해 주세요"); else ensureCamera(); } },
  paste: async () => {
    try { const t = await navigator.clipboard.readText(); const i = document.getElementById("linkin"); if (i) { i.value = t; } if (parseYouTube(t)) openLink(t); else { shakeField(); msg("복사한 유튜브 주소가 없어요"); } }
    catch { msg("주소 칸을 길게 눌러 붙여 넣어 주세요"); document.getElementById("linkin")?.focus(); }
  },
  "open-link": () => openLink(document.getElementById("linkin")?.value),
  "src-yt": () => { document.getElementById("linkin")?.focus(); msg("유튜브 앱에서 공유 › 링크 복사 → 여기 붙여넣기"); },
  "src-music": () => { document.getElementById("linkin")?.focus(); msg("재생목록 주소를 붙여 넣으면 휙으로 다음 곡이에요"); },
  "src-pdf": () => pickPdf(null),
  mode: el => { const m = el.dataset.m; store.set({ lastModeKey: m }); if (m === "present") return pickPdf("present");
    app.pendingMode = m; app.page = "home"; render(); document.getElementById("linkin")?.focus();
    const last = S.recent.find(r => r.type !== "pdf"); if (last) openRecent(last, m); else msg("유튜브 주소를 붙여 넣어 주세요"); },
  "open-recent": el => openRecent(S.recent[+el.dataset.i]),
  "close-viewer": () => closeView(),
  "v-toggle": () => { const r = app.yt?.toggle(); touchSignal("play"); if (r) toast("play", r === "pause" ? "일시정지" : "재생"); },
  "v-next": () => { touchSignal("next"); if (!(app.yt?.next())) queueStep(1) || msg("다음 영상이 없어요"); },
  "v-prev": () => { touchSignal("prev"); const yt = app.yt; if (!yt) return; if (!yt.hasList() && yt.time() <= 3 && queueStep(-1)) return; yt.prev(); },
  "pdf-next": () => { touchSignal("next"); pdfGesture("next"); },
  "pdf-prev": () => { touchSignal("prev"); pdfGesture("prev"); },
};
const confirmState = {};
function confirmTwice(k) {
  if (confirmState[k] && Date.now() - confirmState[k] < 3000) { delete confirmState[k]; return true; }
  confirmState[k] = Date.now(); msg("한 번 더 누르면 지워요 (되돌릴 수 없어요)"); return false;
}
function openLink(text) {
  const y = parseYouTube(text);
  if (!y) { shakeField(); msg("유튜브 주소를 확인해 주세요"); return; }
  openView({ type: "yt", id: y.video, list: y.list, start: y.start, title: y.list && !y.video ? "재생목록" : "" }, app.pendingMode || null);
  app.pendingMode = null;
}
function shakeField() {   // (11일차) 입력 오류 흔들기
  const f = document.querySelector(".link-field"); if (!f) return;
  f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
  setTimeout(() => f.classList.remove("shake"), 700);
}
function openRecent(r, mode = null) {
  if (!r) return;
  if (r.type === "pdf") return pickPdf(null);
  openView({ type: "yt", id: r.type === "list" ? null : r.id, list: r.list, pos: r.pos, title: r.title }, mode);
}
function pickPdf(mode) {
  if (app.route !== "main" || !document.getElementById("pdfin")) { app.page = "home"; go("main"); }
  const inp = document.getElementById("pdfin");
  inp.onchange = async () => {
    const f = inp.files?.[0]; if (!f) return;
    const data = new Uint8Array(await f.arrayBuffer());
    openView({ type: "pdf", title: f.name.replace(/\.pdf$/i, ""), data }, mode);
  };
  inp.click();
}

document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (el && A[el.dataset.act]) { e.preventDefault(); A[el.dataset.act](el); return; }
  if (app.route === "viewer") { const l = document.getElementById("legend"); if (l) { l.style.opacity = "1"; clearTimeout(l._t); l._t = setTimeout(() => (l.style.opacity = "0"), 4000); } }
});
document.addEventListener("input", e => {
  if (e.target.id !== "linkin") return;
  const b = document.getElementById("openbtn"); if (!b) return;
  b.innerHTML = e.target.value.trim() ? "열기" : `${icon("clipboard", 18, "#fff")}붙여넣고 열기`;
});
document.addEventListener("keydown", e => {
  if (e.target.id === "linkin" && e.key === "Enter") return openLink(e.target.value);
  if (app.route === "tut") { if (e.key === " ") A["tut-skip"](); if (e.key === "Enter") A["tut-done"](); if (e.key === "Escape") A["tut-finish"](); }
});
window.addEventListener("resize", () => { if (app.pdf) app.pdf.render(); });

// 가로로 돌려 주세요 (세로로 들면)
const rot = document.createElement("div"); rot.className = "rotate need";
rot.innerHTML = `<div class="col" style="align-items:center;gap:14px">${icon("smartphone", 56, "#3D5AFE", 1.6)}<h2 class="h2">iPad를 가로로 돌려 주세요</h2><p class="sub">가로로 세워 두면 카메라가 손을 가장 잘 봐요</p></div>`;
document.body.appendChild(rot);

// ---------------------------------------------------------------- 시작
if (qs.get("reset")) store.wipe();
if (S.onboarded) { app.route = S.tutorialDone ? "main" : "tutStart"; ensureCamera(); }
if (qs.get("route")) Object.assign(app, { route: qs.get("route"), page: qs.get("page") || "home" });
if (app.route === "tut") { app.tut = new Tutorial({}); app.tut.start(performance.now() / 1000); }
render();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});
window.__handrl = { app, engine, store, vision, toast, notice, go, render, touch, touchUI, live };   // 시험용
