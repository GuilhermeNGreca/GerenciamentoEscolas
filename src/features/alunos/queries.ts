import { and, asc, eq, inArray, isNull, ne } from 'drizzle-orm';

import { alunos, cobrancas, matriculas, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { hojeEmSaoPaulo } from '@/lib/datas';

import { montarResumoAlunos } from './resumo';
import type { AlunoResumo } from './types';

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
