// src/workers/preprocess.worker.js
// Runs in a Web Worker so the UI stays responsive while the photo is cleaned up.
// Steps: resize -> straighten (deskew) -> make several cleaned versions for OCR to try:
//   contrast : grayscale + contrast stretch
//   adaptive : black/white using the local brightness (handles shadows and uneven light)
//   inverted : only for dark photos / light-on-dark labels

const MAX_SIDE = 2200;
const MIN_SIDE = 1000;

function toGray(px, n) {
  const g = new Uint8ClampedArray(n);
  for (let i = 0, j = 0; j < n; i += 4, j++) g[j] = (299 * px[i] + 587 * px[i + 1] + 114 * px[i + 2]) / 1000;
  return g;
}

function percentile(hist, total, frac) {
  let acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * frac) return v; }
  return 255;
}

function stretch(gray) {
  const hist = new Uint32Array(256);
  gray.forEach((v) => hist[v]++);
  const low = percentile(hist, gray.length, 0.02);
  const high = percentile(hist, gray.length, 0.98);
  const out = new Uint8ClampedArray(gray.length);
  const range = Math.max(high - low, 1);
  for (let i = 0; i < gray.length; i++) out[i] = Math.max(0, Math.min(255, ((gray[i] - low) * 255) / range));
  return out;
}

// Bradley adaptive threshold using an integral image (fast, no big blur needed)
function adaptive(gray, w, h) {
  const win = Math.max(15, Math.round(w / 16));
  const half = win >> 1;
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + row;
    }
  }
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half), y1 = Math.min(h - 1, y + half);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half), x1 = Math.min(w - 1, x + half);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = integral[(y1 + 1) * (w + 1) + x1 + 1] - integral[y0 * (w + 1) + x1 + 1]
        - integral[(y1 + 1) * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      out[y * w + x] = gray[y * w + x] * count <= sum * 0.88 ? 0 : 255;
    }
  }
  return out;
}

// Estimate how much the text lines are tilted (degrees) using a projection profile.
// Dark pixels are found against the LOCAL brightness, so shadows and uneven light do not fool it.
function estimateSkew(gray, w, h) {
  const step = Math.max(1, Math.round(w / 500));
  const sw = Math.floor(w / step), sh = Math.floor(h / step);
  if (sw < 40 || sh < 20) return 0;
  const small = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let sum = 0;
    for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) sum += gray[(y * step + dy) * w + x * step + dx];
    small[y * sw + x] = sum / (step * step);
  }
  // local mean through an integral image
  const integral = new Float64Array((sw + 1) * (sh + 1));
  for (let y = 0; y < sh; y++) {
    let row = 0;
    for (let x = 0; x < sw; x++) { row += small[y * sw + x]; integral[(y + 1) * (sw + 1) + x + 1] = integral[y * (sw + 1) + x + 1] + row; }
  }
  const r = Math.max(6, Math.round(sw / 14));
  const margin = Math.round(Math.min(sw, sh) * 0.06);
  const xs = [], ys = [];
  for (let y = margin; y < sh - margin; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(sh - 1, y + r);
    for (let x = margin; x < sw - margin; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(sw - 1, x + r);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = integral[(y1 + 1) * (sw + 1) + x1 + 1] - integral[y0 * (sw + 1) + x1 + 1]
        - integral[(y1 + 1) * (sw + 1) + x0] + integral[y0 * (sw + 1) + x0];
      if (small[y * sw + x] < (sum / count) * 0.8) { xs.push(x); ys.push(y); }
    }
  }
  if (xs.length < 400) return 0;
  const score = (deg) => {
    const rad = (deg * Math.PI) / 180, sn = Math.sin(rad), cs = Math.cos(rad);
    const y2 = new Float32Array(xs.length);
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < xs.length; i++) { const v = ys[i] * cs - xs[i] * sn; y2[i] = v; if (v < min) min = v; if (v > max) max = v; }
    const bins = new Int32Array(Math.ceil(max - min) + 2);
    for (let i = 0; i < y2.length; i++) bins[Math.round(y2[i] - min)]++;
    let sq = 0; for (let i = 0; i < bins.length; i++) sq += bins[i] * bins[i];
    return sq;                                // larger = text lines are more level
  };
  let best = 0, bestScore = score(0);
  for (let d = -15; d <= 15; d += 1) { const sc = score(d); if (sc > bestScore) { bestScore = sc; best = d; } }
  for (let d = best - 0.9; d <= best + 0.9; d += 0.3) { const sc = score(d); if (sc > bestScore) { bestScore = sc; best = d; } }
  return Math.abs(best) < 0.8 ? 0 : best;
}

function grayToBlob(gray, w, h) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) { img.data[i] = img.data[i + 1] = img.data[i + 2] = gray[j]; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

self.onmessage = async (event) => {
  try {
    const bitmap = await createImageBitmap(event.data.file);
    const longest = Math.max(bitmap.width, bitmap.height);
    let scale = 1;
    if (longest > MAX_SIDE) scale = MAX_SIDE / longest;
    else if (longest < MIN_SIDE) scale = Math.min(2, 1400 / longest);
    let w = Math.max(1, Math.round(bitmap.width * scale));
    let h = Math.max(1, Math.round(bitmap.height * scale));

    let canvas = new OffscreenCanvas(w, h);
    let ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    let px = ctx.getImageData(0, 0, w, h).data;
    let gray = toGray(px, w * h);

    // straighten a tilted photo
    const angle = estimateSkew(gray, w, h);
    if (angle !== 0) {
      const rad = (angle * Math.PI) / 180;
      const nw = Math.round(Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad)));
      const nh = Math.round(Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad)));
      let mean = 0; for (let i = 0; i < gray.length; i += 97) mean += gray[i]; mean /= Math.ceil(gray.length / 97);
      const rotated = new OffscreenCanvas(nw, nh);
      const rctx = rotated.getContext('2d');
      rctx.fillStyle = `rgb(${mean | 0},${mean | 0},${mean | 0})`;
      rctx.fillRect(0, 0, nw, nh);
      rctx.translate(nw / 2, nh / 2);
      rctx.rotate(-rad);
      rctx.drawImage(canvas, -w / 2, -h / 2);
      canvas = rotated; w = nw; h = nh; ctx = rctx;
      gray = toGray(ctx.getImageData(0, 0, w, h).data, w * h);
    }

    const contrast = stretch(gray);
    const sorted = Array.from(gray.filter((_, i) => i % 53 === 0)).sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1] || 255;

    const variants = [
      { name: 'contrast', blob: await grayToBlob(contrast, w, h) },
      { name: 'adaptive', blob: await grayToBlob(adaptive(contrast, w, h), w, h) },
    ];
    if (median < 110) {
      variants.push({ name: 'inverted', blob: await grayToBlob(contrast.map((v) => 255 - v), w, h) });
    }
    self.postMessage({ variants, angle });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
