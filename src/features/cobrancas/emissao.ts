import { and, eq, isNull } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { alunos, cobrancas, responsaveis } from '@/db/schema';
import { ErroDeNegocio } from '@/lib/erros';
import type { EventoDePagamento, ProvedorPagamentos } from '@/lib/pagamentos';

export type FormaDeEmissao = 'pix' | 'boleto';

/** Falta o pagador (responsável com CPF): o portal mostra "fale com a escola". */
export class PagadorIncompleto extends ErroDeNegocio {
  constructor(message: string) {
    super(message);
    this.name = 'PagadorIncompleto';
  }
}

/**
 * Emite o Pix ou o boleto da mensalidade no provedor de pagamentos e guarda os dados para pagar.
 * O pagador é o responsável do aluno (precisa de CPF); o cadastro dele no provedor é criado na
 * primeira emissão e reaproveitado depois. Emitir de novo na mesma forma não duplica a cobrança;
 * trocar de forma cancela a anterior no provedor.
 */
export async function emitirCobranca(
  tx: TxRls,
  escolaId: string,
  cobrancaId: string,
  forma: FormaDeEmissao,
  provedor: ProvedorPagamentos,
  hoje: string,
): Promise<string> {
  const [cobranca] = await tx
    .select({
      id: cobrancas.id,
      alunoId: cobrancas.alunoId,
      descricao: cobrancas.descricao,
      valorCentavos: cobrancas.valorCentavos,
      vencimento: cobrancas.vencimento,
      status: cobrancas.status,
      idExterno: cobrancas.idExterno,
      formaEmitida: cobrancas.formaEmitida,
      responsavelId: responsaveis.id,
      pagadorNome: responsaveis.nome,
      pagadorCpf: responsaveis.cpf,
      pagadorEmail: responsaveis.email,
      pagadorTelefone: responsaveis.telefone,
      clienteIdExterno: responsaveis.clienteIdExterno,
    })
    .from(cobrancas)
    .innerJoin(
      alunos,
      and(eq(alunos.escolaId, cobrancas.escolaId), eq(alunos.id, cobrancas.alunoId)),
    )
    .leftJoin(
      responsaveis,
      and(eq(responsaveis.escolaId, alunos.escolaId), eq(responsaveis.id, alunos.responsavelId)),
    )
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        eq(cobrancas.id, cobrancaId),
        isNull(cobrancas.arquivadoEm),
      ),
    )
    // Dois cliques ao mesmo tempo não criam duas cobranças no provedor.
    .for('update', { of: cobrancas });

  if (!cobranca) throw new ErroDeNegocio('Mensalidade não encontrada.');
  if (cobranca.status === 'paga') throw new ErroDeNegocio('Esta mensalidade já está paga.');
  if (cobranca.status === 'cancelada') throw new ErroDeNegocio('Esta mensalidade foi cancelada.');
  if (cobranca.formaEmitida === forma) return cobranca.alunoId;
  if (cobranca.valorCentavos <= 0)
    throw new ErroDeNegocio('Esta mensalidade não tem valor a pagar.');
  if (!cobranca.responsavelId || !cobranca.pagadorNome) {
    throw new PagadorIncompleto(
      'O aluno não tem responsável cadastrado. Cadastre o responsável, com CPF, para gerar a cobrança.',
    );
  }
  if (!cobranca.pagadorCpf) {
    throw new PagadorIncompleto(`Cadastre o CPF de ${cobranca.pagadorNome} para gerar a cobrança.`);
  }

  let clienteIdExterno = cobranca.clienteIdExterno;
  if (!clienteIdExterno) {
    ({ idExterno: clienteIdExterno } = await provedor.criarCliente({
      nome: cobranca.pagadorNome,
      cpf: cobranca.pagadorCpf,
      email: cobranca.pagadorEmail ?? undefined,
      telefone: cobranca.pagadorTelefone ?? undefined,
    }));
    await tx
      .update(responsaveis)
      .set({ clienteIdExterno })
      .where(and(eq(responsaveis.escolaId, escolaId), eq(responsaveis.id, cobranca.responsavelId)));
  }

  if (cobranca.idExterno) await provedor.cancelarCobranca(cobranca.idExterno);
  const criada = await provedor.criarCobranca({
    clienteIdExterno,
    valorCentavos: cobranca.valorCentavos,
    // O provedor não aceita vencimento no passado: a atrasada vence hoje.
    vencimento: cobranca.vencimento < hoje ? hoje : cobranca.vencimento,
    descricao: cobranca.descricao,
    metodo: forma,
    referenciaInterna: cobranca.id,
  });
  await tx
    .update(cobrancas)
    .set({
      idExterno: criada.idExterno,
      formaEmitida: forma,
      pixCopiaECola: criada.pix?.copiaECola ?? null,
      boletoUrl: criada.boleto?.url ?? null,
      boletoLinhaDigitavel: criada.boleto?.linhaDigitavel ?? null,
      emitidaEm: new Date(),
    })
    .where(and(eq(cobrancas.escolaId, escolaId), eq(cobrancas.id, cobranca.id)));
  return cobranca.alunoId;
}

/** Campos de emissão zerados (baixa manual de uma mensalidade que tinha Pix ou boleto). */
export const SEM_EMISSAO = {
  idExterno: null,
  formaEmitida: null,
  pixCopiaECola: null,
  boletoUrl: null,
  boletoLinhaDigitavel: null,
  emitidaEm: null,
} as const;

/**
 * Evento de "pagamento confirmado" que o provedor de teste mandaria ao webhook, para a gestão ver
 * a baixa automática funcionando. Só para o provedor de teste, fora de produção.
 */
export async function eventoDePagamentoSimulado(
  tx: TxRls,
  escolaId: string,
  cobrancaId: string,
  agora: Date = new Date(),
): Promise<EventoDePagamento> {
  const [cobranca] = await tx
    .select({
      status: cobrancas.status,
      idExterno: cobrancas.idExterno,
      formaEmitida: cobrancas.formaEmitida,
    })
    .from(cobrancas)
    .where(and(eq(cobrancas.escolaId, escolaId), eq(cobrancas.id, cobrancaId)));
  if (!cobranca) throw new ErroDeNegocio('Mensalidade não encontrada.');
  if (cobranca.status === 'paga') throw new ErroDeNegocio('Esta mensalidade já está paga.');
  if (!cobranca.idExterno || !cobranca.formaEmitida) {
    throw new ErroDeNegocio('Gere o Pix ou o boleto antes de simular o pagamento.');
  }
  return {
    tipo: 'pagamento_confirmado',
    idExterno: cobranca.idExterno,
    pagoEm: agora.toISOString(),
    metodo: cobranca.formaEmitida,
  };
}
