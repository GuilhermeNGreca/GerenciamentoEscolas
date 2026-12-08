import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { AvisosDaTurma } from '@/features/avisos/components/AvisosDaTurma';
import { listarAvisosDaTurma } from '@/features/avisos/queries';
import { ESCOLA_TODA } from '@/features/avisos/schema';
import { frequenciasDaTurma, listarUltimasChamadas } from '@/features/presencas/queries';
import { DIAS_DA_FREQUENCIA, somarDias } from '@/features/presencas/regras';
import { TurmaFicha } from '@/features/turmas/components/TurmaFicha';
import { obterTurmaDetalhe } from '@/features/turmas/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';

export const metadata: Metadata = { title: 'Turma' };

export default async function TurmaPage({ params }: PageProps<'/painel/turmas/[id]'>) {
  const { papel, escola, membroId } = await exigirPapel(['dono', 'gestor', 'professor']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // Professor de outra turma recebe null pelo RLS e vê "não encontrada".
  const hoje = hojeEmSaoPaulo();
  const { turma, avisos, frequencias, ultimasChamadas } = await consultarComoUsuario(
    async (tx) => ({
      turma: await obterTurmaDetalhe(tx, escola.id, id),
      avisos: await listarAvisosDaTurma(tx, escola.id, id),
      frequencias: await frequenciasDaTurma(
        tx,
        escola.id,
        id,
        somarDias(hoje, -DIAS_DA_FREQUENCIA),
      ),
      ultimasChamadas: await listarUltimasChamadas(tx, escola.id, id),
    }),
  );
  if (!turma) notFound();

  const podeGerenciar = papel !== 'professor';
  // Na ficha, o aviso novo já vai para esta turma; quem vê a ficha (gestão ou o professor da
  // turma) pode publicar para ela.
  const destinos = [
    ...(podeGerenciar ? [{ value: ESCOLA_TODA, label: 'Escola toda' }] : []),
    { value: turma.id, label: turma.nome },
  ];
  const editaveis = avisos
    .filter((a) => podeGerenciar || a.autorMembroId === membroId)
    .map((a) => a.id);

  return (
    <TurmaFicha
      turma={turma}
      podeGerenciar={podeGerenciar}
      hoje={hoje}
      frequencias={frequencias}
      ultimasChamadas={ultimasChamadas}
      avisos={
        <AvisosDaTurma
          avisos={avisos}
          destinos={turma.ativa ? destinos : []}
          editaveis={editaveis}
          turmaId={turma.id}
        />
      }
    />
  );
}
