// scripts/copy-ocr-assets.mjs
// Copies the Tesseract OCR engine files into public/tesseract so the app
// serves them itself (no CDN). This is what lets OCR work with no internet.
// Runs automatically before `npm run dev` and `npm run build`.
import { createRequire } from 'node:module';
import { mkdirSync, copyFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const out = join(process.cwd(), 'public', 'tesseract');

// tesseract.js-core must be the exact version tesseract.js depends on
const tesseractEntry = require.resolve('tesseract.js');
const corePkg = require.resolve('tesseract.js-core/package.json', { paths: [tesseractEntry] });
const coreDir = dirname(corePkg);
const workerDir = dirname(tesseractEntry).endsWith('src') || dirname(tesseractEntry).endsWith('dist')
  ? join(dirname(tesseractEntry), '..', 'dist')
  : join(dirname(tesseractEntry), 'dist');
const langDir = dirname(require.resolve('@tesseract.js-data/eng/package.json'));

const files = [
  // worker script
  [join(workerDir, 'worker.min.js'), join(out, 'worker.min.js')],
  // WebAssembly cores (LSTM only; SIMD build for modern phones, plain build as fallback)
  [join(coreDir, 'tesseract-core-simd-lstm.wasm.js'), join(out, 'core', 'tesseract-core-simd-lstm.wasm.js')],
  [join(coreDir, 'tesseract-core-lstm.wasm.js'), join(out, 'core', 'tesseract-core-lstm.wasm.js')],
  // English language model, integer-quantized ("best_int") variant
  [join(langDir, '4.0.0_best_int', 'eng.traineddata.gz'), join(out, 'lang', 'eng.traineddata.gz')],
];

// ONNX Runtime (WebAssembly) for the optional wound-photo hint; downloaded by the browser only when first used
const ortDist = join(process.cwd(), 'node_modules', 'onnxruntime-web', 'dist');
for (const f of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) files.push([join(ortDist, f), join(process.cwd(), 'public', 'ort', f)]);

for (const [src, dest] of files) {
  if (!existsSync(src)) {
    console.error(`[ocr-assets] Missing file: ${src}\nRun "npm install" first.`);
    process.exit(1);
  }
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log(`[ocr-assets] ${dest.replace(process.cwd() + '/', '')} (${(statSync(dest).size / 1e6).toFixed(1)} MB)`);
}
