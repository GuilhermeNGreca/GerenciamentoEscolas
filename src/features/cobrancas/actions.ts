'use server';

import { revalidatePath } from 'next/cache';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import {
  cancelarCobranca,
  desfazerPagamento,
  gerarCobrancasDoMes,
  registrarPagamento,
} from './cadastro';
import { competenciaDoMes } from './geracao';
import { cobrancaIdSchema, mesSchema, registrarPagamentoSchema } from './schema';

const GESTAO = ['dono', 'gestor'] as const;

function atualizarTelas(alunoId?: string) {
  revalidatePath('/painel/financeiro');
  revalidatePath('/painel/alunos');
  revalidatePath('/painel');
  if (alunoId) revalidatePath(`/painel/alunos/${alunoId}`);
}

export async function gerarCobrancasAction(
  mes: unknown,
): Promise<{ ok: true; geradas: number } | { ok: false; erro: string }> {
  const { escola } = await exigirPapel(GESTAO);
  const valido = mesSchema.safeParse(mes);
  if (!valido.success) return { ok: false, erro: 'Mês inválido.' };

  try {
    const geradas = await consultarComoUsuario((tx) =>
      gerarCobrancasDoMes(tx, escola.id, competenciaDoMes(valido.data)),
    );
    atualizarTelas();
    return { ok: true, geradas };
  } catch (erro) {
    const resultado = resultadoDoErro(erro, 'Falha ao gerar mensalidades');
    return { ok: false, erro: resultado.ok ? 'Falha ao gerar mensalidades.' : resultado.erro };
  }
}

export async function registrarPagamentoAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = registrarPagamentoSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  try {
    const alunoId = await consultarComoUsuario((tx) =>
      registrarPagamento(tx, escola.id, dados.data, hojeEmSaoPaulo()),
    );
    atualizarTelas(alunoId);
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao registrar pagamento');
  }
  return { ok: true };
}

export async function desfazerPagamentoAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = cobrancaIdSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Cobrança não encontrada.' };

  try {
    const alunoId = await consultarComoUsuario((tx) =>
      desfazerPagamento(tx, escola.id, dados.data.cobrancaId),
    );
    atualizarTelas(alunoId);
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao desfazer pagamento');
  }
  return { ok: true };
}

export async function cancelarCobrancaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = cobrancaIdSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Cobrança não encontrada.' };

  try {
    const alunoId = await consultarComoUsuario((tx) =>
      cancelarCobranca(tx, escola.id, dados.data.cobrancaId),
    );
    atualizarTelas(alunoId);
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao cancelar cobrança');
  }
  return { ok: true };
}
