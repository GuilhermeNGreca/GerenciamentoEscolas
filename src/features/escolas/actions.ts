'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/db/client';

import { consultarComoUsuario, exigirPapel, obterUsuarioAtual } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { criarEscola, enderecoDisponivel } from './cadastro';
import { atualizarDadosDaEscola } from './configuracao';
import { dadosEscolaSchema, novaEscolaSchema, slugSchema } from './schema';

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

/** Cadastro de escola nova por quem acabou de confirmar o e-mail. Leva ao painel. */
export async function criarEscolaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const usuario = await obterUsuarioAtual();
  if (!usuario?.email) return { ok: false, erro: 'Confirme o seu e-mail para continuar.' };
  const dados = novaEscolaSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await db.transaction((tx) => criarEscola(tx, usuario.id, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao criar escola');
  }
  redirect('/painel');
}

/** Se o endereço do mini-site está livre (os endereços são públicos: /e/<slug>). */
export async function verificarEnderecoAction(
  slug: unknown,
): Promise<{ disponivel: boolean } | { erro: string }> {
  const usuario = await obterUsuarioAtual();
  if (!usuario) return { erro: 'Confirme o seu e-mail para continuar.' };
  const valido = slugSchema.safeParse(slug);
  if (!valido.success) return { erro: valido.error.issues[0]?.message ?? 'Endereço inválido.' };
  return { disponivel: await db.transaction((tx) => enderecoDisponivel(tx, valido.data)) };
}
