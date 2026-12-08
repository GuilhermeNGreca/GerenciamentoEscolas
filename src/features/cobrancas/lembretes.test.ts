import { expect, it } from 'vitest';

import { tipoDeLembrete } from './lembretes';

it('tipoDeLembrete: 1 a 3 dias antes, no dia e 3 a 10 dias depois', () => {
  const hoje = '2026-12-08';
  const casos: [string, string | null][] = [
    ['2026-12-12', null],
    ['2026-12-11', 'antes'],
    ['2026-12-09', 'antes'],
    ['2026-12-08', 'no_dia'],
    ['2026-12-06', null],
    ['2026-12-05', 'depois'],
    ['2026-11-28', 'depois'],
    ['2026-11-27', null],
  ];
  for (const [vencimento, tipo] of casos) expect(tipoDeLembrete(vencimento, hoje)).toBe(tipo);
});
