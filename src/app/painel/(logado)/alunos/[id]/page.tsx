import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { AlunoFicha } from '@/features/alunos/components/AlunoFicha';
import { obterAlunoDetalhe } from '@/features/alunos/queries';
import { listarCobrancasDoAluno } from '@/features/cobrancas/painel';
import { obterOpcoesDeMatricula } from '@/features/matriculas/queries';
import { frequenciasDoAluno } from '@/features/presencas/queries';
import { DIAS_DA_FREQUENCIA, somarDias } from '@/features/presencas/regras';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';

// O nome do aluno não vai para o título da aba (fica no histórico do navegador).
export const metadata: Metadata = { title: 'Aluno' };

export default async function AlunoPage({ params }: PageProps<'/painel/alunos/[id]'>) {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const hoje = hojeEmSaoPaulo();
  const { aluno, opcoesDeMatricula, cobrancas, frequencias } = await consultarComoUsuario(
    async (tx) => ({
      aluno: await obterAlunoDetalhe(tx, escola.id, id, { incluirArquivado: true }),
      opcoesDeMatricula: await obterOpcoesDeMatricula(tx, escola.id),
      cobrancas: await listarCobrancasDoAluno(tx, escola.id, id, hoje),
      frequencias: await frequenciasDoAluno(
        tx,
        escola.id,
        id,
        somarDias(hoje, -DIAS_DA_FREQUENCIA),
      ),
    }),
  );
  if (!aluno) {
    notFound();
  }

  return (
    <AlunoFicha
      aluno={aluno}
      opcoesDeMatricula={opcoesDeMatricula}
      cobrancas={cobrancas}
      frequencias={frequencias}
      hoje={hoje}
    />
  );
}
