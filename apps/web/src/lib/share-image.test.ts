import { afterEach, describe, expect, it, vi } from 'vitest';

import { copyImage, openWhatsApp, whatsAppUrl } from './share-image';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('compartir la imagen en la compu (DECISIONS 390)', () => {
  it('WhatsApp con texto elige el chat con el mensaje escrito; sin texto, WhatsApp Web', () => {
    expect(whatsAppUrl('Mirá: https://storynido.com/es?a=1&b=2')).toBe(
      'https://wa.me/?text=Mir%C3%A1%3A%20https%3A%2F%2Fstorynido.com%2Fes%3Fa%3D1%26b%3D2',
    );
    expect(whatsAppUrl()).toBe('https://web.whatsapp.com/');
  });

  it('copia la imagen como PNG aunque llegue como promesa', async () => {
    const write = vi.fn(() => Promise.resolve());
    class FakeItem {
      constructor(public items: Record<string, Promise<Blob>>) {}
    }
    vi.stubGlobal('ClipboardItem', FakeItem);
    vi.stubGlobal('navigator', { clipboard: { write } });
    const ok = await copyImage(Promise.resolve(new Blob(['x'], { type: 'image/png' })));
    expect(ok).toBe(true);
    const [[item]] = write.mock.calls as unknown as [[FakeItem[]]];
    expect(await item[0]?.items['image/png']).toBeInstanceOf(Blob);
  });

  it('sin portapapeles de imágenes avisa que no pudo (y la web baja el archivo)', async () => {
    vi.stubGlobal('navigator', {});
    expect(await copyImage(new Blob(['x']))).toBe(false);
  });

  it('si el navegador bloquea la pestaña, lo dice', () => {
    vi.stubGlobal('window', { open: () => null });
    expect(openWhatsApp('hola')).toBe(false);
    const tab = { opener: {} as unknown };
    vi.stubGlobal('window', { open: () => tab });
    expect(openWhatsApp('hola')).toBe(true);
    expect(tab.opener).toBeNull();
  });
});
