import { describe, expect, it } from 'vitest';

import {
  latestPreviews,
  storyExamples,
  showcaseKindOf,
  showcaseReasons,
  type ShowcaseCandidate,
} from './showcase';

const good: ShowcaseCandidate = {
  caseId: 'pro-sonido-3',
  goldenIds: ['pro-sonido-3', 'fam-mama-5'],
  title: 'Abril y el sonido escondido',
  pages: ['Abril escucha a los pájaros.', 'Sss, dice el viento.'],
  clauses: { closed_cast: 'pass', same_outfit: 'repaired', exact_refrain: 'soft' },
  panel: { score: 4, errors: [], buyer: { verdict: 'compra' } },
};

describe('libros de ejemplo de la mesa (DECISIONS 348)', () => {
  it('califica con nota 4, el comprador lo compra y sin fallas duras', () => {
    expect(showcaseReasons(good)).toEqual([]);
  });

  it('solo libros del golden set', () => {
    expect(showcaseReasons({ ...good, caseId: 'pedido-real' })).toContain('no es del golden set');
  });

  it('pide nota 4 o más y que el comprador lo compre', () => {
    const low = showcaseReasons({
      ...good,
      panel: { score: 3, errors: [], buyer: { verdict: 'duda' } },
    });
    expect(low).toEqual(['nota de la mesa 3 (mínimo 4)', 'el comprador no lo compraría (duda)']);
  });

  it('una falla dura del contrato o una mesa incompleta lo dejan afuera', () => {
    expect(showcaseReasons({ ...good, clauses: { ...good.clauses, no_touch: 'fail' } })).toEqual([
      'fallas duras: no_touch',
    ]);
    expect(
      showcaseReasons({
        ...good,
        panel: { score: 4, errors: ['continuidad: timeout'], buyer: { verdict: 'compra' } },
      }),
    ).toEqual(['la mesa no terminó (un juez falló)']);
    expect(showcaseReasons({ ...good, panel: null })).toContain('no pasó por la mesa de jueces');
  });

  it('nunca el libro de Angelica (DECISIONS 253)', () => {
    expect(showcaseReasons({ ...good, title: 'Angélica y el sonido escondido' })).toContain(
      'nombra a una persona real (DECISIONS 253)',
    );
  });
});

describe('primeras páginas de cada cuento (DECISIONS 405)', () => {
  it('un libro guardado sin tipo es un libro completo', () => {
    expect(showcaseKindOf({})).toBe('book');
    expect(showcaseKindOf({ kind: 'preview' })).toBe('preview');
  });

  it('quedan las más recientes de cada cuento, la primera aprobada primero', () => {
    const item = (id: string, storySlug: string, at: number | null) => ({
      id,
      book: { storySlug, reviewedAt: at === null ? null : new Date(at) },
    });
    const items = [
      item('a1', 'dentista', 1),
      item('a2', 'dentista', 4),
      item('b1', 'panal', null),
      item('a3', 'dentista', 2),
      item('a4', 'dentista', 3),
    ];
    expect(latestPreviews(items, 1).map((entry) => entry.id)).toEqual(['a2', 'b1']);
    expect(latestPreviews(items).map((entry) => entry.id)).toEqual(['a3', 'a4', 'a2', 'b1']);
  });
});

describe('libros completos en la ficha del cuento (DECISIONS 406)', () => {
  const item = (
    id: string,
    storySlug: string,
    childName: string,
    kind: 'book' | 'preview',
    at: number,
  ) => ({ id, book: { kind, storySlug, childName, reviewedAt: new Date(at) } });

  it('el libro completo reemplaza las primeras páginas del mismo chico', () => {
    const items = [
      item('martina-primeras', 'cumple', 'Martina', 'preview', 1),
      item('sofi-primeras', 'travesura', 'Sofi', 'preview', 2),
      item('martina-completo', 'cumple', ' martina ', 'book', 3),
      item('simon-completo', 'estribillo', 'Simón', 'book', 4),
    ];
    expect(storyExamples(items).map((entry) => entry.id)).toEqual([
      'sofi-primeras',
      'martina-completo',
      'simon-completo',
    ]);
  });
});
