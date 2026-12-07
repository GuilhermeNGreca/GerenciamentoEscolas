import { and, eq, gte, isNull, lt, sql } from 'drizzle-orm';

import { alunos, cobrancas, leads, matriculas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { condicaoEmAtraso } from '@/features/cobrancas/regras';
import { hojeEmSaoPaulo, intervaloDoMesEmSaoPaulo } from '@/lib/datas';

export type Indicadores = {
  alunosAtivos: number;
  recebidoNoMesCentavos: number;
  emAtrasoCentavos: number;
  cobrancasEmAtraso: number;
  novosLeadsNoMes: number;
};

/** Indicadores da tela inicial do painel. "Mês" = mês corrente no fuso de São Paulo. */
export async function obterIndicadores(
  tx: TxRls,
  escolaId: string,
  agora: Date = new Date(),
): Promise<Indicadores> {
  const hoje = hojeEmSaoPaulo(agora);
  const { inicio, fim } = intervaloDoMesEmSaoPaulo(agora);

  const [ativos] = await tx
    .select({ total: sql<number>`count(distinct ${matriculas.alunoId})::int` })
    .from(matriculas)
    .innerJoin(alunos, eq(alunos.id, matriculas.alunoId))
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.status, 'ativa'),
        isNull(matriculas.arquivadoEm),
        isNull(alunos.arquivadoEm),
      ),
    );

  const [recebido] = await tx
    .select({ total: sql<number>`coalesce(sum(${cobrancas.valorCentavos}), 0)::int` })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        eq(cobrancas.status, 'paga'),
        gte(cobrancas.pagoEm, inicio),
        lt(cobrancas.pagoEm, fim),
        isNull(cobrancas.arquivadoEm),
      ),
    );

  const [atraso] = await tx
    .select({
      total: sql<number>`coalesce(sum(${cobrancas.valorCentavos}), 0)::int`,
      quantidade: sql<number>`count(*)::int`,
    })
    .from(cobrancas)
    .where(
      and(eq(cobrancas.escolaId, escolaId), condicaoEmAtraso(hoje), isNull(cobrancas.arquivadoEm)),
    );

  const [novosLeads] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(leads)
    .where(
      and(
        eq(leads.escolaId, escolaId),
        gte(leads.criadoEm, inicio),
        lt(leads.criadoEm, fim),
        isNull(leads.arquivadoEm),
      ),
    );

  return {
    alunosAtivos: ativos?.total ?? 0,
    recebidoNoMesCentavos: recebido?.total ?? 0,
    emAtrasoCentavos: atraso?.total ?? 0,
    cobrancasEmAtraso: atraso?.quantidade ?? 0,
    novosLeadsNoMes: novosLeads?.total ?? 0,
  };
}
