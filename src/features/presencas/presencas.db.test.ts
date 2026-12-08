/**
 * Chamada no banco LOCAL, com o RLS ativo. Cada teste roda numa transação desfeita no fim.
 */
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
} from '@/db/apoioTestes';

const { alunos, horariosTurma, matriculas, presencas, turmas } = await import('@/db/schema');
const { salvarChamada } = await import('@/features/presencas/cadastro');
const {
  frequenciasDaTurma,
  frequenciasDoAluno,
  listarAulasDoDia,
  listarUltimasChamadas,
  obterChamada,
} = await import('@/features/presencas/queries');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

// 2026-12-07 é segunda-feira; a turma de teste tem aula às segundas.
const HOJE = '2026-12-07';

/** Turma do professor com aula às segundas, dois alunos ativos e um pausado. */
async function turmaComAlunos(tx: TxRls) {
  const e = await criarEscolaDeTeste(tx, 'Escola Chamada');
  await tx
    .update(turmas)
    .set({ professorId: e.professorMembroId, capacidade: null })
    .where(eq(turmas.id, e.turmaId));
  await tx.insert(horariosTurma).values({
    escolaId: e.escolaId,
    turmaId: e.turmaId,
    diaSemana: 1,
    horaInicio: '15:00',
    horaFim: '16:00',
  });
  const criar = async (nome: string, status: 'ativa' | 'pausada') => {
    const [aluno] = await tx
      .insert(alunos)
      .values({ escolaId: e.escolaId, nome })
      .returning({ id: alunos.id });
    await tx.insert(matriculas).values({
      escolaId: e.escolaId,
      alunoId: aluno!.id,
      turmaId: e.turmaId,
      planoId: e.planoId,
      diaVencimento: 10,
      status,
      dataInicio: '2026-01-01',
    });
    return aluno!.id;
  };
  return {
    ...e,
    ana: await criar('Ana', 'ativa'),
    bruno: await criar('Bruno', 'ativa'),
    pausado: await criar('Pausado', 'pausada'),
    autorProfessor: { membroId: e.professorMembroId, papel: 'professor' as const },
  };
}

describe('chamada', () => {
  it('professor faz a chamada; salvar de novo corrige sem duplicar', async () => {
    await cenario(async (tx) => {
      const e = await turmaComAlunos(tx);

      const antes = await comoUsuario(tx, e.professor, (t) =>
        obterChamada(t, e.escolaId, e.turmaId, HOJE),
      );
      expect(antes?.alunos.map((a) => [a.nome, a.presente])).toEqual([
        ['Ana', null],
        ['Bruno', null],
      ]);
      expect(antes?.turma.diasDeAula).toEqual([1]);
      expect(antes?.registro).toBeNull();

      const salvar = (anaPresente: boolean) =>
        comoUsuario(tx, e.professor, (t) =>
          salvarChamada(
            t,
            e.escolaId,
            e.autorProfessor,
            {
              turmaId: e.turmaId,
              data: HOJE,
              presencas: [
                { alunoId: e.ana, presente: anaPresente },
                { alunoId: e.bruno, presente: false },
              ],
            },
            HOJE,
          ),
        );
      await salvar(true);
      await salvar(false);

      const total = await tx.select().from(presencas).where(eq(presencas.turmaId, e.turmaId));
      expect(total).toHaveLength(2);
      const depois = await comoUsuario(tx, e.professor, (t) =>
        obterChamada(t, e.escolaId, e.turmaId, HOJE),
      );
      expect(depois?.alunos.map((a) => a.presente)).toEqual([false, false]);
      expect(depois?.registro?.por).toBe('Professor');

      expect(
        await comoUsuario(tx, e.professor, (t) => listarUltimasChamadas(t, e.escolaId, e.turmaId)),
      ).toEqual([{ data: HOJE, presentes: 0, total: 2 }]);
    });
  });

  it('aluno pausado fica fora e não pode ser enviado na chamada', async () => {
    await cenario(async (tx) => {
      const e = await turmaComAlunos(tx);
      await expect(
        comoUsuario(tx, e.professor, (t) =>
          salvarChamada(
            t,
            e.escolaId,
            e.autorProfessor,
            {
              turmaId: e.turmaId,
              data: HOJE,
              presencas: [{ alunoId: e.pausado, presente: true }],
            },
            HOJE,
          ),
        ),
      ).rejects.toThrow('A lista de alunos da turma mudou');
    });
  });

  it('professor não vai além de 7 dias; outro professor e outra escola não acessam', async () => {
    await cenario(async (tx) => {
      const e = await turmaComAlunos(tx);
      const outra = await criarEscolaDeTeste(tx, 'Outra escola');
      const chamada = (data: string) => ({
        turmaId: e.turmaId,
        data,
        presencas: [{ alunoId: e.ana, presente: true }],
      });

      await expect(
        comoUsuario(tx, e.professor, (t) =>
          salvarChamada(t, e.escolaId, e.autorProfessor, chamada('2026-11-23'), HOJE),
        ),
      ).rejects.toThrow('7 dias');
      // A gestão pode corrigir datas antigas.
      await comoUsuario(tx, e.dono, (t) =>
        salvarChamada(
          t,
          e.escolaId,
          { membroId: e.professorMembroId, papel: 'dono' },
          chamada('2026-11-23'),
          HOJE,
        ),
      );

      // Professor sem esta turma (o da outra escola) e dono de outra escola não enxergam a turma.
      expect(
        await comoUsuario(tx, outra.professor, (t) => obterChamada(t, e.escolaId, e.turmaId, HOJE)),
      ).toBeNull();
      await expect(
        comoUsuario(tx, outra.dono, (t) =>
          salvarChamada(
            t,
            e.escolaId,
            { membroId: outra.professorMembroId, papel: 'dono' },
            chamada(HOJE),
            HOJE,
          ),
        ),
      ).rejects.toThrow('Turma não encontrada.');
    });
  });

  it('frequências da turma e do aluno, e aulas do dia do professor', async () => {
    await cenario(async (tx) => {
      const e = await turmaComAlunos(tx);
      const registrar = (data: string, ana: boolean) =>
        comoUsuario(tx, e.professor, (t) =>
          salvarChamada(
            t,
            e.escolaId,
            e.autorProfessor,
            {
              turmaId: e.turmaId,
              data,
              presencas: [
                { alunoId: e.ana, presente: ana },
                { alunoId: e.bruno, presente: true },
              ],
            },
            HOJE,
          ),
        );

      expect(
        await comoUsuario(tx, e.professor, (t) => listarAulasDoDia(t, e.escolaId, HOJE)),
      ).toEqual([
        {
          turmaId: e.turmaId,
          turma: 'Ballet Baby',
          horaInicio: '15:00:00',
          horaFim: '16:00:00',
          chamada: null,
        },
      ]);

      await registrar('2026-11-30', false);
      await registrar(HOJE, true);

      const daTurma = await comoUsuario(tx, e.professor, (t) =>
        frequenciasDaTurma(t, e.escolaId, e.turmaId, '2026-11-01'),
      );
      expect(daTurma[e.ana]).toEqual({ aulas: 2, presencas: 1, faltas: 1, percentual: 50 });
      expect(daTurma[e.bruno]?.percentual).toBe(100);

      expect(
        await comoUsuario(tx, e.dono, (t) =>
          frequenciasDoAluno(t, e.escolaId, e.ana, '2026-11-01'),
        ),
      ).toEqual([
        {
          turmaId: e.turmaId,
          turma: 'Ballet Baby',
          aulas: 2,
          presencas: 1,
          faltas: 1,
          percentual: 50,
        },
      ]);

      const [aula] = await comoUsuario(tx, e.professor, (t) =>
        listarAulasDoDia(t, e.escolaId, HOJE),
      );
      expect(aula?.chamada).toEqual({ presentes: 2, total: 2 });
    });
  });
});
