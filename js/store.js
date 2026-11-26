// 이 아이패드에만 저장 (localStorage). 서버로 보내지 않음.
const KEY = "handrl.v1";
const DEFAULT = {
  onboarded: false,
  tutorialDone: false,
  touchSignal: true,          // (Mac의 키보드 신호) 제스처 바로 뒤에 화면을 눌러 되돌리면 → 맞춤에 참고
  keepAwake: true,            // 제스처를 쓰는 동안 화면 켜 두기
  showCamera: true,           // 보는 중 오른쪽 아래 작은 카메라 화면
  ownerOnly: true,            // 내 손만 인식 (얼굴 근처 손만)
  powerSave: true,
  volSpeed: 1,                // 0 천천히, 1 보통, 2 빠르게
  swipeReverse: false,
  recog: true,
  enabled: { play: true, swipe: true, seek: true, volume: true, desktop: true },
  levels: { play: 0, swipe: 0, seek: 0, volume: 0, desktop: 0 },
  levelsUser: {},             // 사용자가 직접 바꾼 단계 (튜토리얼 맞춤이 덮어쓰지 않음)
  calib: {},                  // 마지막 튜토리얼이 바꾼 단계
  recent: [],                 // 최근에 본 것 [{type, id, title, url, t, pos}]
  history: [],                // 실행된 제스처 [{t, d}] (최근 2000개)
  signals: {},                // 종류 → {undo, miss, almost}
  tutorialResults: [],
  lastCardDay: "",
  snooze: {},
  account: null,
};
let state = load();
function load() {
  try { return Object.assign(structuredClone(DEFAULT), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { return structuredClone(DEFAULT); }
}
let timer = null;
export const store = {
  get s() { return state; },
  set(patch) { Object.assign(state, patch); this.save(); },
  save() { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }, 150); },
  reset(keys) { for (const k of keys) state[k] = structuredClone(DEFAULT[k]); this.save(); },
  wipe() { localStorage.removeItem(KEY); state = structuredClone(DEFAULT); },
  addHistory(d) {
    state.history.push({ t: Date.now(), d });
    if (state.history.length > 2000) state.history.splice(0, state.history.length - 2000);
    this.save();
  },
  addRecent(item) {
    state.recent = [item, ...state.recent.filter(r => !(r.type === item.type && r.id === item.id))].slice(0, 12);
    this.save();
  },
  signal(kind, what) {
    const s = state.signals[kind] || (state.signals[kind] = { undo: 0, miss: 0, almost: 0 });
    s[what] = (s[what] || 0) + 1; this.save();
  },
};
export const today = () => new Date().toISOString().slice(0, 10);
