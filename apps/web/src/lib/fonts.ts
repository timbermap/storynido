import { Amatic_SC, Andika, Caveat, Figtree, Fraunces, Quicksand } from 'next/font/google';

/**
 * Tipografías de la marca v4 «editorial cálido» (docs/BRAND.md, DECISIONS 374): Fraunces para
 * títulos y logo (fontStorySerif, más abajo), Figtree para la interfaz y los textos, Caveat solo para
 * rótulos cortos. Quicksand queda únicamente para las piezas del producto (texto del cuento de 0 a
 * 6 años, kit de Celebraciones), que tienen que verse igual que el PDF. Se sirven desde el sitio.
 */
export const fontUi = Figtree({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-ui',
  display: 'swap',
});

/** Quicksand: solo dentro del producto (cuento de 0 a 6 y piezas del kit), igual que el PDF. */
export const fontRounded = Quicksand({
  subsets: ['latin'],
  variable: '--font-rounded-face',
  display: 'swap',
});

export const fontScript = Caveat({
  subsets: ['latin'],
  variable: '--font-script-face',
  display: 'swap',
});

/**
 * Títulos sobre las portadas: Amatic SC, letra a mano como en los libros ilustrados (elegida por
 * Sebas el 05/11). La misma del libro impreso y del PDF. Solo se usa en las portadas.
 */
export const fontCover = Amatic_SC({
  weight: '700',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-cover-face',
  display: 'swap',
});

/**
 * Letra del cuento por edad en la vista previa, la misma que el PDF: Andika de 7 a 8 años y
 * Fraunces de 9 en adelante (de 0 a 6 es Quicksand). Fraunces es además la letra de los títulos
 * del sitio y del logo (marca v4).
 */
export const fontStoryReader = Andika({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-story-reader',
  display: 'swap',
});

export const fontStorySerif = Fraunces({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz', 'SOFT'],
  variable: '--font-story-serif',
  display: 'swap',
});
