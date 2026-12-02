const SVG = "http://www.w3.org/2000/svg";

export function createMapFallback(canvas, w, cam, ocean, requestDraw, primary, invalidate) {
  const root = document.createElement("div");
  root.id = "map-fallback";
  root.setAttribute("aria-hidden", "true");
  if (primary) root.dataset.presentation = "image";
  Object.assign(root.style, { position: "fixed", inset: "0", overflow: "hidden", pointerEvents: "none", background: ocean });
  const terrain = document.createElementNS(SVG, "svg");
  terrain.setAttribute("width", "100%");
  terrain.setAttribute("height", "100%");
  terrain.setAttribute("preserveAspectRatio", "none");
  if (primary) {
    root.style.backgroundImage = 'url("data/terrain-overview.webp")';
    root.style.backgroundRepeat = "no-repeat";
  } else {
    root.append(terrain);
  }
  const shade = document.createElementNS(SVG, "svg");
  const shadePath = document.createElementNS(SVG, "path");
  if (primary) {
    Object.assign(shade.style, { position: "absolute", inset: "0", width: "100%", height: "100%", zIndex: "1", display: "none" });
    shade.setAttribute("preserveAspectRatio", "none");
    shadePath.setAttribute("fill", "rgba(6,10,18,.5)");
    shadePath.setAttribute("fill-rule", "evenodd");
    shade.append(shadePath);
    root.append(shade);
  }
  canvas.before(root);

  const probe = document.createElement("canvas");
  probe.width = probe.height = 12;
  const sampler = probe.getContext("2d", { willReadFrequently: true });
  // Terrain includes open sea and snow. Both have a colour distinct from an empty black or white surface.
  function usable(image, overlay, vp) {
    if (!sampler) return false;
    sampler.clearRect(0, 0, 12, 12);
    sampler.drawImage(image, 0, 0, 12, 12);
    const pixels = sampler.getImageData(0, 0, 12, 12).data;
    let transparent = 0, coloured = 0, land = 0, missingLand = 0;
    const oceanDistance = (r,g,b) => Math.max(Math.abs(r-13), Math.abs(g-42), Math.abs(b-71));
    for (let i = 0; i < pixels.length; i += 4) {
      const [r,g,b,a] = pixels.subarray(i, i + 4);
      if (a < 128) transparent++;
      if (a > 128 && Math.max(r,g,b) > 12 && Math.min(r,g,b) < 245) coloured++;
      if (!vp) continue;
      const n = i / 4;
      const x = vp.x0 + ((n % 12) + 0.5) * (vp.x1 - vp.x0) / 12;
      const y = vp.y0 + (Math.floor(n / 12) + 0.5) * (vp.y1 - vp.y0) / 12;
      const cell = w.grid.cellAt(x, y);
      if (cell < 0 || w.water[cell]) continue;
      const expected = w.rgb[cell];
      // Exclude legitimate very dark blue thematic colours from this check.
      if (oceanDistance(...expected) < 45) continue;
      land++;
      if (oceanDistance(r,g,b) < 24 || a < 128 || Math.max(r,g,b) < 14) missingLand++;
    }
    if (overlay) return transparent > 12;
    return coloured > 0 && !(land >= 3 && missingLand >= land * 0.65);
  }

  let marks, latestMarks, encodingMarks = false;
  function position(image, vp) {
    const [x, y] = cam.toScreen(vp.x0, vp.y0);
    const scale = cam.scale / vp.s;
    Object.assign(image.style, { left: x + "px", top: y + "px", width: vp.cssW * scale + "px", height: vp.cssH * scale + "px" });
  }
  // The visible map element receives input. Its canvas bitmap is never used as a full-window display layer.
  function presentMarks(source, vp) {
    latestMarks = { source, vp };
    if (encodingMarks) return;
    encodingMarks = true;
    const capture = () => {
      const frame = latestMarks;
      latestMarks = null;
      frame.source.toBlob(async blob => {
        let url;
        try {
          if (!blob) return;
          url = URL.createObjectURL(blob);
          const image = new Image();
          image.src = url;
          await image.decode();
          if (!usable(image, true)) return;
          image.style.position = "absolute";
          image.style.zIndex = "2";
          position(image, frame.vp);
          root.append(image);
          if (marks) {
            marks.image.remove();
            URL.revokeObjectURL(marks.url);
          }
          marks = { image, vp: frame.vp, url };
          url = null;
        } catch {
          // Keep the previous valid overlay on decode or readback failure.
        } finally {
          if (url) URL.revokeObjectURL(url);
          if (latestMarks) capture();
          else encodingMarks = false;
        }
      }, "image/png");
    };
    capture();
  }

  let colors, current, pending = false, attempted, nextCapture = 0, captureTimer = 0;

  let retryView, failures = 0;

  function draw() {
    if (!primary && colors !== w.colors) {
      const paths = new Map();
      const { grid } = w;
      for (let i = 0; i < grid.size; i++) {
        if (w.water[i]) continue;
        const color = w.colors[i];
        const x = grid.cx(i), y = grid.cy(i);
        const corners = grid.corners.map(([dx, dy]) => `${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`);
        paths.set(color, (paths.get(color) || "") + `M${corners.join("L")}Z`);
      }
      terrain.replaceChildren(...Array.from(paths, ([color, d]) => {
        const path = document.createElementNS(SVG, "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", color);
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", "0.3");
        path.setAttribute("vector-effect", "non-scaling-stroke");
        return path;
      }));
    }
    colors = w.colors;
    if (primary) {
      const [x, y] = cam.toScreen(0, 0);
      root.style.backgroundPosition = x + "px " + y + "px";
      root.style.backgroundSize = w.raw.width * cam.scale + "px " + w.raw.height * cam.scale + "px";
    }
    if (marks) position(marks.image, marks.vp);
    const view = cam.view();
    let covered = false;
    if (current) {
      const { image, vp } = current;
      const scale = cam.scale / vp.s;
      image.hidden = current.colors !== colors || (!primary && (scale > 1.22 || scale < 0.72));
      if (!image.hidden) {
        position(image, vp);
        covered = view.x0 >= vp.x0 && view.y0 >= vp.y0 && view.x1 <= vp.x1 && view.y1 <= vp.y1;
      }
    }
    if (primary) return;
    terrain.toggleAttribute("hidden", covered);
    if (!covered) {
      const viewBox = `${view.x0} ${view.y0} ${view.x1 - view.x0} ${view.y1 - view.y0}`;
      if (terrain.getAttribute("viewBox") !== viewBox) terrain.setAttribute("viewBox", viewBox);
    }
  }

  // Publish only a decoded image. The old frame remains in the DOM while encoding or decoding is in flight.
  function retain(source, vp) {
    const now = performance.now();
    if (pending || attempted === vp || !source.toBlob) return;
    if (now < nextCapture) {
      if (!captureTimer) captureTimer = setTimeout(() => {
        captureTimer = 0;
        requestDraw();
      }, nextCapture - now);
      return;
    }
    if (retryView !== vp) {
      retryView = vp;
      failures = 0;
    }
    attempted = vp;
    nextCapture = now + (primary ? 120 : 240);
    pending = true;
    const capturedColors = w.colors;
    source.toBlob(async (blob) => {
      let url, published = false;
      try {
        if (!blob || w.colors !== capturedColors) return;
        url = URL.createObjectURL(blob);
        const image = new Image();
        image.src = url;
        await image.decode();
        if (w.colors !== capturedColors || !usable(image, false, vp)) return;
        image.dataset.terrain = "";
        Object.assign(image.style, {
          position: "absolute", left: "0", top: "0", transformOrigin: "0 0",
          width: `${vp.cssW}px`, height: `${vp.cssH}px`,
        });
        root.append(image);
        if (current) {
          current.image.remove();
          URL.revokeObjectURL(current.url);
        }
        current = { image, vp, url, colors: capturedColors };
        published = true;
        url = null;
        draw();
      } catch {
        // If the encoded frame cannot be decoded, the SVG still renders the current view.
      } finally {
        if (url) URL.revokeObjectURL(url);
        if (!published && primary && capturedColors === w.colors) invalidate(vp);
        if (!published && (++failures <= 2 || primary)) {
          attempted = null;
          nextCapture = performance.now() + Math.min(5000, 250 * failures);
        }
        pending = false;
        requestDraw();
      }
    }, primary ? "image/jpeg" : "image/webp", 0.94);
  }

  function drawShade(holes) {
    shade.style.display = holes === null ? "none" : "";
    if (holes === null) return;
    const { x0, y0, x1, y1 } = cam.view();
    shade.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
    shadePath.setAttribute("d", `M${x0},${y0}H${x1}V${y1}H${x0}Z${holes}`);
  }

  return { draw, retain, presentMarks, drawShade };
}
