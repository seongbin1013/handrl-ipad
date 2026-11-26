// PDF · 발표 자료 (pdf.js, 아이패드 안에서만 열어 봄)
let lib = null;
async function pdfjs() {
  if (lib) return lib;
  if (!Promise.withResolvers) {   // 예전 Safari
    Promise.withResolvers = function () { let a, b; const p = new Promise((r, j) => { a = r; b = j; }); return { promise: p, resolve: a, reject: b }; };
  }
  lib = await import("../vendor/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdf.worker.min.mjs", import.meta.url).href;
  return lib;
}

export class PdfView {
  constructor(canvas) { this.canvas = canvas; this.doc = null; this.page = 1; this.rendering = null; }
  async open(data) {
    const L = await pdfjs();
    this.doc = await L.getDocument({ data }).promise;
    this.page = 1;
    await this.render();
    return this.doc.numPages;
  }
  get pages() { return this.doc ? this.doc.numPages : 0; }
  async go(n) {
    if (!this.doc) return false;
    const p = Math.max(1, Math.min(this.pages, n));
    if (p === this.page) return false;
    this.page = p; await this.render(); return true;
  }
  next() { return this.go(this.page + 1); }
  prev() { return this.go(this.page - 1); }
  async render() {
    if (!this.doc) return;
    const pg = await this.doc.getPage(this.page);
    const box = this.canvas.parentElement.getBoundingClientRect();
    const v1 = pg.getViewport({ scale: 1 });
    const scale = Math.min(box.width * 0.8 / v1.width, box.height * 0.78 / v1.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const v = pg.getViewport({ scale: scale * dpr });
    const c = this.canvas;
    c.width = Math.round(v.width); c.height = Math.round(v.height);
    c.style.width = Math.round(v.width / dpr) + "px"; c.style.height = Math.round(v.height / dpr) + "px";
    try { await this.rendering?.cancel?.(); } catch {}
    this.rendering = pg.render({ canvasContext: c.getContext("2d"), viewport: v });
    try { await this.rendering.promise; } catch {}
  }
}
