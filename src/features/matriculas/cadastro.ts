import { and, eq, isNull, ne, sql } from 'drizzle-orm';

import { alunos, matriculas, planos, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { ErroDeNegocio } from '@/lib/erros';

import type { DadosMatricula } from './schema';

/**
 * Matricula o aluno numa turma. A capacidade da turma não bloqueia (a escola pode aceitar acima
 * do limite); o aviso de turma lotada fica no formulário. Não gera mensalidades: isso é do
 * módulo financeiro.
 */
export async function criarMatricula(
  tx: TxRls,
  escolaId: string,
  alunoId: string,
  dados: DadosMatricula,
): Promise<string> {
  const [aluno] = await tx
    .select({ id: alunos.id })
    .from(alunos)
    .where(and(eq(alunos.escolaId, escolaId), eq(alunos.id, alunoId), isNull(alunos.arquivadoEm)))
    .limit(1);
  if (!aluno) {
    throw new ErroDeNegocio('Aluno não encontrado.');
  }

  const [turma] = await tx
    .select({ id: turmas.id })
    .from(turmas)
    .where(
      and(
        eq(turmas.escolaId, escolaId),
        eq(turmas.id, dados.turmaId),
        eq(turmas.ativa, true),
        isNull(turmas.arquivadoEm),
      ),
    )
    .limit(1);
  if (!turma) {
    throw new ErroDeNegocio('Turma não encontrada.', 'turmaId');
  }

  const [plano] = await tx
    .select({ valorCentavos: planos.valorCentavos })
    .from(planos)
    .where(
      and(eq(planos.escolaId, escolaId), eq(planos.id, dados.planoId), isNull(planos.arquivadoEm)),
    )
    .limit(1);
  if (!plano) {
    throw new ErroDeNegocio('Plano não encontrado.', 'planoId');
  }
  if (dados.descontoCentavos > plano.valorCentavos) {
    throw new ErroDeNegocio('O desconto não pode ser maior que o valor do plano.', 'descontoReais');
  }

  const [jaMatriculado] = await tx
    .select({ id: matriculas.id })
    .from(matriculas)
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.alunoId, alunoId),
        eq(matriculas.turmaId, dados.turmaId),
        ne(matriculas.status, 'cancelada'),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .limit(1);
  if (jaMatriculado) {
    throw new ErroDeNegocio('O aluno já está matriculado nesta turma.', 'turmaId');
  }

  const [criada] = await tx
    .insert(matriculas)
    .values({ escolaId, alunoId, ...dados, status: 'ativa' })
    .returning({ id: matriculas.id });
  return criada!.id;
}

export type AcaoMatricula = 'pausar' | 'reativar' | 'cancelar';

const TRANSICOES = {
  pausar: { de: ['ativa'], para: 'pausada' },
  reativar: { de: ['pausada'], para: 'ativa' },
  cancelar: { de: ['ativa', 'pausada'], para: 'cancelada' },
} as const;

/** Pausa, reativa ou cancela a matrícula. Devolve o id do aluno (para atualizar a tela dele). */
export async function alterarStatusMatricula(
  tx: TxRls,
  escolaId: string,
  matriculaId: string,
  acao: AcaoMatricula,
  hoje: string,
): Promise<string> {
  const [matricula] = await tx
    .select({ alunoId: matriculas.alunoId, status: matriculas.status })
    .from(matriculas)
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.id, matriculaId),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .limit(1);
  if (!matricula) {
    throw new ErroDeNegocio('Matrícula não encontrada.');
  }

  const { de, para } = TRANSICOES[acao];
  if (!(de as readonly string[]).includes(matricula.status)) {
    throw new ErroDeNegocio('Esta matrícula não pode ser alterada desta forma.');
  }

  await tx
    .update(matriculas)
    .set(
      para === 'cancelada'
        ? { status: para, dataFim: sql`greatest(${matriculas.dataInicio}, ${hoje}::date)` }
        : { status: para },
    )
    .where(and(eq(matriculas.escolaId, escolaId), eq(matriculas.id, matriculaId)));
  return matricula.alunoId;
}
