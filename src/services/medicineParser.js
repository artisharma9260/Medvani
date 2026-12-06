// src/services/medicineParser.js
// Rule-based reader for printed Indian prescriptions, medicine strips and boxes.
// Pure functions (no browser APIs) so they can be unit tested.
//
// A prescription lists SEVERAL medicines, so the parser returns a list of items.
// A strip shows brand + composition + expiry (no dosage), so it reads those too.
// If a field is not found it is returned as null. Nothing is ever invented.
import { MEDICINES } from '../data/medicines';

// ------------------------------------------------------------ dictionary ---
const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

const ENTRIES = MEDICINES.map(([name, aliases, generics, cls, isBrand = true]) => ({
  name, generics, cls, isBrand,
  keys: [name, ...aliases].map(squash),
}));
const BY_KEY = new Map();
ENTRIES.forEach((e) => e.keys.forEach((k) => { if (!BY_KEY.has(k)) BY_KEY.set(k, e); }));
const FUZZY_KEYS = [...BY_KEY.keys()].filter((k) => k.length >= 5);
const SHORT_KEYS = [...BY_KEY.keys()].filter((k) => k.length >= 4 && k.length <= 5);

const STOP = new Set(['tablet', 'tablets', 'capsule', 'capsules', 'syrup', 'each', 'contains', 'batch', 'price', 'mrp',
  'dosage', 'duration', 'before', 'after', 'breakfast', 'dinner', 'lunch', 'night', 'morning', 'evening', 'daily',
  'weeks', 'month', 'store', 'below', 'light', 'moisture', 'protect', 'manufactured', 'marketed', 'inclusive',
  'taxes', 'schedule', 'coated', 'uncoated', 'enteric', 'registered', 'doctor', 'patient', 'prescription']);

// Letters OCR often mixes up with each other count as a "half" mistake
const CONFUSABLE = new Set(['o0', '0o', 'l1', '1l', 'li', 'il', 'i1', '1i', 's5', '5s', 'b8', '8b', 'g9', '9g', 'z2', '2z']);

function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max + 0.5) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const sub = a[i - 1] === b[j - 1] ? 0 : CONFUSABLE.has(a[i - 1] + b[j - 1]) ? 0.4 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + sub);
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const COMMON_WORDS = new Set(['ate', 'can', 'the', 'and', 'for', 'not', 'use', 'dry', 'mrp', 'exp', 'mfg', 'tab', 'cap', 'syp', 'one', 'two', 'day', 'doc', 'rx', 'pan']);
const FORM_WORDS = new Set(['tab', 'tablet', 'cap', 'capsule', 'syp', 'syrup', 'inj', 'injection', 'oint', 'drops', 'susp']);

function tokenize(line) {
  return String(line).toLowerCase()
    .replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2')
    .split(/[^a-z0-9]+/).filter(Boolean);
}

/** Finds every dictionary medicine in one line (exact, then spelling-tolerant). */
export function findInLine(line) {
  const t = tokenize(line);
  const found = [];
  for (let i = 0; i < t.length; ) {
    let hit = null;
    for (const w of [3, 2, 1]) {
      if (i + w > t.length) continue;
      const key = t.slice(i, i + w).join('');
      const entry = BY_KEY.get(key);
      if (!entry) continue;
      const afterNum = /^\d+$/.test(t[i + w] || '');
      const afterForm = FORM_WORDS.has(t[i - 1] || '') || FORM_WORDS.has(t[i - 2] || '');
      if (key.length < 4 && !(afterNum || afterForm)) continue;   // short names need context ("Pan 40", "Tab Pan")
      hit = { entry, w, fuzzy: false };
      break;
    }
    if (!hit) {
      for (const w of [1]) {
        if (i + w > t.length) continue;
        const key = t.slice(i, i + w).join('');
        if (key.length < 5 || /\d/.test(key) || STOP.has(key) || COMMON_WORDS.has(key)) continue;
        const limit = key.length >= 9 ? 2 : key.length >= 6 ? 1 : 0;
        if (limit === 0) continue;
        let best = null;
        for (const k of FUZZY_KEYS) {
          if (k[0] !== key[0]) continue;
          const d = editDistance(key, k, limit);
          if (d <= limit && (!best || d < best.d)) best = { k, d };
        }
        if (best) { hit = { entry: BY_KEY.get(best.k), w, fuzzy: true }; break; }
      }
    }
    if (!hit) {
      // short brand names ("Dolo", "Zifi") only with context, so ordinary words are not matched
      const tok = t[i];
      const nextNum = /^\d/.test(t[i + 1] || '');
      const prevForm = FORM_WORDS.has(t[i - 1] || '') || FORM_WORDS.has(t[i - 2] || '');
      if ((nextNum || prevForm) && /^[a-z]{3,}$/.test(tok) && !STOP.has(tok) && !FORM_WORDS.has(tok)) {
        const candidates = [tok];
        if (nextNum) candidates.push(tok + t[i + 1][0]);                      // "doi" + "0" (from "Dolo 650")
        for (const cand of candidates) {
          const k = SHORT_KEYS.find((key) => key[0] === cand[0] && editDistance(cand, key, 0.9) <= 0.9)
            || SHORT_KEYS.find((key) => key.length === cand.length + 1 && key.startsWith(cand) && cand.length >= 3);
          if (k) { hit = { entry: BY_KEY.get(k), w: 1, fuzzy: true }; break; }
        }
      }
    }
    if (!hit) {
      // OCR dropped the last letter of a short brand name: "dol" -> Dolo (only for a few safe cases)
      const tok = t[i];
      if (/^[a-z]{3}$/.test(tok) && !STOP.has(tok) && !FORM_WORDS.has(tok) && !COMMON_WORDS.has(tok)) {
        const k = SHORT_KEYS.find((key) => key.length === tok.length + 1 && key.startsWith(tok));
        if (k) hit = { entry: BY_KEY.get(k), w: 1, fuzzy: true };
      }
    }
    if (hit) { found.push({ ...hit, index: i }); i += hit.w; } else { i += 1; }
  }
  return found;
}

/** Looks up one medicine name typed or scanned. Returns the dictionary entry or null. */
export function lookupMedicine(name) {
  const m = findInLine(name);
  return m.length ? m[0].entry : null;
}

/** Suggestions for the "type the medicine name" box. */
export function searchMedicines(query, limit = 6) {
  const q = squash(query);
  if (q.length < 2) return [];
  const scored = [];
  for (const e of ENTRIES) {
    let best = 99;
    for (const k of e.keys) {
      if (k.startsWith(q)) best = Math.min(best, 0);
      else if (k.includes(q)) best = Math.min(best, 1);
      else if (q.length >= 4) { const d = editDistance(q, k.slice(0, q.length + 1), 2); if (d <= 2) best = Math.min(best, 2 + d); }
    }
    if (best < 99) scored.push({ e, best });
  }
  return scored.sort((a, b) => a.best - b.best || Number(b.e.isBrand) - Number(a.e.isBrand)).slice(0, limit).map((s) => s.e);
}

// ---------------------------------------------------------- line details ---
// "1-0-1", "1+0+1", "1/0/1"; also OCR slips such as "l-0-l" or "1-O-1"
const DOSE_CODE = /(?<![A-Za-z0-9])([0-3lI|Oo])\s*([-–—+/])\s*([0-3lI|Oo])\s*\2\s*([0-3lI|Oo])(?![A-Za-z0-9])/;
const DOSE_ABBREV = /\b(OD|BD|BID|TDS|TID|QID|QDS|HS|SOS)\b/;
const DOSE_WORDS = /\b(once|twice|thrice|three times|four times)\s*(?:a\s*)?(?:daily|day)\b|दिन में (?:एक|दो|तीन) बार|दो बार|एक बार/i;
const ABBREV_LABELS = {
  OD: 'Once daily (दिन में एक बार)', BD: 'Twice daily (दिन में दो बार)', BID: 'Twice daily (दिन में दो बार)',
  TDS: 'Three times daily (दिन में तीन बार)', TID: 'Three times daily (दिन में तीन बार)',
  QID: 'Four times daily (दिन में चार बार)', QDS: 'Four times daily (दिन में चार बार)',
  HS: 'At bedtime (सोते समय)', SOS: 'Only if needed (ज़रूरत पड़ने पर)',
};
const TIMING_PATTERN = /(after\s+(?:food|meals?|breakfast|dinner|lunch)|before\s+(?:food|meals?|breakfast|dinner|lunch)|with\s+(?:food|meals?)|empty\s+stomach|at\s+bedtime|at\s+night|खाना खाने के बाद|खाना खाने से पहले|खाली पेट)/i;
const STRENGTH_PATTERN = /(?<![A-Za-z0-9.])(\d+(?:\.\d+)?\s*(?:mg|mcg|µg|ml|iu|g)\b)/i;
const DURATION_PATTERN = /(\d+\s*(?:days?|weeks?|months?|दिन|हफ्ते|सप्ताह))/i;
const SLOT_NAMES_HI = ['सुबह', 'दोपहर', 'रात'];
const OCR_DIGIT = { O: '0', o: '0', l: '1', I: '1', '|': '1' };
const toDigit = (c) => OCR_DIGIT[c] || c;

function labelTiming(raw) {
  const t = raw.toLowerCase().replace(/\s+/g, ' ');
  if (t.startsWith('after')) return `After ${t.replace(/^after\s+/, '').replace('meals', 'food').replace('meal', 'food')} (खाना खाने के बाद)`.replace('After food food', 'After food');
  if (t.startsWith('before')) return `Before ${t.replace(/^before\s+/, '').replace('meals', 'food').replace('meal', 'food')} (खाना खाने से पहले)`;
  if (t.startsWith('with')) return 'With food (खाने के साथ)';
  if (t.startsWith('empty')) return 'Empty stomach (खाली पेट)';
  if (t.startsWith('at')) return 'At bedtime (सोते समय)';
  return raw;
}

/** Reads a dose code like "1-0-1" out of any string -> counts for morning / afternoon / night. */
export function getSchedule(dosageText) {
  if (!dosageText) return null;
  const m = String(dosageText).match(/(?<!\d)([0-3])\s*[-–—+/]\s*([0-3])\s*[-–—+/]\s*([0-3])(?!\d)/);
  return m ? { morning: Number(m[1]), afternoon: Number(m[2]), night: Number(m[3]) } : null;
}

function readDose(line) {
  const m = line.match(DOSE_CODE);
  if (m) {
    const [a, b, c] = [toDigit(m[1]), toDigit(m[3]), toDigit(m[4])];
    if ([a, b, c].every((d) => /^[0-3]$/.test(d)) && [a, b, c].some((d) => d !== '0')) {
      const slots = [a, b, c].map((n, i) => (Number(n) > 0 ? SLOT_NAMES_HI[i] : null)).filter(Boolean);
      return `${a}-${b}-${c}${slots.length ? ` (${slots.join('-')})` : ''}`;
    }
  }
  const abbrev = line.match(DOSE_ABBREV);
  if (abbrev) return ABBREV_LABELS[abbrev[1]];
  const words = line.match(DOSE_WORDS);
  return words ? words[0] : null;
}

/** Reads a typed dose such as "1-0-1", "BD" or "twice daily". Returns null if it is not a dose. */
export function parseDoseText(text) {
  return readDose(String(text || ''));
}

function readDetails(line) {
  const timing = line.match(TIMING_PATTERN);
  const strength = line.match(STRENGTH_PATTERN);
  const duration = line.match(DURATION_PATTERN);
  return {
    dosage: readDose(line),
    timing: timing ? labelTiming(timing[1]) : null,
    strength: strength ? strength[1].replace(/\s+/g, ' ').trim() : null,
    duration: duration ? duration[1].replace(/\s+/g, ' ').trim() : null,
  };
}

// ---------------------------------------------------------------- expiry ---
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const EXPIRY = /\b(?:exp(?:iry)?(?:\s*date)?|use\s*before|best\s*before)\b\.?\s*[:\-]?\s*(\d{1,2})\s*[\/\-.]\s*(\d{2,4})|\b(?:exp(?:iry)?(?:\s*date)?|use\s*before|best\s*before)\b\.?\s*[:\-]?\s*([A-Za-z]{3,9})[\s.,\-\/]*(\d{2,4})/i;

export function parseExpiry(text, now = new Date()) {
  const t = String(text);
  const m = t.match(EXPIRY);
  if (!m) return /\bexp(?:iry)?\b\.?\s*(?:date)?\s*[:\-]/i.test(t) ? { unreadable: true, text: null, expired: false } : null;
  let month; let yearText; let uncertain = false;
  if (m[1]) { month = Number(m[1]); yearText = m[2]; }
  else { month = MONTHS.indexOf(m[3].slice(0, 3).toLowerCase()) + 1; yearText = m[4]; }
  // OCR often reads 0 as 8 or 6: repair only these slips, and flag them so the person double-checks
  if (!(month >= 1 && month <= 12) && /^[89]\d$/.test(String(m[1] || '')) && Number(`0${String(m[1])[1]}`) >= 1) { month = Number(String(m[1])[1]); uncertain = true; }
  if (!(month >= 1 && month <= 12)) return { unreadable: true, text: null, expired: false };
  let year = Number(yearText);
  if (yearText.length === 4 && /^2[689]\d\d$/.test(yearText) && !(year >= 2000 && year <= 2100 && /^20/.test(yearText))) {
    year = Number(`20${yearText.slice(2)}`); uncertain = true;
  } else if (yearText.length === 3) {
    return { unreadable: true, text: null, expired: false };
  } else if (year < 100) {
    year += 2000;
  }
  if (year < 2000 || year > 2100) return { unreadable: true, text: null, expired: false };
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);
  return { month, year, text: `${String(month).padStart(2, '0')}/${year}`, expired: endOfMonth < now, uncertain };
}

// -------------------------------------------------------------- the parser ---
const FORM_PREFIX = /^[^A-Za-z]{0,4}(?:tab(?:let)?s?|cap(?:sule)?s?|syp|syrup|inj(?:ection)?|drops?)\.?\s+([A-Za-z][A-Za-z0-9-]{2,}(?:\s+\d{2,4}(?!\s*(?:mg|mcg|µg|ml|iu|g)\b|\d))?)/i;

function hindiLine(item) {
  const head = [item.medicine, item.strength ? `(${item.strength})` : null].filter(Boolean).join(' ');
  const body = [item.dosage ? `खुराक ${item.dosage}` : null, item.timing, item.duration ? `अवधि ${item.duration}` : null].filter(Boolean).join(', ');
  return [head, body].filter(Boolean).join(': ');
}

// dose / timing / duration are often written on the next one or two lines
function followingDetails(lines, li) {
  const out = { dosage: null, timing: null, duration: null };
  for (const follow of [lines[li + 1], lines[li + 2]]) {
    if (!follow || findInLine(follow).length > 0) break;
    const d = readDetails(follow);
    out.dosage = out.dosage || d.dosage; out.timing = out.timing || d.timing; out.duration = out.duration || d.duration;
  }
  return out;
}

export function parseMedicineText(rawText, now = new Date()) {
  const text = String(rawText || '');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items = [];
  const compositionBits = [];            // generic ingredients found on strips / boxes

  lines.forEach((line, li) => {
    const matches = findInLine(line);
    const brands = matches.filter((m) => m.entry.isBrand);
    const generics = matches.filter((m) => !m.entry.isBrand);
    const details = readDetails(line);
    const follow = followingDetails(lines, li);

    // a line that only names ingredients (strip composition) -> composition, unless it carries a dose
    if (brands.length === 0 && generics.length > 0 && !details.dosage && !follow.dosage) {
      const strengths = [...line.matchAll(new RegExp(STRENGTH_PATTERN.source, 'gi'))].map((s) => s[1].replace(/\s+/g, ' ').trim());
      const seen = new Set();
      generics.forEach((g, i) => {
        const name = g.entry.generics[0];
        if (seen.has(name)) return;
        seen.add(name);
        compositionBits.push({ generic: name, strength: strengths[i] || strengths[0] || null, cls: g.entry.cls, entry: g.entry });
      });
      return;
    }

    const picks = brands.length ? brands : generics;
    if (picks.length > 0) {
      const dosage = details.dosage || follow.dosage;
      const timing = details.timing || follow.timing;
      const duration = details.duration || follow.duration;
      picks.forEach((p) => {
        const only = picks.length === 1;
        const tokens = tokenize(line);
        const after = tokens[p.index + p.w];
        const bare = /^\d{2,4}$/.test(after || '') && !details.strength ? after : null;   // "Dolo 650"
        // show the name as printed (Zyncet), but the dictionary spelling when the OCR text was misspelt
        const printed = tokens.slice(p.index, p.index + p.w).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
        items.push({
          medicine: p.fuzzy ? p.entry.name : printed,
          generics: p.entry.generics,
          cls: p.entry.cls,
          isBrand: p.entry.isBrand,
          inDictionary: true,
          strength: details.strength || bare,
          dosage: only ? dosage : null,
          timing: only ? timing : null,
          duration: only ? duration : null,
          fuzzy: p.fuzzy,
          line,
        });
      });
      return;
    }

    // not in the dictionary: still keep "TAB Something 10mg 1-0-1" lines
    const prefixed = line.match(FORM_PREFIX);
    if (prefixed && (details.strength || details.dosage) && !STOP.has(squash(prefixed[1].split(/\s+/)[0])) && !COMMON_WORDS.has(squash(prefixed[1].split(/\s+/)[0]))) {
      items.push({
        medicine: prefixed[1].trim(), generics: [], cls: null, inDictionary: false,
        strength: details.strength, dosage: details.dosage, timing: details.timing, duration: details.duration,
        fuzzy: false, line,
      });
    }
  });

  // merge strip composition into the brand it belongs to; keep unmatched ingredients as their own items
  const brandItems = items.filter((i) => i.inDictionary);
  const composition = [];
  compositionBits.forEach((c) => {
    const owner = brandItems.find((b) => b.cls === c.cls);
    if (owner) composition.push({ generic: c.generic, strength: c.strength });
    else items.push({
      medicine: c.entry.name, generics: c.entry.generics, cls: c.cls, isBrand: false, inDictionary: true,
      strength: c.strength, dosage: null, timing: null, duration: null, fuzzy: false, line: c.generic,
    });
  });
  if (composition.length && brandItems.length === 1) brandItems[0].composition = composition;

  // drop duplicate medicines (same name found twice)
  const unique = [];
  items.forEach((it) => { if (!unique.some((u) => u.medicine.toLowerCase() === it.medicine.toLowerCase())) unique.push(it); });
  unique.forEach((it) => { it.instructionHi = hindiLine(it); });

  const first = unique[0] || {};
  const expiry = parseExpiry(text, now);
  const found = {
    medicine: unique.length > 0, dosage: !!first.dosage, timing: !!first.timing,
    strength: !!first.strength, duration: !!first.duration,
  };

  return {
    items: unique,
    expiry,
    // first item mirrored at the top level (older code and the saved scan history use these)
    medicine: first.medicine || null,
    dosage: first.dosage || null,
    timing: first.timing || null,
    strength: first.strength || null,
    duration: first.duration || null,
    instructionHi: first.instructionHi || '',
    found,
    recognised: unique.length > 0,
  };
}
