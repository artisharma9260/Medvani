import { describe, it, expect } from 'vitest';
import { assessWound } from './woundEngine';

const urg = (a) => assessWound(a).urgency;

describe('emergencies', () => {
  it('snakebite, stab, chemical/electric burns and heavy bleeding are emergencies', () => {
    expect(urg({ cause: 'snakebite' })).toBe('emergency');
    expect(urg({ cause: 'stab' })).toBe('emergency');
    expect(urg({ cause: 'burn_special' })).toBe('emergency');
    expect(urg({ cause: 'cut', heavyBleeding: true })).toBe('emergency');
  });
  it('deep burns and burns to the face are emergencies', () => {
    expect(urg({ cause: 'burn', whiteOrCharred: true })).toBe('emergency');
    expect(urg({ cause: 'burn', location: 'face_eyes' })).toBe('emergency');
  });
  it('red streaks with fever are an emergency, without fever only a doctor visit today', () => {
    expect(urg({ cause: 'cut', redStreaks: true, fever: true })).toBe('emergency');
    expect(urg({ cause: 'cut', redStreaks: false, redSpreading: true })).toBe('see_doctor_today');
  });
  it('a deep wound to the chest or belly is an emergency', () => {
    expect(urg({ cause: 'cut', deep: true, location: 'neck_chest_abdomen' })).toBe('emergency');
  });
});

describe('doctor today', () => {
  it('every animal bite needs a doctor the same day (rabies) and mentions rabies', () => {
    const r = assessWound({ cause: 'animal_bite', tetanus: 'recent' });
    expect(r.urgency).toBe('see_doctor_today');
    expect(r.concerns.map((c) => c.en).join(' ')).toMatch(/rabies/i);
  });
  it('deep, gaping wounds and foreign objects need a doctor today', () => {
    expect(urg({ cause: 'cut', deep: true, tetanus: 'recent' })).toBe('see_doctor_today');
    expect(urg({ cause: 'scrape', foreignObject: true, tetanus: 'recent' })).toBe('see_doctor_today');
  });
  it('a bruise with a limb that cannot be used may be a fracture', () => {
    const r = assessWound({ cause: 'bruise', cannotUse: true });
    expect(r.urgency).toBe('see_doctor_today');
    expect(r.concerns.map((c) => c.en).join(' ')).toMatch(/fracture/i);
  });
  it('diabetes with a hand or foot wound needs a doctor today', () => {
    expect(urg({ cause: 'scrape', diabetes: true, location: 'hand_foot_joint', tetanus: 'recent' })).toBe('see_doctor_today');
  });
});

describe('tetanus', () => {
  it('a clean scrape with a recent shot needs nothing', () => {
    const r = assessWound({ cause: 'scrape', tetanus: 'recent' });
    expect(r.tetanus.needed).toBe(false);
    expect(r.urgency).toBe('home_care');
  });
  it('any wound with a shot over 10 years ago, or unknown, needs a booster', () => {
    expect(assessWound({ cause: 'scrape', tetanus: 'old' }).tetanus.needed).toBe(true);
    expect(assessWound({ cause: 'scrape', tetanus: 'unsure' }).tetanus.needed).toBe(true);
  });
  it('a 5-10 year old shot is enough for a clean cut but not for a dirty one', () => {
    expect(assessWound({ cause: 'cut', tetanus: 'mid' }).tetanus.needed).toBe(false);
    expect(assessWound({ cause: 'cut', tetanus: 'mid', dirtyCause: true }).tetanus.needed).toBe(true);
    expect(assessWound({ cause: 'puncture', tetanus: 'mid' }).tetanus.needed).toBe(true);
  });
  it('a needed booster raises a home-care wound to "see a doctor soon"', () => {
    expect(urg({ cause: 'scrape', tetanus: 'old' })).toBe('see_doctor_soon');
  });
});

describe('minor wounds and other rules', () => {
  it('a clean minor cut with a recent tetanus shot is home care and suggests antiseptic', () => {
    const r = assessWound({ cause: 'cut', tetanus: 'recent', location: 'other', age: 30 });
    expect(r.urgency).toBe('home_care');
    expect(r.medicineIds).toContain('povidone');
  });
  it('small blisters mean see a doctor soon, and a burn over a palm means today', () => {
    expect(urg({ cause: 'burn', blisters: true, tetanus: 'recent' })).toBe('see_doctor_soon');
    expect(urg({ cause: 'burn', largerThanPalm: true, tetanus: 'recent' })).toBe('see_doctor_today');
  });
  it('young children and the elderly are not left at home care', () => {
    expect(urg({ cause: 'scrape', tetanus: 'recent', age: 3 })).toBe('see_doctor_soon');
    expect(urg({ cause: 'scrape', tetanus: 'recent', age: 70 })).toBe('see_doctor_soon');
  });
  it('emergencies suggest no medicine; snakebite points to the voice guide', () => {
    const r = assessWound({ cause: 'snakebite' });
    expect(r.medicineIds).toEqual([]);
    expect(r.redirect).toBe('snakebite');
  });
  it('every cause has first-aid steps', () => {
    ['cut', 'scrape', 'burn', 'burn_special', 'bruise', 'puncture', 'stab', 'animal_bite', 'snakebite'].forEach((c) => {
      expect(assessWound({ cause: c, tetanus: 'recent' }).firstAid.length).toBeGreaterThan(0);
    });
  });
  it('returns null for an unknown cause', () => {
    expect(assessWound({ cause: 'nonsense' })).toBeNull();
  });
});

describe('photo hint (experimental)', () => {
  const base = { cause: 'scrape', tetanus: 'recent', age: 30 };
  it('a confident "long-standing wound" hint raises home care to see a doctor soon', () => {
    expect(urg(base)).toBe('home_care');
    expect(urg({ ...base, photoHint: { group: 'chronic wound', raiseUrgency: true } })).toBe('see_doctor_soon');
  });
  it('a hint that is not confident enough changes nothing', () => {
    expect(urg({ ...base, photoHint: { group: 'chronic wound', raiseUrgency: false } })).toBe('home_care');
    expect(urg({ ...base, photoHint: { group: 'acute injury', raiseUrgency: false } })).toBe('home_care');
  });
  it('a hint never lowers the urgency', () => {
    expect(urg({ cause: 'cut', heavyBleeding: true, photoHint: { group: 'normal skin', raiseUrgency: false } })).toBe('emergency');
    expect(urg({ cause: 'animal_bite', tetanus: 'recent', photoHint: { group: 'normal skin', raiseUrgency: false } })).toBe('see_doctor_today');
  });
});

describe('optional photo hint can only raise the urgency', () => {
  const base = { cause: 'scrape', tetanus: 'recent', age: 30 };
  it('a long-standing-wound look raises a home-care result to "see a doctor soon"', () => {
    expect(assessWound(base).urgency).toBe('home_care');
    expect(assessWound({ ...base, photoHint: { raiseUrgency: true } }).urgency).toBe('see_doctor_soon');
  });
  it('a hint without raiseUrgency changes nothing, and it never lowers an emergency', () => {
    expect(assessWound({ ...base, photoHint: { raiseUrgency: false } }).urgency).toBe('home_care');
    expect(assessWound({ cause: 'stab', photoHint: { raiseUrgency: false } }).urgency).toBe('emergency');
  });
});
