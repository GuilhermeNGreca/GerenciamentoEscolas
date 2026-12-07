/**
 * Avisos no banco LOCAL, com o RLS ativo: quem publica, quem vê e quem edita. Cada teste roda
 * numa transação desfeita no fim.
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

const { alunos, matriculas, membrosEscola, responsaveis, turmas } = await import('@/db/schema');
const { atualizarAviso, criarAviso, removerAviso } = await import('@/features/avisos/cadastro');
const { listarAvisos, listarAvisosDaTurma } = await import('@/features/avisos/queries');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

/**
 * Escola com duas turmas: a de teste (do professor, com o filho do responsável matriculado) e
 * outra turma sem professor e sem o filho.
 */
async function escolaComTurmas(tx: TxRls) {
  const e = await criarEscolaDeTeste(tx, 'Escola Avisos');
  await tx.update(turmas).set({ professorId: e.professorMembroId }).where(eq(turmas.id, e.turmaId));
  const [outraTurma] = await tx
    .insert(turmas)
    .values({ escolaId: e.escolaId, modalidadeId: e.modalidadeId, nome: 'Outra turma' })
    .returning({ id: turmas.id });

  const responsavelUser = await criarUsuarioAuth(tx);
  const [responsavel] = await tx
    .insert(responsaveis)
    .values({ escolaId: e.escolaId, nome: 'Mãe', userId: responsavelUser })
    .returning({ id: responsaveis.id });
  const [filho] = await tx
    .insert(alunos)
    .values({ escolaId: e.escolaId, nome: 'Filho', responsavelId: responsavel!.id })
    .returning({ id: alunos.id });
  await tx.insert(matriculas).values({
    escolaId: e.escolaId,
    alunoId: filho!.id,
    turmaId: e.turmaId,
    planoId: e.planoId,
    diaVencimento: 10,
    dataInicio: '2026-01-01',
  });

  const [membroDono] = await tx
    .select({ id: membrosEscola.id })
    .from(membrosEscola)
    .where(eq(membrosEscola.userId, e.dono));
  return {
    ...e,
    outraTurmaId: outraTurma!.id,
    responsavelUser,
    autorDono: { membroId: membroDono!.id, papel: 'dono' as const },
    autorProfessor: { membroId: e.professorMembroId, papel: 'professor' as const },
  };
}

const titulos = (lista: { titulo: string }[]) => lista.map((a) => a.titulo).sort();

describe('avisos', () => {
  it('cada um vê os avisos gerais e os das próprias turmas', async () => {
    await cenario(async (tx) => {
      const e = await escolaComTurmas(tx);
      const outra = await criarEscolaDeTeste(tx, 'Escola vizinha');
      const publicar = (titulo: string, turmaId: string | null) =>
        comoUsuario(tx, e.dono, (t) =>
          criarAviso(t, e.escolaId, e.autorDono, { titulo, mensagem: 'Texto', turmaId }),
        );
      await publicar('Geral', null);
      await publicar('Da turma', e.turmaId);
      await publicar('De outra turma', e.outraTurmaId);

      const doDono = await comoUsuario(tx, e.dono, (t) => listarAvisos(t, e.escolaId));
      expect(titulos(doDono)).toEqual(['Da turma', 'De outra turma', 'Geral']);
      expect(doDono.find((a) => a.titulo === 'Da turma')).toMatchObject({
        turma: 'Ballet Baby',
        autor: 'Dono',
        editado: false,
      });

      expect(
        titulos(await comoUsuario(tx, e.professor, (t) => listarAvisos(t, e.escolaId))),
      ).toEqual(['Da turma', 'Geral']);
      expect(
        titulos(await comoUsuario(tx, e.responsavelUser, (t) => listarAvisos(t, e.escolaId))),
      ).toEqual(['Da turma', 'Geral']);
      expect(await comoUsuario(tx, outra.dono, (t) => listarAvisos(t, e.escolaId))).toEqual([]);

      expect(
        titulos(
          await comoUsuario(tx, e.dono, (t) => listarAvisosDaTurma(t, e.escolaId, e.outraTurmaId)),
        ),
      ).toEqual(['De outra turma', 'Geral']);
    });
  });

  it('aviso removido some para todos', async () => {
    await cenario(async (tx) => {
      const e = await escolaComTurmas(tx);
      const id = await comoUsuario(tx, e.dono, (t) =>
        criarAviso(t, e.escolaId, e.autorDono, {
          titulo: 'Geral',
          mensagem: 'Texto',
          turmaId: null,
        }),
      );
      await comoUsuario(tx, e.dono, (t) => removerAviso(t, e.escolaId, id));
      expect(await comoUsuario(tx, e.dono, (t) => listarAvisos(t, e.escolaId))).toEqual([]);
      expect(await comoUsuario(tx, e.responsavelUser, (t) => listarAvisos(t, e.escolaId))).toEqual(
        [],
      );
    });
  });

  it('professor publica só para as turmas dele e edita só os próprios avisos', async () => {
    await cenario(async (tx) => {
      const e = await escolaComTurmas(tx);
      const dados = (turmaId: string | null) => ({
        titulo: 'Sem aula',
        mensagem: 'Amanhã não tem.',
        turmaId,
      });

      await expect(
        comoUsuario(tx, e.professor, (t) =>
          criarAviso(t, e.escolaId, e.autorProfessor, dados(null)),
        ),
      ).rejects.toThrow('Escolha uma das suas turmas.');
      await expect(
        comoUsuario(tx, e.professor, (t) =>
          criarAviso(t, e.escolaId, e.autorProfessor, dados(e.outraTurmaId)),
        ),
      ).rejects.toThrow('Turma não encontrada.');
      // Mesmo pulando a validação, o RLS barra o insert para a escola toda.
      await expect(
        comoUsuario(tx, e.professor, (t) =>
          criarAviso(t, e.escolaId, { ...e.autorProfessor, papel: 'gestor' }, dados(null)),
        ),
      ).rejects.toMatchObject({ cause: { message: /row-level security/ } });

      const doProfessor = await comoUsuario(tx, e.professor, (t) =>
        criarAviso(t, e.escolaId, e.autorProfessor, dados(e.turmaId)),
      );
      await comoUsuario(tx, e.professor, (t) =>
        atualizarAviso(t, e.escolaId, e.autorProfessor, doProfessor, {
          ...dados(e.turmaId),
          titulo: 'Sem aula amanhã',
        }),
      );

      const doDono = await comoUsuario(tx, e.dono, (t) =>
        criarAviso(t, e.escolaId, e.autorDono, dados(e.turmaId)),
      );
      await expect(
        comoUsuario(tx, e.professor, (t) => removerAviso(t, e.escolaId, doDono)),
      ).rejects.toThrow('Aviso não encontrado.');

      // O responsável não publica nada.
      await expect(
        comoUsuario(tx, e.responsavelUser, (t) =>
          criarAviso(t, e.escolaId, e.autorDono, dados(e.turmaId)),
        ),
      ).rejects.toThrow();

      expect(
        titulos(await comoUsuario(tx, e.professor, (t) => listarAvisos(t, e.escolaId))),
      ).toEqual(['Sem aula', 'Sem aula amanhã']);
    });
  });
});
