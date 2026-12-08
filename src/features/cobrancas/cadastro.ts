import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { and, eq, inArray, isNull } from 'drizzle-orm';

import { cobrancas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { ErroDeNegocio } from '@/lib/erros';
import { obterProvedorPagamentos, type ProvedorPagamentos } from '@/lib/pagamentos';
import { FUSO_HORARIO } from '@/lib/format';

import { SEM_EMISSAO } from './emissao';
import { previaDaGeracao } from './painel';
import type { DadosPagamento } from './schema';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Gera as cobranças da competência para as matrículas ativas que ainda não têm. Rodar de novo
 * não duplica: o índice único (matrícula, competência) descarta o que outra execução já criou.
 */
export async function gerarCobrancasDoMes(
  tx: TxRls,
  escolaId: string,
  competencia: string,
): Promise<number> {
  const novas = await previaDaGeracao(tx, escolaId, competencia);
  if (novas.length === 0) return 0;
  const criadas = await tx
    .insert(cobrancas)
    .values(novas.map((nova) => ({ ...nova, escolaId, status: 'pendente' as const })))
    .onConflictDoNothing()
    .returning({ id: cobrancas.id });
  return criadas.length;
}

async function obterCobranca(tx: TxRls, escolaId: string, cobrancaId: string) {
  const [cobranca] = await tx
    .select({
      id: cobrancas.id,
      alunoId: cobrancas.alunoId,
      status: cobrancas.status,
      idExterno: cobrancas.idExterno,
    })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        eq(cobrancas.id, cobrancaId),
        isNull(cobrancas.arquivadoEm),
      ),
    )
    .limit(1);
  if (!cobranca) throw new ErroDeNegocio('Cobrança não encontrada.');
  return cobranca;
}

/** Instante gravado para uma baixa: agora, se for hoje; senão, meio-dia daquele dia em São Paulo. */
export function instanteDoPagamento(data: string, hoje: string, agora: Date): Date {
  if (data === hoje) return agora;
  return dayjs.tz(`${data} 12:00`, FUSO_HORARIO).toDate();
}

type CancelarNoProvedor = Pick<ProvedorPagamentos, 'cancelarCobranca'>;

/**
 * Baixa manual ("recebi"). Se havia Pix ou boleto emitido, ele é cancelado no provedor e a
 * mensalidade vira uma baixa manual comum (pode ser desfeita). Devolve o id do aluno.
 */
export async function registrarPagamento(
  tx: TxRls,
  escolaId: string,
  dados: DadosPagamento,
  hoje: string,
  agora: Date = new Date(),
  provedor: CancelarNoProvedor = obterProvedorPagamentos(),
): Promise<string> {
  if (dados.pagoEm > hoje) {
    throw new ErroDeNegocio('A data do pagamento não pode ser no futuro.', 'pagoEm');
  }
  const cobranca = await obterCobranca(tx, escolaId, dados.cobrancaId);
  if (cobranca.status === 'paga') throw new ErroDeNegocio('Esta cobrança já está paga.');
  if (cobranca.status === 'cancelada') throw new ErroDeNegocio('Esta cobrança foi cancelada.');

  if (cobranca.idExterno) await provedor.cancelarCobranca(cobranca.idExterno);
  await tx
    .update(cobrancas)
    .set({
      status: 'paga',
      pagoEm: instanteDoPagamento(dados.pagoEm, hoje, agora),
      metodo: dados.metodo,
      ...SEM_EMISSAO,
    })
    .where(
      and(
        eq(cobrancas.id, cobranca.id),
        eq(cobrancas.escolaId, escolaId),
        inArray(cobrancas.status, ['pendente', 'atrasada']),
      ),
    );
  return cobranca.alunoId;
}

/** Desfaz uma baixa manual. Pagamentos confirmados pelo provedor não podem ser desfeitos aqui. */
export async function desfazerPagamento(
  tx: TxRls,
  escolaId: string,
  cobrancaId: string,
): Promise<string> {
  const cobranca = await obterCobranca(tx, escolaId, cobrancaId);
  if (cobranca.status !== 'paga') throw new ErroDeNegocio('Esta cobrança não está paga.');
  if (cobranca.idExterno !== null) {
    throw new ErroDeNegocio(
      'Este pagamento foi confirmado pelo provedor de pagamentos e não pode ser desfeito aqui.',
    );
  }
  // Volta a pendente; se já venceu, a regra de atraso a mostra como atrasada.
  await tx
    .update(cobrancas)
    .set({ status: 'pendente', pagoEm: null, metodo: null })
    .where(and(eq(cobrancas.id, cobranca.id), eq(cobrancas.escolaId, escolaId)));
  return cobranca.alunoId;
}

/** Cancela a mensalidade e, se houver Pix ou boleto emitido, a cobrança no provedor. */
export async function cancelarCobranca(
  tx: TxRls,
  escolaId: string,
  cobrancaId: string,
  provedor: CancelarNoProvedor = obterProvedorPagamentos(),
): Promise<string> {
  const cobranca = await obterCobranca(tx, escolaId, cobrancaId);
  if (cobranca.status === 'paga') {
    throw new ErroDeNegocio('Cobrança paga não pode ser cancelada. Desfaça o pagamento antes.');
  }
  if (cobranca.status === 'cancelada') throw new ErroDeNegocio('Esta cobrança já foi cancelada.');
  if (cobranca.idExterno) await provedor.cancelarCobranca(cobranca.idExterno);
  await tx
    .update(cobrancas)
    .set({ status: 'cancelada' })
    .where(and(eq(cobrancas.id, cobranca.id), eq(cobrancas.escolaId, escolaId)));
  return cobranca.alunoId;
}
