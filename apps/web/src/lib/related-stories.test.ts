import { describe, expect, it } from 'vitest';

import type { PublicStory } from '@storynido/shared';

import { relatedStories } from './related-stories';

const story = (slug: string, tags: string[], ageMin: number, ageMax: number) =>
  ({ slug, tags, ageMin, ageMax }) as PublicStory;

describe('relatedStories', () => {
  const current = story('espacio', ['space', 'science'], 4, 6);

  it('prefiere los que comparten etiquetas y deja afuera el mismo cuento', () => {
    const result = relatedStories(current, [
      current,
      story('mar', ['animals'], 4, 6),
      story('cohete', ['space'], 7, 9),
      story('planetas', ['space', 'science'], 3, 5),
    ]);
    expect(result.map((item) => item.slug)).toEqual(['planetas', 'cohete', 'mar']);
  });

  it('no sugiere cuentos sin nada en común', () => {
    expect(relatedStories(current, [story('bebes', ['moments'], 0, 2)])).toEqual([]);
  });

  it('corta en el límite', () => {
    const many = Array.from({ length: 8 }, (_, i) => story(`s${i}`, ['space'], 4, 6));
    expect(relatedStories(current, many)).toHaveLength(4);
  });
});
