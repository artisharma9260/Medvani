// src/services/symptomEngine.js
// Offline symptom checker + medicine safety check.
//
// Layers (in this order):
//   1. Red-flag rules      -> "call 108/112 now" (no ML involved)
//   2. Naive Bayes model   -> likely condition type + urgency (weights in symptom_model.json)
//   3. Curated medicine table, filtered by the user's age / pregnancy / Medical ID history
//
// All functions take the loaded `model` as an argument so they can be unit tested.
// This is guidance, not a diagnosis.

import { lookupMedicine } from './medicineParser';

let modelPromise = null;

export function loadSymptomModel() {
  if (!modelPromise) {
    const url = `${import.meta.env.BASE_URL}model/symptom_model.json`;
    modelPromise = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error('Model file not found');
        return r.json();
      })
      .catch((err) => {
        modelPromise = null;
        throw err;
      });
  }
  return modelPromise;
}

const URGENCY_ORDER = ['home_care', 'see_doctor', 'emergency'];

const norm = (s) => String(s || '').toLowerCase();
const includesAny = (text, words) => words.some((w) => text.includes(w.toLowerCase()));

// ---------------------------------------------------------------- history ---
/** Turns the free-text Medical ID record into tags the safety rules understand. */
export function parseHistory(model, medicalId) {
  const allergiesText = norm(medicalId && medicalId.allergies);
  const conditionsText = norm(medicalId && medicalId.chronicConditions);
  const medsText = norm(medicalId && medicalId.medications);

  const allergyClasses = new Set();
  for (const [cls, words] of Object.entries(model.allergy_synonyms)) {
    if (includesAny(allergiesText, words)) allergyClasses.add(cls);
  }

  const conditions = new Set();
  const haystack = `${conditionsText} ${medsText}`;
  for (const [cond, words] of Object.entries(model.condition_keywords)) {
    if (includesAny(haystack, words)) conditions.add(cond);
  }

  return { allergiesText, conditionsText, medsText, allergyClasses, conditions };
}

/** All the tags (allergy:*, condition:*, age:*, pregnancy) that apply to this person. */
export function buildContextTags(model, { age, pregnant, medicalId }) {
  const h = parseHistory(model, medicalId);
  const tags = new Set();
  h.allergyClasses.forEach((a) => tags.add(`allergy:${a}`));
  h.conditions.forEach((c) => {
    if (c === 'pregnancy') tags.add('pregnancy');
    else tags.add(`condition:${c}`);
  });
  if (pregnant) tags.add('pregnancy');

  const n = Number(age);
  if (Number.isFinite(n) && n > 0) {
    if (n < 2) tags.add('age:under2');
    if (n < 5) tags.add('age:under5');
    if (n < 6) tags.add('age:under6');
    if (n < 12) tags.add('age:under12');
    if (n >= 65) tags.add('age:over65');
  }
  return tags;
}

// -------------------------------------------------------------- red flags ---
export function checkRedFlags(model, selected) {
  const s = new Set(selected);
  const reasons = new Set();
  for (const id of model.red_flags.single) if (s.has(id)) reasons.add(id);
  for (const combo of model.red_flags.combos) {
    const allOk = combo.all.every((x) => s.has(x));
    const anyOk = combo.any.some((x) => s.has(x));
    if (allOk && anyOk) {
      combo.all.forEach((x) => reasons.add(x));
      combo.any.filter((x) => s.has(x)).forEach((x) => reasons.add(x));
    }
  }
  return { emergency: reasons.size > 0, symptoms: [...reasons] };
}

// ------------------------------------------------------------------ model ---
/** Returns every condition with its match probability, best first. */
export function rankConditions(model, selectedIds) {
  // "High fever" is also "fever", so conditions that list plain fever still count it
  const selected = selectedIds.includes('high_fever') && !selectedIds.includes('fever')
    ? [...selectedIds, 'fever']
    : selectedIds;
  const idx = selected
    .map((id) => model.symptoms.findIndex((s) => s.id === id))
    .filter((i) => i >= 0);
  if (idx.length === 0) return [];

  const scores = model.conditions.map((c) => (c.log_prior || 0) + idx.reduce((sum, i) => sum + c.weights[i], 0));
  const max = Math.max(...scores);
  const exps = scores.map((v) => Math.exp(v - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return model.conditions
    .map((c, i) => ({ condition: c, probability: exps[i] / total }))
    .sort((a, b) => b.probability - a.probability);
}

/**
 * Share of the chosen symptoms that a condition's profile actually lists.
 * (Fever and high fever count for each other.) A condition that explains too few of the
 * chosen symptoms is only winning on how common it is, so it must not be shown.
 */
export function coverageOf(condition, selected) {
  if (selected.length === 0) return 0;
  const profile = new Set(condition.profile || []);
  const covered = selected.filter((id) =>
    profile.has(id) ||
    (id === 'high_fever' && profile.has('fever')) ||
    (id === 'fever' && profile.has('high_fever'))
  ).length;
  return covered / selected.length;
}

// --------------------------------------------------------------- medicines ---
const TAG_REASON = {
  'allergy:paracetamol': { en: 'You listed a paracetamol allergy', hi: 'आपने पैरासिटामोल से एलर्जी बताई है' },
  'allergy:nsaid': { en: 'You listed an allergy to painkillers (NSAIDs)', hi: 'आपने दर्द की दवाओं (NSAID) से एलर्जी बताई है' },
  'allergy:antihistamine': { en: 'You listed an antihistamine allergy', hi: 'आपने एंटीहिस्टामिन से एलर्जी बताई है' },
  'allergy:iodine': { en: 'You listed an iodine allergy', hi: 'आपने आयोडीन से एलर्जी बताई है' },
  'condition:liver': { en: 'Liver problem in your history', hi: 'आपकी हिस्ट्री में लिवर की समस्या है' },
  'condition:kidney': { en: 'Kidney problem in your history', hi: 'आपकी हिस्ट्री में किडनी की समस्या है' },
  'condition:ulcer': { en: 'Ulcer / gastritis in your history', hi: 'आपकी हिस्ट्री में अल्सर / गैस्ट्राइटिस है' },
  'condition:asthma': { en: 'Asthma in your history', hi: 'आपकी हिस्ट्री में दमा है' },
  'condition:heart': { en: 'Heart condition in your history', hi: 'आपकी हिस्ट्री में हृदय रोग है' },
  'condition:hypertension': { en: 'High blood pressure in your history', hi: 'आपकी हिस्ट्री में हाई ब्लड प्रेशर है' },
  'condition:bloodthinner': { en: 'You take a blood thinner', hi: 'आप ख़ून पतला करने की दवा लेते हैं' },
  pregnancy: { en: 'Pregnancy', hi: 'गर्भावस्था' },
  'age:under2': { en: 'Child under 2 years', hi: '2 साल से छोटा बच्चा' },
  'age:under5': { en: 'Child under 5 years', hi: '5 साल से छोटा बच्चा' },
  'age:under6': { en: 'Child under 6 years', hi: '6 साल से छोटा बच्चा' },
  'age:under12': { en: 'Child under 12 years', hi: '12 साल से छोटा बच्चा' },
  'age:over65': { en: 'Age 65 or above', hi: '65 साल या उससे ज़्यादा उम्र' },
};

const reasonFor = (tag) => TAG_REASON[tag] || { en: tag, hi: tag };

/** status: 'ok' | 'ask_doctor' | 'avoid' */
export function evaluateMedicine(model, medId, tags, conditionAvoidList = [], selected = []) {
  const med = model.meds[medId];
  // Which of the chosen symptoms this medicine is meant for (explains "why is this suggested?")
  const matched = (med.for_symptoms || []).filter((s) => selected.includes(s));
  const avoid = med.avoid_if.filter((t) => tags.has(t));
  const ask = med.ask_doctor_if.filter((t) => tags.has(t));

  const reasons = [];
  let status = 'ok';
  if (conditionAvoidList.includes(medId)) {
    status = 'avoid';
    reasons.push({
      en: 'Not safe for this condition (can raise bleeding risk)',
      hi: 'इस स्थिति में सुरक्षित नहीं (खून बहने का ख़तरा बढ़ा सकती है)',
    });
  }
  if (avoid.length) {
    status = 'avoid';
    avoid.forEach((t) => reasons.push(reasonFor(t)));
  } else if (ask.length && status === 'ok') {
    status = 'ask_doctor';
    ask.forEach((t) => reasons.push(reasonFor(t)));
  }
  return { id: medId, med, status, reasons, matched };
}

// ------------------------------------------------------------ full check ---
export function assessSymptoms(model, { symptoms, age, pregnant, medicalId }) {
  const redFlags = checkRedFlags(model, symptoms);
  const tags = buildContextTags(model, { age, pregnant, medicalId });
  const coverageMin = model.meta.coverage_min || 0.6;
  const allRanked = rankConditions(model, symptoms);
  // keep only conditions that explain enough of what the person chose
  const minProbability = model.meta.min_probability || 0.1;
  const ranked = allRanked.filter(
    (r) => coverageOf(r.condition, symptoms) >= coverageMin && r.probability >= minProbability
  );
  const noMatch = symptoms.length > 0 && ranked.length === 0;

  const vulnerable = tags.has('age:under5') || tags.has('age:over65') || tags.has('pregnancy');

  const results = ranked.slice(0, 3).map(({ condition, probability }) => {
    let urgency = condition.urgency;
    let urgencyRaisedFor = null;
    if (vulnerable && urgency === 'home_care') {
      urgency = 'see_doctor';
      urgencyRaisedFor = 'vulnerable';
    }
    // Suggest a medicine only when the person chose a symptom it treats (no paracetamol without fever or pain)
    const medicines = condition.meds
      .map((m) => evaluateMedicine(model, m, tags, condition.avoid_meds, symptoms))
      .filter((m) => m.matched.length > 0);
    const medicinesHidden = condition.meds.length > 0 && medicines.length === 0;
    return { condition, probability, urgency, urgencyRaisedFor, medicines, medicinesHidden };
  });

  // Safety net: a serious condition is reasonably likely even though no red-flag rule fired
  const seriousThreshold = model.meta.serious_warning_threshold || 0.1;
  const seriousPossible = !redFlags.emergency && ranked.some(
    (r) => r.condition.urgency === 'emergency' && r.probability >= seriousThreshold
  );

  const topUrgency = results.reduce(
    (worst, r) => (URGENCY_ORDER.indexOf(r.urgency) > URGENCY_ORDER.indexOf(worst) ? r.urgency : worst),
    'home_care'
  );

  const symptomNotes = symptoms
    .filter((id) => model.symptom_notes && model.symptom_notes[id])
    .map((id) => ({ id, ...model.symptom_notes[id] }));
  const hint = (model.out_of_scope_hints || []).find((h) => h.symptoms.some((s) => symptoms.includes(s)));

  return {
    emergency: redFlags.emergency,
    noMatch,
    outOfScopeHint: noMatch && hint ? hint : null,
    symptomNotes,
    seriousPossible,
    redFlagSymptoms: redFlags.symptoms,
    needMoreSymptoms: symptoms.length < 2,
    unclear: results.length > 0 && results[0].probability < 0.35,
    topUrgency,
    results,
  };
}

// ------------------------------------------- medicine safety check (OCR) ---
/** Finds which drug class a scanned medicine name belongs to. */
export function identifyDrug(model, medicineName) {
  const name = norm(medicineName);
  if (!name) return null;
  // 1) offline brand/generic dictionary (handles brands such as Dolo, Pan, Azithral and small spelling errors)
  const entry = lookupMedicine(medicineName);
  if (entry && model.drug_classes[entry.cls]) {
    const info = model.drug_classes[entry.cls];
    return { id: entry.cls, ...info, aliases: [...(info.aliases || []), entry.name.toLowerCase()] };
  }
  // 2) older alias scan
  for (const [id, info] of Object.entries(model.drug_classes)) {
    if (info.aliases.some((a) => name.includes(a.toLowerCase()))) return { id, ...info };
  }
  return null;
}

/**
 * Compares a scanned medicine with the user's Medical ID.
 * level: 'ok' | 'caution' | 'alert' | 'unknown'
 */
export function checkMedicineSafety(model, medicineName, { medicalId, age, pregnant } = {}) {
  const drug = identifyDrug(model, medicineName);
  if (!drug) {
    return {
      level: 'unknown',
      drug: null,
      messages: [{
        en: 'This medicine is not in the offline safety list. Ask a pharmacist about your allergies and conditions.',
        hi: 'यह दवा ऑफ़लाइन सुरक्षा सूची में नहीं है। अपनी एलर्जी और बीमारियों के बारे में फार्मासिस्ट से पूछें।',
      }],
    };
  }

  const h = parseHistory(model, medicalId);
  const preg = !!pregnant || h.conditions.has('pregnancy');
  const messages = [];
  let level = 'ok';
  const raise = (to) => { if (to === 'alert' || level === 'ok') level = to; };

  // 1. Allergy match (class name or the drug's own name)
  const allergyWords = [...(model.allergy_synonyms[drug.allergy_class] || []), ...drug.aliases];
  if (includesAny(h.allergiesText, allergyWords) || h.allergyClasses.has(drug.allergy_class)) {
    raise('alert');
    messages.push({
      en: `ALLERGY ALERT: you listed an allergy that matches ${drug.label.en}. Do not take it without asking a doctor.`,
      hi: `एलर्जी चेतावनी: आपकी बताई एलर्जी ${drug.label.hi} से मेल खाती है। डॉक्टर से पूछे बिना न लें।`,
    });
  }

  // 2. Condition-based warnings
  if (drug.nsaid) {
    const nsaidConditions = ['ulcer', 'kidney', 'asthma', 'heart', 'bloodthinner'];
    const hit = nsaidConditions.filter((c) => h.conditions.has(c));
    if (hit.length) {
      raise('alert');
      messages.push({
        en: `${drug.label.en} can be harmful with: ${hit.join(', ')} (from your Medical ID). Ask your doctor first.`,
        hi: `${drug.label.hi} आपकी हिस्ट्री (${hit.join(', ')}) के साथ नुकसान कर सकती है। पहले डॉक्टर से पूछें।`,
      });
    } else if (h.conditions.has('hypertension')) {
      raise('caution');
      messages.push({
        en: 'Painkillers like this can raise blood pressure. Check with your doctor.',
        hi: 'इस तरह की दर्द की दवाएँ ब्लड प्रेशर बढ़ा सकती हैं। डॉक्टर से पूछें।',
      });
    }
  }
  if (drug.contains_paracetamol && h.conditions.has('liver')) {
    raise('alert');
    messages.push({
      en: 'Contains paracetamol, and you listed a liver problem. Ask your doctor first.',
      hi: 'इसमें पैरासिटामोल है और आपने लिवर की समस्या बताई है। पहले डॉक्टर से पूछें।',
    });
  }
  if (drug.avoid_kidney && h.conditions.has('kidney')) {
    raise('alert');
    messages.push({
      en: 'This medicine needs care with kidney problems. Ask your doctor.',
      hi: 'किडनी की समस्या में इस दवा में सावधानी चाहिए। डॉक्टर से पूछें।',
    });
  }

  // 3. Pregnancy
  if (preg && (drug.nsaid || drug.avoid_pregnancy)) {
    raise('alert');
    messages.push({
      en: 'This type of medicine is usually avoided in pregnancy. Ask your doctor.',
      hi: 'इस तरह की दवा आमतौर पर गर्भावस्था में नहीं ली जाती। डॉक्टर से पूछें।',
    });
  }

  // 4. Age
  const n = Number(age);
  if (Number.isFinite(n) && n > 0 && n < 12 && drug.nsaid) {
    raise('caution');
    messages.push({
      en: 'For children, ask a doctor or pharmacist for the right medicine and amount.',
      hi: 'बच्चों के लिए सही दवा और मात्रा डॉक्टर या फार्मासिस्ट से पूछें।',
    });
  }

  // 5. Duplicate paracetamol with current medicines
  if (drug.contains_paracetamol && includesAny(h.medsText, model.drug_classes.paracetamol.aliases)) {
    raise('caution');
    messages.push({
      en: 'You already take a paracetamol medicine. Do not double up: too much paracetamol harms the liver.',
      hi: 'आप पहले से पैरासिटामोल वाली दवा ले रहे हैं। दोहरी खुराक न लें: ज़्यादा पैरासिटामोल लिवर को नुकसान करती है।',
    });
  }

  if (messages.length === 0) {
    messages.push({
      en: 'No conflict found with your Medical ID. This is a basic check only. Still confirm with your doctor or pharmacist.',
      hi: 'आपके Medical ID से कोई टकराव नहीं मिला। यह सिर्फ़ बुनियादी जाँच है। फिर भी डॉक्टर या फार्मासिस्ट से पुष्टि करें।',
    });
  }
  return { level, drug, messages };
}
