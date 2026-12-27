import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { composePage, storyFontFile } from './compose-page';

describe('composePage', () => {
  it('encuentra los archivos de las tres letras del cuento', () => {
    expect(storyFontFile('quicksand')).toMatch(/Quicksand\.ttf$/);
    expect(storyFontFile('andika')).toMatch(/Andika-Regular\.ttf$/);
    expect(storyFontFile('fraunces')).toMatch(/Fraunces\.ttf$/);
  });

  it('arma la página con el texto en la franja, del tamaño de la hoja', async () => {
    const art = await sharp({
      create: { width: 1024, height: 768, channels: 3, background: '#6a5acd' },
    })
      .png()
      .toBuffer();
    const page = await composePage(
      art,
      { kind: 'band', side: 'bottom', art: '4:3', fontPt: 24 },
      'Simón intenta estirar su brazo, pero el pozo es muy hondo.',
      { uppercase: false, font: 'quicksand' },
    );
    const meta = await sharp(page).metadata();
    expect([meta.width, meta.height]).toEqual([768, 1024]);
    // Hay tinta en la franja de papel de abajo.
    const { data } = await sharp(page)
      .extract({ left: 0, top: 700, width: 768, height: 200 })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(data.reduce((min, v) => Math.min(min, v), 255)).toBeLessThan(120);
  });
});
