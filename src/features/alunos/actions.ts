'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { garantirContaDoPortal } from '@/lib/auth/contasPortal';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { arquivarAluno, atualizarAluno, atualizarResponsavel, criarAluno } from './cadastro';
import { alunoFormSchema, responsavelSchema } from './schema';

const GESTAO = ['dono', 'gestor'] as const;
const deps = { garantirContaDoPortal };
const idSchema = z.uuid();

function atualizarTelas(alunoId?: string) {
  revalidatePath('/painel/alunos');
  revalidatePath('/painel');
  if (alunoId) revalidatePath(`/painel/alunos/${alunoId}`);
}

export async function criarAlunoAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = alunoFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  let alunoId: string;
  try {
    alunoId = await consultarComoUsuario((tx) => criarAluno(tx, escola.id, dados.data, deps));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao cadastrar aluno');
  }
  atualizarTelas();
  redirect(`/painel/alunos/${alunoId}`);
}

export async function atualizarAlunoAction(
  alunoId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = idSchema.safeParse(alunoId);
  if (!id.success) return { ok: false, erro: 'Aluno não encontrado.' };
  const dados = alunoFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  try {
    await consultarComoUsuario((tx) => atualizarAluno(tx, escola.id, id.data, dados.data, deps));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao atualizar aluno');
  }
  atualizarTelas(id.data);
  redirect(`/painel/alunos/${id.data}`);
}

export async function atualizarResponsavelAction(
  responsavelId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = idSchema.safeParse(responsavelId);
  if (!id.success) return { ok: false, erro: 'Responsável não encontrado.' };
  const dados = responsavelSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  try {
    await consultarComoUsuario((tx) =>
      atualizarResponsavel(tx, escola.id, id.data, dados.data, deps),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao atualizar responsável');
  }
  // O mesmo responsável pode aparecer na ficha de vários alunos (irmãos).
  revalidatePath('/painel/alunos', 'layout');
  return { ok: true };
}

export async function arquivarAlunoAction(alunoId: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = idSchema.safeParse(alunoId);
  if (!id.success) return { ok: false, erro: 'Aluno não encontrado.' };

  try {
    await consultarComoUsuario((tx) => arquivarAluno(tx, escola.id, id.data, hojeEmSaoPaulo()));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao arquivar aluno');
  }
  atualizarTelas(id.data);
  redirect('/painel/alunos');
}
