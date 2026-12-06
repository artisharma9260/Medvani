import { describe, it, expect } from 'vitest';
import { parseMedicineText, getSchedule, parseExpiry, findInLine, searchMedicines, parseDoseText } from './medicineParser';

describe('parseMedicineText', () => {
  it('parses a typical prescription line', () => {
    const r = parseMedicineText('Rx\nTAB PARACETAMOL 500MG\nDosage: 1-0-1 After Food\nDuration: 3 Days');
    expect(r.medicine.toLowerCase()).toBe('paracetamol');
    expect(r.dosage).toContain('1-0-1');
    expect(r.timing).toContain('After food');
    expect(r.strength.toLowerCase()).toBe('500mg');
    expect(r.duration).toBe('3 Days');
    expect(r.recognised).toBe(true);
  });

  it('returns null (never invented values) when nothing is found', () => {
    const r = parseMedicineText('Store in a cool dry place. Keep away from children.');
    expect(r.medicine).toBeNull();
    expect(r.dosage).toBeNull();
    expect(r.strength).toBeNull();
    expect(r.duration).toBeNull();
    expect(r.recognised).toBe(false);
    expect(r.instructionHi).toBe('');
  });

  it('picks up an unknown brand name after a form prefix', () => {
    const r = parseMedicineText('TAB. Zyncet 10mg\n0-0-1');
    expect(r.medicine).toBe('Zyncet');
    expect(r.dosage).toContain('0-0-1');
  });

  it('understands dosing abbreviations', () => {
    expect(parseMedicineText('CAP Omez BD').dosage).toContain('Twice daily');
    expect(parseMedicineText('TAB Dolo 650 TDS').dosage).toContain('Three times daily');
  });

  it('does not mistake a date for a dosage code', () => {
    const r = parseMedicineText('Exp 12-10-2025  Mfg 03-04-2024');
    expect(r.dosage).toBeNull();
  });

  it('does not add duration or strength that is not on the label', () => {
    const r = parseMedicineText('TAB PAN-40 1-0-0 empty stomach');
    expect(r.duration).toBeNull();
    expect(r.timing).toContain('Empty stomach');
    expect(r.medicine).toMatch(/pan/i);
  });
});

describe('getSchedule', () => {
  it('reads morning / afternoon / night counts', () => {
    expect(getSchedule('1-0-1 (सुबह-रात)')).toEqual({ morning: 1, afternoon: 0, night: 1 });
    expect(getSchedule('0-1-0')).toEqual({ morning: 0, afternoon: 1, night: 0 });
    expect(getSchedule('2-1-2')).toEqual({ morning: 2, afternoon: 1, night: 2 });
  });
  it('returns null when there is no dose code', () => {
    expect(getSchedule('Twice daily')).toBeNull();
    expect(getSchedule(null)).toBeNull();
  });
});

const NOW = new Date('2026-11-28');

describe('several medicines on one prescription', () => {
  const rx = 'Dr. A. Kumar Reg. No. 48213\nTab. Azithral 500 mg 1-0-0 x 3 days\nTab. Pan 40 1-0-0 before breakfast x 7 days\nTab. Dolo 650 1-1-1 SOS for fever\nSyp Ascoril 5 ml TDS';
  it('reads every medicine with its own dose', () => {
    const r = parseMedicineText(rx, NOW);
    expect(r.items.map((i) => i.medicine)).toEqual(['Azithral', 'Pan', 'Dolo', 'Ascoril']);
    expect(r.items[0].dosage).toContain('1-0-0');
    expect(r.items[0].duration).toBe('3 days');
    expect(r.items[1].strength).toBe('40');
    expect(r.items[2].dosage).toContain('1-1-1');
    expect(r.items[3].dosage).toContain('Three times daily');
  });
  it('does not mistake a doctor name or registration number for a medicine', () => {
    expect(parseMedicineText('Dr. Pan Kumar  Reg. No. 48213  Clinic Hours 9-5', NOW).items).toEqual([]);
  });
});

describe('strips and boxes', () => {
  it('reads brand, composition and expiry from a strip', () => {
    const r = parseMedicineText('DOLO 650\nEach uncoated tablet contains:\nParacetamol IP 650 mg\nBatch No: T25018 Exp: 08/2027', NOW);
    expect(r.items).toHaveLength(1);
    expect(r.items[0].medicine.toLowerCase()).toBe('dolo');
    expect(r.items[0].composition).toEqual([{ generic: 'Paracetamol', strength: '650 mg' }]);
    expect(r.expiry).toMatchObject({ text: '08/2027', expired: false });
  });
  it('flags an expired medicine', () => {
    expect(parseExpiry('EXP. Mar 2025', NOW)).toMatchObject({ text: '03/2025', expired: true });
    expect(parseExpiry('Exp: 03/25', NOW)).toMatchObject({ expired: true });
  });
  it('repairs common OCR slips in the date but marks them uncertain', () => {
    expect(parseExpiry('exp: 88/2027', NOW)).toMatchObject({ text: '08/2027', uncertain: true });
    expect(parseExpiry('exp: 03/2625', NOW)).toMatchObject({ text: '03/2025', uncertain: true, expired: true });
  });
  it('says so when the date cannot be read, instead of guessing', () => {
    expect(parseExpiry('exp: 08/ea ce', NOW)).toMatchObject({ unreadable: true });
    expect(parseExpiry('exp: 05/297', NOW)).toMatchObject({ unreadable: true });
  });
});

describe('OCR mistakes in medicine names and doses', () => {
  it('matches names misread as Tab.doi0650 / dol / Paracetmol', () => {
    expect(parseMedicineText('tab.doi0650 1-1-1').items[0].medicine).toBe('Dolo');
    expect(parseMedicineText('Tab dol 650 BD').items[0].medicine).toBe('Dolo');
    expect(parseMedicineText('Tab Paracetmol 500mg').items[0].medicine.toLowerCase()).toContain('paracet');
  });
  it('reads doses written with OCR slips', () => {
    expect(parseMedicineText('Tab. Dolo 650 l-O-l').items[0].dosage).toContain('1-0-1');
    expect(parseMedicineText('Tab. Dolo 650 1+0+1').items[0].dosage).toContain('1-0-1');
  });
  it('suggests medicines for the type-the-name box', () => {
    expect(searchMedicines('azit')[0].name).toBe('Azithral');
    expect(searchMedicines('amox').map((m) => m.name)).toContain('Amoxicillin');
    expect(searchMedicines('x')).toEqual([]);
  });
});

describe('never show a wrong strength', () => {
  it('ignores a number glued to a letter (a misread "500 mg")', () => {
    const r = parseMedicineText('Paracetamol IP s00 mg', NOW);
    expect(r.items[0].strength).toBeNull();
  });
  it('still reads normal strengths', () => {
    expect(parseMedicineText('Tab Azithral 500mg 1-0-0', NOW).items[0].strength).toBe('500mg');
    expect(parseMedicineText('Syp Ascoril 5 ml TDS', NOW).items[0].strength).toBe('5 ml');
  });
});

describe('typed doses (handwritten prescriptions)', () => {
  it('understands doses typed by hand', () => {
    expect(parseDoseText('1-0-1')).toContain('1-0-1');
    expect(parseDoseText('1+1+1')).toContain('1-1-1');
    expect(parseDoseText('BD')).toContain('Twice daily');
    expect(parseDoseText('twice daily')).toMatch(/twice/i);
  });
  it('returns null for empty or unclear text', () => {
    expect(parseDoseText('')).toBeNull();
    expect(parseDoseText('hello')).toBeNull();
    expect(parseDoseText('0-0-0')).toBeNull();
  });
});
