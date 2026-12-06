// src/services/woundPhoto.js
// EXPERIMENTAL wound-photo hint. A small image model (EfficientNet-B0 + classifier, about 16 MB) runs ON THE PHONE
// with ONNX Runtime Web. Nothing is uploaded. It is only a hint: the guided questions decide the advice, and the
// hint can only RAISE the urgency (see woundEngine.js). Model details and honest accuracy: ml/wound/README.md.
//
// The model and the ONNX Runtime files (about 30 MB) are NOT in the first install. The browser downloads them the
// first time the hint is used; the service worker then keeps them (see vite.config.js) so the hint works offline.

const base = () => import.meta.env.BASE_URL;
const abs = (path) => new URL(`${base()}${path}`, window.location.href).href;
const MODEL = () => abs('model/wound_photo.onnx');
const WASM = () => abs('ort/ort-wasm-simd-threaded.wasm');

let metaPromise = null;
let sessionPromise = null;

/** Class names, thresholds and the cross-validated accuracy. Small file, always available. */
export function loadWoundPhotoMeta() {
  if (!metaPromise) {
    metaPromise = fetch(abs('model/wound_photo.json'))
      .then((r) => { if (!r.ok) throw new Error('no model info'); return r.json(); })
      .catch((err) => { metaPromise = null; throw err; });
  }
  return metaPromise;
}

/** True when the model and the engine are already stored on this phone (then no download or internet is needed). */
export async function isWoundPhotoModelCached() {
  try {
    if (typeof caches === 'undefined') return false;
    const [model, wasm] = await Promise.all([caches.match(MODEL()), caches.match(WASM())]);
    return !!(model && wasm);
  } catch {
    return false;
  }
}

function loadSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import(/* @vite-ignore */ abs('ort/ort.wasm.min.mjs'));
      ort.env.wasm.wasmPaths = abs('ort/');
      ort.env.wasm.numThreads = 1;
      const session = await ort.InferenceSession.create(MODEL(), { executionProviders: ['wasm'] });
      return { ort, session };
    })().catch((err) => { sessionPromise = null; throw err; });
  }
  return sessionPromise;
}

/** Photo -> numbers: centre square crop, 224x224, 0..1 RGB, channels first (the model normalises inside). */
export async function photoToTensor(file, size = 224) {
  const bitmap = await createImageBitmap(file);                       // applies the phone's rotation
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close?.();
  const px = ctx.getImageData(0, 0, size, size).data;
  const plane = size * size;
  const out = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) for (let c = 0; c < 3; c++) out[c * plane + i] = px[i * 4 + c] / 255;
  return out;
}

const mirror = (data, size) => {
  const out = new Float32Array(data.length);
  for (let c = 0; c < 3; c++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    out[c * size * size + y * size + x] = data[c * size * size + y * size + (size - 1 - x)];
  }
  return out;
};

/**
 * Returns { label, confidence, group, show, raiseUrgency, ranked }.
 * show = sure enough to display; raiseUrgency = a long-standing-wound look with high confidence.
 */
export async function analyseWoundPhoto(file) {
  const [meta, { ort, session }] = await Promise.all([loadWoundPhotoMeta(), loadSession()]);
  const size = meta.input.size;
  const photo = await photoToTensor(file, size);
  const batch = new Float32Array(2 * photo.length);                   // the photo and its mirror image, probabilities are averaged
  batch.set(photo, 0); batch.set(mirror(photo, size), photo.length);
  const result = await session.run({ input: new ort.Tensor('float32', batch, [2, 3, size, size]) });
  const probs = Array.from(result.probs.data);
  const n = meta.classes.length;
  const avg = meta.classes.map((_, i) => (probs[i] + probs[n + i]) / 2);
  const ranked = meta.classes.map((cls, i) => ({ cls, p: avg[i] })).sort((a, b) => b.p - a.p);
  const top = ranked[0];
  const group = meta.groups[top.cls];
  return {
    label: top.cls,
    confidence: top.p,
    group,
    show: top.p >= meta.show_threshold,
    raiseUrgency: group === 'chronic wound' && top.p >= meta.raise_urgency_threshold,
    ranked,
  };
}
