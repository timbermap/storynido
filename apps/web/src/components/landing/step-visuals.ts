import type { StepVisualSpec } from './step-visual';

/**
 * Imágenes de los pasos por línea (todas de muestra; ver StepVisual). Producto, no escenas, y sin
 * repetir las tapas del hero ni de «¿Para quién es?» en la misma página (DECISIONS 376).
 */

/** Familias, home y Cómo funciona: foto → personaje, la aventura, el ebook en el celular. */
export const FAMILY_STEP_VISUALS: StepVisualSpec[] = [
  { kind: 'transform' },
  {
    kind: 'covers',
    covers: [
      '/samples/la-academia-de-dragones.webp',
      '/samples/el-tesoro-de-la-isla.webp',
      '/samples/gol-de-campeon.webp',
    ],
  },
  { kind: 'art', art: 'ebook-phone' },
];

/** Celebraciones: la ocasión, la muestra (invitación) y el kit para imprimir. */
export const EVENT_STEP_VISUALS: StepVisualSpec[] = [
  {
    kind: 'covers',
    covers: [
      '/samples/mi-primera-comunion.webp',
      '/samples/feliz-cumpleanos.webp',
      '/samples/mi-graduacion.webp',
    ],
  },
  { kind: 'art', art: 'party-sample' },
  { kind: 'art', art: 'kit-download' },
];

/** Profesionales: quien acompaña, las colecciones y un cuento por niño (lista de alias). */
export const PROFESSIONAL_STEP_VISUALS: StepVisualSpec[] = [
  { kind: 'art', art: 'pro-account' },
  {
    kind: 'covers',
    covers: [
      '/samples/chau-panal-pro.webp',
      '/samples/mi-primer-dia-de-clases-pro.webp',
      '/samples/hermano-mayor-pro.webp',
    ],
  },
  { kind: 'art', art: 'pro-alias' },
];
