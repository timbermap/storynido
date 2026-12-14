/**
 * Libros de ejemplo aprobados por la mesa (DECISIONS 348, 26 nov 2026, Sebas: «los cuentos que
 * pasan la mesa, convendría ponerlos en algún lugar de ejemplo?»).
 *
 * - Solo libros del golden set (eval:pedidos): chicos inventados, nunca fotos ni datos reales y
 *   nunca el libro de Angelica (DECISIONS 253).
 * - Califica con nota de la mesa 4 o más, el comprador lo compraría y sin fallas duras del
 *   contrato del pedido. Se muestra tal cual salió, sin retoques.
 * - Sebas aprueba cada libro en el admin antes de publicarlo.
 * - La sección («Así queda un libro real») queda oculta hasta tener SHOWCASE_MIN_BOOKS aprobados
 *   en ese idioma.
 *
 * Primeras páginas (DECISIONS 405, 14 dic 2026, Sebas: «para los cuentos que tenemos armados, no
 * convendría poner un visor de vista previa?»): el mismo libro de ejemplo, pero solo la tapa y las
 * primeras PREVIEW_PAGES páginas de cada cuento del catálogo, con un chico inventado del elenco de
 * marca. Pasa por las mismas reglas y la misma aprobación; se ve en la ficha de su cuento sin
 * esperar a otros libros (no cuenta para SHOWCASE_MIN_BOOKS) y el resto del libro va bloqueado.
 */
import { z } from 'zod';

import { localeSchema } from '../i18n';
import { channelSchema } from './channels';

/** Libros aprobados que hacen falta para abrir la sección en un idioma. */
export const SHOWCASE_MIN_BOOKS = 3;
/** Nota mínima de la mesa (la del juez más bajo, de 1 a 5). */
export const SHOWCASE_MIN_SCORE = 4;

/** Páginas del cuento que se dibujan para «Hojeá las primeras páginas». */
export const PREVIEW_PAGES = 4;
/** Con menos páginas dibujadas no hay nada que hojear: no se sube. */
export const PREVIEW_MIN_PAGES = 3;

/** Libro completo («Así queda un libro real») o solo sus primeras páginas (ficha del cuento). */
export const SHOWCASE_KINDS = ['book', 'preview'] as const;
export const showcaseKindSchema = z.enum(SHOWCASE_KINDS);
export type ShowcaseKind = z.infer<typeof showcaseKindSchema>;

export const SHOWCASE_STATUSES = ['pending', 'approved', 'rejected'] as const;
export const showcaseStatusSchema = z.enum(SHOWCASE_STATUSES);
export type ShowcaseStatus = z.infer<typeof showcaseStatusSchema>;

/** Nombre de un archivo del libro en Storage (assets/showcase/{id}/…). */
export const SHOWCASE_FILE_PATTERN = /^(tapa|pagina-\d{1,2})\.webp$/;
export const showcaseFilePath = (id: string, file: string) => `showcase/${id}/${file}`;

export const showcasePanelSchema = z.object({
  /** Nota de la mesa: la del juez más bajo. */
  score: z.number().nullable(),
  weakest: z.string().nullable(),
  /** Veredicto del comprador. */
  verdict: z.enum(['compra', 'duda', 'no']).nullable(),
  buy: z.number().nullable(),
  /** Nota de cada juez (comprador, continuidad, chico, profesional). */
  judges: z.record(z.string(), z.number()),
  /** Lo que le encantó al comprador. */
  loved: z.array(z.string()),
});
export type ShowcasePanel = z.infer<typeof showcasePanelSchema>;

/** showcaseBooks/{id}: un libro del golden set candidato a ejemplo público (solo servidor). */
export const showcaseBookSchema = z.object({
  /** Los libros subidos antes del 14 dic no lo traen: son libros completos. */
  kind: showcaseKindSchema.default('book'),
  storySlug: z.string(),
  channel: channelSchema,
  locale: localeSchema,
  title: z.string(),
  /** Nombre inventado del protagonista (va grande en la tapa). */
  childName: z.string(),
  age: z.number().int(),
  styleSlug: z.string(),
  /** Archivos en Storage: la tapa y las páginas armadas, como las ve el cliente. */
  cover: z.string(),
  pages: z.array(z.object({ file: z.string(), text: z.string() })),
  /** Primeras páginas: cuántas páginas tiene el cuento entero (las demás van bloqueadas). */
  totalPages: z.number().int().nullish(),
  /** Lo que contó la familia (la travesura de «El día que…», DECISIONS 402), si el cuento lo pide. */
  anecdote: z.string().nullish(),
  panel: showcasePanelSchema,
  /** De qué corrida del golden set salió. */
  source: z.object({
    report: z.string(),
    caseId: z.string(),
    run: z.number().int(),
    arm: z.string().nullable(),
  }),
  /** Cumple las reglas para publicarse; si no, por qué (el admin no deja aprobarlo). */
  eligible: z.boolean(),
  reasons: z.array(z.string()),
  status: showcaseStatusSchema,
  reviewedBy: z.string().nullable(),
  reviewedAt: z.date().nullable(),
  createdAt: z.date(),
});
export type ShowcaseBook = z.infer<typeof showcaseBookSchema>;

/** El tipo de un libro guardado (los anteriores al 14 dic no lo traen). */
export const showcaseKindOf = (book: { kind?: ShowcaseKind | null }): ShowcaseKind =>
  book.kind ?? 'book';

/** Ejemplos de primeras páginas que se ofrecen por cuento (p. ej. dos travesuras distintas). */
export const PREVIEW_MAX_PER_STORY = 3;

/**
 * Las primeras páginas aprobadas de cada cuento: las `perStory` más recientes, y entre ellas la que
 * se aprobó primero va primero. `items` ya viene filtrado por idioma y por aprobado.
 */
export function latestPreviews<T extends { book: { storySlug: string; reviewedAt: Date | null } }>(
  items: readonly T[],
  perStory = PREVIEW_MAX_PER_STORY,
): T[] {
  const at = (item: T) => item.book.reviewedAt?.getTime() ?? 0;
  const bySlug = new Map<string, T[]>();
  for (const item of items) {
    bySlug.set(item.book.storySlug, [...(bySlug.get(item.book.storySlug) ?? []), item]);
  }
  return [...bySlug.values()].flatMap((group) =>
    [...group]
      .sort((a, b) => at(b) - at(a))
      .slice(0, perStory)
      .sort((a, b) => at(a) - at(b)),
  );
}

/**
 * Los ejemplos de la ficha de cada cuento (DECISIONS 406): las primeras páginas y también los libros
 * completos aprobados de ese cuento, que terminan en «Así termina el cuento». Si el mismo chico tiene
 * las dos versiones, queda el libro completo. Después, las `perStory` más recientes por cuento.
 */
export function storyExamples<
  T extends {
    book: {
      kind?: ShowcaseKind | null;
      storySlug: string;
      childName: string;
      reviewedAt: Date | null;
    };
  },
>(items: readonly T[], perStory = PREVIEW_MAX_PER_STORY): T[] {
  const key = (item: T) =>
    `${item.book.storySlug}\u0000${item.book.childName.trim().toLowerCase()}`;
  const isFull = (item: T) => showcaseKindOf(item.book) === 'book';
  const full = new Set(items.filter(isFull).map(key));
  return latestPreviews(
    items.filter((item) => isFull(item) || !full.has(key(item))),
    perStory,
  );
}

/** Lo mínimo de una fila de resultados.json de eval:pedidos para decidir si califica. */
export interface ShowcaseCandidate {
  caseId: string;
  /** Ids del golden set (pedidos-cases.ts): solo esos libros pueden mostrarse. */
  goldenIds: readonly string[];
  title: string;
  pages: readonly string[];
  clauses: Readonly<Record<string, string | undefined>>;
  error?: string;
  panel?: {
    score: number | null;
    errors: readonly string[];
    buyer?: { verdict: string } | undefined;
  } | null;
}

/** Nombres que nunca se publican (DECISIONS 253: el libro de una nena real). */
const NEVER_SHOWN = /ang[eé]lica/i;

/** Por qué un libro no puede ser ejemplo público; vacío si califica. */
export function showcaseReasons(row: ShowcaseCandidate): string[] {
  const reasons: string[] = [];
  if (!row.goldenIds.includes(row.caseId)) reasons.push('no es del golden set');
  if (row.error) reasons.push(`la corrida falló: ${row.error.slice(0, 80)}`);
  if ([row.title, ...row.pages].some((text) => NEVER_SHOWN.test(text))) {
    reasons.push('nombra a una persona real (DECISIONS 253)');
  }
  const panel = row.panel;
  if (!panel) {
    reasons.push('no pasó por la mesa de jueces');
  } else {
    if (panel.errors.length > 0) reasons.push('la mesa no terminó (un juez falló)');
    if (panel.score === null || panel.score < SHOWCASE_MIN_SCORE) {
      reasons.push(
        `nota de la mesa ${panel.score === null ? '-' : String(panel.score)} (mínimo ${String(SHOWCASE_MIN_SCORE)})`,
      );
    }
    if (panel.buyer?.verdict !== 'compra') {
      reasons.push(`el comprador no lo compraría (${panel.buyer?.verdict ?? 'sin veredicto'})`);
    }
  }
  const failed = Object.entries(row.clauses)
    .filter(([, verdict]) => verdict === 'fail')
    .map(([clause]) => clause);
  if (failed.length > 0) reasons.push(`fallas duras: ${failed.join(', ')}`);
  return reasons;
}
