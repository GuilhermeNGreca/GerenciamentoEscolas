'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db/client';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { agendarAulaExperimental, alterarEtapa, atualizarLead, criarLead } from './cadastro';
import { registrarPedidoDeAula } from './miniSite';
import { agendarAulaSchema, alterarEtapaSchema, leadFormSchema, pedidoAulaSchema } from './schema';

const GESTAO = ['dono', 'gestor'] as const;

function atualizarTelas() {
  revalidatePath('/painel/leads');
  revalidatePath('/painel', 'layout');
}

/** Formulário público do mini-site (sem login). */
export async function pedirAulaExperimentalAction(
  slug: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const slugValido = z.string().min(1).max(100).safeParse(slug);
  if (!slugValido.success) return { ok: false, erro: 'Escola não encontrada.' };
  const dados = pedidoAulaSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  // Campo invisível preenchido: é robô. Responde como sucesso e descarta.
  if (dados.data.site) return { ok: true };

  try {
    await db.transaction((tx) => registrarPedidoDeAula(tx, slugValido.data, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao registrar pedido de aula');
  }
  revalidatePath('/painel/leads');
  return { ok: true };
}

export async function criarLeadAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = leadFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) => criarLead(tx, escola.id, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao cadastrar lead');
  }
  atualizarTelas();
  return { ok: true };
}

export async function atualizarLeadAction(
  leadId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = z.uuid().safeParse(leadId);
  if (!id.success) return { ok: false, erro: 'Lead não encontrado.' };
  const dados = leadFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) => atualizarLead(tx, escola.id, id.data, dados.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao atualizar lead');
  }
  atualizarTelas();
  return { ok: true };
}

export async function alterarEtapaLeadAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = alterarEtapaSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Lead não encontrado.' };
  try {
    await consultarComoUsuario((tx) =>
      alterarEtapa(tx, escola.id, dados.data.leadId, dados.data.etapa),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao alterar etapa do lead');
  }
  atualizarTelas();
  return { ok: true };
}

export async function agendarAulaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = agendarAulaSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) =>
      agendarAulaExperimental(tx, escola.id, dados.data.leadId, dados.data.data, dados.data.hora),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao agendar aula experimental');
  }
  atualizarTelas();
  return { ok: true };
}
