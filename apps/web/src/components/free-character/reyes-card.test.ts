import { describe, expect, it } from 'vitest';

import { inReyesSeason, reyesFileName, wrapLines } from './reyes-card';

describe('carta de los Reyes gratis (DECISIONS 403)', () => {
  it('la temporada va del 1 de diciembre al 6 de enero', () => {
    expect(inReyesSeason(new Date(2026, 11, 1))).toBe(true);
    expect(inReyesSeason(new Date(2026, 11, 24))).toBe(true);
    expect(inReyesSeason(new Date(2027, 0, 6))).toBe(true);
    expect(inReyesSeason(new Date(2027, 0, 7))).toBe(false);
    expect(inReyesSeason(new Date(2026, 10, 30))).toBe(false);
  });

  it('parte la carta en líneas que entran en el papel', () => {
    const measure = (value: string) => value.length;
    expect(wrapLines('uno dos tres cuatro', 8, measure)).toEqual(['uno dos', 'tres', 'cuatro']);
    expect(wrapLines('palabramuylarga corta', 5, measure)).toEqual(['palabramuylarga', 'corta']);
    expect(wrapLines('  ', 10, measure)).toEqual([]);
  });

  it('el archivo se llama con el nombre, sin tildes ni espacios', () => {
    expect(reyesFileName('Sofía')).toBe('carta-reyes-sofia.png');
    expect(reyesFileName(null)).toBe('carta-reyes.png');
  });
});
