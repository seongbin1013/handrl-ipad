// 화면 그리기 (피그마 iPad 페이지 순서: ① 처음 실행 ② 튜토리얼 ③ 메인 ④ 쓰는 중 ⑤ 보기)
import { icon, glyph } from "./icons.js";
import { STEPS, levelText, DETAIL_KO, DETAIL_KIND } from "./tutorial.js";
import { store } from "./store.js";

// (11일차) 힉의 법칙: 아직 안 되는 기능 · 시험용 기능은 숨김 (?dev=1 이면 보임)
export const DEV = new URLSearchParams(location.search).has("dev");
export const SHOW_LOGIN = DEV;            // 로그인은 아직 "준비 중"이라 처음 실행 흐름에서 뺌
const ONB_N = SHOW_LOGIN ? 3 : 2;
const textBtn = (act, t, extra = "") => `<button class="btn text" data-act="${act}" ${extra}>${t}</button>`;
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const S = () => store.s;
const sw = (on, act, extra = "") => `<button class="switch ${on ? "on" : ""}" data-act="${act}" ${extra} aria-pressed="${on}"></button>`;
const logo = (cls = "") => `<div class="logo-tile ${cls}"><img src="./assets/handrl-logo.png" alt="Handrl"></div>`;
const dots = (n, i) => `<div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>`;
export const GLYPH_OF = { next: "next", prev: "prev", play: "play", "seek+": "seek", "seek-": "seek", "vol+": "volume", "vol-": "volume_down", desk: "desktop", undesk: "desktop" };
export const KINDS = [
  ["play", "재생 / 정지", "주먹을 쥐고 잠깐 들고 있어요", "play", "주먹"],
  ["swipe", "다음 / 이전", "손바닥을 펴고 멈췄다가 오른쪽·왼쪽으로 휙", "swipe", "휙"],
  ["seek", "5초 앞 / 뒤", "검지 하나만 펴고 오른쪽·왼쪽으로 까딱", "seek", "검지"],
  ["volume", "볼륨 올리기 / 내리기", "엄지를 위·아래로 세우고 들고 있어요", "volume", "엄지"],
  ["desktop", "닫고 홈으로", "다섯 손가락을 모았다가 쫙 펴요 (다시 모으면 돌아와요)", "desktop", "모으기"],
];

// ---------------------------------------------------------------- ① 처음 실행
const closeBtn = () => S().onboarded ? `<button class="onb-close" data-act="onb-close" aria-label="닫기">${icon("x", 22)}</button>` : "";
export function welcome() {
  return `${closeBtn()}<div class="center-screen fade-in"><div class="onb">
    ${logo("wave")}
    <h1 class="h1" style="margin-top:8px">Handrl에 오신 걸 환영해요</h1>
    <p class="sub" style="font-size:18px;margin-top:0">손짓 하나로 영상·음악·PDF를 넘기고 멈춰요.<br>화면을 만지지 않아도 돼요.</p>
    <div class="card perm" style="margin-top:10px">
      ${[["next", "휙 → 다음 영상 · 다음 쪽"], ["play", "주먹 → 재생 / 정지"], ["volume", "엄지척 → 볼륨 올리기"]].map(([g, t]) =>
        `<div class="item"><div class="tile">${glyph(g, 28)}</div><b>${t}</b></div>`).join("")}
    </div>
    <button class="btn primary block" data-act="go-setup" style="margin-top:8px;height:64px;font-size:20px">시작하기</button>
    ${dots(ONB_N, 0)}
  </div></div>`;
}

export function setup(cam) {
  const camOk = cam === "ready", camLoading = cam === "loading";
  return `${closeBtn()}<div class="center-screen fade-in"><div class="onb">
    ${logo()}
    <h1 class="h1">편하게 쓰도록 준비할게요</h1>
    <p class="sub" style="margin-top:0">카메라 영상은 저장하지 않아요. 손 모양만 이 iPad 안에서 봐요.</p>
    <div class="card perm">
      <div class="item"><div class="tile">${icon("camera", 22, "#3D5AFE")}</div><div class="grow"><b>카메라</b><p>손 모양을 보려면 필요해요</p></div>
        ${camOk ? `<span class="badge green">${icon("check", 14, "#2FB574", 3)}&nbsp;허용됨</span>`
          : cam === "denied" ? `<span class="badge" style="background:#FDECEC;color:#E5484D">설정에서 허용 필요</span>`
          : `<button class="btn soft small ${camLoading ? "loading" : ""}" data-act="cam-allow" ${camLoading ? "disabled" : ""}>${camLoading ? `<span class="spin"></span>준비 중` : "허용하기"}</button>`}</div>
      <div class="item"><div class="tile">${icon("sun", 22, "#3D5AFE")}</div><div class="grow"><b>화면 켜 두기</b><p>제스처를 쓰는 동안 화면이 꺼지지 않게 해요</p></div>${sw(S().keepAwake, "toggle", 'data-key="keepAwake"')}</div>
      <div class="item"><div class="tile">${icon("hand-heart", 22, "#3D5AFE")}</div><div class="grow"><b>화면 터치 신호로 더 잘 맞추기 <span class="badge">추천</span></b><p>제스처 바로 뒤에 화면을 눌러 되돌리거나 다시 누르면, 그걸 보고 내 손에 맞게 조정해요. 무엇을 봤는지는 저장하지 않아요.</p></div>${sw(S().touchSignal, "toggle", 'data-key="touchSignal"')}</div>
    </div>
    <p class="muted" style="font-size:13px;margin:0">설정 › 맞춤에서 언제든 바꿀 수 있어요</p>
    <button class="btn primary block" data-act="setup-next" style="height:64px;font-size:20px">다음</button>
    ${dots(ONB_N, 1)}
  </div></div>`;
}

export function login() {
  const P = [["kakao", "카카오로 계속하기", "#FEE500", "#191919", "K"], ["naver", "네이버로 계속하기", "#03C75A", "#fff", "N"],
    ["apple", "Apple로 계속하기", "#000", "#fff", ""], ["google", "Google로 계속하기", "#fff", "#14183A", "G"]];
  return `${closeBtn()}<div class="center-screen fade-in"><div class="onb" style="width:440px">
    ${logo()}
    <h1 class="h1">로그인할까요?</h1>
    <p class="sub" style="margin-top:0">로그인하면 맞춘 손 기준과 설정을 계정에 저장해서<br>다른 iPad나 Mac에서도 바로 이어서 쓸 수 있어요</p>
    <div class="login-list" style="margin-top:6px">
      ${P.map(([k, t, bg, fg, m]) => `<button class="login-btn" data-act="login" data-p="${k}" style="background:${bg};color:${fg};${k === "google" ? "border:1px solid #DADCE6" : ""}">
        <span class="mark" style="background:${k === "google" ? "#EEF1FF" : "transparent"};color:${k === "google" ? "#3D5AFE" : fg}">${k === "apple" ? icon("lock", 18, fg) : m}</span>${t}</button>`).join("")}
    </div>
    <button class="btn ghost block" data-act="go-tutstart" style="margin-top:4px">나중에 할게요</button>
    <p class="muted" style="font-size:13px;margin:0">로그인하지 않아도 모든 기능을 쓸 수 있어요</p>
    ${dots(3, 2)}
  </div></div>`;
}

// ---------------------------------------------------------------- ② 튜토리얼
function camPanel({ top = "", bottom = "", empty = "" } = {}) {
  return `<div class="camwrap" id="campanel"><video id="camvideo" muted playsinline></video><canvas class="hand" id="handcv"></canvas>
    ${empty ? `<div class="empty" id="camempty">${empty}</div>` : ""}
    <div class="top">${top}</div><div class="bottom" id="cambottom">${bottom}</div></div>`;
}
const tutTitle = (t, s) => `<div class="tut-head"><div><h1 class="h1">${t}</h1><p class="sub" style="margin-top:4px">${s}</p></div>
  <div class="recog-toggle">제스처 인식 ${sw(S().recog, "recog")}</div></div>`;

export function tutStart(practiceKind) {
  const n = practiceKind ? STEPS.filter(s => s[0] === practiceKind).length : STEPS.length;
  return `<div class="tut fade-in">
    ${tutTitle(practiceKind ? "연습해 보기" : "Handrl에 오신 걸 환영해요", practiceKind ? "천천히 따라 해 보세요. 이때는 실제로 실행되지 않아요" : `2분이면 제스처 ${n}개를 모두 익힐 수 있어요`)}
    ${camPanel({ top: `<span class="chip"><span class="dot" style="background:#8C9BFF"></span>튜토리얼 · 실행 안 함</span><span class="chip" id="handchip">손을 찾는 중</span>`,
      bottom: `<div class="hint">카메라에 손을 보여 주면 준비돼요</div><div class="big">손을 들어 보세요</div><div class="hint">손을 들면 바로 알아봐요</div>`,
      empty: `<div>${icon("camera", 36, "rgba(255,255,255,.8)")}<p>카메라를 켜는 중이에요</p></div>` })}
    <div class="card tcard">
      <div class="row" style="justify-content:space-between"><b style="color:#3D5AFE">처음 사용하기</b><span class="muted" style="font-size:14px">시작 전</span></div>
      <div class="tile gbig">${glyph("hand", 64)}</div>
      <div><h2 class="h2" style="font-size:28px">손짓 하나로 화면을 넘겨요</h2><p class="sub">카메라 앞에서 하나씩 따라 하면, 손 모양을 익혀서 더 잘 알아봐요.</p></div>
      <div class="col" style="gap:12px;background:#F6F7FC;border-radius:16px;padding:16px">
        ${["얼굴과 손이 함께 보이게 앉아 주세요|iPad에서 50cm ~ 1m 정도가 가장 좋아요", "튜토리얼 중에는 실제로 실행되지 않아요|영상이 넘어가거나 볼륨이 바뀌지 않아요", "언제든 건너뛰거나 다시 할 수 있어요|설정 › 튜토리얼 다시 보기"].map(l => {
          const [a, b] = l.split("|"); return `<div class="row" style="align-items:flex-start"><span class="check">${icon("check", 14, "#fff", 3)}</span><div><b style="font-size:15px">${a}</b><small class="muted" style="display:block;font-size:13px">${b}</small></div></div>`; }).join("")}
      </div>
      <p class="muted" style="font-size:14px;margin:0">동작 ${n}개 · 약 ${Math.max(1, Math.round(n * 15 / 60))}분</p>
      <div class="col" style="margin-top:auto;gap:6px"><button class="btn primary block" data-act="tut-begin">시작하기</button>${textBtn("tut-later", "나중에 할게요")}</div>
    </div></div>`;
}

export function tutRun(t) {
  const st = t.step, k = st[0];
  return `<div class="tut">
    ${tutTitle(t.only ? "연습해 보기" : "처음 사용하기", "카메라 앞에서 하나씩 따라 해 보세요. 이때는 실제로 실행되지 않아요")}
    ${camPanel({ top: `<span class="chip"><span class="dot" style="background:#8C9BFF"></span>튜토리얼 · 실행 안 함</span><span class="chip" id="handchip">손을 찾는 중</span>`,
      bottom: `<div class="help hide" id="needhelp">${icon("circle-help", 20, "#FFD36B")} 이해가 안 되나요? 오른쪽 위 예시처럼 해 보세요</div>
        <div class="hint">튜토리얼 중에는 실제로 실행되지 않아요</div><div class="big" id="bigtitle">${st[1]}</div><div class="hint" id="tutcount"></div>` })}
    <div class="card tcard" id="tutcard">${tutCard(t)}</div>
    </div>`;
}
export function tutCard(t) {
  const st = t.step, done = t.done;
  const steps = t.order.map((_, i) => `<i class="${i < t.i ? "on" : i === t.i ? (done ? "on" : "cur") : ""}"></i>`).join("");
  let box;
  if (done) box = `<div class="statusbox ok"><span class="ring" style="background:#1A8F55">${icon("check", 22, "#fff", 3)}</span><div><b>인식됐어요!</b><small>${t.i + 1 >= t.total ? "완료를 누르면 연습이 끝나요" : "잠시 뒤 다음 동작으로 넘어가요"}</small></div></div>`;
  else if (t.wrong) box = `<div class="statusbox warn"><span class="ring">${glyph(GLYPH_OF[t.wrong] || "hand", 24, "#FF8A00")}</span><div><b>"${DETAIL_KO[t.wrong]}"(으)로 인식됐어요</b><small>${st[2]}</small></div></div>`;
  else box = `<div class="statusbox"><span class="ring"><span style="width:14px;height:14px;border-radius:50%;background:#3D5AFE;display:block"></span></span><div><b>따라 해 보세요</b><small>인식되면 완료 버튼이 파랗게 바뀌어요</small></div></div>`;
  return `<div class="row" style="justify-content:space-between"><b style="color:#3D5AFE">${t.only ? "연습해 보기" : "처음 사용하기"}</b><span class="muted" style="font-size:14px">연습 ${t.i + 1} / ${t.total}</span></div>
    <div class="steps">${steps}</div>
    <div class="tile gbig">${glyph(st[7], 64)}${done ? `<span class="ok">${icon("check", 16, "#fff", 3.5)}</span>` : ""}</div>
    <div><h2 class="h2" style="font-size:30px">${st[1]}</h2><p class="sub">${st[2]}</p></div>
    ${box}
    <div><b style="font-size:15px">팁</b><p class="sub" style="font-size:15px;margin-top:4px">${st[5]}</p></div>
    <div class="col" style="margin-top:auto;gap:6px"><button class="btn primary block done-btn ${done ? "ready" : ""} ${done && t.i + 1 < t.total ? "auto" : ""}" id="donebtn" data-act="tut-done" ${done ? "" : "disabled"}><span class="fill"></span><span class="lbl">${done ? icon("check", 20, "#fff", 3) : ""}완료</span></button>${textBtn("tut-skip", "이 동작 건너뛰기")}</div>
    <p class="kbd-hint">화면을 눌러도 건너뛰기 · 완료할 수 있어요</p>`;
}

export function tutEnd(t, calib) {
  const ok = t.results.filter(r => r[1] === "성공").length;
  const changed = Object.entries(calib).filter(([, v]) => v < 0);
  return `<div class="center-screen fade-in"><div class="onb" style="width:680px">
    <div class="tile" style="width:96px;height:96px;border-radius:50%;background:#1A8F55">${icon("check", 52, "#fff", 3)}</div>
    <h1 class="h1">${t.only ? "연습을 마쳤어요" : "다 됐어요! 이제 손으로 써 보세요"}</h1>
    <p class="sub" style="margin-top:0">${t.total}개 중 ${ok}개 성공 · 이제 영상이나 PDF를 열고 바로 써 보세요</p>
    <div class="row" style="gap:10px;flex-wrap:wrap;justify-content:center">
      ${t.results.map((r, i) => { const st = STEPS[t.order[i]]; const good = r[1] === "성공";
        return `<div class="tile" title="${esc(r[0])}" style="width:60px;height:60px;border-radius:16px;${good ? "" : "background:#F1F2F6"}">${glyph(st[7], 36, good ? "#3D5AFE" : "#C9D0EA")}</div>`; }).join("")}
    </div>
    ${changed.length ? `<div class="card" style="width:100%;padding:16px 20px;text-align:left"><b>내 손에 맞게 조정했어요</b><p class="sub" style="font-size:14px">${changed.map(([k, v]) => `${KINDS.find(x => x[0] === k)[1]} ${levelText(v)}`).join(" · ")}</p></div>` : ""}
    ${t.keepData && t.data.t.length ? `<div class="card" style="width:100%;padding:18px 20px;text-align:left">
      <div class="row"><div class="tile" style="width:44px;height:44px;border-radius:12px">${icon("share", 22, "#3D5AFE")}</div>
      <div class="grow"><b>실험에 참여 중이라면 결과 파일을 보내 주세요</b><small class="muted" style="display:block;font-size:13px;margin-top:2px">파일 안에는 손 관절 좌표와 동작 기록만 있어요 (영상 없음) · 저장 → '파일'에 저장 → 카톡으로 보내기</small></div></div>
      <button class="btn soft block" data-act="export" style="margin-top:14px">${icon("download", 20, "#3D5AFE")} 결과 파일 저장하기</button></div>` : ""}
    <button class="btn primary block" data-act="tut-finish" style="height:64px;font-size:20px">Handrl 시작하기</button>
  </div></div>`;
}

// ---------------------------------------------------------------- ③ 메인
export function shell(page, content, cam) {
  const nav = [["home", "홈", "house"], ["gestures", "제스처", "hand"], ["history", "기록", "clock"], ["smart", "맞춤", "sparkles"], ["settings", "설정", "settings"]];
  const camTxt = { ready: ["카메라 연결됨", "전면 카메라", ""], loading: ["카메라 준비 중", "손 인식 모델을 불러오는 중", "off"], denied: ["카메라 권한 필요", "설정 › Safari › 카메라", "off"], error: ["카메라를 열 수 없어요", "다시 시도해 주세요", "off"], off: ["카메라 꺼짐", "눌러서 켜기", "off"] }[cam] || ["카메라 꺼짐", "", "off"];
  return `<div class="shell">
    <aside class="sidebar">
      <div class="brand">${logo()}<b>Handrl</b></div>
      ${nav.map(([k, t, ic]) => `<button class="nav ${page === k || (k === "home" && page === "modes") || (k === "settings" && page === "account") ? "on" : ""}" data-act="nav" data-page="${k}">${icon(ic, 22, "#3D5AFE", 1.8)}${t}</button>`).join("")}
      <div class="side-bottom">
        <button class="cam-card" data-act="cam-retry"><span class="dot ${camTxt[2]}"></span><span class="col" style="text-align:left"><b>${camTxt[0]}</b><span>${camTxt[1]}</span></span></button>
      </div>
    </aside>
    <main class="main" id="main">${content}</main>
  </div>`;
}
const head = (t, s) => `<div class="page-head"><div><h1 class="h1">${t}</h1><p class="sub">${s}</p></div><div class="recog-toggle">제스처 인식 ${sw(S().recog, "recog")}</div></div>`;

export function home() {
  const rec = S().recent;
  return `${head("무엇을 볼까요?", "Handrl 안에서 열면 손 동작으로 다음 · 정지 · 볼륨을 조절할 수 있어요")}
    <div class="link-field">${icon("link", 22, "#A0A6C0")}<input id="linkin" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="YouTube 영상 · 재생목록 주소">
      <button class="btn primary small" id="openbtn" data-act="open-smart" style="height:52px;padding:0 26px;font-size:17px">${icon("clipboard", 18, "#fff")}붙여넣고 열기</button></div>
    <div class="row" style="gap:10px;margin-top:14px">
      <button class="chipbtn" data-act="src-pdf">${icon("file-text", 18, "#3D5AFE")}PDF · 발표 자료</button>
      <button class="chipbtn" data-act="nav" data-page="modes">${icon("sparkles", 18, "#3D5AFE")}상황 고르기</button>
    </div>
    <input type="file" id="pdfin" accept="application/pdf" class="hide">
    <div class="section-title">최근에 본 것</div>
    ${rec.length ? `<div class="list">${rec.map((r, i) => `<button class="li" style="width:100%;text-align:left" data-act="open-recent" data-i="${i}">
      ${r.type === "yt" ? `<div class="thumb" style="background-image:url(https://i.ytimg.com/vi/${esc(r.id)}/mqdefault.jpg)"></div>` : `<div class="thumb" style="display:grid;place-items:center;background:#EEF1FF">${icon(r.type === "list" ? "list-video" : "file-text", 24, "#3D5AFE")}</div>`}
      <div class="grow"><b>${esc(r.title || "제목 없음")}</b><small>${r.type === "pdf" ? `PDF · ${r.pages || "?"}쪽` : r.type === "list" ? "재생목록" : "YouTube"} · ${ago(r.t)}${r.pos ? ` · ${fmt(r.pos)}부터` : ""}</small></div>
      ${icon("chevron-right", 20, "#A0A6C0")}</button>`).join("")}</div>`
      : `<div class="card" style="padding:28px;text-align:center"><p class="muted" style="margin:0">아직 본 것이 없어요. 유튜브 주소를 붙여 넣거나 PDF를 열어 보세요</p></div>`}`;
}
export function modes() {
  const M = [["cook", "요리 · 운동", "글씨 크게 · 화면 안 꺼짐 · 주먹 재생/정지 · 엄지 볼륨", "#FF8A00", "#FFF3E6", "play"],
    ["study", "공부", "강의 영상 · 검지로 5초 앞뒤 · 휙 다음 강의", "#3D5AFE", "#EEF1FF", "seek"],
    ["present", "발표", "PDF 전체 화면 · 휙으로 쪽 넘기기 · 손 모으면 처음으로", "#2FB574", "#E9F8F0", "next"]];
  return `${head("지금 손이 바쁜가요?", "상황을 고르면 화면과 제스처가 알맞게 바뀌어요")}
    <div class="grid2" style="grid-template-columns:repeat(3,1fr)">
    ${M.map(([k, t, d, fg, bg, g]) => { const last = S().lastModeKey === k;
      return `<button class="card mode-card ${last ? "last" : ""}" data-act="mode" data-m="${k}"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="tile" style="width:72px;height:72px;border-radius:20px;background:${bg}">${glyph(g, 44, fg)}</div>${last ? `<span class="badge">최근에 쓴 모드</span>` : ""}</div>
      <b style="font-size:24px">${t}</b><p class="muted" style="margin:0;font-size:15px;line-height:1.5">${d}</p>
      <span class="go" style="color:${fg}">시작 ${icon("chevron-right", 18, fg)}</span></button>`; }).join("")}
    </div>
    <p class="muted" style="text-align:center;margin-top:24px;font-size:14px">보는 중에 다섯 손가락을 모았다가 펴면 닫고 홈으로 돌아와요</p>`;
}

export function gestures(openK) {
  const E = S().enabled;
  return `${head("제스처", "제스처를 켜고 끄고, 어떻게 하는지 확인해요")}
    <div class="list">${KINDS.map(([k, t, how, g, short]) => { const open = openK === k;
      return `<div class="li g-row ${open ? "open" : ""}">
      <button class="g-main" data-act="g-open" data-k="${k}"><div class="tile">${glyph(k === "swipe" ? "next" : g, 32)}</div>
      <div class="grow"><b>${t}</b><small>${open ? how : short}</small></div>${icon(open ? "chevron-up" : "chevron-down", 20, "#A0A6C0")}</button>
      ${sw(E[k], "enable", `data-k="${k}"`)}
      ${open ? `<div class="g-more"><button class="btn soft small" data-act="practice" data-k="${k}">연습해 보기</button></div>` : ""}</div>`; }).join("")}</div>
    <p class="muted" style="font-size:14px;margin-top:14px">줄을 누르면 하는 법과 연습하기가 나와요. Handrl 안에서 보는 영상 · PDF에서 동작해요</p>
    <div class="section-title">보는 것에 따라</div>
    <div class="grid2">
      <div class="card" style="padding:20px"><b>영상 · 음악</b><p class="sub" style="font-size:14px">휙 → 다음/이전 영상 · 주먹 → 재생/정지 · 검지 → 5초 · 엄지 → 볼륨 · 모으기 → 닫기</p></div>
      <div class="card" style="padding:20px"><b>PDF · 발표</b><p class="sub" style="font-size:14px">휙 → 다음/이전 쪽 · 검지 → 다음/이전 쪽 · 주먹 → 첫 쪽으로 · 모으기 → 닫기</p></div>
    </div>`;
}

export function history(period) {
  const now = Date.now(), from = period === "week" ? now - 7 * 864e5 : new Date().setHours(0, 0, 0, 0);
  const H = S().history.filter(h => h.t >= from);
  const cnt = {}; for (const h of H) { const k = DETAIL_KIND[h.d]; cnt[k] = (cnt[k] || 0) + 1; }
  const max = Math.max(1, ...Object.values(cnt));
  return `${head("기록", "언제 어떤 제스처를 썼는지 이 iPad에만 기록해요 · 영상은 저장하지 않아요")}
    <div class="row" style="justify-content:space-between;margin-bottom:16px"><div class="seg"><button class="${period !== "week" ? "on" : ""}" data-act="period" data-p="today">오늘</button><button class="${period === "week" ? "on" : ""}" data-act="period" data-p="week">이번 주</button></div></div>
    <div class="grid4"><div class="card stat"><span class="muted">모두</span><b>${H.length}번</b></div>
      ${["swipe", "play", "volume"].map(k => `<div class="card stat"><span class="muted">${KINDS.find(x => x[0] === k)[1]}</span><b>${cnt[k] || 0}번</b></div>`).join("")}</div>
    <div class="grid2" style="margin-top:18px;grid-template-columns:1.2fr 1fr;align-items:start">
      <div class="card bars"><b>제스처별</b>${KINDS.map(([k, t, , g]) => `<div class="bar"><span style="width:28px">${glyph(k === "swipe" ? "next" : g, 24)}</span><span style="width:130px">${t}</span><div class="track"><div class="fill" style="width:${(cnt[k] || 0) / max * 100}%"></div></div><b style="width:36px;text-align:right">${cnt[k] || 0}</b></div>`).join("")}</div>
      <div class="list">${H.length ? H.slice(-5).reverse().map(h => `<div class="li"><div class="tile" style="width:40px;height:40px;border-radius:12px">${glyph(GLYPH_OF[h.d], 26)}</div><div class="grow"><b>${DETAIL_KO[h.d]}</b><small>${new Date(h.t).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}</small></div></div>`).join("")
        : `<div class="li"><small>아직 기록이 없어요</small></div>`}</div>
    </div>`;
}

export function smart() {
  const L = S().levels, sig = S().signals;
  const changed = KINDS.filter(([k]) => (L[k] || 0) !== 0);
  return `${head("맞춤", "쓰는 동안 내 손에 맞게 알아서 조금씩 맞춰요 · 기본은 Mac과 같아요")}
    <div class="card" style="padding:22px 24px;display:flex;gap:16px;align-items:center">
      <div class="tile" style="width:56px;height:56px;border-radius:16px">${icon("sparkles", 28, "#3D5AFE")}</div>
      <div class="grow"><b style="font-size:18px">${changed.length ? `${changed.length}개 제스처를 내 손에 맞췄어요` : "지금은 기본 기준으로 쓰고 있어요"}</b>
        <p class="sub" style="font-size:14px;margin-top:2px">${changed.length ? changed.map(([k, t]) => `${t} ${levelText(L[k])}`).join(" · ") : "잘 안 되는 제스처가 있으면 튜토리얼을 다시 하면 돼요"}</p></div>
      <button class="btn primary small" data-act="tut-again">튜토리얼 다시 하기</button>
    </div>
    <details class="more">
      <summary>직접 조정하기 ${icon("chevron-down", 18, "#6B7290")}</summary>
      <div class="list" style="margin-top:12px">${KINDS.map(([k, t, , g]) => `<div class="li"><div class="tile" style="width:44px;height:44px;border-radius:12px">${glyph(k === "swipe" ? "next" : g, 28)}</div>
        <div class="grow"><b>${t}</b><small>${sig[k] ? `되돌림 ${sig[k].undo || 0}번 · 거의 됨 ${sig[k].almost || 0}번` : "아직 신호가 없어요"}</small></div>
        <div class="level"><button data-act="level" data-k="${k}" data-d="-1">${icon("minus", 18)}</button><span>${levelText(L[k] || 0)}</span><button data-act="level" data-k="${k}" data-d="1">${icon("plus", 18)}</button></div></div>`).join("")}</div>
      <p class="muted" style="font-size:14px;margin-top:12px">− 너그럽게: 잘 안 될 때 · + 엄격하게: 혼자 실행될 때 (한 칸에 4%)</p>
      <div class="list" style="margin-top:12px">
        <div class="li"><div class="grow"><b>화면 터치 신호</b><small>제스처 바로 뒤에 화면 버튼으로 되돌리면 "잘못 실행"으로 기록해요 (아직 기록만)</small></div>${sw(S().touchSignal, "toggle", 'data-key="touchSignal"')}</div>
        <div class="li"><div class="grow"><b>기본으로 되돌리기</b><small>모든 제스처를 기본 기준으로</small></div>${textBtn("level-reset", "되돌리기")}</div>
        ${DEV ? `<div class="li"><div class="grow"><b>알림 카드 미리 보기</b><small>시험용</small></div><button class="btn soft small" data-act="card-preview">보기</button></div>` : ""}
      </div>
    </details>`;
}

export function settings() {
  const s = S();
  return `${head("설정", "카메라, 손, 시작 방법과 개인정보를 정해요")}
    <div class="grid2" style="align-items:start">
    <div class="col" style="gap:18px">
      ${SHOW_LOGIN ? `      <div><div class="section-title" style="margin-top:0">계정</div><button class="list" data-act="nav" data-page="account" style="width:100%;text-align:left"><div class="li">
        <div class="tile" style="width:44px;height:44px;border-radius:50%">${icon("user", 22, "#3D5AFE")}</div><div class="grow"><b>${s.account ? esc(s.account.name) : "로그인하지 않음"}</b><small>${s.account ? "내 손 맞춤 동기화 켜짐" : "로그인하면 다른 기기에서도 내 손 맞춤을 써요"}</small></div>${icon("chevron-right", 20, "#A0A6C0")}</div></button></div>` : ""}
      <div><div class="section-title" style="margin-top:0">카메라</div><div class="list">
        <div class="li"><div class="grow"><b>보는 중 카메라 화면 보이기</b><small>오른쪽 아래에 작은 손 관절 화면</small></div>${sw(s.showCamera, "toggle", 'data-key="showCamera"')}</div></div></div>
      <div><div class="section-title" style="margin-top:0">손</div><div class="list">
        <div class="li"><div class="grow"><b>내 손만 인식</b><small>얼굴 근처의 손만 받아요 (옆 사람 손 무시)</small></div>${sw(s.ownerOnly, "toggle", 'data-key="ownerOnly"')}</div>
</div></div>
      <details class="more"><summary>고급 설정 ${icon("chevron-down", 18, "#6B7290")}</summary><div class="list" style="margin-top:12px">
        <div class="li"><div class="grow"><b>휙 방향 반대로</b><small>켜면 왼쪽으로 휙 = 다음</small></div>${sw(s.swipeReverse, "toggle", 'data-key="swipeReverse"')}</div>
        <div class="li"><div class="grow"><b>볼륨 빠르기</b><small>엄지를 오래 들고 있을 때 빨라지는 정도</small></div>
          <div class="seg">${["천천히", "보통", "빠르게"].map((t, i) => `<button class="${s.volSpeed === i ? "on" : ""}" data-act="volspeed" data-v="${i}">${t}</button>`).join("")}</div></div>
        <div class="li"><div class="grow"><b>절전</b><small>손이 5초 넘게 안 보이면 천천히 찾아요</small></div>${sw(s.powerSave, "toggle", 'data-key="powerSave"')}</div></div></details>
    </div>
    <div class="col" style="gap:18px">
      <div><div class="section-title" style="margin-top:0">시작</div><div class="list">
        <div class="li"><div class="grow"><b>화면 켜 두기</b><small>제스처를 쓰는 동안 화면이 꺼지지 않아요</small></div>${sw(s.keepAwake, "toggle", 'data-key="keepAwake"')}</div>
        <div class="li"><div class="grow"><b>홈 화면에 추가</b><small>공유 버튼 › 홈 화면에 추가 → 앱처럼 전체 화면으로 열려요</small></div>${icon("share", 20, "#A0A6C0")}</div></div></div>
      <div><div class="section-title" style="margin-top:0">개인정보</div><div class="list">
        <div class="li"><div class="grow"><b>영상은 저장하지 않아요</b><small>카메라 화면은 이 iPad 안에서만 쓰고 바로 지워요. 로그인해도 올리지 않아요</small></div><span class="check">${icon("check", 14, "#fff", 3)}</span></div>
        <div class="li"><div class="grow"><b>이 iPad의 사용 기록 지우기</b><small>언제 어떤 제스처를 썼는지 지워요</small></div>${textBtn("wipe-history", "지우기", 'style="color:#E5484D"')}</div>
        <div class="li"><div class="grow"><b>이 iPad의 손 데이터 지우기</b><small>맞춤 단계 · 신호 · 튜토리얼 결과를 지워요</small></div>${textBtn("wipe-hand", "지우기", 'style="color:#E5484D"')}</div></div></div>
      <div><div class="section-title" style="margin-top:0">정보</div><div class="list">
        <div class="li"><div class="grow"><b>튜토리얼 다시 보기</b><small>제스처 9개를 다시 연습해요</small></div>${textBtn("tut-again", "시작")}</div>
        <div class="li"><div class="grow"><b>처음 화면 다시 보기</b><small>환영 · 준비 화면</small></div>${textBtn("replay-welcome", "보기")}</div>
        <div class="li"><div class="grow"><b>버전</b><small>Handrl for iPad 0.13 (웹) · 인식 엔진은 Mac 앱과 같아요</small></div><span class="key">0.13</span></div></div></div>
    </div></div>`;
}

export function account() {
  const s = S();
  return `${head("계정 · 동기화", "로그인하면 내 손 맞춤과 설정을 다른 iPad · Mac에서도 그대로 써요")}
    <div class="grid2" style="align-items:start">
      <div class="card" style="padding:24px"><b style="font-size:18px">${s.account ? esc(s.account.name) : "로그인하지 않음"}</b>
        <p class="sub" style="font-size:14px">지금은 내 손 맞춤이 이 iPad에만 저장돼요</p>
        <div class="login-list" style="margin-top:18px">${[["kakao", "카카오", "#FEE500", "#191919"], ["naver", "네이버", "#03C75A", "#fff"], ["apple", "Apple", "#000", "#fff"], ["google", "Google", "#fff", "#14183A"]].map(([k, t, bg, fg]) =>
          `<button class="login-btn" data-act="login" data-p="${k}" style="background:${bg};color:${fg};${k === "google" ? "border:1px solid #DADCE6" : ""}">${t}로 계속하기</button>`).join("")}</div></div>
      <div class="card" style="padding:24px"><b style="font-size:18px">동기화하는 것</b>
        <div class="col" style="gap:12px;margin-top:14px">${["내 손 맞춤 (제스처별 기준)", "켜 둔 제스처", "튜토리얼 결과", "설정"].map(t => `<div class="row"><span class="check">${icon("check", 14, "#fff", 3)}</span><span>${t}</span></div>`).join("")}
        <div class="row"><span class="check off">${icon("x", 14, "#fff", 3)}</span><span class="muted">카메라 영상 · 사용 기록은 올리지 않아요</span></div></div></div>
    </div>`;
}

// ---------------------------------------------------------------- ⑤ 보기 (영상 · PDF)
export function viewer(v, mode) {
  const big = mode === "cook";
  const legend = v.type === "pdf"
    ? [["next", "휙 다음 쪽"], ["prev", "휙 이전 쪽"], ["play", "주먹 첫 쪽"], ["desktop", "모으기 닫기"]]
    : big ? [["play", "주먹 재생·정지"], ["seek", "검지 5초"], ["volume", "엄지 볼륨"], ["next", "휙 다음 영상"]]
    : [["next", "휙 다음"], ["play", "주먹 재생·정지"], ["seek", "검지 5초"], ["volume", "엄지 볼륨"], ["desktop", "모으기 닫기"]];
  const modeName = { cook: "요리 · 운동 모드", study: "공부 모드", present: "발표 모드" }[mode];
  return `<div class="viewer ${v.type === "pdf" ? "" : ""}" id="viewer">
    ${v.type === "pdf" ? `<div class="pdfwrap"><canvas id="pdfcv"></canvas><span class="chip num" id="pdfnum" style="background:rgba(20,24,58,.85)">1 / ${v.pages || "?"}쪽</span></div>` : `<div class="player" id="player"></div>`}
    <div class="vbar" id="vbar" style="${v.type === "pdf" ? "background:none;color:#14183A" : ""}">
      <button class="vbtn" data-act="close-viewer" style="${v.type === "pdf" ? "background:#fff;color:#14183A;border:1px solid rgba(31,42,107,.08)" : ""}">${icon("chevron-left", 24)}</button>
      <div class="grow"><div class="title" id="vtitle">${esc(v.title || "")}</div>${modeName ? `<span class="badge" style="margin-top:4px">${modeName}</span>` : ""}</div>
      ${v.type === "pdf" ? `<button class="vbtn" data-act="pdf-prev" style="background:#fff;color:#14183A">${icon("chevron-left", 22)}</button><button class="vbtn" data-act="pdf-next" style="background:#fff;color:#14183A">${icon("chevron-right", 22)}</button>`
        : `<button class="vbtn" data-act="v-prev">${icon("skip-back", 20)}</button><button class="vbtn" data-act="v-toggle">${icon("play", 20)}</button><button class="vbtn" data-act="v-next">${icon("skip-forward", 20)}</button>`}
    </div>
    <div class="legend ${big ? "big" : ""}" id="legend">${legend.map(([g, t]) => `<div class="it"><div class="tile">${glyph(g, big ? 30 : 24)}</div>${t}</div>`).join("")}</div>
    <div class="pip ${S().showCamera ? "" : "hide"}" id="pip"><canvas id="pipcv"></canvas></div>
  </div>`;
}

// ---------------------------------------------------------------- 공통 조각
export function ago(t) {
  const d = (Date.now() - t) / 1000;
  if (d < 60) return "방금"; if (d < 3600) return `${Math.floor(d / 60)}분 전`; if (d < 86400) return `${Math.floor(d / 3600)}시간 전`;
  const n = Math.floor(d / 86400); return n === 1 ? "어제" : `${n}일 전`;
}
export const fmt = s => { s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
