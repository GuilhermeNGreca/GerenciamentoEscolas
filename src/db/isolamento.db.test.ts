/**
 * Prova que o RLS isola as escolas entre si e restringe professor e responsável.
 * Roda no Supabase LOCAL (pnpm test:db). Tudo acontece dentro de transações desfeitas no fim,
 * então o banco não é alterado.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}
const { obterDatabaseUrl } = await import('./env');

const conexao = postgres(obterDatabaseUrl(), { prepare: false, max: 1, onnotice: () => {} });

afterAll(async () => {
  await conexao.end();
});

type Sql = postgres.TransactionSql;

class Desfazer extends Error {}

/** Executa o cenário numa transação que sempre é desfeita. */
async function emTransacaoDesfeita(cenario: (sql: Sql) => Promise<void>) {
  try {
    await conexao.begin(async (sql) => {
      await cenario(sql);
      throw new Desfazer();
    });
  } catch (erro) {
    if (!(erro instanceof Desfazer)) throw erro;
  }
}

/** Troca para o papel `authenticated` com o JWT do usuário, como o Supabase faz. */
async function comoUsuario<T>(sql: Sql, userId: string | null, consulta: () => Promise<T>) {
  if (userId) {
    const claims = JSON.stringify({ sub: userId, role: 'authenticated' });
    await sql`select set_config('request.jwt.claims', ${claims}, true)`;
    await sql`set local role authenticated`;
  } else {
    await sql`select set_config('request.jwt.claims', '{"role":"anon"}', true)`;
    await sql`set local role anon`;
  }
  // Em caso de erro não há reset: a transação (ou o savepoint em `falha`) desfaz o set local.
  const resultado = await consulta();
  await sql`reset role`;
  return resultado;
}

/** Verifica se a operação falha por violação de RLS, privilégio ou FK. */
async function falha(sql: Sql, operacao: () => Promise<unknown>): Promise<string | null> {
  await sql`savepoint tentativa`;
  try {
    await operacao();
    await sql`release savepoint tentativa`;
    return null;
  } catch (erro) {
    await sql`rollback to savepoint tentativa`;
    return erro instanceof Error ? erro.message : String(erro);
  }
}

async function criarUsuario(sql: Sql) {
  const id = randomUUID();
  await sql`
    insert into auth.users (instance_id, id, aud, role, email)
    values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
            ${`teste-${id}@isolamento.test`})
  `;
  return id;
}

/** Cria uma escola completa: dono, professor, turma, responsável, aluno, matrícula e cobrança. */
async function criarEscola(sql: Sql, nome: string) {
  const [escola] = await sql<{ id: string }[]>`
    insert into escolas (nome, slug) values (${nome}, ${`teste-${randomUUID()}`}) returning id
  `;
  const escolaId = escola!.id;
  const usuarioDono = await criarUsuario(sql);
  const usuarioProfessor = await criarUsuario(sql);
  const usuarioResponsavel = await criarUsuario(sql);

  await sql`insert into membros_escola (escola_id, user_id, papel, nome)
            values (${escolaId}, ${usuarioDono}, 'dono', 'Dono')`;
  const [professor] = await sql<{ id: string }[]>`
    insert into membros_escola (escola_id, user_id, papel, nome)
    values (${escolaId}, ${usuarioProfessor}, 'professor', 'Professor') returning id`;
  const [modalidade] = await sql<{ id: string }[]>`
    insert into modalidades (escola_id, nome) values (${escolaId}, 'Ballet') returning id`;
  const [turmaDoProfessor] = await sql<{ id: string }[]>`
    insert into turmas (escola_id, modalidade_id, professor_id, nome)
    values (${escolaId}, ${modalidade!.id}, ${professor!.id}, 'Turma do professor') returning id`;
  const [outraTurma] = await sql<{ id: string }[]>`
    insert into turmas (escola_id, modalidade_id, nome)
    values (${escolaId}, ${modalidade!.id}, 'Outra turma') returning id`;
  const [plano] = await sql<{ id: string }[]>`
    insert into planos (escola_id, nome, valor_centavos, periodicidade)
    values (${escolaId}, 'Mensal', 15000, 'mensal') returning id`;
  const [responsavel] = await sql<{ id: string }[]>`
    insert into responsaveis (escola_id, user_id, nome, cpf)
    values (${escolaId}, ${usuarioResponsavel}, 'Responsável', '12345678900') returning id`;

  const criarAluno = async (nomeAluno: string, turmaId: string, responsavelId: string | null) => {
    const [aluno] = await sql<{ id: string }[]>`
      insert into alunos (escola_id, responsavel_id, nome)
      values (${escolaId}, ${responsavelId}, ${nomeAluno}) returning id`;
    const [matricula] = await sql<{ id: string }[]>`
      insert into matriculas (escola_id, aluno_id, turma_id, plano_id, dia_vencimento, data_inicio)
      values (${escolaId}, ${aluno!.id}, ${turmaId}, ${plano!.id}, 10, '2026-01-01') returning id`;
    await sql`
      insert into cobrancas (escola_id, matricula_id, aluno_id, descricao, valor_centavos, vencimento, competencia)
      values (${escolaId}, ${matricula!.id}, ${aluno!.id}, 'Mensalidade', 15000, '2026-12-10', '2026-12-01')`;
    return aluno!.id;
  };

  // O filho do responsável está na turma do professor; o outro aluno, em outra turma e sem vínculo.
  const filho = await criarAluno('Filho', turmaDoProfessor!.id, responsavel!.id);
  const outroAluno = await criarAluno('Outro aluno', outraTurma!.id, null);

  await sql`insert into leads (escola_id, nome) values (${escolaId}, 'Lead')`;
  await sql`insert into avisos (escola_id, titulo, mensagem) values (${escolaId}, 'Aviso geral', '...')`;
  await sql`insert into avisos (escola_id, turma_id, titulo, mensagem)
            values (${escolaId}, ${outraTurma!.id}, 'Aviso de outra turma', '...')`;

  return {
    escolaId,
    usuarioDono,
    usuarioProfessor,
    usuarioResponsavel,
    turmaDoProfessor: turmaDoProfessor!.id,
    outraTurma: outraTurma!.id,
    plano: plano!.id,
    filho,
    outroAluno,
  };
}

const TABELAS = [
  'escolas',
  'membros_escola',
  'modalidades',
  'niveis',
  'turmas',
  'horarios_turma',
  'responsaveis',
  'alunos',
  'planos',
  'matriculas',
  'cobrancas',
  'presencas',
  'leads',
  'avisos',
  'lembretes_cobranca',
] as const;

/** Conta quantas linhas o usuário enxerga de cada tabela, filtrando pela escola. */
async function contarVisiveis(sql: Sql, escolaId: string) {
  const contagem: Record<string, number> = {};
  for (const tabela of TABELAS) {
    const coluna = tabela === 'escolas' ? 'id' : 'escola_id';
    const [linha] = await sql<{ total: number }[]>`
      select count(*)::int as total from ${sql(tabela)} where ${sql(coluna)} = ${escolaId}`;
    contagem[tabela] = linha!.total;
  }
  return contagem;
}

describe('RLS: estrutura', () => {
  it('todas as tabelas do schema public têm RLS ativado', async () => {
    const semRls = await conexao<{ tablename: string }[]>`
      select tablename from pg_tables where schemaname = 'public' and not rowsecurity`;
    expect(semRls.map((t) => t.tablename)).toEqual([]);
  });
});

describe('RLS: isolamento entre escolas', () => {
  it('o dono da escola A não lê nenhum dado da escola B', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');
      const b = await criarEscola(sql, 'Escola B');

      const visiveisA = await comoUsuario(sql, a.usuarioDono, () =>
        contarVisiveis(sql, a.escolaId),
      );
      const visiveisB = await comoUsuario(sql, a.usuarioDono, () =>
        contarVisiveis(sql, b.escolaId),
      );

      // Vê os próprios dados...
      expect(visiveisA.escolas).toBe(1);
      expect(visiveisA.alunos).toBe(2);
      expect(visiveisA.cobrancas).toBe(2);
      expect(visiveisA.leads).toBe(1);
      // ...e nada da outra escola.
      expect(Object.values(visiveisB).every((total) => total === 0)).toBe(true);
    });
  });

  it('o dono da escola A não altera nem cria dados na escola B', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');
      const b = await criarEscola(sql, 'Escola B');

      await comoUsuario(sql, a.usuarioDono, async () => {
        const atualizados = await sql`
          update alunos set nome = 'Invadido' where escola_id = ${b.escolaId} returning id`;
        expect(atualizados.count).toBe(0);

        const erroInsert = await falha(
          sql,
          () => sql`insert into alunos (escola_id, nome) values (${b.escolaId}, 'Intruso')`,
        );
        expect(erroInsert).toMatch(/row-level security/);

        // Não dá para mover um aluno próprio para a escola B.
        const erroMover = await falha(
          sql,
          () => sql`update alunos set escola_id = ${b.escolaId} where id = ${a.filho}`,
        );
        expect(erroMover).not.toBeNull();
      });
    });
  });

  it('não é possível ligar registros de escolas diferentes (FK composta)', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');
      const b = await criarEscola(sql, 'Escola B');

      await comoUsuario(sql, a.usuarioDono, async () => {
        // Matrícula na escola A apontando para aluno, turma e plano da escola B.
        const erro = await falha(
          sql,
          () => sql`
            insert into matriculas (escola_id, aluno_id, turma_id, plano_id, dia_vencimento, data_inicio)
            values (${a.escolaId}, ${b.filho}, ${b.turmaDoProfessor}, ${b.plano}, 10, '2026-01-01')`,
        );
        expect(erro).toMatch(/foreign key/);
      });
    });
  });

  it('ninguém apaga registros (soft delete) e o anon não lê nada', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');

      await comoUsuario(sql, a.usuarioDono, async () => {
        const apagados = await sql`delete from alunos where escola_id = ${a.escolaId} returning id`;
        expect(apagados.count).toBe(0);
      });

      const erroAnon = await falha(sql, () =>
        comoUsuario(sql, null, () => sql`select count(*) from alunos`),
      );
      expect(erroAnon).toMatch(/permission denied/);
    });
  });
});

describe('RLS: professor', () => {
  it('vê só as próprias turmas e os alunos delas, sem cobranças nem responsáveis', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');

      await comoUsuario(sql, a.usuarioProfessor, async () => {
        const turmas = await sql<{ id: string }[]>`select id from turmas`;
        expect(turmas.map((t) => t.id)).toEqual([a.turmaDoProfessor]);

        const alunos = await sql<{ id: string }[]>`select id from alunos`;
        expect(alunos.map((t) => t.id)).toEqual([a.filho]);

        const visiveis = await contarVisiveis(sql, a.escolaId);
        expect(visiveis.cobrancas).toBe(0);
        expect(visiveis.responsaveis).toBe(0);
        expect(visiveis.planos).toBe(0);
        expect(visiveis.leads).toBe(0);
        // Só o aviso geral; o da outra turma não.
        expect(visiveis.avisos).toBe(1);
      });
    });
  });

  it('faz a chamada só da própria turma e de alunos matriculados nela', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');

      await comoUsuario(sql, a.usuarioProfessor, async () => {
        const ok = await falha(
          sql,
          () => sql`insert into presencas (escola_id, turma_id, aluno_id, data, presente)
                    values (${a.escolaId}, ${a.turmaDoProfessor}, ${a.filho}, '2026-12-01', true)`,
        );
        expect(ok).toBeNull();

        const outraTurma = await falha(
          sql,
          () => sql`insert into presencas (escola_id, turma_id, aluno_id, data, presente)
                    values (${a.escolaId}, ${a.outraTurma}, ${a.outroAluno}, '2026-12-01', true)`,
        );
        expect(outraTurma).toMatch(/row-level security/);

        const alunoNaoMatriculado = await falha(
          sql,
          () => sql`insert into presencas (escola_id, turma_id, aluno_id, data, presente)
                    values (${a.escolaId}, ${a.turmaDoProfessor}, ${a.outroAluno}, '2026-12-01', true)`,
        );
        expect(alunoNaoMatriculado).toMatch(/row-level security/);
      });
    });
  });
});

describe('RLS: responsável (portal)', () => {
  it('vê só o próprio cadastro, o filho, as matrículas e cobranças dele e os avisos certos', async () => {
    await emTransacaoDesfeita(async (sql) => {
      const a = await criarEscola(sql, 'Escola A');
      const b = await criarEscola(sql, 'Escola B');

      await comoUsuario(sql, a.usuarioResponsavel, async () => {
        const alunos = await sql<{ id: string }[]>`select id from alunos`;
        expect(alunos.map((t) => t.id)).toEqual([a.filho]);

        const cobrancas = await sql<{ aluno_id: string }[]>`select aluno_id from cobrancas`;
        expect(cobrancas.map((c) => c.aluno_id)).toEqual([a.filho]);

        const turmas = await sql<{ id: string }[]>`select id from turmas`;
        expect(turmas.map((t) => t.id)).toEqual([a.turmaDoProfessor]);

        const visiveis = await contarVisiveis(sql, a.escolaId);
        expect(visiveis.responsaveis).toBe(1);
        expect(visiveis.matriculas).toBe(1);
        expect(visiveis.membros_escola).toBe(0);
        expect(visiveis.planos).toBe(0);
        expect(visiveis.leads).toBe(0);
        expect(visiveis.presencas).toBe(0);
        expect(visiveis.avisos).toBe(1);

        const daOutraEscola = await contarVisiveis(sql, b.escolaId);
        expect(Object.values(daOutraEscola).every((total) => total === 0)).toBe(true);

        const erro = await falha(
          sql,
          () => sql`update cobrancas set status = 'paga', pago_em = now() returning id`,
        );
        // Sem policy de update para o responsável: nenhuma linha é alterada.
        expect(erro).toBeNull();
        const [pagas] = await sql<{ total: number }[]>`
          select count(*)::int as total from cobrancas where status = 'paga'`;
        expect(pagas!.total).toBe(0);
      });
    });
  });
});
