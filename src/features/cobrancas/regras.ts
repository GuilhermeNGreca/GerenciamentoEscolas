import { and, eq, lt, or, type SQL } from 'drizzle-orm';

import { cobrancas } from '@/db/schema';
import { diasEntre } from '@/lib/datas';

/** Cobranças pendentes que vencem em até N dias aparecem como "A vencer". */
export const DIAS_PARA_A_VENCER = 7;

type CobrancaAberta = {
  status: 'pendente' | 'paga' | 'atrasada' | 'cancelada';
  /** AAAA-MM-DD */
  vencimento: string;
};

/**
 * Em atraso: marcada como atrasada ou ainda pendente depois do vencimento. A segunda condição
 * cobre o período até um processo automático atualizar o status no banco.
 */
export function estaEmAtraso(cobranca: CobrancaAberta, hoje: string): boolean {
  return (
    cobranca.status === 'atrasada' || (cobranca.status === 'pendente' && cobranca.vencimento < hoje)
  );
}

/** A mesma regra de `estaEmAtraso`, como condição SQL para a tabela cobrancas. */
export function condicaoEmAtraso(hoje: string): SQL {
  return or(
    eq(cobrancas.status, 'atrasada'),
    and(eq(cobrancas.status, 'pendente'), lt(cobrancas.vencimento, hoje)),
  ) as SQL;
}

export type SituacaoFinanceira = {
  status: 'em_dia' | 'em_atraso' | 'a_vencer';
  /** Vencimento mais antigo em atraso ou o próximo a vencer (AAAA-MM-DD), se houver. */
  vencimento: string | null;
};

/** Situação financeira de um aluno a partir das cobranças em aberto (pendentes ou atrasadas). */
export function calcularSituacaoFinanceira(
  cobrancasAbertas: readonly CobrancaAberta[],
  hoje: string,
): SituacaoFinanceira {
  const abertas = cobrancasAbertas.filter(
    (c) => c.status === 'pendente' || c.status === 'atrasada',
  );

  const atrasadas = abertas
    .filter((c) => estaEmAtraso(c, hoje))
    .map((c) => c.vencimento)
    .sort();
  if (atrasadas[0]) {
    return { status: 'em_atraso', vencimento: atrasadas[0] };
  }

  const proxima =
    abertas
      .map((c) => c.vencimento)
      .filter((vencimento) => vencimento >= hoje)
      .sort()[0] ?? null;
  if (proxima && diasEntre(hoje, proxima) <= DIAS_PARA_A_VENCER) {
    return { status: 'a_vencer', vencimento: proxima };
  }
  return { status: 'em_dia', vencimento: proxima };
}
