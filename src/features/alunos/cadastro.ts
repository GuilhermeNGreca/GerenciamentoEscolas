import { and, eq, isNotNull, isNull, ne, sql } from 'drizzle-orm';

import { alunos, matriculas, niveis, responsaveis } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import type { GarantirContaDoPortal } from '@/lib/auth/contasPortal';
import { ErroDeNegocio } from '@/lib/erros';

import type { DadosAlunoForm, DadosResponsavel } from './schema';

/**
 * Regras de cadastro de alunos e responsáveis. Rodam numa transação com o RLS do usuário logado
 * (só dono e gestor conseguem gravar). Erros de regra viram ErroDeNegocio e desfazem a transação.
 */

export type DependenciasDoCadastro = { garantirContaDoPortal: GarantirContaDoPortal };

async function validarNivel(tx: TxRls, escolaId: string, nivelId: string | null) {
  if (!nivelId) return;
  const [nivel] = await tx
    .select({ id: niveis.id })
    .from(niveis)
    .where(and(eq(niveis.escolaId, escolaId), eq(niveis.id, nivelId), isNull(niveis.arquivadoEm)))
    .limit(1);
  if (!nivel) {
    throw new ErroDeNegocio('Nível não encontrado.', 'nivelId');
  }
}

async function garantirCelularLivre(
  tx: TxRls,
  escolaId: string,
  telefone: string,
  campo: string,
  ignorarResponsavelId?: string,
) {
  const [outro] = await tx
    .select({ nome: responsaveis.nome })
    .from(responsaveis)
    .where(
      and(
        eq(responsaveis.escolaId, escolaId),
        eq(responsaveis.telefone, telefone),
        isNull(responsaveis.arquivadoEm),
        ignorarResponsavelId ? ne(responsaveis.id, ignorarResponsavelId) : undefined,
      ),
    )
    .limit(1);
  if (outro) {
    throw new ErroDeNegocio(
      `Este celular já é de outro responsável cadastrado: ${outro.nome}. Escolha "Responsável já cadastrado".`,
      campo,
    );
  }
}

/** Resolve o responsável escolhido no formulário (existente, novo ou nenhum) e devolve o id. */
async function resolverResponsavel(
  tx: TxRls,
  escolaId: string,
  responsavel: DadosAlunoForm['responsavel'],
  deps: DependenciasDoCadastro,
): Promise<string | null> {
  if (responsavel.modo === 'nenhum') {
    return null;
  }
  if (responsavel.modo === 'existente') {
    const [existente] = await tx
      .select({ id: responsaveis.id })
      .from(responsaveis)
      .where(
        and(
          eq(responsaveis.escolaId, escolaId),
          eq(responsaveis.id, responsavel.id),
          isNull(responsaveis.arquivadoEm),
        ),
      )
      .limit(1);
    if (!existente) {
      throw new ErroDeNegocio('Responsável não encontrado.', 'responsavelId');
    }
    return existente.id;
  }

  const { dados } = responsavel;
  await garantirCelularLivre(tx, escolaId, dados.telefone, 'responsavelTelefone');
  const userId = await deps.garantirContaDoPortal(dados.telefone);
  const [criado] = await tx
    .insert(responsaveis)
    .values({ escolaId, userId, ...dados })
    .returning({ id: responsaveis.id });
  return criado!.id;
}

/** Sem responsável, o próprio aluno (adulto) entra no portal com o celular dele. */
async function contaDoAluno(dados: DadosAlunoForm, deps: DependenciasDoCadastro) {
  return dados.responsavel.modo === 'nenhum' && dados.aluno.telefone
    ? deps.garantirContaDoPortal(dados.aluno.telefone)
    : null;
}

export async function criarAluno(
  tx: TxRls,
  escolaId: string,
  dados: DadosAlunoForm,
  deps: DependenciasDoCadastro,
): Promise<string> {
  await validarNivel(tx, escolaId, dados.aluno.nivelId);
  const responsavelId = await resolverResponsavel(tx, escolaId, dados.responsavel, deps);
  const userId = await contaDoAluno(dados, deps);
  const [criado] = await tx
    .insert(alunos)
    .values({ escolaId, responsavelId, userId, ...dados.aluno })
    .returning({ id: alunos.id });
  return criado!.id;
}

export async function atualizarAluno(
  tx: TxRls,
  escolaId: string,
  alunoId: string,
  dados: DadosAlunoForm,
  deps: DependenciasDoCadastro,
): Promise<void> {
  await validarNivel(tx, escolaId, dados.aluno.nivelId);
  const responsavelId = await resolverResponsavel(tx, escolaId, dados.responsavel, deps);
  const userId = await contaDoAluno(dados, deps);
  const atualizados = await tx
    .update(alunos)
    .set({ responsavelId, userId, ...dados.aluno })
    .where(and(eq(alunos.escolaId, escolaId), eq(alunos.id, alunoId), isNull(alunos.arquivadoEm)))
    .returning({ id: alunos.id });
  if (atualizados.length === 0) {
    throw new ErroDeNegocio('Aluno não encontrado.');
  }
}

/** Atualiza os dados do responsável; se o celular mudar, liga o cadastro à conta do novo número. */
export async function atualizarResponsavel(
  tx: TxRls,
  escolaId: string,
  responsavelId: string,
  dados: DadosResponsavel,
  deps: DependenciasDoCadastro,
): Promise<void> {
  const [atual] = await tx
    .select({ telefone: responsaveis.telefone, userId: responsaveis.userId })
    .from(responsaveis)
    .where(
      and(
        eq(responsaveis.escolaId, escolaId),
        eq(responsaveis.id, responsavelId),
        isNull(responsaveis.arquivadoEm),
      ),
    )
    .limit(1);
  if (!atual) {
    throw new ErroDeNegocio('Responsável não encontrado.');
  }
  await garantirCelularLivre(tx, escolaId, dados.telefone, 'telefone', responsavelId);

  const userId =
    atual.telefone === dados.telefone && atual.userId
      ? atual.userId
      : await deps.garantirContaDoPortal(dados.telefone);

  await tx
    .update(responsaveis)
    .set({ ...dados, userId })
    .where(and(eq(responsaveis.escolaId, escolaId), eq(responsaveis.id, responsavelId)));
}

/**
 * Arquiva o aluno (soft delete) e cancela as matrículas ativas e pausadas, com fim na data de hoje
 * (ou no início, se a matrícula ainda não tiver começado). Nada é apagado.
 */
export async function arquivarAluno(
  tx: TxRls,
  escolaId: string,
  alunoId: string,
  hoje: string,
): Promise<void> {
  const arquivados = await tx
    .update(alunos)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(alunos.escolaId, escolaId), eq(alunos.id, alunoId), isNull(alunos.arquivadoEm)))
    .returning({ id: alunos.id });
  if (arquivados.length === 0) {
    throw new ErroDeNegocio('Aluno não encontrado.');
  }
  await tx
    .update(matriculas)
    .set({
      status: 'cancelada',
      dataFim: sql`greatest(${matriculas.dataInicio}, ${hoje}::date)`,
    })
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.alunoId, alunoId),
        ne(matriculas.status, 'cancelada'),
        isNull(matriculas.arquivadoEm),
      ),
    );
}

/**
 * Traz o aluno arquivado de volta para a lista. As matrículas canceladas no arquivamento continuam
 * canceladas: a gestão matricula de novo, conferindo turma, plano e vencimento.
 */
export async function reativarAluno(tx: TxRls, escolaId: string, alunoId: string): Promise<void> {
  const reativados = await tx
    .update(alunos)
    .set({ arquivadoEm: null })
    .where(
      and(eq(alunos.escolaId, escolaId), eq(alunos.id, alunoId), isNotNull(alunos.arquivadoEm)),
    )
    .returning({ id: alunos.id });
  if (reativados.length === 0) {
    throw new ErroDeNegocio('Aluno não encontrado entre os arquivados.');
  }
}
