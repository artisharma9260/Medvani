import { describe, it, expect } from 'vitest';
import { mergeParsed } from './ocrService';
import { parseMedicineText } from './medicineParser';

const NOW = new Date('2026-11-28');

describe('merging several OCR attempts', () => {
  it('keeps a readable expiry date even if the best attempt could not read it', () => {
    const best = parseMedicineText('DOLO 650\nExp: 08/ea ce', NOW);       // unreadable here
    const other = parseMedicineText('Batch T25018 Exp: 08/2027', NOW);    // readable in another attempt
    const merged = mergeParsed([best, other], 0);
    expect(merged.expiry).toMatchObject({ text: '08/2027' });
  });
  it('combines medicines found in different attempts, once each', () => {
    const a = parseMedicineText('Tab. Azithral 500 mg 1-0-0', NOW);
    const b = parseMedicineText('Tab. Azithral 500\nTab. Dolo 650 1-1-1', NOW);
    const merged = mergeParsed([a, b], 0);
    expect(merged.items.map((i) => i.medicine)).toEqual(['Azithral', 'Dolo']);
  });
});

describe('ingredients found without their brand', () => {
  it('become part of the brand composition, not extra medicines', () => {
    const withBrand = parseMedicineText('Augmentin 625 Duo', NOW);
    const noBrand = parseMedicineText('Amoxycillin 500 mg + Clavulanic Acid 125 mg', NOW);
    const merged = mergeParsed([withBrand, noBrand], 0);
    expect(merged.items.map((i) => i.medicine)).toEqual(['Augmentin']);
    expect(merged.items[0].composition.map((c) => c.generic)).toContain('Clavulanic acid');
  });
});

describe('short names with a dropped letter', () => {
  it('reads "dol 650" as Dolo but ignores ordinary words', () => {
    expect(parseMedicineText('dol a 5 650').items[0].medicine).toBe('Dolo');
    expect(parseMedicineText('He ate rice. Pan fried.').items).toEqual([]);
  });
});
