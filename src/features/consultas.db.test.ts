/**
 * Confere as consultas das telas contra os dados do seed (rode `pnpm db:seed` antes).
 * As consultas rodam pelo executarComRls, como nas telas; os valores esperados vêm de SQL direto.
 */
import { existsSync } from 'node:fs';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}
const { obterDatabaseUrl } = await import('@/db/env');
const { executarComRls } = await import('@/db/rls');
const { obterIndicadores } = await import('@/features/indicadores/queries');
const { listarAlunosDoPainel } = await import('@/features/alunos/queries');
const { listarMensalidadesDoPortal } = await import('@/features/cobrancas/queries');
const { listarHorariosDoPortal } = await import('@/features/turmas/queries');
const { obterEscolaDoPortal } = await import('@/features/escolas/queries');

// Conexão como `postgres` (ignora o RLS) só para calcular os valores esperados.
const sql = postgres(obterDatabaseUrl(), { prepare: false, max: 1, onnotice: () => {} });

let escolaId = '';
let dono = '';
let professora = '';
let responsavel = '';

beforeAll(async () => {
  const [linha] = await sql<
    { escola_id: string; dono: string; professora: string; responsavel: string }[]
  >`
    select e.id as escola_id,
           (select user_id from membros_escola where escola_id = e.id and papel = 'dono') as dono,
           (select user_id from membros_escola where escola_id = e.id and nome = 'Juliana Prado') as professora,
           (select user_id from responsaveis where escola_id = e.id and user_id is not null limit 1) as responsavel
    from escolas e where e.slug = 'escola-ginga'`;
  if (!linha) {
    throw new Error('Escola do seed não encontrada. Rode `pnpm db:seed` antes do teste.');
  }
  ({ escola_id: escolaId, dono, professora, responsavel } = linha);
});

afterAll(async () => {
  await sql.end();
});

const HOJE_SP = sql`(now() at time zone 'America/Sao_Paulo')::date`;
const INICIO_MES_SP = sql`(date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')`;
const FIM_MES_SP = sql`((date_trunc('month', now() at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo')`;

describe('painel: indicadores do dono', () => {
  it('batem com o banco', async () => {
    const indicadores = await executarComRls(dono, (tx) => obterIndicadores(tx, escolaId));

    const [esperado] = await sql<
      {
        ativos: number;
        recebido: number;
        atraso: number;
        qtd_atraso: number;
        leads: number;
      }[]
    >`
      select
        (select count(distinct m.aluno_id)::int from matriculas m join alunos a on a.id = m.aluno_id
          where m.escola_id = ${escolaId} and m.status = 'ativa'
            and m.arquivado_em is null and a.arquivado_em is null) as ativos,
        (select coalesce(sum(valor_centavos), 0)::int from cobrancas
          where escola_id = ${escolaId} and status = 'paga' and arquivado_em is null
            and pago_em >= ${INICIO_MES_SP} and pago_em < ${FIM_MES_SP}) as recebido,
        (select coalesce(sum(valor_centavos), 0)::int from cobrancas
          where escola_id = ${escolaId} and arquivado_em is null
            and (status = 'atrasada' or (status = 'pendente' and vencimento < ${HOJE_SP}))) as atraso,
        (select count(*)::int from cobrancas
          where escola_id = ${escolaId} and arquivado_em is null
            and (status = 'atrasada' or (status = 'pendente' and vencimento < ${HOJE_SP}))) as qtd_atraso,
        (select count(*)::int from leads
          where escola_id = ${escolaId} and arquivado_em is null
            and criado_em >= ${INICIO_MES_SP} and criado_em < ${FIM_MES_SP}) as leads`;

    expect(indicadores).toEqual({
      alunosAtivos: esperado!.ativos,
      recebidoNoMesCentavos: esperado!.recebido,
      emAtrasoCentavos: esperado!.atraso,
      cobrancasEmAtraso: esperado!.qtd_atraso,
      novosLeadsNoMes: esperado!.leads,
    });
    // Seed: 25 alunos, 1 matrícula pausada e 1 cancelada.
    expect(indicadores.alunosAtivos).toBe(23);
    expect(indicadores.cobrancasEmAtraso).toBeGreaterThan(0);
  });
});

describe('painel: lista de alunos', () => {
  it('o dono vê os 25 alunos, com os atrasados certos', async () => {
    const alunos = await executarComRls(dono, (tx) => listarAlunosDoPainel(tx, escolaId));
    expect(alunos).toHaveLength(25);

    const atrasados = await sql<{ nome: string }[]>`
      select distinct a.nome from alunos a join cobrancas c on c.aluno_id = a.id
      where a.escola_id = ${escolaId} and c.arquivado_em is null
        and (c.status = 'atrasada' or (c.status = 'pendente' and c.vencimento < ${HOJE_SP}))`;
    expect(
      alunos
        .filter((a) => a.status === 'em_atraso')
        .map((a) => a.nome)
        .sort(),
    ).toEqual(atrasados.map((a) => a.nome).sort());
  });

  it('a professora só enxerga os alunos das próprias turmas (RLS)', async () => {
    const alunos = await executarComRls(professora, (tx) => listarAlunosDoPainel(tx, escolaId));
    const esperados = await sql<{ nome: string }[]>`
      select distinct a.nome from alunos a
      join matriculas m on m.aluno_id = a.id and m.status <> 'cancelada'
      join turmas t on t.id = m.turma_id
      join membros_escola p on p.id = t.professor_id
      where a.escola_id = ${escolaId} and p.user_id = ${professora}`;
    expect(alunos.map((a) => a.nome).sort()).toEqual(esperados.map((a) => a.nome).sort());
    expect(alunos.length).toBeLessThan(25);
  });
});

describe('portal: responsável só vê os próprios filhos', () => {
  it('a escola do portal é a Escola Ginga', async () => {
    const escola = await executarComRls(responsavel, obterEscolaDoPortal);
    expect(escola).toEqual({ id: escolaId, nome: 'Escola Ginga' });
  });

  it('mensalidades: só dos filhos, todas as não canceladas', async () => {
    const mensalidades = await executarComRls(responsavel, (tx) =>
      listarMensalidadesDoPortal(tx, escolaId),
    );
    const esperadas = await sql<{ id: string; nome: string }[]>`
      select c.id, a.nome from cobrancas c
      join alunos a on a.id = c.aluno_id
      join responsaveis r on r.id = a.responsavel_id
      where r.user_id = ${responsavel} and c.status <> 'cancelada' and c.arquivado_em is null`;

    expect(mensalidades.length).toBeGreaterThan(0);
    expect(mensalidades.map((m) => m.id).sort()).toEqual(esperadas.map((m) => m.id).sort());
    expect(new Set(mensalidades.map((m) => m.alunoNome))).toEqual(
      new Set(esperadas.map((m) => m.nome)),
    );
  });

  it('horários: só das turmas com matrícula ativa dos filhos', async () => {
    const turmas = await executarComRls(responsavel, (tx) => listarHorariosDoPortal(tx, escolaId));
    const esperadas = await sql<{ turma: string }[]>`
      select t.nome as turma from matriculas m
      join alunos a on a.id = m.aluno_id
      join responsaveis r on r.id = a.responsavel_id
      join turmas t on t.id = m.turma_id
      where r.user_id = ${responsavel} and m.status = 'ativa' and m.arquivado_em is null`;

    expect(turmas.map((t) => t.turmaNome).sort()).toEqual(esperadas.map((t) => t.turma).sort());
    expect(turmas.every((t) => t.horarios.length > 0)).toBe(true);
  });

  it('não vê dados da gestão (leads) nem de outros alunos', async () => {
    const indicadores = await executarComRls(responsavel, (tx) => obterIndicadores(tx, escolaId));
    expect(indicadores.novosLeadsNoMes).toBe(0);

    const alunosVisiveis = await executarComRls(responsavel, (tx) =>
      listarAlunosDoPainel(tx, escolaId),
    );
    const filhos = await sql<{ nome: string }[]>`
      select a.nome from alunos a join responsaveis r on r.id = a.responsavel_id
      where r.user_id = ${responsavel}`;
    expect(alunosVisiveis.map((a) => a.nome).sort()).toEqual(filhos.map((f) => f.nome).sort());
  });
});
