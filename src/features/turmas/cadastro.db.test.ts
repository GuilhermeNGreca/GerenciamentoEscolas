/**
 * Regras de cadastro de turmas no banco LOCAL, com o RLS ativo. Cada teste roda numa transação
 * desfeita no fim.
 */
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
} from '@/db/apoioTestes';

const { alunos, horariosTurma, matriculas, modalidades, turmas } = await import('@/db/schema');
const { alterarAtivacaoTurma, atualizarTurma, criarTurma } =
  await import('@/features/turmas/cadastro');
const { listarTurmasDoPainel, obterOpcoesDaTurma, obterTurmaDetalhe } =
  await import('@/features/turmas/queries');
const { NOVA_MODALIDADE, TURMA_FORM_VAZIA, turmaFormSchema } =
  await import('@/features/turmas/schema');
const { ErroDeNegocio } = await import('@/lib/erros');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

type Escola = Awaited<ReturnType<typeof criarEscolaDeTeste>>;

function dadosTurma(e: Escola, campos: Partial<typeof TURMA_FORM_VAZIA> = {}) {
  return turmaFormSchema.parse({
    ...TURMA_FORM_VAZIA,
    nome: 'Ballet Kids',
    modalidadeId: e.modalidadeId,
    professorId: e.professorMembroId,
    capacidade: 12,
    horarios: [
      { diaSemana: '1', horaInicio: '15:00', horaFim: '16:00' },
      { diaSemana: '3', horaInicio: '15:00', horaFim: '16:00' },
    ],
    ...campos,
  });
}

async function horariosAtivos(tx: TxRls, turmaId: string) {
  const linhas = await tx
    .select({
      dia: horariosTurma.diaSemana,
      inicio: horariosTurma.horaInicio,
      fim: horariosTurma.horaFim,
    })
    .from(horariosTurma)
    .where(and(eq(horariosTurma.turmaId, turmaId), isNull(horariosTurma.arquivadoEm)));
  return linhas.map((h) => `${h.dia} ${h.inicio}-${h.fim}`).sort();
}

describe('cadastro de turmas', () => {
  it('dono cria turma com horários e professor; a lista mostra ocupação e horários', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const turmaId = await comoUsuario(tx, e.dono, (t) =>
        criarTurma(t, e.escolaId, dadosTurma(e)),
      );

      const lista = await comoUsuario(tx, e.dono, (t) => listarTurmasDoPainel(t, e.escolaId));
      expect(lista.find((turma) => turma.id === turmaId)).toEqual({
        id: turmaId,
        nome: 'Ballet Kids',
        modalidade: 'Ballet',
        professor: 'Professor',
        capacidade: 12,
        ocupacao: 0,
        ativa: true,
        horarios: [
          { diaSemana: 1, horaInicio: '15:00:00', horaFim: '16:00:00' },
          { diaSemana: 3, horaInicio: '15:00:00', horaFim: '16:00:00' },
        ],
      });
    });
  });

  it('modalidade nova é criada uma vez e reaproveitada pelo nome', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const nova = (nome: string) =>
        dadosTurma(e, { modalidadeId: NOVA_MODALIDADE, modalidadeNova: nome, horarios: [] });
      await comoUsuario(tx, e.dono, (t) => criarTurma(t, e.escolaId, nova('Pilates')));
      await comoUsuario(tx, e.dono, (t) => criarTurma(t, e.escolaId, nova('pilates')));
      await comoUsuario(tx, e.dono, (t) => criarTurma(t, e.escolaId, nova('ballet')));

      const lista = await tx
        .select({ nome: modalidades.nome })
        .from(modalidades)
        .where(eq(modalidades.escolaId, e.escolaId));
      expect(lista.map((m) => m.nome).sort()).toEqual(['Ballet', 'Pilates']);
    });
  });

  it('editar mantém horários iguais, arquiva os removidos e cria os novos', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const turmaId = await comoUsuario(tx, e.dono, (t) =>
        criarTurma(t, e.escolaId, dadosTurma(e)),
      );
      const [segunda] = await tx
        .select({ id: horariosTurma.id })
        .from(horariosTurma)
        .where(and(eq(horariosTurma.turmaId, turmaId), eq(horariosTurma.diaSemana, 1)));

      await comoUsuario(tx, e.dono, (t) =>
        atualizarTurma(
          t,
          e.escolaId,
          turmaId,
          dadosTurma(e, {
            nome: 'Ballet Kids II',
            professorId: null,
            horarios: [
              { diaSemana: '1', horaInicio: '15:00', horaFim: '16:00' },
              { diaSemana: '5', horaInicio: '10:00', horaFim: '11:00' },
            ],
          }),
        ),
      );

      expect(await horariosAtivos(tx, turmaId)).toEqual([
        '1 15:00:00-16:00:00',
        '5 10:00:00-11:00:00',
      ]);
      const [mantido] = await tx
        .select({ arquivadoEm: horariosTurma.arquivadoEm })
        .from(horariosTurma)
        .where(eq(horariosTurma.id, segunda!.id));
      expect(mantido!.arquivadoEm).toBeNull();
      const todos = await tx.select().from(horariosTurma).where(eq(horariosTurma.turmaId, turmaId));
      expect(todos).toHaveLength(3); // a quarta-feira ficou arquivada, não apagada

      const detalhe = await comoUsuario(tx, e.dono, (t) =>
        obterTurmaDetalhe(t, e.escolaId, turmaId),
      );
      expect(detalhe).toMatchObject({ nome: 'Ballet Kids II', professor: null, professorId: null });
    });
  });

  it('não desativa turma com alunos matriculados; desativa e reativa sem alunos', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const [aluno] = await tx
        .insert(alunos)
        .values({ escolaId: e.escolaId, nome: 'Laura Mendes' })
        .returning({ id: alunos.id });
      const [matricula] = await tx
        .insert(matriculas)
        .values({
          escolaId: e.escolaId,
          alunoId: aluno!.id,
          turmaId: e.turmaId,
          planoId: e.planoId,
          diaVencimento: 10,
          dataInicio: '2026-12-01',
        })
        .returning({ id: matriculas.id });

      const erro = await comoUsuario(tx, e.dono, (t) =>
        alterarAtivacaoTurma(t, e.escolaId, e.turmaId, false),
      ).catch((falha: unknown) => falha);
      expect(erro).toBeInstanceOf(ErroDeNegocio);
      expect((erro as Error).message).toContain('1 aluno matriculado');

      await tx
        .update(matriculas)
        .set({ status: 'cancelada', dataFim: '2026-12-07' })
        .where(eq(matriculas.id, matricula!.id));
      await comoUsuario(tx, e.dono, (t) => alterarAtivacaoTurma(t, e.escolaId, e.turmaId, false));
      const opcoes = await comoUsuario(tx, e.dono, (t) => obterOpcoesDaTurma(t, e.escolaId));
      expect(opcoes.horariosDeOutrasTurmas.some((h) => h.turmaId === e.turmaId)).toBe(false);
      await comoUsuario(tx, e.dono, (t) => alterarAtivacaoTurma(t, e.escolaId, e.turmaId, true));
      const [turma] = await tx.select().from(turmas).where(eq(turmas.id, e.turmaId));
      expect(turma!.ativa).toBe(true);
    });
  });
});

describe('permissões de turmas', () => {
  it('professor vê só as turmas dele, com os alunos e as observações de saúde', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const dele = await comoUsuario(tx, e.dono, (t) => criarTurma(t, e.escolaId, dadosTurma(e)));
      const [aluno] = await tx
        .insert(alunos)
        .values({ escolaId: e.escolaId, nome: 'Laura Mendes', observacoesSaude: 'Asma leve' })
        .returning({ id: alunos.id });
      await tx.insert(matriculas).values({
        escolaId: e.escolaId,
        alunoId: aluno!.id,
        turmaId: dele,
        planoId: e.planoId,
        diaVencimento: 10,
        dataInicio: '2026-12-01',
      });

      const lista = await comoUsuario(tx, e.professor, (t) => listarTurmasDoPainel(t, e.escolaId));
      expect(lista.map((turma) => turma.nome)).toEqual(['Ballet Kids']);
      expect(lista[0]!.ocupacao).toBe(1);

      const detalhe = await comoUsuario(tx, e.professor, (t) =>
        obterTurmaDetalhe(t, e.escolaId, dele),
      );
      expect(detalhe!.alunos).toEqual([
        {
          alunoId: aluno!.id,
          nome: 'Laura Mendes',
          dataNascimento: null,
          observacoesSaude: 'Asma leve',
          statusMatricula: 'ativa',
        },
      ]);
      // A turma "Ballet Baby" (sem professor) não aparece para ele.
      expect(
        await comoUsuario(tx, e.professor, (t) => obterTurmaDetalhe(t, e.escolaId, e.turmaId)),
      ).toBeNull();
    });
  });

  it('professor não cria, não edita e não desativa turmas', async () => {
    await cenario(async (tx) => {
      const e = await criarEscolaDeTeste(tx, 'Escola A');
      const turmaId = await comoUsuario(tx, e.dono, (t) =>
        criarTurma(t, e.escolaId, dadosTurma(e)),
      );
      await expect(
        comoUsuario(tx, e.professor, (t) => criarTurma(t, e.escolaId, dadosTurma(e))),
      ).rejects.toMatchObject({ cause: { message: expect.stringMatching(/row-level security/) } });
      await expect(
        comoUsuario(tx, e.professor, (t) =>
          atualizarTurma(t, e.escolaId, turmaId, dadosTurma(e, { nome: 'Outro nome' })),
        ),
      ).rejects.toThrow('Turma não encontrada.');
      await expect(
        comoUsuario(tx, e.professor, (t) => alterarAtivacaoTurma(t, e.escolaId, turmaId, false)),
      ).rejects.toThrow('Turma não encontrada.');
      const [turma] = await tx.select().from(turmas).where(eq(turmas.id, turmaId));
      expect(turma).toMatchObject({ nome: 'Ballet Kids', ativa: true });
    });
  });

  it('dono de outra escola não vê nem altera turmas da escola A', async () => {
    await cenario(async (tx) => {
      const a = await criarEscolaDeTeste(tx, 'Escola A');
      const b = await criarEscolaDeTeste(tx, 'Escola B');

      expect(await comoUsuario(tx, b.dono, (t) => listarTurmasDoPainel(t, a.escolaId))).toEqual([]);
      expect(
        await comoUsuario(tx, b.dono, (t) => obterTurmaDetalhe(t, a.escolaId, a.turmaId)),
      ).toBeNull();
      await expect(
        comoUsuario(tx, b.dono, (t) =>
          atualizarTurma(t, a.escolaId, a.turmaId, dadosTurma(a, { nome: 'Invadida' })),
        ),
      ).rejects.toThrow();
      await expect(
        comoUsuario(tx, b.dono, (t) => alterarAtivacaoTurma(t, a.escolaId, a.turmaId, false)),
      ).rejects.toThrow();
      // Nem usar a modalidade ou o professor da escola A numa turma da escola B.
      await expect(
        comoUsuario(tx, b.dono, (t) => criarTurma(t, b.escolaId, dadosTurma(a))),
      ).rejects.toThrow('Modalidade não encontrada.');
      await expect(
        comoUsuario(tx, b.dono, (t) =>
          criarTurma(t, b.escolaId, dadosTurma(b, { professorId: a.professorMembroId })),
        ),
      ).rejects.toThrow('Professor não encontrado.');
    });
  });
});
