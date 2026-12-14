import { describe, expect, it } from 'vitest';

import { formatPrice, formatWholePrice } from './format';

describe('formatWholePrice', () => {
  it('saca los centavos de un precio redondo y deja los demás', () => {
    expect(formatWholePrice(9900, 'USD', 'es', 'AR')).not.toMatch(/,00/);
    expect(formatWholePrice(9900, 'USD', 'es', 'AR')).toMatch(/99/);
    expect(formatWholePrice(9900, 'USD', 'en', 'US')).not.toMatch(/\.00/);
    expect(formatWholePrice(990, 'USD', 'es', 'AR')).toBe(formatPrice(990, 'USD', 'es', 'AR'));
  });
});
