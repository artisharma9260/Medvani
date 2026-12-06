// src/services/ocrService.js
// On-device OCR using Tesseract (WebAssembly). The engine, worker and language
// model are served from this app's own files (public/tesseract), so scanning
// works with no internet connection once the app has been opened once.
import { createWorker } from 'tesseract.js';
import { preprocessImage } from './imagePreprocess';
import { parseMedicineText, getSchedule, searchMedicines, lookupMedicine, parseDoseText } from './medicineParser';

export { parseMedicineText, getSchedule, searchMedicines, lookupMedicine, parseDoseText };

// Preset sample prescriptions for demonstrations. These are NOT real scans and
// the UI labels them as demo samples.
export const SAMPLE_PRESCRIPTIONS = [
  {
    id: 'sample_1',
    title: '💊 Tab Paracetamol 500mg Strip',
    sub: 'Common Fever & Painkiller',
    simulatedText: `Rx\nTAB PARACETAMOL 500MG\nDosage: 1-0-1 After Food\nDuration: 3 Days\nTake with warm water for fever and body ache.`,
    presetParsed: {
      medicine: 'Paracetamol',
      dosage: '1-0-1 (सुबह-शाम)',
      timing: 'After food (खाना खाने के बाद)',
      strength: '500 mg',
      duration: '3 Days',
      instructionHi: 'बुखार और सिरदर्द के लिए सुबह-शाम खाना खाने के बाद 1 गोली लें।',
      recognised: true,
    },
  },
  {
    id: 'sample_2',
    title: '🦠 Tab Amoxicillin 250mg',
    sub: 'Antibiotic Prescription',
    simulatedText: `Rx\nCAP AMOXICILLIN 250MG\nDosage: 1-1-1 Before Food\nDuration: 5 Days\nFinish complete antibiotic course.`,
    presetParsed: {
      medicine: 'Amoxicillin',
      dosage: '1-1-1 (तीन बार)',
      timing: 'Before food (खाना खाने से पहले)',
      strength: '250 mg',
      duration: '5 Days',
      instructionHi: 'एंटीबायोटिक: दिन में तीन बार खाना खाने से पहले लें। कोर्स पूरा करें।',
      recognised: true,
    },
  },
  {
    id: 'sample_3',
    title: '🛡️ Tab Pan-40 (Pantoprazole)',
    sub: 'Acidity & Gastric Protection',
    simulatedText: `Rx\nTAB PAN-40\nDosage: 1-0-0 Empty Stomach\nDuration: 7 Days\nTake early morning 30 mins before breakfast.`,
    presetParsed: {
      medicine: 'Pan-40 (Pantoprazole)',
      dosage: '1-0-0 (केवल सुबह)',
      timing: 'Empty stomach (खाली पेट)',
      strength: '40 mg',
      duration: '7 Days',
      instructionHi: 'एसिडिटी नियंत्रण: सुबह नाश्ते से 30 मिनट पहले खाली पेट 1 गोली लें।',
      recognised: true,
    },
  },
];

export class OcrError extends Error {
  // code: 'ENGINE_UNAVAILABLE' (could not load/run OCR) | 'NO_TEXT' (nothing readable in photo)
  constructor(code, message) {
    super(message);
    this.name = 'OcrError';
    this.code = code;
  }
}

// Absolute URL to a file under public/tesseract (works with any Vite base path)
const assetUrl = (path) =>
  new URL(`${import.meta.env.BASE_URL}tesseract/${path}`, window.location.href).href;

let workerPromise = null;
let progressCallback = null;

function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, {
      workerPath: assetUrl('worker.min.js'),
      corePath: assetUrl('core'),
      langPath: assetUrl('lang'),
      logger: (m) => {
        if (m.status === 'recognizing text' && progressCallback) progressCallback(m.progress);
      },
    }).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

async function resetWorker() {
  const pending = workerPromise;
  workerPromise = null;
  if (pending) {
    try { (await pending).terminate(); } catch { /* already dead */ }
  }
}

// Load the OCR engine ahead of time (called when the scanner tab opens)
export function warmUpOcr() {
  return getWorker().catch(() => null);
}

// ---- several reading attempts, merged ----------------------------------------
// Page-segmentation modes: 6 = one block of text (prescriptions), 11 = scattered text (strips, boxes)
const ATTEMPTS = [
  { variant: 'contrast', psm: 6 },
  { variant: 'adaptive', psm: 6 },
  { variant: 'adaptive', psm: 11 },
  { variant: 'contrast', psm: 11 },
  { variant: 'inverted', psm: 6 },
  { variant: 'original', psm: 6 },
];
const GOOD_ENOUGH = 5.5;   // a medicine + (dose, expiry or composition) read with decent confidence

function scoreParsed(parsed, confidence) {
  const dict = parsed.items.filter((i) => i.inDictionary && !i.fuzzy).length;
  const fuzzy = parsed.items.filter((i) => i.fuzzy).length;
  const unknown = parsed.items.filter((i) => !i.inDictionary).length;
  const doses = parsed.items.filter((i) => i.dosage).length;
  const composition = parsed.items.filter((i) => i.composition && i.composition.some((c) => c.strength)).length;
  const expiryOk = parsed.expiry && !parsed.expiry.unreadable ? 1 : 0;
  return dict * 3 + fuzzy * 1.5 + unknown * 1 + doses * 1.5 + composition + expiryOk + confidence / 100;
}

const richness = (it) => ['strength', 'dosage', 'timing', 'duration'].filter((k) => it[k]).length + (it.composition ? 1 : 0) + (it.inDictionary ? 2 : 0) + (it.fuzzy ? 0 : 1);

/** Combine what different attempts found: every medicine once, with the most complete details. */
export function mergeParsed(parsedList, bestIndex) {
  const merged = [];
  const order = [bestIndex, ...parsedList.map((_, i) => i).filter((i) => i !== bestIndex)];
  order.forEach((idx, rank) => {
    parsedList[idx].items.forEach((it) => {
      if (rank > 0 && !it.inDictionary) return;                 // unknown names only from the best attempt
      const at = merged.findIndex((m) => m.medicine.toLowerCase() === it.medicine.toLowerCase());
      if (at === -1) merged.push({ ...it });
      else if (richness(it) > richness(merged[at])) merged[at] = { ...it };
    });
  });
  // An ingredient found without its brand (another attempt read the brand) belongs to that brand's composition
  const brands = merged.filter((m) => m.inDictionary && m.isBrand);
  for (let i = merged.length - 1; i >= 0; i--) {
    const m = merged[i];
    const owner = !m.isBrand && !m.dosage ? brands.find((b) => b.cls === m.cls) : null;
    if (owner) {
      if (!owner.composition) owner.composition = [];
      const g = m.generics[0] || m.medicine;
      if (!owner.composition.some((c) => c.generic.toLowerCase() === g.toLowerCase())) owner.composition.push({ generic: g, strength: m.strength });
      merged.splice(i, 1);
    }
  }
  const best = parsedList[bestIndex];
  const expiries = parsedList.map((p) => p.expiry).filter(Boolean);
  const expiry = expiries.find((e) => !e.unreadable && !e.uncertain)
    || expiries.find((e) => !e.unreadable)
    || expiries[0] || null;
  const first = merged[0] || {};
  return {
    items: merged,
    expiry,
    medicine: first.medicine || null,
    dosage: first.dosage || null,
    timing: first.timing || null,
    strength: first.strength || null,
    duration: first.duration || null,
    instructionHi: first.instructionHi || '',
    found: best.found,
    recognised: merged.length > 0,
  };
}

export async function processPrescriptionImage(imageFile, onProgress) {
  const report = (pct, text) => { if (onProgress) onProgress(Math.min(99, Math.round(pct)), text); };
  try {
    report(3, 'Cleaning the photo');
    const { variants } = await preprocessImage(imageFile);
    const byName = Object.fromEntries(variants.map((v) => [v.name, v.blob]));
    const plan = ATTEMPTS.filter((a) => byName[a.variant]);
    if (plan.length === 0) plan.push({ variant: variants[0].name, psm: 6 });
    const worker = await getWorker();

    const results = [];
    for (let k = 0; k < plan.length; k++) {
      const { variant, psm } = plan[k];
      progressCallback = (p) => report(((k + p) / plan.length) * 100, `Reading the label (try ${k + 1} of ${plan.length})`);
      report((k / plan.length) * 100, `Reading the label (try ${k + 1} of ${plan.length})`);
      await worker.setParameters({ tessedit_pageseg_mode: String(psm), preserve_interword_spaces: '1' });
      const { data } = await worker.recognize(byName[variant]);
      const text = (data.text || '').trim();
      const confidence = Math.round(data.confidence || 0);
      const parsed = parseMedicineText(text);
      results.push({ variant, psm, text, confidence, parsed, score: scoreParsed(parsed, confidence) });
      if (results[results.length - 1].score >= GOOD_ENOUGH && k >= 1) break;   // clearly read; stop early
    }

    const allText = results.map((r) => r.text).join('\n').replace(/\s/g, '');
    if (allText.length < 5) throw new OcrError('NO_TEXT', 'No readable text found in the photo.');

    let bestIndex = 0;
    results.forEach((r, i) => { if (r.score > results[bestIndex].score) bestIndex = i; });
    const best = results[bestIndex];

    return {
      rawText: results.map((r) => `--- ${r.variant}, mode ${r.psm}, confidence ${r.confidence}% ---\n${r.text}`).join('\n\n'),
      confidence: best.confidence,
      parsed: mergeParsed(results.map((r) => r.parsed), bestIndex),
      attempts: results.map(({ variant, psm, confidence, score }) => ({ variant, psm, confidence, score })),
    };
  } catch (err) {
    if (err instanceof OcrError) throw err;
    await resetWorker();
    throw new OcrError('ENGINE_UNAVAILABLE', err && err.message ? err.message : 'OCR engine failed.');
  } finally {
    progressCallback = null;
  }
}
