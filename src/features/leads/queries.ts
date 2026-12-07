import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';

import { leads, modalidades, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

import type { EtapaLead } from './schema';

export type LeadDoPainel = {
  id: string;
  nome: string;
  telefone: string | null;
  modalidadeInteresse: string | null;
  turmaInteresseId: string | null;
  turmaInteresse: string | null;
  origem: string | null;
  etapa: EtapaLead;
  /** ISO (UTC) */
  aulaExperimental: string | null;
  observacoes: string | null;
  /** ISO (UTC) */
  criadoEm: string;
};

const colunas = {
  id: leads.id,
  nome: leads.nome,
  telefone: leads.telefone,
  modalidadeInteresse: leads.modalidadeInteresse,
  turmaInteresseId: leads.turmaInteresseId,
  turmaInteresse: turmas.nome,
  origem: leads.origem,
  etapa: leads.status,
  aulaExperimental: leads.dataAulaExperimental,
  observacoes: leads.observacoes,
  criadoEm: leads.criadoEm,
};

type LinhaDeLead = Omit<LeadDoPainel, 'aulaExperimental' | 'criadoEm'> & {
  aulaExperimental: Date | null;
  criadoEm: Date;
};

function paraLead(linha: LinhaDeLead): LeadDoPainel {
  return {
    ...linha,
    aulaExperimental: linha.aulaExperimental?.toISOString() ?? null,
    criadoEm: linha.criadoEm.toISOString(),
  };
}

/** Leads da escola, do mais recente para o mais antigo. O RLS libera só dono e gestor. */
export async function listarLeads(tx: TxRls, escolaId: string): Promise<LeadDoPainel[]> {
  const linhas = await tx
    .select(colunas)
    .from(leads)
    .leftJoin(turmas, eq(turmas.id, leads.turmaInteresseId))
    .where(and(eq(leads.escolaId, escolaId), isNull(leads.arquivadoEm)))
    .orderBy(desc(leads.criadoEm));
  return linhas.map(paraLead);
}

export async function obterLead(
  tx: TxRls,
  escolaId: string,
  leadId: string,
): Promise<LeadDoPainel | null> {
  const [linha] = await tx
    .select(colunas)
    .from(leads)
    .leftJoin(turmas, eq(turmas.id, leads.turmaInteresseId))
    .where(and(eq(leads.escolaId, escolaId), eq(leads.id, leadId), isNull(leads.arquivadoEm)))
    .limit(1);
  return linha ? paraLead(linha) : null;
}

export async function contarLeadsNovos(tx: TxRls, escolaId: string): Promise<number> {
  const [linha] = await tx
    .select({ total: count() })
    .from(leads)
    .where(and(eq(leads.escolaId, escolaId), eq(leads.status, 'novo'), isNull(leads.arquivadoEm)));
  return linha?.total ?? 0;
}

/** Turmas ativas para o campo "turma de interesse" do cadastro manual. */
export async function listarTurmasParaLead(tx: TxRls, escolaId: string) {
  return tx
    .select({ id: turmas.id, nome: turmas.nome, modalidade: modalidades.nome })
    .from(turmas)
    .innerJoin(modalidades, eq(modalidades.id, turmas.modalidadeId))
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.ativa, true), isNull(turmas.arquivadoEm)))
    .orderBy(asc(turmas.nome));
}
