'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { atualizarAviso, criarAviso, removerAviso } from './cadastro';
import { avisoFormSchema, paraDadosAviso } from './schema';

const QUEM_PUBLICA = ['dono', 'gestor', 'professor'] as const;

function atualizarTelas() {
  revalidatePath('/painel/avisos');
  revalidatePath('/painel/turmas', 'layout');
  revalidatePath('/portal', 'layout');
}

export async function criarAvisoAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola, membroId, papel } = await exigirPapel(QUEM_PUBLICA);
  const dados = avisoFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) =>
      criarAviso(tx, escola.id, { membroId, papel }, paraDadosAviso(dados.data)),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao publicar aviso');
  }
  atualizarTelas();
  return { ok: true };
}

export async function atualizarAvisoAction(
  avisoId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola, membroId, papel } = await exigirPapel(QUEM_PUBLICA);
  const id = z.uuid().safeParse(avisoId);
  if (!id.success) return { ok: false, erro: 'Aviso não encontrado.' };
  const dados = avisoFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) =>
      atualizarAviso(tx, escola.id, { membroId, papel }, id.data, paraDadosAviso(dados.data)),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao editar aviso');
  }
  atualizarTelas();
  return { ok: true };
}

export async function removerAvisoAction(avisoId: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(QUEM_PUBLICA);
  const id = z.uuid().safeParse(avisoId);
  if (!id.success) return { ok: false, erro: 'Aviso não encontrado.' };
  try {
    await consultarComoUsuario((tx) => removerAviso(tx, escola.id, id.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao remover aviso');
  }
  atualizarTelas();
  return { ok: true };
}
