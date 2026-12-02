// Minimap: a pre-rendered thumbnail of the current colours + the camera's view box.
export class Minimap {
  constructor(canvas, world, camera, onJump, contextOptions, imageMode) {
    this.canvas = canvas;
    this.w = world;
    this.cam = camera;
    const W = 230;
    this.k = W / world.raw.width;
    this.cssW = W;
    this.cssH = Math.round(world.raw.height * this.k);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = this.cssW * dpr;
    canvas.height = this.cssH * dpr;
    canvas.style.width = this.cssW + "px";
    canvas.style.height = this.cssH + "px";
    this.dpr = dpr;
    this.base = document.createElement("canvas");
    this.base.width = canvas.width;
    this.base.height = canvas.height;
    this.imageMode = imageMode;
    if (imageMode) {
      const viewBox = document.createElement("div");
      Object.assign(viewBox.style, { position: "absolute", pointerEvents: "none", border: "1.5px solid #ffe9a8" });
      const frame = document.createElement("div");
      Object.assign(frame.style, { position: "absolute", left: "5px", top: "5px", width: this.cssW+"px", height: this.cssH+"px",
        overflow: "hidden", pointerEvents: "none", background: 'url("data/terrain-overview.webp") center / 100% 100%' });
      frame.append(viewBox);
      canvas.after(frame);
      this.frame = frame;
      this.viewBox = viewBox;
    }
    this.ctx = imageMode ? null : canvas.getContext("2d", contextOptions);
    this.baseCtx = imageMode ? null : this.base.getContext("2d", contextOptions);
    this.lost = false;
    canvas.addEventListener("contextlost", () => {
      this.lost = true;
      canvas.style.opacity = "0";
    });
    canvas.addEventListener("contextrestored", () => {
      this.lost = false;
      this.rebuild();
    });

    let dragging = false;
    const jump = (e) => {
      const r = canvas.getBoundingClientRect();
      onJump((e.clientX - r.left) / this.k, (e.clientY - r.top) / this.k);
    };
    canvas.addEventListener("pointerdown", (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); jump(e); });
    canvas.addEventListener("pointermove", (e) => dragging && jump(e));
    canvas.addEventListener("pointerup", () => (dragging = false));
  }

  rebuild() {
    const g = this.w.grid;
    if (this.imageMode) {
      const land = this.w.raw.owner.findIndex(owner => owner >= 0);
      const background = 'url("data/terrain-overview.webp")';
      if (this.w.rgb[land] === this.w.terrainColors[land]) {
        this.frame.style.backgroundImage = background;
      } else {
        // Encode the current lens directly from its colours, independently of canvas readback.
        const paths = new Map();
        for (let i = 0; i < g.size; i++) {
          const x = Math.round((g.cx(i) - g.W / 2) * this.k);
          const y = Math.round((g.cy(i) - g.H / 2) * this.k);
          const width = Math.ceil(g.W * this.k) + 1, height = Math.ceil(g.H * this.k) + 1;
          const colour = this.w.colors[i];
          paths.set(colour, (paths.get(colour) || "") + `M${x} ${y}h${width}v${height}h-${width}z`);
        }
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.cssW} ${this.cssH}">${Array.from(paths, ([fill,d]) => `<path fill="${fill}" d="${d}"/>`).join("")}</svg>`;
        this.frame.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}"), ${background}`;
      }
      this.sig = "";
      this.canvas.style.opacity = "";
      this.draw();
      return;
    }
    const ctx = this.baseCtx;
    if (!ctx || ctx.isContextLost?.()) return;
    const k = this.k * this.dpr;
    ctx.fillStyle = "#0d2a47";
    ctx.fillRect(0, 0, this.base.width, this.base.height);
    const cw = g.W * k + 1, ch = g.H * k + 1;
    for (let i = 0; i < g.size; i++) {
      ctx.fillStyle = this.w.colors[i];
      ctx.fillRect((g.cx(i) - g.W / 2) * k, (g.cy(i) - g.H / 2) * k, cw, ch);
    }
    this.thumbnail = this.base.toDataURL();
    Object.assign(this.canvas.parentElement.style, {
      backgroundImage: `url("${this.thumbnail}")`, backgroundSize: "100% 100%",
    });
    this.sig = "";
    this.draw();
  }

  // Called every map frame: repaints only when the view box moved (or rebuild() changed the thumbnail).
  draw() {
    const v = this.cam.view();
    const sig = `${v.x0},${v.y0},${v.x1},${v.y1}`;
    if (this.imageMode) {
      if (sig === this.sig) return;
      this.sig = sig;
      Object.assign(this.viewBox.style, { left: v.x0*this.k+"px", top: v.y0*this.k+"px",
        width: (v.x1-v.x0)*this.k+"px", height: (v.y1-v.y0)*this.k+"px" });
      return;
    }
    const ctx = this.ctx;
    if (sig === this.sig || this.lost || !ctx || ctx.isContextLost?.() || this.baseCtx?.isContextLost?.()) return;
    this.sig = sig;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.base, 0, 0);
    const k = this.k * this.dpr;
    ctx.strokeStyle = "#ffe9a8";
    ctx.lineWidth = 1.5 * this.dpr;
    ctx.strokeRect(v.x0 * k, v.y0 * k, (v.x1 - v.x0) * k, (v.y1 - v.y0) * k);
    this.canvas.style.opacity = "";
  }
}
