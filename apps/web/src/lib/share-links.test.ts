import { describe, expect, it } from 'vitest';

import {
  shareUrl,
  shortLinkDestination,
  shortLinkLabel,
  shortLinkMatch,
  shortLinkPiece,
} from './share-links';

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

  it('storynido.com/tiktok lleva al personaje gratis con TikTok como fuente (DECISIONS 392)', () => {
    expect(shortLinkMatch('/TikTok/')).toEqual({
      piece: 'character',
      source: 'tiktok',
      medium: 'video',
    });
    expect(shortLinkMatch('/gratis')).toEqual({
      piece: 'character',
      source: 'imagen',
      medium: 'share',
    });
    expect(shortLinkMatch('/es/tiktok')).toBeNull();
    expect(shortLinkDestination('character', '/es/personaje-gratis', 'tiktok', 'video')).toEqual({
      pathname: '/es/personaje-gratis',
      search: '?utm_source=tiktok&utm_medium=video&utm_campaign=personaje',
    });
  });

  it('storynido.com/ig es el link de la bio de Instagram, contado como Instagram', () => {
    expect(shortLinkMatch('/ig')).toEqual({ piece: 'reyes', source: 'instagram', medium: 'bio' });
    expect(shortLinkDestination('reyes', '/es/personaje-gratis', 'instagram', 'bio')).toEqual({
      pathname: '/es/personaje-gratis',
      search: '?carta=reyes&utm_source=instagram&utm_medium=bio&utm_campaign=carta-reyes',
    });
  });

  it('la carta de los Reyes abre el personaje gratis en modo carta (DECISIONS 403)', () => {
    expect(shortLinkPiece('/reyes')).toBe('reyes');
    expect(shortLinkPiece('/reis')).toBe('reyes');
    expect(shortLinkLabel('reyes', 'es')).toBe('storynido.com/reyes');
    expect(shortLinkDestination('reyes', '/es/personaje-gratis')).toEqual({
      pathname: '/es/personaje-gratis',
      search: '?carta=reyes&utm_source=imagen&utm_medium=share&utm_campaign=carta-reyes',
    });
    expect(shareUrl('reyes', '/es/personaje-gratis', 'menu', 'https://storynido.com')).toBe(
      'https://storynido.com/es/personaje-gratis?carta=reyes&utm_source=whatsapp&utm_medium=share&utm_campaign=carta-reyes&utm_content=menu',
    );
  });
});
