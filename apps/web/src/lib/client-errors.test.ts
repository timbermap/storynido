import { describe, expect, it } from 'vitest';

import { clean, isKnownNoise } from './client-errors';

describe('limpieza de errores del navegador', () => {
  it('quita correos, parámetros de búsqueda e ids largos', () => {
    const text =
      'Falló ana@correo.com en https://x.com/es/pedido/AbCdEfGhIjKlMnOpQrSt?token=abc#frag';
    const cleaned = clean(text);
    expect(cleaned).not.toContain('ana@correo.com');
    expect(cleaned).not.toContain('token=abc');
    expect(cleaned).not.toContain('AbCdEfGhIjKlMnOpQrSt');
  });

  it('deja intacto un mensaje común', () => {
    expect(clean('Cannot read properties of undefined')).toBe(
      'Cannot read properties of undefined',
    );
  });
});

describe('avisos de terceros que no se reportan', () => {
  it('ignora el aviso de reCAPTCHA ya dibujado y deja pasar el resto', () => {
    expect(isKnownNoise(new Error('reCAPTCHA has already been rendered in this element'))).toBe(
      true,
    );
    expect(isKnownNoise(new Error('window.requestIdleCallback is not a function'))).toBe(false);
  });
});
