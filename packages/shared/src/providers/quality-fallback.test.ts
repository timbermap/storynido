import { describe, expect, it } from 'vitest';

import { onlyQualityRejection } from './ai';

describe('rechazos solo de calidad (DECISIONS 382)', () => {
  it('letras, zona del título, técnica o manos no tiran la muestra', () => {
    expect(onlyQualityRejection(['text', 'title_zone'])).toBe(true);
    expect(onlyQualityRejection(['Text ', 'deformed', 'style', 'text_zone'])).toBe(true);
  });

  it('seguridad, marcas o categorías desconocidas siguen rechazando', () => {
    expect(onlyQualityRejection(['text', 'violence'])).toBe(false);
    expect(onlyQualityRejection(['blocked_by_safety'])).toBe(false);
    expect(onlyQualityRejection(['real brands'])).toBe(false);
    expect(onlyQualityRejection([])).toBe(false);
  });
});
