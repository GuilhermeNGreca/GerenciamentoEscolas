import { and, eq, inArray, isNull, sql } from 'drizzle-orm';

import { matriculas, presencas, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { ErroDeNegocio } from '@/lib/erros';

import { motivoParaBloquearChamada } from './regras';
import type { DadosChamada } from './schema';

type Autor = { membroId: string; papel: 'dono' | 'gestor' | 'professor' };

/**
 * Grava a chamada do dia. Salvar de novo a mesma data atualiza os registros (um por aluno,
 * turma e dia). Só entram alunos com matrícula ativa na turma.
 */
export async function salvarChamada(
  tx: TxRls,
  escolaId: string,
  autor: Autor,
  dados: DadosChamada,
  hoje: string,
): Promise<void> {
  const bloqueio = motivoParaBloquearChamada(autor.papel, dados.data, hoje);
  if (bloqueio) throw new ErroDeNegocio(bloqueio);

  // Pelo RLS, o professor só enxerga as turmas dele.
  const [turma] = await tx
    .select({ id: turmas.id })
    .from(turmas)
    .where(
      and(eq(turmas.escolaId, escolaId), eq(turmas.id, dados.turmaId), isNull(turmas.arquivadoEm)),
    )
    .limit(1);
  if (!turma) throw new ErroDeNegocio('Turma não encontrada.');

  const alunoIds = dados.presencas.map((p) => p.alunoId);
  const ativos = await tx
    .select({ alunoId: matriculas.alunoId })
    .from(matriculas)
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.turmaId, turma.id),
        eq(matriculas.status, 'ativa'),
        isNull(matriculas.arquivadoEm),
        inArray(matriculas.alunoId, alunoIds),
      ),
    );
  if (ativos.length !== new Set(alunoIds).size) {
    throw new ErroDeNegocio('A lista de alunos da turma mudou. Recarregue a página e confira.');
  }

  await tx
    .insert(presencas)
    .values(
      dados.presencas.map((p) => ({
        escolaId,
        turmaId: turma.id,
        alunoId: p.alunoId,
        data: dados.data,
        presente: p.presente,
        registradoPor: autor.membroId,
      })),
    )
    .onConflictDoUpdate({
      target: [presencas.turmaId, presencas.alunoId, presencas.data],
      set: {
        presente: sql`excluded.presente`,
        registradoPor: sql`excluded.registrado_por`,
        arquivadoEm: null,
      },
    });
}
