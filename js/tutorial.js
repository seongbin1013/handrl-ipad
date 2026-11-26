// 튜토리얼 (Mac handrl_smart.Tutorial 과 같은 단계·규칙) + 친구 실험용 손 관절 기록
export const STEPS = [
  // 종류, 제목, 하는 법, 인정하는 실행, 수집 이름, 팁, 예시 키, 아이콘
  ["hello", "손을 보여 주세요", "카메라 앞에서 손바닥을 펴고 1초 동안 들고 있어요", [], null, "얼굴과 손이 함께 보이게 팔 길이만큼 떨어져 주세요", "hello", "hand"],
  ["swipe", "다음으로 넘기기", "손바닥을 펴고 잠깐 멈췄다가 오른쪽으로 휙", ["next"], "swipe_r", "멈췄을 때 손바닥 가운데에 파란 점이 보이면 휙 하면 돼요", "swipe_r", "next"],
  ["swipe", "이전으로 돌아가기", "이번엔 손바닥을 왼쪽으로 휙", ["prev"], "swipe_l", "손을 눕히듯이 왼쪽으로 쓸어 주세요", "swipe_l", "prev"],
  ["play", "재생 / 정지", "주먹을 꽉 쥐고 0.5초 들고 있어요", ["play"], "fist", "손을 폈다가 쥐거나, 꽉 쥔 채로 잠깐 들고 있어요", "fist", "play"],
  ["seek", "5초 앞으로", "검지 하나만 펴고 오른쪽으로 까딱", ["seek+"], "seek_r", "손은 가만히, 검지만 움직여요", "seek_r", "seek"],
  ["seek", "5초 뒤로", "이번엔 검지를 왼쪽으로 까딱", ["seek-"], "seek_l", "검지 끝만 왼쪽으로 살짝 기울여요", "seek_l", "seek"],
  ["volume", "볼륨 올리기", "엄지척을 하고 잠깐 들고 있어요", ["vol+"], "thumb_up", "네 손가락은 꼭 접고 엄지만 위로 세워요", "thumb_up", "volume"],
  ["volume", "볼륨 내리기", "네 손가락을 접고 엄지를 아래로 내려 잠깐 들고 있어요", ["vol-"], "thumb_down", "엄지는 옆으로 조금 누워도 괜찮아요. 네 손가락은 꼭 접어 주세요", "thumb_down", "volume_down"],
  ["desktop", "닫고 홈으로", "다섯 손가락을 모았다가 쫙 펴요", ["desk"], "spread", "손끝을 한 점에 모았다가 빠르게 펴요", "spread", "desktop"],
];
export const DETAIL_KIND = { next: "swipe", prev: "swipe", "seek+": "seek", "seek-": "seek", play: "play", desk: "desktop", undesk: "desktop", "vol+": "volume", "vol-": "volume" };
export const DETAIL_KO = { next: "다음", prev: "이전", play: "재생 / 정지", "seek+": "5초 앞으로", "seek-": "5초 뒤로", "vol+": "볼륨 올리기", "vol-": "볼륨 내리기", desk: "닫고 홈으로", undesk: "다시 열기" };
const HELLO_HOLD = 1.0;

export class Tutorial {
  constructor({ only = null, keepData = true } = {}) {
    this.active = true; this.i = 0; this.done = false; this.doneT = null; this.tries = 0; this.wrong = null;
    this.handSince = null; this.results = []; this.keepData = keepData; this.only = only;
    this.stepStart = null; this.ver = 0;
    // only: 이 종류의 단계만 (제스처 화면의 "연습해 보기")
    this.order = STEPS.map((_, k) => k).filter(k => !only || STEPS[k][0] === only);
    this.data = { person: "ipad", device: navigator.userAgent, t: [], h1: [], face: [], prompts: [], fires: [], made: new Date().toISOString() };
  }
  get step() { return STEPS[this.order[this.i]]; }
  get index() { return this.order[this.i]; }
  get total() { return this.order.length; }
  start(now) { this.stepStart = now; this.ver++; }
  record(now, hands, faces) {
    if (!this.active || !this.keepData) return;
    this.data.t.push(+now.toFixed(4));
    this.data.h1.push(hands.map(h => h.map(p => [+p.x.toFixed(5), +p.y.toFixed(5), +p.z.toFixed(5)])));
    this.data.face.push(faces.map(b => b.map(v => +v.toFixed(5))));
  }
  hand(now, seen) {
    if (!this.active || this.done || this.step[0] !== "hello") return;
    if (!seen) { this.handSince = null; return; }
    if (this.handSince === null) this.handSince = now;
    if (now - this.handSince >= HELLO_HOLD) this.mark(now);
  }
  progress(now) {
    return this.step[0] === "hello" && this.handSince !== null && !this.done ? Math.min(1, (now - this.handSince) / HELLO_HOLD) : 0;
  }
  hit(detail, now) {
    if (!this.active) return;
    this.data.fires.push([+now.toFixed(4), detail]);
    if (this.done) return;
    if (this.step[3].includes(detail)) this.mark(now);
    else if (this.step[0] !== "hello") { this.tries++; this.wrong = detail; this.ver++; }
  }
  mark(now) { this.done = true; this.doneT = now; this.ver++; }
  next(result, now) {
    const key = this.step[4];
    if (key) this.data.prompts.push([key, this.stepStart, this.doneT !== null ? this.doneT + 0.6 : now]);
    this.results.push([this.step[1], result, +(now - this.stepStart).toFixed(1), this.tries]);
    this.i++; this.done = false; this.doneT = null; this.tries = 0; this.wrong = null; this.handSince = null;
    this.stepStart = now; this.ver++;
    if (this.i >= this.order.length) this.active = false;
  }
  skip(now) { if (this.active) this.next("건너뜀", now); }
  complete(now) { if (this.active && this.done) { this.next("성공", now); return true; } return false; }
}

// 튜토리얼 결과 → 맞춤 단계 (Mac tutorial_calibration 과 같음: 너그럽게만, 최대 -3, 헷갈린 제스처는 0)
const CALIB_FAST = 6, CALIB_SLOW = 12, CALIB_SKIP = 8, CALIB_CONFUSED = 3, CALIB_MIN = -3;
const CALIB_KINDS = ["play", "swipe", "seek", "volume"];
export function calibration(results) {
  const titleKind = Object.fromEntries(STEPS.map(s => [s[1], s[0]]));
  const out = {}, confused = new Set();
  for (const [title, res, secs, tries] of results) {
    const kind = titleKind[title];
    if (!CALIB_KINDS.includes(kind)) continue;
    let lv;
    if (res === "성공") lv = secs <= CALIB_FAST ? 0 : secs <= CALIB_SLOW ? -1 : -2;
    else if (res === "건너뜀") { if (secs < CALIB_SKIP) continue; lv = -2; }
    else continue;
    if ((tries || 0) >= CALIB_CONFUSED) confused.add(kind);
    out[kind] = Math.max(CALIB_MIN, Math.min(out[kind] ?? 0, lv));
  }
  for (const k of confused) out[k] = 0;
  return out;
}
export const levelText = lv => lv === 0 ? "기본" : lv > 0 ? `조금 엄격하게 +${Math.round(lv * 4)}%` : `조금 너그럽게 −${Math.round(-lv * 4)}%`;
