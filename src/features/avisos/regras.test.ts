import { expect, it } from 'vitest';

import { avisoEhNovo } from './regras';

it('avisoEhNovo marca os publicados nos últimos 7 dias', () => {
  const agora = new Date('2026-12-07T12:00:00Z');
  expect(avisoEhNovo('2026-12-01T12:00:00Z', agora)).toBe(true);
  expect(avisoEhNovo('2026-11-30T11:59:00Z', agora)).toBe(false);
});
