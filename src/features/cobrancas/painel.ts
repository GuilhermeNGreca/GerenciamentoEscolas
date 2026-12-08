import { and, eq, isNull, ne, sql, type SQL } from 'drizzle-orm';

import { alunos, cobrancas, matriculas, planos, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

import { cobrancasAGerar, type MatriculaParaCobrar } from './geracao';
import { condicaoEmAtraso, estaEmAtraso } from './regras';
import { emissaoDaCobranca, instanteOuNulo } from './emissaoNaTela';
import type { CobrancaDoPainel, ResumoDoMes } from './types';

async function selecionarCobrancas(
  tx: TxRls,
  escolaId: string,
  filtro: SQL | undefined,
  hoje: string,
): Promise<CobrancaDoPainel[]> {
  const linhas = await tx
    .select({
      id: cobrancas.id,
      alunoId: cobrancas.alunoId,
      alunoNome: alunos.nome,
      descricao: cobrancas.descricao,
      valorCentavos: cobrancas.valorCentavos,
      vencimento: cobrancas.vencimento,
      status: cobrancas.status,
      pagoEm: cobrancas.pagoEm,
      metodo: cobrancas.metodo,
      idExterno: cobrancas.idExterno,
      formaEmitida: cobrancas.formaEmitida,
      pixCopiaECola: cobrancas.pixCopiaECola,
      boletoUrl: cobrancas.boletoUrl,
      boletoLinhaDigitavel: cobrancas.boletoLinhaDigitavel,
      ultimoLembreteEm: sql<unknown>`(select max(l.enviado_em) from lembretes_cobranca l where l.cobranca_id = ${cobrancas.id})`,
    })
    .from(cobrancas)
    .innerJoin(alunos, eq(alunos.id, cobrancas.alunoId))
    .where(and(eq(cobrancas.escolaId, escolaId), isNull(cobrancas.arquivadoEm), filtro))
    .orderBy(cobrancas.vencimento, alunos.nome);

  return linhas.map((linha) => ({
    id: linha.id,
    alunoId: linha.alunoId,
    alunoNome: linha.alunoNome,
    descricao: linha.descricao,
    valorCentavos: linha.valorCentavos,
    vencimento: linha.vencimento,
    situacao:
      linha.status === 'paga' || linha.status === 'cancelada'
        ? linha.status
        : estaEmAtraso(linha, hoje)
          ? 'atrasada'
          : 'pendente',
    pagoEm: linha.pagoEm?.toISOString() ?? null,
    metodo: linha.metodo,
    podeDesfazer: linha.status === 'paga' && linha.idExterno === null,
    emissao: emissaoDaCobranca(linha),
    ultimoLembreteEm: instanteOuNulo(linha.ultimoLembreteEm),
  }));
}

/** Cobranças de uma competência (AAAA-MM-01), inclusive as canceladas. */
export function listarCobrancasDoMes(
  tx: TxRls,
  escolaId: string,
  competencia: string,
  hoje: string,
): Promise<CobrancaDoPainel[]> {
  return selecionarCobrancas(tx, escolaId, eq(cobrancas.competencia, competencia), hoje);
}

/** Todas as cobranças em atraso, de qualquer mês. */
export function listarCobrancasEmAtraso(
  tx: TxRls,
  escolaId: string,
  hoje: string,
): Promise<CobrancaDoPainel[]> {
  return selecionarCobrancas(tx, escolaId, condicaoEmAtraso(hoje), hoje);
}

/** Histórico de cobranças do aluno, da mais recente para a mais antiga. */
export async function listarCobrancasDoAluno(
  tx: TxRls,
  escolaId: string,
  alunoId: string,
  hoje: string,
): Promise<CobrancaDoPainel[]> {
  const lista = await selecionarCobrancas(tx, escolaId, eq(cobrancas.alunoId, alunoId), hoje);
  return lista.reverse();
}

export function resumirCobrancas(lista: readonly CobrancaDoPainel[]): ResumoDoMes {
  const soma = (filtro: (c: CobrancaDoPainel) => boolean) =>
    lista.filter(filtro).reduce((total, c) => total + c.valorCentavos, 0);
  return {
    previstoCentavos: soma((c) => c.situacao !== 'cancelada'),
    recebidoCentavos: soma((c) => c.situacao === 'paga'),
    emAbertoCentavos: soma((c) => c.situacao === 'pendente'),
    emAtrasoCentavos: soma((c) => c.situacao === 'atrasada'),
  };
}

/** Matrículas ativas com plano e turma, no formato da regra de geração. */
async function matriculasParaCobrar(tx: TxRls, escolaId: string): Promise<MatriculaParaCobrar[]> {
  const linhas = await tx
    .select({
      id: matriculas.id,
      alunoId: matriculas.alunoId,
      turmaNome: turmas.nome,
      status: matriculas.status,
      diaVencimento: matriculas.diaVencimento,
      descontoCentavos: matriculas.descontoCentavos,
      dataInicio: matriculas.dataInicio,
      dataFim: matriculas.dataFim,
      periodicidade: planos.periodicidade,
      valorCentavos: planos.valorCentavos,
    })
    .from(matriculas)
    .innerJoin(turmas, eq(turmas.id, matriculas.turmaId))
    .innerJoin(planos, eq(planos.id, matriculas.planoId))
    .innerJoin(alunos, eq(alunos.id, matriculas.alunoId))
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.status, 'ativa'),
        isNull(matriculas.arquivadoEm),
        isNull(alunos.arquivadoEm),
      ),
    );
  return linhas.map(({ periodicidade, valorCentavos, ...resto }) => ({
    ...resto,
    plano: { periodicidade, valorCentavos },
  }));
}

/** Cobranças que "Gerar mensalidades" criaria agora na competência. */
export async function previaDaGeracao(tx: TxRls, escolaId: string, competencia: string) {
  const lista = await matriculasParaCobrar(tx, escolaId);
  const cobradas = await tx
    .select({ matriculaId: cobrancas.matriculaId })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        eq(cobrancas.competencia, competencia),
        ne(cobrancas.status, 'cancelada'),
      ),
    );
  return cobrancasAGerar(lista, competencia, new Set(cobradas.map((c) => c.matriculaId)));
}
