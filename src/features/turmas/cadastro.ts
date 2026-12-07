import { and, count, eq, isNull, ne, sql } from 'drizzle-orm';

import { horariosTurma, matriculas, membrosEscola, modalidades, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { ErroDeNegocio } from '@/lib/erros';

import type { Horario } from './horarios';
import type { DadosTurma } from './schema';

/**
 * Regras de cadastro de turmas. Rodam com o RLS do usuário logado (só dono e gestor gravam).
 * Não há exclusão no banco: horários removidos são arquivados.
 */

async function resolverModalidade(
  tx: TxRls,
  escolaId: string,
  modalidade: DadosTurma['modalidade'],
): Promise<string> {
  if (modalidade.modo === 'existente') {
    const [existente] = await tx
      .select({ id: modalidades.id })
      .from(modalidades)
      .where(
        and(
          eq(modalidades.escolaId, escolaId),
          eq(modalidades.id, modalidade.id),
          isNull(modalidades.arquivadoEm),
        ),
      )
      .limit(1);
    if (!existente) throw new ErroDeNegocio('Modalidade não encontrada.', 'modalidadeId');
    return existente.id;
  }

  // Nome já existente (sem diferenciar maiúsculas): reaproveita em vez de duplicar.
  const [mesmoNome] = await tx
    .select({ id: modalidades.id })
    .from(modalidades)
    .where(
      and(
        eq(modalidades.escolaId, escolaId),
        sql`lower(${modalidades.nome}) = lower(${modalidade.nome})`,
        isNull(modalidades.arquivadoEm),
      ),
    )
    .limit(1);
  if (mesmoNome) return mesmoNome.id;

  const [criada] = await tx
    .insert(modalidades)
    .values({ escolaId, nome: modalidade.nome })
    .returning({ id: modalidades.id });
  return criada!.id;
}

async function validarProfessor(tx: TxRls, escolaId: string, professorId: string | null) {
  if (!professorId) return;
  const [membro] = await tx
    .select({ id: membrosEscola.id })
    .from(membrosEscola)
    .where(
      and(
        eq(membrosEscola.escolaId, escolaId),
        eq(membrosEscola.id, professorId),
        isNull(membrosEscola.arquivadoEm),
      ),
    )
    .limit(1);
  if (!membro) throw new ErroDeNegocio('Professor não encontrado.', 'professorId');
}

function camposDaTurma(dados: DadosTurma, modalidadeId: string) {
  return {
    nome: dados.nome,
    modalidadeId,
    professorId: dados.professorId,
    capacidade: dados.capacidade,
    faixaEtariaMin: dados.faixaEtariaMin,
    faixaEtariaMax: dados.faixaEtariaMax,
  };
}

const chaveDoHorario = (h: Horario) =>
  `${h.diaSemana}-${h.horaInicio.slice(0, 5)}-${h.horaFim.slice(0, 5)}`;

export async function criarTurma(tx: TxRls, escolaId: string, dados: DadosTurma) {
  const modalidadeId = await resolverModalidade(tx, escolaId, dados.modalidade);
  await validarProfessor(tx, escolaId, dados.professorId);
  const [criada] = await tx
    .insert(turmas)
    .values({ escolaId, ...camposDaTurma(dados, modalidadeId) })
    .returning({ id: turmas.id });
  if (dados.horarios.length > 0) {
    await tx
      .insert(horariosTurma)
      .values(dados.horarios.map((h) => ({ escolaId, turmaId: criada!.id, ...h })));
  }
  return criada!.id;
}

/** Atualiza a turma. Horários iguais são mantidos, os removidos são arquivados e os novos, criados. */
export async function atualizarTurma(
  tx: TxRls,
  escolaId: string,
  turmaId: string,
  dados: DadosTurma,
) {
  const modalidadeId = await resolverModalidade(tx, escolaId, dados.modalidade);
  await validarProfessor(tx, escolaId, dados.professorId);
  const atualizadas = await tx
    .update(turmas)
    .set(camposDaTurma(dados, modalidadeId))
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.id, turmaId), isNull(turmas.arquivadoEm)))
    .returning({ id: turmas.id });
  if (atualizadas.length === 0) throw new ErroDeNegocio('Turma não encontrada.');

  const atuais = await tx
    .select({
      id: horariosTurma.id,
      diaSemana: horariosTurma.diaSemana,
      horaInicio: horariosTurma.horaInicio,
      horaFim: horariosTurma.horaFim,
    })
    .from(horariosTurma)
    .where(
      and(
        eq(horariosTurma.escolaId, escolaId),
        eq(horariosTurma.turmaId, turmaId),
        isNull(horariosTurma.arquivadoEm),
      ),
    );
  const novas = new Set(dados.horarios.map(chaveDoHorario));
  const mantidas = new Set(atuais.map(chaveDoHorario));

  for (const horario of atuais.filter((h) => !novas.has(chaveDoHorario(h)))) {
    await tx
      .update(horariosTurma)
      .set({ arquivadoEm: new Date() })
      .where(and(eq(horariosTurma.escolaId, escolaId), eq(horariosTurma.id, horario.id)));
  }
  const inserir = dados.horarios.filter((h) => !mantidas.has(chaveDoHorario(h)));
  if (inserir.length > 0) {
    await tx.insert(horariosTurma).values(inserir.map((h) => ({ escolaId, turmaId, ...h })));
  }
}

/**
 * Ativa ou desativa a turma. Desativar é bloqueado enquanto houver matrículas ativas ou
 * pausadas, para ninguém perder matrículas sem querer.
 */
export async function alterarAtivacaoTurma(
  tx: TxRls,
  escolaId: string,
  turmaId: string,
  ativa: boolean,
) {
  if (!ativa) {
    const [{ total } = { total: 0 }] = await tx
      .select({ total: count() })
      .from(matriculas)
      .where(
        and(
          eq(matriculas.escolaId, escolaId),
          eq(matriculas.turmaId, turmaId),
          ne(matriculas.status, 'cancelada'),
          isNull(matriculas.arquivadoEm),
        ),
      );
    if (total > 0) {
      throw new ErroDeNegocio(
        `Esta turma tem ${total} ${total === 1 ? 'aluno matriculado' : 'alunos matriculados'}. ` +
          'Cancele as matrículas antes de desativar a turma.',
      );
    }
  }
  const alteradas = await tx
    .update(turmas)
    .set({ ativa })
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.id, turmaId), isNull(turmas.arquivadoEm)))
    .returning({ id: turmas.id });
  if (alteradas.length === 0) throw new ErroDeNegocio('Turma não encontrada.');
}
