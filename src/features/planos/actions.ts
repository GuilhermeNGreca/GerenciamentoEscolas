'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { arquivarPlano, atualizarPlano, criarPlano } from './cadastro';
import { planoFormSchema } from './schema';

const GESTAO = ['dono', 'gestor'] as const;
const NAO_ENCONTRADO: ResultadoFormulario = { ok: false, erro: 'Plano não encontrado.' };

function atualizarTelas() {
  revalidatePath('/painel', 'layout');
}

export async function criarPlanoAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = planoFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) => criarPlano(tx, escola.id, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao criar plano');
  }
  atualizarTelas();
  return { ok: true };
}

export async function atualizarPlanoAction(
  planoId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = z.uuid().safeParse(planoId);
  if (!id.success) return NAO_ENCONTRADO;
  const dados = planoFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) => atualizarPlano(tx, escola.id, id.data, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao editar plano');
  }
  atualizarTelas();
  return { ok: true };
}

export async function arquivarPlanoAction(planoId: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = z.uuid().safeParse(planoId);
  if (!id.success) return NAO_ENCONTRADO;
  try {
    await consultarComoUsuario((tx) => arquivarPlano(tx, escola.id, id.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao arquivar plano');
  }
  atualizarTelas();
  return { ok: true };
}
