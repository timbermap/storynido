import { describe, expect, it } from 'vitest';

import { encodeKey } from '../traffic/classify';
import { buildWeeklyFunnel, mondayOf } from './funnel';

const at = (day: string) => new Date(`${day}T12:00:00Z`);

describe('mondayOf', () => {
  it('lleva cualquier día a su lunes (UTC)', () => {
    expect(mondayOf(at('2026-12-07')).toISOString().slice(0, 10)).toBe('2026-12-07');
    expect(mondayOf(at('2026-12-13')).toISOString().slice(0, 10)).toBe('2026-12-07');
    expect(mondayOf(at('2026-12-06')).toISOString().slice(0, 10)).toBe('2026-11-30');
  });
});

describe('embudo semanal limpio (DECISIONS 391)', () => {
  const report = buildWeeklyFunnel({
    now: at('2026-12-09'),
    weeks: 2,
    days: [
      {
        day: '2026-12-01',
        entries: 10,
        robots: 40,
        internal: 6,
        campaigns: {
          [encodeKey('whatsapp/share/personaje')]: 3,
          [encodeKey('imagen/share/invitacion-gratis')]: 1,
          [encodeKey('instagram/social/verano')]: 2,
        },
        contents: { [encodeKey('whatsapp/menu')]: 2, [encodeKey('instagram/reel-1')]: 2 },
      },
      { day: '2026-12-08', entries: 4 },
    ],
    // Sebas: su cuenta y la sesión anónima con la que probó el personaje.
    internalUids: new Set(['sebas']),
    merges: new Map([
      ['anon-sebas', 'sebas'],
      ['anon-ana', 'ana'],
    ]),
    usage: [
      { ownerUid: 'anon-ana', at: at('2026-12-01'), free: true, preview: false },
      { ownerUid: 'anon-ana', at: at('2026-12-02'), free: true, preview: false },
      { ownerUid: 'anon-sebas', at: at('2026-12-02'), free: true, preview: false },
      { ownerUid: 'anon-bot', at: at('2026-12-03'), free: true, preview: false },
      { ownerUid: 'ana', at: at('2026-12-04'), free: false, preview: true },
      { ownerUid: 'sebas', at: at('2026-12-04'), free: false, preview: true },
      // Antes del período: no cuenta.
      { ownerUid: 'ana', at: at('2026-11-20'), free: false, preview: true },
    ],
    signups: [
      { uid: 'ana', at: at('2026-12-03') },
      { uid: 'sebas', at: at('2026-12-03') },
    ],
    orders: [
      { ownerUid: 'ana', at: at('2026-12-08') },
      { ownerUid: 'sebas', at: at('2026-12-08') },
    ],
  });

  it('la semana más nueva va primero y se marca en curso', () => {
    expect(report.weeks.map((week) => [week.start, week.partial])).toEqual([
      ['2026-12-07', true],
      ['2026-11-30', false],
    ]);
  });

  it('cuenta personas, une la sesión anónima con su cuenta y saca lo propio', () => {
    const [current, previous] = report.weeks;
    expect(previous).toMatchObject({
      visits: 10,
      sharedVisits: 4,
      freeCharacters: 2,
      signups: 1,
      previews: 1,
      purchases: 0,
      excluded: { robots: 40, internalViews: 6, internalPeople: 1 },
    });
    expect(current).toMatchObject({ visits: 4, purchases: 1 });
    expect(current?.excluded.internalPeople).toBe(1);
  });

  it('separa lo compartido por pieza, red y canal', () => {
    expect(report.shared).toEqual([
      { key: 'personaje · whatsapp', entries: 3 },
      { key: 'canal · menu', entries: 2 },
      { key: 'invitacion-gratis · imagen', entries: 1 },
    ]);
  });
});
