'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { alterarAtivacaoTurma, atualizarTurma, criarTurma } from './cadastro';
import { turmaFormSchema } from './schema';

const GESTAO = ['dono', 'gestor'] as const;

function atualizarTelas(turmaId?: string) {
  revalidatePath('/painel/turmas');
  if (turmaId) revalidatePath(`/painel/turmas/${turmaId}`);
  // A ocupação e as opções de matrícula aparecem na ficha dos alunos.
  revalidatePath('/painel/alunos', 'layout');
}

export async function criarTurmaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = turmaFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  let turmaId: string;
  try {
    turmaId = await consultarComoUsuario((tx) => criarTurma(tx, escola.id, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao criar turma');
  }
  atualizarTelas();
  redirect(`/painel/turmas/${turmaId}`);
}

export async function atualizarTurmaAction(
  turmaId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = z.uuid().safeParse(turmaId);
  if (!id.success) return { ok: false, erro: 'Turma não encontrada.' };
  const dados = turmaFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  try {
    await consultarComoUsuario((tx) => atualizarTurma(tx, escola.id, id.data, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao atualizar turma');
  }
  atualizarTelas(id.data);
  redirect(`/painel/turmas/${id.data}`);
}

export async function alterarAtivacaoTurmaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = z.object({ turmaId: z.uuid(), ativa: z.boolean() }).safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Turma não encontrada.' };

  try {
    await consultarComoUsuario((tx) =>
      alterarAtivacaoTurma(tx, escola.id, dados.data.turmaId, dados.data.ativa),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao alterar a turma');
  }
  atualizarTelas(dados.data.turmaId);
  return { ok: true };
}
