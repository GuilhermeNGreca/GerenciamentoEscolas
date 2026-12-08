'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { garantirContaDoPainel } from '@/lib/auth/contasPainel';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { adicionarMembro, alterarPapel, desativarMembro } from './cadastro';
import { alterarPapelSchema, novoMembroSchema } from './schema';

// Só o dono mexe na equipe (o RLS de membros_escola exige o mesmo).
const SO_O_DONO = ['dono'] as const;
const NAO_ENCONTRADO: ResultadoFormulario = { ok: false, erro: 'Pessoa não encontrada.' };

function atualizarTelas() {
  revalidatePath('/painel', 'layout');
}

export async function adicionarMembroAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(SO_O_DONO);
  const dados = novoMembroSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);
  try {
    await consultarComoUsuario((tx) =>
      adicionarMembro(tx, escola.id, dados.data, garantirContaDoPainel),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao adicionar à equipe');
  }
  atualizarTelas();
  return { ok: true };
}

export async function alterarPapelAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola, membroId } = await exigirPapel(SO_O_DONO);
  const dados = alterarPapelSchema.safeParse(entrada);
  if (!dados.success) return NAO_ENCONTRADO;
  try {
    await consultarComoUsuario((tx) =>
      alterarPapel(tx, escola.id, membroId, dados.data.membroId, dados.data.papel),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao mudar o papel');
  }
  atualizarTelas();
  return { ok: true };
}

export async function desativarMembroAction(alvoId: unknown): Promise<ResultadoFormulario> {
  const { escola, membroId } = await exigirPapel(SO_O_DONO);
  const id = z.uuid().safeParse(alvoId);
  if (!id.success) return NAO_ENCONTRADO;
  try {
    await consultarComoUsuario((tx) => desativarMembro(tx, escola.id, membroId, id.data));
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao desativar');
  }
  atualizarTelas();
  return { ok: true };
}
