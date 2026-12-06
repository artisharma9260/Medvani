import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  checkRedFlags, rankConditions, assessSymptoms, checkMedicineSafety, parseHistory, coverageOf,
} from './symptomEngine';

const model = JSON.parse(readFileSync(new URL('../../public/model/symptom_model.json', import.meta.url), 'utf-8'));
const top = (symptoms) => rankConditions(model, symptoms)[0].condition.id;

describe('red flags (rules, no ML)', () => {
  it('flags chest pain and stroke signs as emergency', () => {
    expect(checkRedFlags(model, ['chest_pain']).emergency).toBe(true);
    expect(checkRedFlags(model, ['facial_droop']).emergency).toBe(true);
    expect(checkRedFlags(model, ['swelling_face_lips', 'hives']).emergency).toBe(true);
  });
  it('flags stiff neck together with fever', () => {
    expect(checkRedFlags(model, ['stiff_neck', 'fever']).emergency).toBe(true);
    expect(checkRedFlags(model, ['stiff_neck']).emergency).toBe(false);
  });
  it('does not flag a simple cold', () => {
    expect(checkRedFlags(model, ['runny_nose', 'sneezing', 'cough']).emergency).toBe(false);
  });
});

describe('model ranking', () => {
  it('picks sensible conditions', () => {
    expect(top(['runny_nose', 'sneezing', 'sore_throat', 'cough'])).toBe('common_cold');
    expect(top(['diarrhea', 'vomiting', 'stomach_pain'])).toBe('gastroenteritis');
    expect(top(['burning_urination', 'frequent_urination'])).toBe('uti');
    expect(top(['high_fever', 'pain_behind_eyes', 'joint_pain'])).toBe('dengue');
  });
  it('returns nothing when no symptoms are chosen', () => {
    expect(rankConditions(model, [])).toEqual([]);
  });
});

describe('medicine filtering by history', () => {
  const find = (a, id) => a.results[0].medicines.find((m) => m.id === id);

  it('marks ibuprofen as avoid for a person with an NSAID allergy', () => {
    const a = assessSymptoms(model, {
      symptoms: ['headache'], age: 30,
      medicalId: { allergies: 'Aspirin, dust', chronicConditions: '', medications: '' },
    });
    expect(find(a, 'ibuprofen').status).toBe('avoid');
    expect(find(a, 'paracetamol').status).toBe('ok');
  });
  it('avoids ibuprofen in pregnancy and for ulcer history', () => {
    const preg = assessSymptoms(model, { symptoms: ['headache'], age: 28, pregnant: true, medicalId: null });
    expect(find(preg, 'ibuprofen').status).toBe('avoid');
    const ulcer = assessSymptoms(model, { symptoms: ['headache'], age: 40, medicalId: { chronicConditions: 'Gastric ulcer' } });
    expect(find(ulcer, 'ibuprofen').status).toBe('avoid');
  });
  it('never suggests ibuprofen for suspected dengue', () => {
    const a = assessSymptoms(model, { symptoms: ['high_fever', 'pain_behind_eyes', 'body_ache', 'joint_pain'], age: 25, medicalId: null });
    expect(a.results[0].condition.id).toBe('dengue');
    expect(a.results[0].medicines.every((m) => m.id !== 'ibuprofen' || m.status === 'avoid')).toBe(true);
  });
  it('raises urgency for young children and the elderly', () => {
    const a = assessSymptoms(model, { symptoms: ['runny_nose', 'sneezing', 'cough', 'sore_throat'], age: 3, medicalId: null });
    expect(a.results[0].urgency).toBe('see_doctor');
  });
});

describe('scanned-medicine safety check', () => {
  it('alerts when the scanned antibiotic matches a penicillin allergy', () => {
    const r = checkMedicineSafety(model, 'Amoxicillin', { medicalId: { allergies: 'Penicillin, Dust Mites' } });
    expect(r.level).toBe('alert');
  });
  it('alerts for NSAIDs with kidney disease', () => {
    const r = checkMedicineSafety(model, 'Combiflam', { medicalId: { chronicConditions: 'Chronic kidney disease' } });
    expect(r.level).toBe('alert');
  });
  it('warns about doubling paracetamol', () => {
    const r = checkMedicineSafety(model, 'Paracetamol', { medicalId: { medications: 'Crocin 650 when needed' } });
    expect(r.level).toBe('caution');
  });
  it('returns ok when there is no conflict, unknown for unlisted drugs', () => {
    expect(checkMedicineSafety(model, 'Cetirizine', { medicalId: { allergies: 'Penicillin' } }).level).toBe('ok');
    expect(checkMedicineSafety(model, 'Zyncet', { medicalId: {} }).level).toBe('ok');
    expect(checkMedicineSafety(model, 'Totally Unknown Drug', {}).level).toBe('unknown');
  });
  it('parses free-text history', () => {
    const h = parseHistory(model, { allergies: 'sulfa, Penicillin', chronicConditions: 'Diabetes, BP', medications: '' });
    expect(h.allergyClasses.has('penicillin')).toBe(true);
    expect(h.conditions.has('diabetes')).toBe(true);
    expect(h.conditions.has('hypertension')).toBe(true);
  });
});

describe('regression: wrong answers found while testing', () => {
  const topIds = (symptoms, n = 3) => rankConditions(model, symptoms).slice(0, n).map((r) => r.condition.id);

  it('fever + rash + joint pain points to dengue, not a skin allergy', () => {
    expect(top(['fever', 'skin_rash', 'joint_pain'])).toBe('dengue');
  });
  it('fever + phlegm cough + chest pain is a chest infection (and a red flag), not a cold', () => {
    expect(top(['fever', 'wet_cough', 'chest_pain'])).toBe('chest_infection');
    expect(checkRedFlags(model, ['fever', 'wet_cough', 'chest_pain']).emergency).toBe(true);
  });
  it('high fever + headache + body ache never lists a common cold in the top 3', () => {
    expect(topIds(['high_fever', 'headache', 'body_ache'])).not.toContain('common_cold');
  });
  it('plain fever never lists constipation in the top 3', () => {
    expect(topIds(['fever'])).not.toContain('constipation');
  });
  it('choosing high fever counts as fever too', () => {
    const a = rankConditions(model, ['high_fever']).map((r) => r.condition.id);
    const b = rankConditions(model, ['high_fever', 'fever']).map((r) => r.condition.id);
    expect(a).toEqual(b);
  });
});

describe('regression: symptoms the app does not cover (eye problems)', () => {
  it('blurred vision + pain behind eyes finds no match instead of guessing', () => {
    const a = assessSymptoms(model, { symptoms: ['vision_blur', 'pain_behind_eyes'], age: 20, medicalId: null });
    expect(a.noMatch).toBe(true);
    expect(a.results).toEqual([]);
    expect(a.outOfScopeHint).not.toBeNull();
    expect(a.symptomNotes.map((n) => n.id)).toContain('vision_blur');
  });
  it('never shows a condition that explains under 60% of the chosen symptoms', () => {
    const a = assessSymptoms(model, { symptoms: ['headache', 'toothache', 'burn_blisters'], age: 30, medicalId: null });
    a.results.forEach((r) => expect(coverageOf(r.condition, ['headache', 'toothache', 'burn_blisters'])).toBeGreaterThanOrEqual(0.6));
  });
  it('still gives normal answers when the symptoms fit', () => {
    const a = assessSymptoms(model, { symptoms: ['fever', 'skin_rash', 'joint_pain'], age: 25, medicalId: null });
    expect(a.noMatch).toBe(false);
    expect(a.results[0].condition.id).toBe('dengue');
  });
});

describe('regression: weak single-symptom matches are not shown', () => {
  it('a lone "blurred vision" or "racing heartbeat" does not produce a tiny-probability emergency card', () => {
    for (const s of ['vision_blur', 'palpitations']) {
      const a = assessSymptoms(model, { symptoms: [s], age: 30, medicalId: null });
      expect(a.noMatch).toBe(true);
      expect(a.symptomNotes.map((n) => n.id)).toContain(s);
    }
  });
  it('every shown condition is at least 10% likely', () => {
    const a = assessSymptoms(model, { symptoms: ['fever', 'cough', 'sore_throat'], age: 30, medicalId: null });
    a.results.forEach((r) => expect(r.probability).toBeGreaterThanOrEqual(0.1));
  });
});

describe('regression: medicines must match the chosen symptoms', () => {
  const medIds = (symptoms, extra = {}) => {
    const a = assessSymptoms(model, { symptoms, age: 21, medicalId: null, ...extra });
    return a.results[0].medicines.map((m) => m.id);
  };
  it('stomach infection without fever or body pain does not suggest paracetamol', () => {
    const ids = medIds(['vomiting', 'diarrhea', 'stomach_pain', 'nausea']);
    expect(ids).toContain('ors');
    expect(ids).not.toContain('paracetamol');
  });
  it('adds paracetamol once fever is chosen', () => {
    expect(medIds(['vomiting', 'diarrhea', 'stomach_pain', 'fever'])).toContain('paracetamol');
  });
  it('every suggested medicine lists the chosen symptoms that justify it', () => {
    const a = assessSymptoms(model, { symptoms: ['headache'], age: 30, medicalId: null });
    a.results[0].medicines.forEach((m) => expect(m.matched.length).toBeGreaterThan(0));
  });
  it('says so when no medicine fits the chosen symptoms', () => {
    const a = assessSymptoms(model, { symptoms: ['burning_urination', 'frequent_urination'], age: 30, medicalId: null });
    expect(a.results[0].condition.id).toBe('uti');
    expect(a.results[0].medicines).toEqual([]);
  });
});
