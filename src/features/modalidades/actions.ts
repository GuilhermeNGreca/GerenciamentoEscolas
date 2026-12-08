'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import type { TxRls } from '@/db/rls';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import {
  arquivarModalidade,
  arquivarNivel,
  atualizarModalidade,
  criarModalidade,
  criarNivel,
  moverNivel,
  renomearNivel,
} from './cadastro';
import { DIRECOES, modalidadeFormSchema, nivelFormSchema } from './schema';

const GESTAO = ['dono', 'gestor'] as const;
const NAO_ENCONTRADA: ResultadoFormulario = { ok: false, erro: 'Modalidade não encontrada.' };
const NIVEL_NAO_ENCONTRADO: ResultadoFormulario = { ok: false, erro: 'Nível não encontrado.' };

function atualizarTelas(slug: string) {
  revalidatePath('/painel', 'layout');
  revalidatePath(`/e/${slug}`);
}

/** Roda a mudança com as permissões do usuário e devolve o resultado para o formulário. */
async function executar(
  contexto: string,
  mudanca: (tx: TxRls, escolaId: string) => Promise<unknown>,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  try {
    await consultarComoUsuario((tx) => mudanca(tx, escola.id));
  } catch (erro) {
    return resultadoDoErro(erro, contexto);
  }
  atualizarTelas(escola.slug);
  return { ok: true };
}

export async function criarModalidadeAction(entrada: unknown): Promise<ResultadoFormulario> {
  const dados = modalidadeFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  return executar('Falha ao criar modalidade', (tx, escolaId) =>
    criarModalidade(tx, escolaId, dados.data),
  );
}

export async function atualizarModalidadeAction(
  modalidadeId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const id = z.uuid().safeParse(modalidadeId);
  if (!id.success) return NAO_ENCONTRADA;
  const dados = modalidadeFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  return executar('Falha ao editar modalidade', (tx, escolaId) =>
    atualizarModalidade(tx, escolaId, id.data, dados.data),
  );
}

export async function arquivarModalidadeAction(
  modalidadeId: unknown,
): Promise<ResultadoFormulario> {
  const id = z.uuid().safeParse(modalidadeId);
  if (!id.success) return NAO_ENCONTRADA;
  return executar('Falha ao arquivar modalidade', (tx, escolaId) =>
    arquivarModalidade(tx, escolaId, id.data),
  );
}

export async function criarNivelAction(
  modalidadeId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const id = z.uuid().safeParse(modalidadeId);
  if (!id.success) return NAO_ENCONTRADA;
  const dados = nivelFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  return executar('Falha ao criar nível', (tx, escolaId) =>
    criarNivel(tx, escolaId, id.data, dados.data.nome),
  );
}

export async function renomearNivelAction(
  nivelId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const id = z.uuid().safeParse(nivelId);
  if (!id.success) return NIVEL_NAO_ENCONTRADO;
  const dados = nivelFormSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  return executar('Falha ao renomear nível', (tx, escolaId) =>
    renomearNivel(tx, escolaId, id.data, dados.data.nome),
  );
}

export async function moverNivelAction(
  nivelId: unknown,
  direcao: unknown,
): Promise<ResultadoFormulario> {
  const id = z.uuid().safeParse(nivelId);
  const sentido = z.enum(DIRECOES).safeParse(direcao);
  if (!id.success || !sentido.success) return NIVEL_NAO_ENCONTRADO;
  return executar('Falha ao mover nível', (tx, escolaId) =>
    moverNivel(tx, escolaId, id.data, sentido.data),
  );
}

export async function arquivarNivelAction(nivelId: unknown): Promise<ResultadoFormulario> {
  const id = z.uuid().safeParse(nivelId);
  if (!id.success) return NIVEL_NAO_ENCONTRADO;
  return executar('Falha ao arquivar nível', (tx, escolaId) =>
    arquivarNivel(tx, escolaId, id.data),
  );
}
