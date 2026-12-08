'use server';

import { revalidatePath } from 'next/cache';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { atualizarDadosDaEscola } from './configuracao';
import { dadosEscolaSchema } from './schema';

export async function atualizarDadosDaEscolaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const dados = dadosEscolaSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) => atualizarDadosDaEscola(tx, escola.id, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao salvar os dados da escola');
  }
  // O nome aparece no cabeçalho do painel e do portal; os contatos, no mini-site.
  revalidatePath('/painel', 'layout');
  revalidatePath('/portal', 'layout');
  revalidatePath(`/e/${escola.slug}`);
  return { ok: true };
}
