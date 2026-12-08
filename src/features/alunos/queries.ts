import { and, asc, count, desc, eq, inArray, isNotNull, isNull, ne } from 'drizzle-orm';

import {
  alunos,
  cobrancas,
  matriculas,
  modalidades,
  niveis,
  planos,
  responsaveis,
  turmas,
} from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { calcularSituacaoFinanceira } from '@/features/cobrancas/regras';
import { hojeEmSaoPaulo } from '@/lib/datas';

import { montarResumoAlunos } from './resumo';
import type { AlunoArquivado, AlunoDetalhe, AlunoResumo, OpcoesDoCadastro } from './types';

/** Alunos da escola com turma, próximo vencimento e status financeiro. */
export async function listarAlunosDoPainel(
  tx: TxRls,
  escolaId: string,
  agora: Date = new Date(),
): Promise<AlunoResumo[]> {
  const listaAlunos = await tx
    .select({ id: alunos.id, nome: alunos.nome })
    .from(alunos)
    .where(and(eq(alunos.escolaId, escolaId), isNull(alunos.arquivadoEm)));

  const listaMatriculas = await tx
    .select({ alunoId: matriculas.alunoId, turma: turmas.nome })
    .from(matriculas)
    .innerJoin(turmas, eq(turmas.id, matriculas.turmaId))
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        ne(matriculas.status, 'cancelada'),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .orderBy(asc(turmas.nome));

  const cobrancasAbertas = await tx
    .select({
      alunoId: cobrancas.alunoId,
      status: cobrancas.status,
      vencimento: cobrancas.vencimento,
    })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        inArray(cobrancas.status, ['pendente', 'atrasada']),
        isNull(cobrancas.arquivadoEm),
      ),
    );

  return montarResumoAlunos(listaAlunos, listaMatriculas, cobrancasAbertas, hojeEmSaoPaulo(agora));
}

/** Alunos arquivados, do arquivamento mais recente para o mais antigo. */
export async function listarAlunosArquivados(
  tx: TxRls,
  escolaId: string,
): Promise<AlunoArquivado[]> {
  const lista = await tx
    .select({ id: alunos.id, nome: alunos.nome, arquivadoEm: alunos.arquivadoEm })
    .from(alunos)
    .where(and(eq(alunos.escolaId, escolaId), isNotNull(alunos.arquivadoEm)))
    .orderBy(desc(alunos.arquivadoEm), asc(alunos.nome));
  return lista.map((a) => ({
    id: a.id,
    nome: a.nome,
    arquivadoEm: a.arquivadoEm ? hojeEmSaoPaulo(a.arquivadoEm) : '',
  }));
}

export async function contarAlunosArquivados(tx: TxRls, escolaId: string): Promise<number> {
  const [linha] = await tx
    .select({ total: count() })
    .from(alunos)
    .where(and(eq(alunos.escolaId, escolaId), isNotNull(alunos.arquivadoEm)));
  return linha?.total ?? 0;
}

const ORDEM_STATUS = { ativa: 0, pausada: 1, cancelada: 2 } as const;

/**
 * Ficha completa do aluno para o painel, ou null se não existir. Aluno arquivado só vem com
 * `incluirArquivado` (a ficha mostra para poder reativar; a edição não).
 */
export async function obterAlunoDetalhe(
  tx: TxRls,
  escolaId: string,
  alunoId: string,
  {
    agora = new Date(),
    incluirArquivado = false,
  }: { agora?: Date; incluirArquivado?: boolean } = {},
): Promise<AlunoDetalhe | null> {
  const [aluno] = await tx
    .select({
      id: alunos.id,
      nome: alunos.nome,
      dataNascimento: alunos.dataNascimento,
      telefone: alunos.telefone,
      observacoesSaude: alunos.observacoesSaude,
      userId: alunos.userId,
      responsavelId: alunos.responsavelId,
      nivelId: niveis.id,
      nivelNome: niveis.nome,
      modalidade: modalidades.nome,
      arquivadoEm: alunos.arquivadoEm,
    })
    .from(alunos)
    .leftJoin(niveis, eq(niveis.id, alunos.nivelId))
    .leftJoin(modalidades, eq(modalidades.id, niveis.modalidadeId))
    .where(
      and(
        eq(alunos.escolaId, escolaId),
        eq(alunos.id, alunoId),
        incluirArquivado ? undefined : isNull(alunos.arquivadoEm),
      ),
    )
    .limit(1);
  if (!aluno) {
    return null;
  }

  const [responsavel] = aluno.responsavelId
    ? await tx
        .select({
          id: responsaveis.id,
          nome: responsaveis.nome,
          telefone: responsaveis.telefone,
          email: responsaveis.email,
          cpf: responsaveis.cpf,
          userId: responsaveis.userId,
        })
        .from(responsaveis)
        .where(and(eq(responsaveis.escolaId, escolaId), eq(responsaveis.id, aluno.responsavelId)))
        .limit(1)
    : [];

  const listaMatriculas = await tx
    .select({
      id: matriculas.id,
      status: matriculas.status,
      diaVencimento: matriculas.diaVencimento,
      descontoCentavos: matriculas.descontoCentavos,
      dataInicio: matriculas.dataInicio,
      dataFim: matriculas.dataFim,
      turmaId: turmas.id,
      turmaNome: turmas.nome,
      planoNome: planos.nome,
      planoValor: planos.valorCentavos,
      periodicidade: planos.periodicidade,
    })
    .from(matriculas)
    .innerJoin(turmas, eq(turmas.id, matriculas.turmaId))
    .innerJoin(planos, eq(planos.id, matriculas.planoId))
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.alunoId, alunoId),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .orderBy(desc(matriculas.dataInicio));

  const abertas = await tx
    .select({ status: cobrancas.status, vencimento: cobrancas.vencimento })
    .from(cobrancas)
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        eq(cobrancas.alunoId, alunoId),
        inArray(cobrancas.status, ['pendente', 'atrasada']),
        isNull(cobrancas.arquivadoEm),
      ),
    );

  return {
    id: aluno.id,
    nome: aluno.nome,
    dataNascimento: aluno.dataNascimento,
    telefone: aluno.telefone,
    observacoesSaude: aluno.observacoesSaude,
    nivel:
      aluno.nivelId && aluno.nivelNome
        ? { id: aluno.nivelId, nome: aluno.nivelNome, modalidade: aluno.modalidade ?? '' }
        : null,
    arquivadoEm: aluno.arquivadoEm ? hojeEmSaoPaulo(aluno.arquivadoEm) : null,
    temAcessoAoPortal: aluno.userId !== null,
    responsavel: responsavel
      ? {
          id: responsavel.id,
          nome: responsavel.nome,
          telefone: responsavel.telefone,
          email: responsavel.email,
          cpf: responsavel.cpf,
          temAcessoAoPortal: responsavel.userId !== null,
        }
      : null,
    matriculas: listaMatriculas
      .map((m) => ({
        id: m.id,
        status: m.status,
        diaVencimento: m.diaVencimento,
        descontoCentavos: m.descontoCentavos,
        dataInicio: m.dataInicio,
        dataFim: m.dataFim,
        turma: { id: m.turmaId, nome: m.turmaNome },
        plano: { nome: m.planoNome, valorCentavos: m.planoValor, periodicidade: m.periodicidade },
      }))
      .sort((a, b) => ORDEM_STATUS[a.status] - ORDEM_STATUS[b.status]),
    situacao: calcularSituacaoFinanceira(abertas, hojeEmSaoPaulo(agora)),
  };
}

/** Níveis (com a modalidade) e responsáveis da escola, para o formulário do aluno. */
export async function obterOpcoesDoCadastro(
  tx: TxRls,
  escolaId: string,
): Promise<OpcoesDoCadastro> {
  const listaNiveis = await tx
    .select({ id: niveis.id, nome: niveis.nome, modalidade: modalidades.nome })
    .from(niveis)
    .innerJoin(modalidades, eq(modalidades.id, niveis.modalidadeId))
    .where(
      and(
        eq(niveis.escolaId, escolaId),
        isNull(niveis.arquivadoEm),
        isNull(modalidades.arquivadoEm),
      ),
    )
    .orderBy(asc(modalidades.nome), asc(niveis.ordem), asc(niveis.nome));

  const listaResponsaveis = await tx
    .select({ id: responsaveis.id, nome: responsaveis.nome, telefone: responsaveis.telefone })
    .from(responsaveis)
    .where(and(eq(responsaveis.escolaId, escolaId), isNull(responsaveis.arquivadoEm)))
    .orderBy(asc(responsaveis.nome));

  return {
    niveis: listaNiveis,
    responsaveis: listaResponsaveis.map((r) => ({
      id: r.id,
      nome: r.nome,
      finalCelular: r.telefone ? r.telefone.slice(-4) : null,
    })),
  };
}
