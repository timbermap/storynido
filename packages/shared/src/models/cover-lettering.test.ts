import { describe, expect, it } from 'vitest';

import { LETTER_JITTER, coverTitleParts, letterJitter, splitCoverTitle } from './cover-lettering';

describe('letra a mano de las portadas', () => {
  it('el mismo nombre da siempre el mismo giro (muestra y libro iguales), sin importar mayúsculas', () => {
    expect(letterJitter('Sebas')).toEqual(letterJitter('Sebas'));
    expect(letterJitter('SEBAS').map((l) => l.rotate)).toEqual(
      letterJitter('sebas').map((l) => l.rotate),
    );
    expect(letterJitter('Sebas')).not.toEqual(letterJitter('Lucía'));
  });

  it('giros de ±5° y desplazamientos de ±4 %, y los espacios derechos', () => {
    for (const letter of letterJitter('María José Ñandú')) {
      expect(Math.abs(letter.rotate)).toBeLessThanOrEqual(LETTER_JITTER.maxRotateDeg);
      expect(Math.abs(letter.shift)).toBeLessThanOrEqual(LETTER_JITTER.maxShift);
      if (letter.char === ' ') expect(letter).toEqual({ char: ' ', rotate: 0, shift: 0 });
    }
  });

  it('parte el título alrededor del nombre, con tildes y sin importar mayúsculas', () => {
    expect(splitCoverTitle('La gran aventura espacial de Tomás', 'tomás')).toEqual({
      before: 'La gran aventura espacial de',
      name: 'Tomás',
      after: '',
    });
    expect(splitCoverTitle('Sebas y el misterio del faro', 'Sebas')).toEqual({
      before: '',
      name: 'Sebas',
      after: 'y el misterio del faro',
    });
    expect(splitCoverTitle('Un cuento sin nombre', 'Lu')).toEqual({
      before: 'Un cuento sin nombre',
      name: '',
      after: '',
    });
  });
});

describe('coverTitleParts', () => {
  it('la coma y el signo final quedan pegados al nombre, nunca al principio de la otra línea', () => {
    expect(coverTitleParts("Sebas, Champion's Goal!", 'Sebas')).toEqual({
      before: '',
      lead: '',
      name: 'Sebas',
      suffix: ',',
      after: "Champion's Goal!",
    });
    expect(coverTitleParts('¡Buenas noches, Lu!', 'Lu')).toEqual({
      before: '¡Buenas noches,',
      lead: '',
      name: 'Lu',
      suffix: '!',
      after: '',
    });
    expect(coverTitleParts("Tom's Big Day", 'Tom')).toMatchObject({
      suffix: "'s",
      after: 'Big Day',
    });
    expect(coverTitleParts('¡Sebas al rescate!', 'Sebas')).toMatchObject({
      before: '',
      lead: '¡',
      after: 'al rescate!',
    });
  });

  it('busca el nombre como palabra entera', () => {
    expect(splitCoverTitle('La luna de Lu', 'Lu')).toEqual({
      before: 'La luna de',
      name: 'Lu',
      after: '',
    });
  });
});
