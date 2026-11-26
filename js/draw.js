// 손 관절 그림 (Mac 앱 HandCanvas와 같은 스타일: 파란 선 + 흰 점)
const E = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

export function fitCanvas(c) {
  const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return [w, h, dpr];
}

/** 카메라 화면(4:3)을 canvas 크기에 맞게 가운데 채움 → 점 좌표 변환 */
function mapper(w, h, aspect = 4 / 3) {
  let vw = w, vh = w / aspect;
  if (vh < h) { vh = h; vw = h * aspect; }
  const ox = (w - vw) / 2, oy = (h - vh) / 2;
  return p => [ox + p.x * vw, oy + p.y * vh];
}

export function drawHands(c, hands, { ignored = [], progress = 0, readyDot = false, dim = false, aspect = 4 / 3 } = {}) {
  const [w, h, dpr] = fitCanvas(c);
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  const m = mapper(w, h, aspect);
  const one = (lm, main) => {
    const P = lm.map(m);
    g.lineWidth = (main ? 3 : 2) * dpr; g.lineCap = "round";
    g.strokeStyle = main ? "rgba(140,155,255,.95)" : "rgba(160,166,192,.35)";
    g.beginPath();
    for (const [a, b] of E) { g.moveTo(...P[a]); g.lineTo(...P[b]); }
    g.stroke();
    for (let i = 0; i < 21; i++) {
      const r = (i === 0 ? 7 : i % 4 === 0 ? 6 : 4.5) * dpr * (main ? 1 : .7);
      g.beginPath(); g.arc(P[i][0], P[i][1], r, 0, Math.PI * 2);
      g.fillStyle = main ? "#fff" : "rgba(255,255,255,.35)"; g.fill();
      if (main) { g.lineWidth = 1.5 * dpr; g.strokeStyle = "#3D5AFE"; g.stroke(); }
    }
    return P;
  };
  for (const o of ignored) one(o, false);
  if (hands) {
    const P = one(hands, !dim);
    const palm = Math.hypot(P[0][0] - P[9][0], P[0][1] - P[9][1]);
    if (progress > 0) {
      const R = Math.max(30 * dpr, palm * 1.1);
      g.lineWidth = 2 * dpr; g.strokeStyle = "rgba(255,255,255,.8)";
      g.beginPath(); g.arc(P[9][0], P[9][1], R, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 6 * dpr; g.strokeStyle = "#3D5AFE"; g.lineCap = "round";
      g.beginPath(); g.arc(P[9][0], P[9][1], R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress); g.stroke();
    }
    if (readyDot) {
      g.beginPath(); g.arc(P[9][0], P[9][1], 9 * dpr, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
      g.beginPath(); g.arc(P[9][0], P[9][1], 7 * dpr, 0, Math.PI * 2); g.fillStyle = "#3D5AFE"; g.fill();
    }
  }
}

/** 예시 영상: 성빈이 성공한 손 관절 기록(examples.json)을 15fps로 다시 그림 */
export function playExample(c, frames) {
  let stop = false, t0 = performance.now();
  const hold = 12;
  const draw = () => {
    if (stop || !c.isConnected) return;
    const n = frames.length;
    if (n) {
      const i = Math.floor((performance.now() - t0) / 1000 * 15) % (n + hold);
      const f = frames[Math.min(i, n - 1)];
      drawHands(c, f.map(([x, y]) => ({ x, y })), { aspect: 1 });
    }
    requestAnimationFrame(draw);
  };
  draw();
  return () => { stop = true; };
}
