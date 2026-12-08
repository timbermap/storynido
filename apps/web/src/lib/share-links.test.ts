import { describe, expect, it } from 'vitest';

import { shareUrl, shortLinkDestination, shortLinkLabel, shortLinkPiece } from './share-links';

describe('enlaces medidos de lo compartido (DECISIONS 391)', () => {
  it('el mensaje lleva la campaña de la pieza y el canal', () => {
    expect(shareUrl('character', '/es/personaje-gratis', 'menu', 'https://storynido.com')).toBe(
      'https://storynido.com/es/personaje-gratis?utm_source=whatsapp&utm_medium=share&utm_campaign=personaje&utm_content=menu',
    );
    expect(shareUrl('invitation', '/pt/eventos', 'whatsapp-web', 'https://x.test')).toContain(
      'utm_campaign=invitacion-gratis&utm_content=whatsapp-web',
    );
  });

  it('la dirección corta de la imagen se reconoce en cualquier idioma y lleva «imagen»', () => {
    expect(shortLinkPiece('/gratis')).toBe('character');
    expect(shortLinkPiece('/Free/')).toBe('character');
    expect(shortLinkPiece('/convite')).toBe('invitation');
    expect(shortLinkPiece('/es/gratis')).toBeNull();
    expect(shortLinkLabel('invitation', 'es')).toBe('storynido.com/invitacion');
    expect(shortLinkLabel('character', 'en')).toBe('storynido.com/free');
    expect(shortLinkDestination('character', '/es/personaje-gratis')).toEqual({
      pathname: '/es/personaje-gratis',
      search: '?utm_source=imagen&utm_medium=share&utm_campaign=personaje',
    });
  });
});
