import { and, eq, isNull } from 'drizzle-orm';

import { leads, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { ErroDeNegocio } from '@/lib/erros';

import { instanteEmSaoPaulo } from './regras';
import type { DadosLead, EtapaLead } from './schema';

async function validarTurma(tx: TxRls, escolaId: string, turmaId: string | null) {
  if (!turmaId) return;
  const [turma] = await tx
    .select({ id: turmas.id })
    .from(turmas)
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.id, turmaId), isNull(turmas.arquivadoEm)))
    .limit(1);
  if (!turma) throw new ErroDeNegocio('Turma não encontrada.', 'turmaInteresseId');
}

/** Atualiza um lead da escola; erro se ele não existir (ou o RLS o esconder). */
async function atualizar(
  tx: TxRls,
  escolaId: string,
  leadId: string,
  valores: Partial<typeof leads.$inferInsert>,
) {
  const alterados = await tx
    .update(leads)
    .set(valores)
    .where(and(eq(leads.escolaId, escolaId), eq(leads.id, leadId), isNull(leads.arquivadoEm)))
    .returning({ id: leads.id });
  if (alterados.length === 0) throw new ErroDeNegocio('Lead não encontrado.');
}

export async function criarLead(tx: TxRls, escolaId: string, dados: DadosLead): Promise<string> {
  await validarTurma(tx, escolaId, dados.turmaInteresseId);
  const [criado] = await tx
    .insert(leads)
    .values({ escolaId, ...dados, status: 'novo' })
    .returning({ id: leads.id });
  return criado!.id;
}

export async function atualizarLead(
  tx: TxRls,
  escolaId: string,
  leadId: string,
  dados: DadosLead,
): Promise<void> {
  await validarTurma(tx, escolaId, dados.turmaInteresseId);
  await atualizar(tx, escolaId, leadId, dados);
}

/** Muda a etapa. Voltar de "aula experimental" para antes dela não apaga a data agendada. */
export function alterarEtapa(tx: TxRls, escolaId: string, leadId: string, etapa: EtapaLead) {
  return atualizar(tx, escolaId, leadId, { status: etapa });
}

export function agendarAulaExperimental(
  tx: TxRls,
  escolaId: string,
  leadId: string,
  data: string,
  hora: string,
) {
  return atualizar(tx, escolaId, leadId, {
    status: 'aula_experimental',
    dataAulaExperimental: instanteEmSaoPaulo(data, hora),
  });
}
