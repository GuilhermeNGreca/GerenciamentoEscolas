import { describe, expect, it } from 'vitest';

import { calcularSituacaoFinanceira, estaEmAtraso } from '@/features/cobrancas/regras';

const hoje = '2026-12-07';

describe('estaEmAtraso', () => {
  it('considera atrasada a marcada como atrasada e a pendente vencida', () => {
    expect(estaEmAtraso({ status: 'atrasada', vencimento: '2026-12-20' }, hoje)).toBe(true);
    expect(estaEmAtraso({ status: 'pendente', vencimento: '2026-12-06' }, hoje)).toBe(true);
  });

  it('não considera atrasada a que vence hoje ou depois, nem a paga', () => {
    expect(estaEmAtraso({ status: 'pendente', vencimento: '2026-12-07' }, hoje)).toBe(false);
    expect(estaEmAtraso({ status: 'paga', vencimento: '2026-11-01' }, hoje)).toBe(false);
  });
});

describe('calcularSituacaoFinanceira', () => {
  it('sem cobranças em aberto: em dia, sem vencimento', () => {
    expect(calcularSituacaoFinanceira([], hoje)).toEqual({ status: 'em_dia', vencimento: null });
  });

  it('em atraso mostra o vencimento mais antigo em atraso', () => {
    expect(
      calcularSituacaoFinanceira(
        [
          { status: 'pendente', vencimento: '2026-12-10' },
          { status: 'atrasada', vencimento: '2026-11-10' },
          { status: 'pendente', vencimento: '2026-12-05' },
        ],
        hoje,
      ),
    ).toEqual({ status: 'em_atraso', vencimento: '2026-11-10' });
  });

  it('a vencer quando a próxima vence em até 7 dias', () => {
    expect(
      calcularSituacaoFinanceira([{ status: 'pendente', vencimento: '2026-12-14' }], hoje),
    ).toEqual({ status: 'a_vencer', vencimento: '2026-12-14' });
  });

  it('em dia quando a próxima vence depois de 7 dias', () => {
    expect(
      calcularSituacaoFinanceira([{ status: 'pendente', vencimento: '2026-12-15' }], hoje),
    ).toEqual({ status: 'em_dia', vencimento: '2026-12-15' });
  });

  it('ignora cobranças pagas e canceladas', () => {
    expect(
      calcularSituacaoFinanceira(
        [
          { status: 'paga', vencimento: '2026-11-10' },
          { status: 'cancelada', vencimento: '2026-11-10' },
        ],
        hoje,
      ),
    ).toEqual({ status: 'em_dia', vencimento: null });
  });
});
