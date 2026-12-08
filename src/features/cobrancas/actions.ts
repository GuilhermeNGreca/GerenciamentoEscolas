'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db/client';
import { cobrancas } from '@/db/schema';

import { consultarComoUsuario, exigirPapel, obterEscolaDoPortalAtual } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import {
  ErroDeNegocio,
  resultadoDaValidacao,
  resultadoDoErro,
  type ResultadoFormulario,
} from '@/lib/erros';
import { obterProvedorPagamentos, pagamentosDeTeste } from '@/lib/pagamentos';
import { obterProvedorWhatsApp } from '@/lib/whatsapp';

import {
  cancelarCobranca,
  desfazerPagamento,
  gerarCobrancasDoMes,
  registrarPagamento,
} from './cadastro';
import { emitirCobranca, eventoDePagamentoSimulado, PagadorIncompleto } from './emissao';
import { competenciaDoMes } from './geracao';
import { enviarLembretes, type ResultadoDosLembretes } from './lembretes';
import { aplicarEventoDePagamento } from './webhook';
import {
  cobrancaIdSchema,
  emitirCobrancaSchema,
  mesSchema,
  registrarPagamentoSchema,
} from './schema';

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

export async function emitirCobrancaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = emitirCobrancaSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Cobrança não encontrada.' };

  try {
    const alunoId = await consultarComoUsuario((tx) =>
      emitirCobranca(
        tx,
        escola.id,
        dados.data.cobrancaId,
        dados.data.forma,
        obterProvedorPagamentos(),
        hojeEmSaoPaulo(),
      ),
    );
    atualizarTelas(alunoId);
    revalidatePath('/portal', 'layout');
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao emitir cobrança');
  }
  return { ok: true };
}

/** Só com o provedor de teste: faz o papel do provedor confirmando o pagamento no webhook. */
export async function simularPagamentoAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  if (!pagamentosDeTeste()) return { ok: false, erro: 'Simulação indisponível.' };
  const dados = cobrancaIdSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Cobrança não encontrada.' };

  try {
    const evento = await consultarComoUsuario((tx) =>
      eventoDePagamentoSimulado(tx, escola.id, dados.data.cobrancaId),
    );
    await aplicarEventoDePagamento(db, evento);
    atualizarTelas();
    revalidatePath('/portal', 'layout');
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao simular pagamento');
  }
  return { ok: true };
}

export async function enviarLembretesAction(): Promise<
  ({ ok: true } & ResultadoDosLembretes) | { ok: false; erro: string }
> {
  const { escola } = await exigirPapel(GESTAO);
  const linkDoPortal = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/portal/mensalidades`;
  try {
    const resultado = await consultarComoUsuario((tx) =>
      enviarLembretes(tx, escola.id, hojeEmSaoPaulo(), obterProvedorWhatsApp(), linkDoPortal),
    );
    revalidatePath('/painel/financeiro');
    revalidatePath('/painel/alunos', 'layout');
    return { ok: true, ...resultado };
  } catch (erro) {
    const resultado = resultadoDoErro(erro, 'Falha ao enviar lembretes');
    return { ok: false, erro: resultado.ok ? 'Falha ao enviar lembretes.' : resultado.erro };
  }
}

/**
 * O responsável gera o Pix da própria mensalidade no portal. A permissão é conferida com o RLS
 * dele (só enxerga as mensalidades dos seus alunos); a gravação roda no servidor, fora do RLS,
 * porque o portal não altera cobranças diretamente.
 */
export async function gerarPixDoPortalAction(entrada: unknown): Promise<ResultadoFormulario> {
  const escola = await obterEscolaDoPortalAtual();
  if (!escola) return { ok: false, erro: 'Sessão expirada. Entre novamente.' };
  const dados = cobrancaIdSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Mensalidade não encontrada.' };

  try {
    const [visivel] = await consultarComoUsuario((tx) =>
      tx
        .select({ id: cobrancas.id })
        .from(cobrancas)
        .where(and(eq(cobrancas.escolaId, escola.id), eq(cobrancas.id, dados.data.cobrancaId))),
    );
    if (!visivel) throw new ErroDeNegocio('Mensalidade não encontrada.');
    await db.transaction((tx) =>
      emitirCobranca(tx, escola.id, visivel.id, 'pix', obterProvedorPagamentos(), hojeEmSaoPaulo()),
    );
  } catch (erro) {
    if (erro instanceof PagadorIncompleto) {
      return { ok: false, erro: 'Para gerar o Pix, fale com a escola.' };
    }
    return resultadoDoErro(erro, 'Falha ao gerar Pix no portal');
  }
  revalidatePath('/portal', 'layout');
  revalidatePath('/painel/financeiro');
  return { ok: true };
}
