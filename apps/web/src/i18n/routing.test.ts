import { describe, expect, it } from 'vitest';

import { routing } from './routing';

describe('routing', () => {
  // DECISIONS 362: el hreflang de la cabecera Link ponía el slug de un idioma en otro (404 en Google).
  it('no manda la cabecera Link con hreflang (va en el <head> de cada página)', () => {
    expect(routing.alternateLinks).toBe(false);
  });
});
