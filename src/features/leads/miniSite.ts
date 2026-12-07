import { and, asc, count, eq, gte, inArray, isNull, sql } from 'drizzle-orm';

import { escolas, horariosTurma, leads, matriculas, modalidades, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import type { HorarioDaTurma } from '@/features/turmas/queries';
import { ErroDeNegocio } from '@/lib/erros';

import { LIMITE_PEDIDOS_POR_DIA, observacoesDoPedido } from './regras';
import type { DadosPedidoAula } from './schema';

/*
 * Páginas públicas (visitante sem login): estas funções rodam no servidor, fora do RLS, e por
 * isso selecionam SÓ campos públicos. Nada de alunos, responsáveis, valores ou ocupação exata.
 */

export type TurmaDoMiniSite = {
  id: string;
  nome: string;
  faixaEtariaMin: number | null;
  faixaEtariaMax: number | null;
  /** Lotada: o mini-site mostra "Lista de espera", sem o número de vagas. */
  lotada: boolean;
  horarios: HorarioDaTurma[];
};

export type MiniSite = {
  escola: {
    id: string;
    nome: string;
    cidade: string | null;
    uf: string | null;
    telefone: string | null;
  };
  modalidades: { id: string; nome: string; descricao: string | null; turmas: TurmaDoMiniSite[] }[];
};

async function escolaPeloSlug(tx: TxRls, slug: string) {
  const [escola] = await tx
    .select({
      id: escolas.id,
      nome: escolas.nome,
      cidade: escolas.cidade,
      uf: escolas.uf,
      telefone: escolas.telefone,
    })
    .from(escolas)
    .where(and(eq(escolas.slug, slug), isNull(escolas.arquivadoEm)))
    .limit(1);
  return escola ?? null;
}

export async function obterMiniSite(tx: TxRls, slug: string): Promise<MiniSite | null> {
  const escola = await escolaPeloSlug(tx, slug);
  if (!escola) return null;

  const ocupacao = tx
    .select({ turmaId: matriculas.turmaId, total: count().as('total') })
    .from(matriculas)
    .where(
      and(
        eq(matriculas.escolaId, escola.id),
        inArray(matriculas.status, ['ativa', 'pausada']),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .groupBy(matriculas.turmaId)
    .as('ocupacao');

  const linhas = await tx
    .select({
      id: turmas.id,
      nome: turmas.nome,
      faixaEtariaMin: turmas.faixaEtariaMin,
      faixaEtariaMax: turmas.faixaEtariaMax,
      lotada: sql<boolean>`coalesce(${ocupacao.total}, 0) >= coalesce(${turmas.capacidade}, 2147483647)`,
      modalidadeId: modalidades.id,
      modalidade: modalidades.nome,
      descricao: modalidades.descricao,
    })
    .from(turmas)
    .innerJoin(modalidades, eq(modalidades.id, turmas.modalidadeId))
    .leftJoin(ocupacao, eq(ocupacao.turmaId, turmas.id))
    .where(
      and(
        eq(turmas.escolaId, escola.id),
        eq(turmas.ativa, true),
        isNull(turmas.arquivadoEm),
        isNull(modalidades.arquivadoEm),
      ),
    )
    .orderBy(asc(modalidades.nome), asc(turmas.nome));

  const horarios = linhas.length
    ? await tx
        .select({
          turmaId: horariosTurma.turmaId,
          diaSemana: horariosTurma.diaSemana,
          horaInicio: horariosTurma.horaInicio,
          horaFim: horariosTurma.horaFim,
        })
        .from(horariosTurma)
        .where(
          and(
            eq(horariosTurma.escolaId, escola.id),
            inArray(
              horariosTurma.turmaId,
              linhas.map((linha) => linha.id),
            ),
            isNull(horariosTurma.arquivadoEm),
          ),
        )
        .orderBy(asc(horariosTurma.diaSemana), asc(horariosTurma.horaInicio))
    : [];

  const porModalidade = new Map<string, MiniSite['modalidades'][number]>();
  for (const linha of linhas) {
    const grupo = porModalidade.get(linha.modalidadeId) ?? {
      id: linha.modalidadeId,
      nome: linha.modalidade,
      descricao: linha.descricao,
      turmas: [],
    };
    grupo.turmas.push({
      id: linha.id,
      nome: linha.nome,
      faixaEtariaMin: linha.faixaEtariaMin,
      faixaEtariaMax: linha.faixaEtariaMax,
      lotada: linha.lotada,
      horarios: horarios
        .filter((h) => h.turmaId === linha.id)
        .map(({ diaSemana, horaInicio, horaFim }) => ({ diaSemana, horaInicio, horaFim })),
    });
    porModalidade.set(linha.modalidadeId, grupo);
  }

  return { escola, modalidades: [...porModalidade.values()] };
}

/**
 * Grava o pedido de aula experimental como lead "novo" da escola do endereço (o formulário nunca
 * escolhe a escola). A turma, se vier, precisa ser uma turma ativa dessa escola.
 */
export async function registrarPedidoDeAula(
  tx: TxRls,
  slug: string,
  dados: DadosPedidoAula,
  agora: Date = new Date(),
): Promise<void> {
  const escola = await escolaPeloSlug(tx, slug);
  if (!escola) throw new ErroDeNegocio('Escola não encontrada.');

  let modalidadeInteresse: string | null = null;
  if (dados.turmaId) {
    const [turma] = await tx
      .select({ modalidade: modalidades.nome })
      .from(turmas)
      .innerJoin(modalidades, eq(modalidades.id, turmas.modalidadeId))
      .where(
        and(
          eq(turmas.escolaId, escola.id),
          eq(turmas.id, dados.turmaId),
          eq(turmas.ativa, true),
          isNull(turmas.arquivadoEm),
        ),
      )
      .limit(1);
    if (!turma) throw new ErroDeNegocio('Turma não encontrada. Escolha outra.', 'turmaId');
    modalidadeInteresse = turma.modalidade;
  }

  const umDiaAtras = new Date(agora.getTime() - 24 * 60 * 60 * 1000);
  const [recentes] = await tx
    .select({ total: count() })
    .from(leads)
    .where(
      and(
        eq(leads.escolaId, escola.id),
        eq(leads.telefone, dados.telefone),
        gte(leads.criadoEm, umDiaAtras),
      ),
    );
  if ((recentes?.total ?? 0) >= LIMITE_PEDIDOS_POR_DIA) {
    throw new ErroDeNegocio(
      'Recebemos seus pedidos anteriores. A escola vai entrar em contato em breve.',
    );
  }

  await tx.insert(leads).values({
    escolaId: escola.id,
    nome: dados.nome,
    telefone: dados.telefone,
    modalidadeInteresse,
    turmaInteresseId: dados.turmaId,
    origem: 'Mini-site',
    status: 'novo',
    observacoes: observacoesDoPedido(dados.idade, dados.mensagem),
    consentimentoEm: agora,
  });
}
