/**
 * Configurações da escola no banco LOCAL, com o RLS ativo. Cada teste roda numa transação
 * desfeita no fim.
 */
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
  criarUsuarioAuth,
} from '@/db/apoioTestes';

const { alunos, matriculas, membrosEscola, turmas } = await import('@/db/schema');
const { atualizarDadosDaEscola, obterDadosDaEscola } =
  await import('@/features/escolas/configuracao');
const { arquivarPlano, atualizarPlano, criarPlano } = await import('@/features/planos/cadastro');
const { listarPlanos } = await import('@/features/planos/queries');
const { obterOpcoesDeMatricula } = await import('@/features/matriculas/queries');
const { gerarCobrancasDoMes } = await import('@/features/cobrancas/cadastro');
const modalidadesCadastro = await import('@/features/modalidades/cadastro');
const { listarModalidades } = await import('@/features/modalidades/queries');
const { adicionarMembro, alterarPapel, desativarMembro } =
  await import('@/features/equipe/cadastro');
const { listarEquipe } = await import('@/features/equipe/queries');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

const DADOS_ESCOLA = {
  nome: 'Escola Nova',
  telefone: '35988887777',
  cidade: 'Varginha',
  uf: 'MG' as const,
};
const MENSAL = {
  nome: 'Mensal 2x',
  valorCentavos: 18000,
  periodicidade: 'mensal' as const,
  quantidadeAulas: null,
};

async function comGestor(tx: TxRls, escolaId: string) {
  const gestor = await criarUsuarioAuth(tx);
  await tx
    .insert(membrosEscola)
    .values({ escolaId, userId: gestor, papel: 'gestor', nome: 'Gestora' });
  return gestor;
}

describe('dados da escola', () => {
  it('gestão altera; professor e outra escola não', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const outra = await criarEscolaDeTeste(tx, 'Escola B');
      const gestor = await comGestor(tx, e.escolaId);

      await comoUsuario(tx, gestor, (t) => atualizarDadosDaEscola(t, e.escolaId, DADOS_ESCOLA));
      expect(await comoUsuario(tx, e.dono, (t) => obterDadosDaEscola(t, e.escolaId))).toMatchObject(
        DADOS_ESCOLA,
      );

      await expect(
        comoUsuario(tx, e.professor, (t) => atualizarDadosDaEscola(t, e.escolaId, DADOS_ESCOLA)),
      ).rejects.toThrow('Escola não encontrada.');
      await expect(
        comoUsuario(tx, outra.dono, (t) => atualizarDadosDaEscola(t, e.escolaId, DADOS_ESCOLA)),
      ).rejects.toThrow('Escola não encontrada.');
    });
  });
});

describe('planos', () => {
  it('cria, reajusta e arquiva; arquivado sai da matrícula mas continua cobrando', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola Planos');
      const [aluno] = await tx
        .insert(alunos)
        .values({ escolaId: e.escolaId, nome: 'Ana' })
        .returning({ id: alunos.id });
      await tx.insert(matriculas).values({
        escolaId: e.escolaId,
        alunoId: aluno!.id,
        turmaId: e.turmaId,
        planoId: e.planoId,
        diaVencimento: 10,
        dataInicio: '2026-01-01',
      });

      const novo = await comoUsuario(tx, e.dono, (t) => criarPlano(t, e.escolaId, MENSAL));
      const lista = await comoUsuario(tx, e.dono, (t) => listarPlanos(t, e.escolaId));
      expect(lista.map((p) => [p.nome, p.matriculas])).toEqual([
        ['Mensal', 1],
        ['Mensal 2x', 0],
      ]);

      // Reajuste vale; trocar a periodicidade de plano com matrícula, não.
      const base = { nome: 'Mensal', quantidadeAulas: null };
      await comoUsuario(tx, e.dono, (t) =>
        atualizarPlano(t, e.escolaId, e.planoId, {
          ...base,
          valorCentavos: 16500,
          periodicidade: 'mensal',
        }),
      );
      await expect(
        comoUsuario(tx, e.dono, (t) =>
          atualizarPlano(t, e.escolaId, e.planoId, {
            ...base,
            valorCentavos: 16500,
            periodicidade: 'trimestral',
          }),
        ),
      ).rejects.toThrow('Crie um plano novo.');
      // Sem matrículas, pode trocar.
      await comoUsuario(tx, e.dono, (t) =>
        atualizarPlano(t, e.escolaId, novo, { ...MENSAL, periodicidade: 'trimestral' }),
      );

      await comoUsuario(tx, e.dono, (t) => arquivarPlano(t, e.escolaId, e.planoId));
      const opcoes = await comoUsuario(tx, e.dono, (t) => obterOpcoesDeMatricula(t, e.escolaId));
      expect(opcoes.planos.map((p) => p.id)).toEqual([novo]);
      expect(
        await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, '2026-12-01')),
      ).toBe(1);
    });
  });

  it('professor não vê nem cria planos', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola Planos');
      expect(await comoUsuario(tx, e.professor, (t) => listarPlanos(t, e.escolaId))).toEqual([]);
      await expect(
        comoUsuario(tx, e.professor, (t) => criarPlano(t, e.escolaId, MENSAL)),
      ).rejects.toThrow();
    });
  });
});

describe('modalidades e níveis', () => {
  it('modalidade com turma ativa não é arquivada; níveis mudam de ordem', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola Modalidades');
      const m = modalidadesCadastro;
      const como = <T>(f: (t: TxRls) => Promise<T>) => comoUsuario(tx, e.dono, f);

      await expect(
        como((t) => m.arquivarModalidade(t, e.escolaId, e.modalidadeId)),
      ).rejects.toThrow('Desative antes as turmas desta modalidade: Ballet Baby.');
      await tx.update(turmas).set({ ativa: false }).where(eq(turmas.id, e.turmaId));
      await como((t) => m.arquivarModalidade(t, e.escolaId, e.modalidadeId));

      const jazz = await como((t) =>
        m.criarModalidade(t, e.escolaId, { nome: 'Jazz', descricao: 'Para todas as idades' }),
      );
      const basico = await como((t) => m.criarNivel(t, e.escolaId, jazz, 'Básico'));
      await como((t) => m.criarNivel(t, e.escolaId, jazz, 'Intermediário'));
      const avancado = await como((t) => m.criarNivel(t, e.escolaId, jazz, 'Avançado'));
      await como((t) => m.moverNivel(t, e.escolaId, avancado, 'subir'));
      await como((t) => m.moverNivel(t, e.escolaId, basico, 'subir')); // já é o primeiro
      await como((t) => m.renomearNivel(t, e.escolaId, basico, 'Iniciante'));

      const lista = await como((t) => listarModalidades(t, e.escolaId));
      expect(lista).toHaveLength(1);
      expect(lista[0]!.niveis.map((n) => n.nome)).toEqual([
        'Iniciante',
        'Avançado',
        'Intermediário',
      ]);
    });
  });

  it('nível com aluno não é arquivado; professor não altera', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola Níveis');
      await tx.insert(alunos).values({ escolaId: e.escolaId, nome: 'Ana', nivelId: e.nivelId });
      await expect(
        comoUsuario(tx, e.dono, (t) => modalidadesCadastro.arquivarNivel(t, e.escolaId, e.nivelId)),
      ).rejects.toThrow('Há 1 aluno neste nível');
      await expect(
        comoUsuario(tx, e.professor, (t) =>
          modalidadesCadastro.criarModalidade(t, e.escolaId, { nome: 'Jazz', descricao: null }),
        ),
      ).rejects.toThrow();
    });
  });
});

describe('equipe', () => {
  it('dono adiciona, muda o papel, desativa e reativa pelo mesmo e-mail', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola Equipe');
      // A conta é criada fora do RLS (no app, pela service_role).
      const contaDaPaula = await criarUsuarioAuth(tx);
      const garantirConta = async () => contaDaPaula;
      const [donoMembro] = await tx
        .select({ id: membrosEscola.id })
        .from(membrosEscola)
        .where(eq(membrosEscola.userId, e.dono));
      const nova = { nome: 'Paula Lima', email: 'paula@teste.test', papel: 'professor' as const };

      await comoUsuario(tx, e.dono, (t) => adicionarMembro(t, e.escolaId, nova, garantirConta));
      await expect(
        comoUsuario(tx, e.dono, (t) => adicionarMembro(t, e.escolaId, nova, garantirConta)),
      ).rejects.toThrow('Esta pessoa já faz parte da equipe.');

      const equipe = await comoUsuario(tx, e.dono, (t) => listarEquipe(t, e.escolaId));
      expect(equipe.map((m) => [m.nome, m.papel])).toEqual([
        ['Dono', 'dono'],
        ['Paula Lima', 'professor'],
        ['Professor', 'professor'],
      ]);
      const paula = equipe.find((m) => m.nome === 'Paula Lima')!;

      await comoUsuario(tx, e.dono, (t) =>
        alterarPapel(t, e.escolaId, donoMembro!.id, paula.id, 'gestor'),
      );
      await comoUsuario(tx, e.dono, (t) =>
        desativarMembro(t, e.escolaId, donoMembro!.id, paula.id),
      );
      // Sem vínculo ativo, a pessoa não vê mais a escola.
      expect(await comoUsuario(tx, contaDaPaula, (t) => listarEquipe(t, e.escolaId))).toEqual([]);

      await comoUsuario(tx, e.dono, (t) =>
        adicionarMembro(t, e.escolaId, { ...nova, nome: 'Paula Lima Souza' }, garantirConta),
      );
      const depois = await comoUsuario(tx, e.dono, (t) => listarEquipe(t, e.escolaId));
      expect(depois.find((m) => m.id === paula.id)).toMatchObject({
        nome: 'Paula Lima Souza',
        papel: 'professor',
      });
    });
  });

  it('protege o dono, o próprio acesso e professor com turma; gestor não mexe na equipe', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola Equipe');
      const gestor = await comGestor(tx, e.escolaId);
      const outraConta = await criarUsuarioAuth(tx);
      await tx
        .update(turmas)
        .set({ professorId: e.professorMembroId })
        .where(eq(turmas.id, e.turmaId));
      const membros = await tx
        .select({ id: membrosEscola.id, papel: membrosEscola.papel })
        .from(membrosEscola)
        .where(eq(membrosEscola.escolaId, e.escolaId));
      const donoId = membros.find((m) => m.papel === 'dono')!.id;
      const gestorId = membros.find((m) => m.papel === 'gestor')!.id;

      await expect(
        comoUsuario(tx, e.dono, (t) => desativarMembro(t, e.escolaId, donoId, donoId)),
      ).rejects.toThrow('Você não pode alterar o seu próprio acesso.');
      await expect(
        comoUsuario(tx, e.dono, (t) => alterarPapel(t, e.escolaId, gestorId, donoId, 'professor')),
      ).rejects.toThrow('O acesso do dono não pode ser alterado.');
      await expect(
        comoUsuario(tx, e.dono, (t) => desativarMembro(t, e.escolaId, donoId, e.professorMembroId)),
      ).rejects.toThrow('Troque antes o professor destas turmas: Ballet Baby.');

      // O RLS barra o gestor mesmo que a regra deixasse passar.
      await comoUsuario(tx, gestor, (t) =>
        alterarPapel(t, e.escolaId, gestorId, e.professorMembroId, 'gestor'),
      );
      const [professor] = await tx
        .select({ papel: membrosEscola.papel })
        .from(membrosEscola)
        .where(eq(membrosEscola.id, e.professorMembroId));
      expect(professor?.papel).toBe('professor');
      await expect(
        comoUsuario(tx, gestor, (t) =>
          adicionarMembro(
            t,
            e.escolaId,
            { nome: 'Outra Pessoa', email: 'outra@teste.test', papel: 'professor' },
            async () => outraConta,
          ),
        ),
      ).rejects.toMatchObject({ cause: { code: '42501' } });
    });
  });
});
