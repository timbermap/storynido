import { describe, expect, it } from 'vitest';

import { LOCALES } from '@storynido/shared';

import { PERSONA_KEYS, PERSONA_SLUGS, personaFromAnySlug } from './professional-personas';

describe('personaFromAnySlug', () => {
  it('encuentra al profesional con el slug de cualquier idioma (redirige en vez de 404)', () => {
    expect(personaFromAnySlug('pediatricians')).toBe('pediatrics');
    expect(personaFromAnySlug('fonoaudiologia')).toBe('speech');
    expect(personaFromAnySlug('occupational-therapists')).toBe('occupational');
    expect(personaFromAnySlug('professores')).toBe('teachers');
  });

  it('cada slug apunta a un solo profesional en todos los idiomas', () => {
    for (const locale of LOCALES) {
      for (const key of PERSONA_KEYS) {
        expect(personaFromAnySlug(PERSONA_SLUGS[locale][key])).toBe(key);
      }
    }
  });

  it('un slug desconocido sigue siendo 404', () => {
    expect(personaFromAnySlug('nada')).toBeNull();
  });
});
