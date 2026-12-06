// src/services/imagePreprocess.js
// Cleans up a photo in a Web Worker before OCR and returns several cleaned versions to try.
// If the browser cannot do it (no Worker / OffscreenCanvas), the original photo is used unchanged.

export function preprocessImage(file) {
  const fallback = { variants: [{ name: 'original', blob: file }], angle: 0 };
  return new Promise((resolve) => {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') { resolve(fallback); return; }

    let worker;
    try {
      worker = new Worker(new URL('../workers/preprocess.worker.js', import.meta.url), { type: 'module' });
    } catch { resolve(fallback); return; }

    const finish = (result) => { clearTimeout(timer); worker.terminate(); resolve(result); };
    const timer = setTimeout(() => finish(fallback), 30000);

    worker.onmessage = (e) => finish(e.data && e.data.variants ? e.data : fallback);
    worker.onerror = () => finish(fallback);
    worker.postMessage({ file });
  });
}
