// 유튜브 공식 플레이어(IFrame API)를 Handrl 화면 안에 넣고 손 동작으로 직접 조작
let apiReady = null;
function loadApi() {
  if (apiReady) return apiReady;
  apiReady = new Promise((res, rej) => {
    if (window.YT && window.YT.Player) return res(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api"; s.async = true;
    s.onerror = () => { apiReady = null; rej(new Error("youtube")); };
    document.head.appendChild(s);
  });
  return apiReady;
}

/** 주소 → {video, list, start} (유튜브 주소가 아니면 null) */
export function parseYouTube(text) {
  if (!text) return null;
  text = text.trim();
  if (/^[\w-]{11}$/.test(text)) return { video: text };
  let u;
  try { u = new URL(text.startsWith("http") ? text : "https://" + text); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, "");
  let video = null, list = u.searchParams.get("list"), start = 0;
  if (host === "youtu.be") video = u.pathname.slice(1, 12);
  else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    video = u.searchParams.get("v");
    const m = u.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{11})/);
    if (m) video = m[2];
  } else return null;
  const t = u.searchParams.get("t") || u.searchParams.get("start");
  if (t) { const m = t.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/); if (m) start = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); }
  if (!video && !list) return null;
  return { video, list, start };
}

export class YouTubeView {
  constructor(el, { onState, onTitle, onError } = {}) {
    this.el = el; this.onState = onState; this.onTitle = onTitle; this.onError = onError; this.player = null; this.vol = 80;
  }
  async open({ video, list, start = 0 }) {
    let YT;
    try { YT = await loadApi(); } catch { this.onError?.("유튜브에 연결하지 못했어요. 인터넷 연결을 확인해 주세요"); return; }
    const host = document.createElement("div"); this.el.replaceChildren(host);
    const vars = { playsinline: 1, rel: 0, modestbranding: 1, start: Math.floor(start) || undefined, enablejsapi: 1, origin: location.origin };
    if (list) { vars.listType = "playlist"; vars.list = list; }
    this.player = new YT.Player(host, {
      videoId: video || undefined, playerVars: vars, width: "100%", height: "100%",
      events: {
        onReady: () => { try { this.player.setVolume(this.vol); } catch {} this.title(); },
        onStateChange: e => { this.onState?.(e.data); this.title(); },
        onError: e => this.onError?.(e.data === 101 || e.data === 150 ? "이 영상은 다른 앱 안에서 재생할 수 없게 막혀 있어요" : "영상을 불러오지 못했어요"),
      },
    });
  }
  title() { try { const d = this.player.getVideoData(); if (d?.title) this.onTitle?.(d.title, d.video_id); } catch {} }
  get ok() { return !!(this.player && this.player.getPlayerState); }
  state() { try { return this.player.getPlayerState(); } catch { return -1; } }
  toggle() { if (!this.ok) return null; const s = this.state(); if (s === 1 || s === 3) { this.player.pauseVideo(); return "pause"; } this.player.playVideo(); return "play"; }
  seek(sec) { if (!this.ok) return; const t = this.player.getCurrentTime() || 0; this.player.seekTo(Math.max(0, t + sec), true); }
  time() { try { return this.player.getCurrentTime() || 0; } catch { return 0; } }
  hasList() { try { return (this.player.getPlaylist() || []).length > 1; } catch { return false; } }
  next() { if (!this.ok || !this.hasList()) return false; this.player.nextVideo(); return true; }
  prev() {
    if (!this.ok) return false;
    if (this.time() > 3 || !this.hasList()) { this.player.seekTo(0, true); return "restart"; }
    this.player.previousVideo(); return true;
  }
  volume(delta) {
    if (!this.ok) return null;
    this.vol = Math.max(0, Math.min(100, (this.player.getVolume?.() ?? this.vol) + delta));
    this.player.setVolume(this.vol);
    if (this.vol > 0 && this.player.isMuted?.()) this.player.unMute();
    return this.vol;
  }
  destroy() { try { this.player?.destroy(); } catch {} this.player = null; this.el.replaceChildren(); }
}
