/**
 * Regras de cadastro de alunos, responsáveis e matrículas no banco LOCAL, com o RLS ativo.
 * Cada teste roda numa transação desfeita no fim; só o teste da conta real do portal cria
 * (e apaga) uma conta no Supabase Auth local.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

import { eq, sql, TransactionRollbackError } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const { obterDatabaseUrl } = await import('@/db/env');
const schema = await import('@/db/schema');
const {
  alunos,
  escolas,
  matriculas,
  membrosEscola,
  modalidades,
  niveis,
  planos,
  responsaveis,
  turmas,
} = schema;
const cadastro = await import('@/features/alunos/cadastro');
const { obterAlunoDetalhe, obterOpcoesDoCadastro } = await import('@/features/alunos/queries');
const { alunoFormSchema, ALUNO_FORM_VAZIO } = await import('@/features/alunos/schema');
const { alterarStatusMatricula, criarMatricula } = await import('@/features/matriculas/cadastro');
const { obterOpcoesDeMatricula } = await import('@/features/matriculas/queries');
const { ErroDeNegocio } = await import('@/lib/erros');
type TxRls = import('@/db/rls').TxRls;

const conexao = postgres(obterDatabaseUrl(), { prepare: false, max: 1, onnotice: () => {} });
const dbTeste = drizzle(conexao, { schema });

afterAll(async () => {
  await conexao.end();
});

const HOJE = '2026-12-07';

/** Roda o cenário numa transação que sempre é desfeita. */
async function cenario(teste: (tx: TxRls) => Promise<void>) {
  try {
    await dbTeste.transaction(async (tx) => {
      await teste(tx);
      tx.rollback();
    });
  } catch (erro) {
    if (!(erro instanceof TransactionRollbackError)) throw erro;
  }
}

/** Executa como o usuário (papel authenticated + JWT), num savepoint: erros desfazem só ele. */
function comoUsuario<T>(tx: TxRls, userId: string, consulta: (tx: TxRls) => Promise<T>) {
  return tx.transaction(async (sp) => {
    const claims = JSON.stringify({ sub: userId, role: 'authenticated' });
    await sp.execute(sql`select set_config('request.jwt.claims', ${claims}, true)`);
    await sp.execute(sql`set local role authenticated`);
    const resultado = await consulta(sp);
    await sp.execute(sql`reset role`);
    return resultado;
  });
}

async function criarUsuarioAuth(tx: TxRls) {
  const id = randomUUID();
  await tx.execute(sql`
    insert into auth.users (instance_id, id, aud, role, email)
    values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
            ${`teste-${id}@cadastro.test`})`);
  return id;
}

/** Fake da criação de conta do portal: cria o usuário dentro da transação e registra as chamadas. */
function contaFake(tx: TxRls) {
  const chamadas: string[] = [];
  return {
    chamadas,
    deps: {
      garantirContaDoPortal: async (celular: string) => {
        chamadas.push(celular);
        // A função real usa outra conexão (como postgres); aqui volta ao papel da sessão só para
        // criar a conta e retoma o papel do usuário logo depois.
        await tx.execute(sql`reset role`);
        const id = await criarUsuarioAuth(tx);
        await tx.execute(sql`set local role authenticated`);
        return id;
      },
    },
  };
}

async function criarEscola(tx: TxRls, nome: string) {
  const [escola] = await tx
    .insert(escolas)
    .values({ nome, slug: `teste-${randomUUID()}` })
    .returning({ id: escolas.id });
  const escolaId = escola!.id;
  const dono = await criarUsuarioAuth(tx);
  const professor = await criarUsuarioAuth(tx);
  await tx.insert(membrosEscola).values([
    { escolaId, userId: dono, papel: 'dono', nome: 'Dono' },
    { escolaId, userId: professor, papel: 'professor', nome: 'Professor' },
  ]);
  const [modalidade] = await tx
    .insert(modalidades)
    .values({ escolaId, nome: 'Ballet' })
    .returning({ id: modalidades.id });
  const [nivel] = await tx
    .insert(niveis)
    .values({ escolaId, modalidadeId: modalidade!.id, nome: 'Iniciante' })
    .returning({ id: niveis.id });
  const [turma] = await tx
    .insert(turmas)
    .values({ escolaId, modalidadeId: modalidade!.id, nome: 'Ballet Baby', capacidade: 1 })
    .returning({ id: turmas.id });
  const [plano] = await tx
    .insert(planos)
    .values({ escolaId, nome: 'Mensal', valorCentavos: 15000, periodicidade: 'mensal' })
    .returning({ id: planos.id });
  return { escolaId, dono, professor, nivelId: nivel!.id, turmaId: turma!.id, planoId: plano!.id };
}

function formulario(campos: Partial<typeof ALUNO_FORM_VAZIO>) {
  return alunoFormSchema.parse({ ...ALUNO_FORM_VAZIO, ...campos });
}

const comResponsavelNovo = (celular = '35998765432') =>
  formulario({
    nome: 'Laura Mendes',
    responsavelNome: 'Bruna Mendes',
    responsavelTelefone: celular,
  });

const dadosMatricula = (turmaId: string, planoId: string) => ({
  turmaId,
  planoId,
  diaVencimento: 10,
  descontoCentavos: 0,
  dataInicio: HOJE,
});

describe('cadastro de alunos', () => {
  it('dono cadastra aluno com responsável novo, que ganha acesso ao portal', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps, chamadas } = contaFake(tx);

      const alunoId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(
          t,
          e.escolaId,
          formulario({
            nome: 'Laura Mendes',
            nivelId: e.nivelId,
            responsavelNome: 'Bruna Mendes',
            responsavelTelefone: '(35) 99876-5432',
            responsavelCpf: '529.982.247-25',
          }),
          deps,
        ),
      );

      expect(chamadas).toEqual(['35998765432']);
      const detalhe = await comoUsuario(tx, e.dono, (t) =>
        obterAlunoDetalhe(t, e.escolaId, alunoId),
      );
      expect(detalhe).toMatchObject({
        nome: 'Laura Mendes',
        nivel: { nome: 'Iniciante', modalidade: 'Ballet' },
        temAcessoAoPortal: false,
        responsavel: {
          nome: 'Bruna Mendes',
          telefone: '35998765432',
          cpf: '52998224725',
          temAcessoAoPortal: true,
        },
        matriculas: [],
        situacao: { status: 'em_dia', vencimento: null },
      });
    });
  });

  it('recusa responsável novo com celular de outro responsável da escola', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps } = contaFake(tx);
      await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );

      const erro = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      ).catch((erro: unknown) => erro);

      expect(erro).toBeInstanceOf(ErroDeNegocio);
      expect(erro).toMatchObject({ campo: 'responsavelTelefone' });
      expect((erro as Error).message).toContain('Bruna Mendes');
      expect((erro as Error).message).not.toContain('99876');
    });
  });

  it('irmão usa o responsável já cadastrado; aluno adulto sem responsável ganha a própria conta', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps, chamadas } = contaFake(tx);
      const primeiro = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );
      const { responsaveis: lista } = await comoUsuario(tx, e.dono, (t) =>
        obterOpcoesDoCadastro(t, e.escolaId),
      );
      expect(lista).toEqual([
        { id: expect.any(String), nome: 'Bruna Mendes', finalCelular: '5432' },
      ]);

      const irmao = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(
          t,
          e.escolaId,
          formulario({
            nome: 'Pedro Mendes',
            modoResponsavel: 'existente',
            responsavelId: lista[0]!.id,
          }),
          deps,
        ),
      );
      const adulto = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(
          t,
          e.escolaId,
          formulario({ nome: 'Carlos Souza', modoResponsavel: 'nenhum', telefone: '35988887777' }),
          deps,
        ),
      );

      expect(chamadas).toEqual(['35998765432', '35988887777']);
      const [a, b, c] = await comoUsuario(tx, e.dono, (t) =>
        Promise.all([primeiro, irmao, adulto].map((id) => obterAlunoDetalhe(t, e.escolaId, id))),
      );
      expect(b!.responsavel!.id).toBe(a!.responsavel!.id);
      expect(c).toMatchObject({ responsavel: null, temAcessoAoPortal: true });
    });
  });

  it('editar: virar adulto liga a conta do aluno; voltar a ter responsável desliga', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps } = contaFake(tx);
      const alunoId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );

      await comoUsuario(tx, e.dono, (t) =>
        cadastro.atualizarAluno(
          t,
          e.escolaId,
          alunoId,
          formulario({ nome: 'Laura M.', modoResponsavel: 'nenhum', telefone: '35988887777' }),
          deps,
        ),
      );
      let detalhe = await comoUsuario(tx, e.dono, (t) => obterAlunoDetalhe(t, e.escolaId, alunoId));
      expect(detalhe).toMatchObject({
        nome: 'Laura M.',
        responsavel: null,
        temAcessoAoPortal: true,
      });

      await comoUsuario(tx, e.dono, (t) =>
        cadastro.atualizarAluno(t, e.escolaId, alunoId, comResponsavelNovo('35977776666'), deps),
      );
      detalhe = await comoUsuario(tx, e.dono, (t) => obterAlunoDetalhe(t, e.escolaId, alunoId));
      expect(detalhe).toMatchObject({
        temAcessoAoPortal: false,
        responsavel: { telefone: '35977776666' },
      });
    });
  });

  it('editar responsável: celular novo troca a conta; mesmo celular mantém', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps, chamadas } = contaFake(tx);
      await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );
      const [resp] = await tx
        .select()
        .from(responsaveis)
        .where(eq(responsaveis.escolaId, e.escolaId));

      const mesmos = { nome: 'Bruna M.', telefone: '35998765432', email: null, cpf: null };
      await comoUsuario(tx, e.dono, (t) =>
        cadastro.atualizarResponsavel(t, e.escolaId, resp!.id, mesmos, deps),
      );
      const [depoisMesmo] = await tx
        .select()
        .from(responsaveis)
        .where(eq(responsaveis.id, resp!.id));
      expect(depoisMesmo).toMatchObject({ nome: 'Bruna M.', userId: resp!.userId });

      await comoUsuario(tx, e.dono, (t) =>
        cadastro.atualizarResponsavel(
          t,
          e.escolaId,
          resp!.id,
          { ...mesmos, telefone: '35911112222' },
          deps,
        ),
      );
      const [depoisNovo] = await tx
        .select()
        .from(responsaveis)
        .where(eq(responsaveis.id, resp!.id));
      expect(depoisNovo!.userId).not.toBe(resp!.userId);
      expect(chamadas).toEqual(['35998765432', '35911112222']);
    });
  });

  it('professor não cadastra nem edita alunos (RLS)', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps } = contaFake(tx);
      await expect(
        comoUsuario(tx, e.professor, (t) =>
          cadastro.criarAluno(
            t,
            e.escolaId,
            formulario({
              nome: 'Carlos Souza',
              modoResponsavel: 'nenhum',
              telefone: '35988887777',
            }),
            deps,
          ),
        ),
      ).rejects.toMatchObject({ cause: { message: expect.stringMatching(/row-level security/) } });

      const alunoId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );
      await expect(
        comoUsuario(tx, e.professor, (t) => cadastro.arquivarAluno(t, e.escolaId, alunoId, HOJE)),
      ).rejects.toThrow();
      const [aluno] = await tx.select().from(alunos).where(eq(alunos.id, alunoId));
      expect(aluno!.arquivadoEm).toBeNull();
    });
  });

  it('dono de outra escola não enxerga nem altera alunos e matrículas da escola A', async () => {
    await cenario(async (tx) => {
      const a = await criarEscola(tx, 'Escola A');
      const b = await criarEscola(tx, 'Escola B');
      const { deps } = contaFake(tx);
      const alunoId = await comoUsuario(tx, a.dono, (t) =>
        cadastro.criarAluno(t, a.escolaId, comResponsavelNovo(), deps),
      );

      expect(
        await comoUsuario(tx, b.dono, (t) => obterAlunoDetalhe(t, a.escolaId, alunoId)),
      ).toBeNull();
      await expect(
        comoUsuario(tx, b.dono, (t) =>
          cadastro.atualizarAluno(t, a.escolaId, alunoId, comResponsavelNovo('35955554444'), deps),
        ),
      ).rejects.toThrow();
      await expect(
        comoUsuario(tx, b.dono, (t) =>
          criarMatricula(t, a.escolaId, alunoId, dadosMatricula(a.turmaId, a.planoId)),
        ),
      ).rejects.toThrow('Aluno não encontrado.');
      await expect(
        comoUsuario(tx, b.dono, (t) => cadastro.arquivarAluno(t, a.escolaId, alunoId, HOJE)),
      ).rejects.toThrow('Aluno não encontrado.');
      // Também não dá para usar turma/plano da escola A num aluno da escola B.
      const alunoB = await comoUsuario(tx, b.dono, (t) =>
        cadastro.criarAluno(t, b.escolaId, comResponsavelNovo('35955554444'), deps),
      );
      await expect(
        comoUsuario(tx, b.dono, (t) =>
          criarMatricula(t, b.escolaId, alunoB, dadosMatricula(a.turmaId, a.planoId)),
        ),
      ).rejects.toThrow('Turma não encontrada.');
    });
  });
});

describe('matrículas', () => {
  it('matricula, avisa ocupação, impede duplicidade e desconto acima do plano', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps } = contaFake(tx);
      const alunoId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );
      const outroId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo('35955554444'), deps),
      );

      await expect(
        comoUsuario(tx, e.dono, (t) =>
          criarMatricula(t, e.escolaId, alunoId, {
            ...dadosMatricula(e.turmaId, e.planoId),
            descontoCentavos: 15001,
          }),
        ),
      ).rejects.toMatchObject({ campo: 'descontoReais' });

      await comoUsuario(tx, e.dono, (t) =>
        criarMatricula(t, e.escolaId, alunoId, dadosMatricula(e.turmaId, e.planoId)),
      );
      await expect(
        comoUsuario(tx, e.dono, (t) =>
          criarMatricula(t, e.escolaId, alunoId, dadosMatricula(e.turmaId, e.planoId)),
        ),
      ).rejects.toThrow('O aluno já está matriculado nesta turma.');

      // Capacidade 1: a turma lota, mas a matrícula acima do limite é permitida.
      const opcoes = await comoUsuario(tx, e.dono, (t) => obterOpcoesDeMatricula(t, e.escolaId));
      expect(opcoes.turmas).toEqual([
        { id: e.turmaId, nome: 'Ballet Baby', capacidade: 1, ocupacao: 1 },
      ]);
      await comoUsuario(tx, e.dono, (t) =>
        criarMatricula(t, e.escolaId, outroId, dadosMatricula(e.turmaId, e.planoId)),
      );

      const detalhe = await comoUsuario(tx, e.dono, (t) =>
        obterAlunoDetalhe(t, e.escolaId, alunoId),
      );
      expect(detalhe!.matriculas).toEqual([
        expect.objectContaining({
          status: 'ativa',
          diaVencimento: 10,
          turma: { id: e.turmaId, nome: 'Ballet Baby' },
          plano: { nome: 'Mensal', valorCentavos: 15000, periodicidade: 'mensal' },
        }),
      ]);
    });
  });

  it('pausa, reativa e cancela; não reativa matrícula cancelada', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps } = contaFake(tx);
      const alunoId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );
      const matriculaId = await comoUsuario(tx, e.dono, (t) =>
        criarMatricula(t, e.escolaId, alunoId, dadosMatricula(e.turmaId, e.planoId)),
      );
      const status = async () =>
        (await tx.select().from(matriculas).where(eq(matriculas.id, matriculaId)))[0]!;
      const alterar = (acao: 'pausar' | 'reativar' | 'cancelar') =>
        comoUsuario(tx, e.dono, (t) =>
          alterarStatusMatricula(t, e.escolaId, matriculaId, acao, HOJE),
        );

      expect(await alterar('pausar')).toBe(alunoId);
      expect((await status()).status).toBe('pausada');
      await expect(alterar('pausar')).rejects.toBeInstanceOf(ErroDeNegocio);
      await alterar('reativar');
      expect((await status()).status).toBe('ativa');
      await alterar('cancelar');
      expect(await status()).toMatchObject({ status: 'cancelada', dataFim: HOJE });
      await expect(alterar('reativar')).rejects.toThrow('não pode ser alterada');

      await expect(
        comoUsuario(tx, e.professor, (t) =>
          alterarStatusMatricula(t, e.escolaId, matriculaId, 'pausar', HOJE),
        ),
      ).rejects.toThrow();
    });
  });

  it('arquivar aluno cancela as matrículas e o tira das telas', async () => {
    await cenario(async (tx) => {
      const e = await criarEscola(tx, 'Escola A');
      const { deps } = contaFake(tx);
      const alunoId = await comoUsuario(tx, e.dono, (t) =>
        cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(), deps),
      );
      // Matrícula que só começa no futuro: o fim fica igual ao início (nunca antes dele).
      await comoUsuario(tx, e.dono, (t) =>
        criarMatricula(t, e.escolaId, alunoId, {
          ...dadosMatricula(e.turmaId, e.planoId),
          dataInicio: '2027-02-01',
        }),
      );

      await comoUsuario(tx, e.dono, (t) => cadastro.arquivarAluno(t, e.escolaId, alunoId, HOJE));

      const [aluno] = await tx.select().from(alunos).where(eq(alunos.id, alunoId));
      expect(aluno!.arquivadoEm).not.toBeNull();
      const [matricula] = await tx.select().from(matriculas).where(eq(matriculas.alunoId, alunoId));
      expect(matricula).toMatchObject({ status: 'cancelada', dataFim: '2027-02-01' });
      expect(
        await comoUsuario(tx, e.dono, (t) => obterAlunoDetalhe(t, e.escolaId, alunoId)),
      ).toBeNull();
      await expect(
        comoUsuario(tx, e.dono, (t) => cadastro.arquivarAluno(t, e.escolaId, alunoId, HOJE)),
      ).rejects.toThrow('Aluno não encontrado.');
    });
  });
});

describe('conta do portal (Supabase Auth local de verdade)', () => {
  it('cria a conta uma vez só e o responsável cadastrado passa a ter acesso à escola', async () => {
    const { garantirContaDoPortal } = await import('@/lib/auth/contasPortal');
    const { criarClienteAdmin } = await import('@/lib/supabase/admin');
    const celular = `359${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
    let contaId: string | null = null;
    try {
      contaId = await garantirContaDoPortal(celular);
      expect(await garantirContaDoPortal(celular)).toBe(contaId);

      await cenario(async (tx) => {
        const e = await criarEscola(tx, 'Escola A');
        await comoUsuario(tx, e.dono, (t) =>
          cadastro.criarAluno(t, e.escolaId, comResponsavelNovo(celular), {
            garantirContaDoPortal,
          }),
        );
        const escolasDoResponsavel = await comoUsuario(tx, contaId!, (t) =>
          t.execute<{ id: string }>(sql`select public.escolas_do_usuario() as id`),
        );
        expect(escolasDoResponsavel.map((linha) => linha.id)).toEqual([e.escolaId]);
      });
    } finally {
      if (contaId) await criarClienteAdmin().auth.admin.deleteUser(contaId);
    }
  });
});
