import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { TurmaFicha } from '@/features/turmas/components/TurmaFicha';
import { obterTurmaDetalhe } from '@/features/turmas/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';

export const metadata: Metadata = { title: 'Turma' };

export default async function TurmaPage({ params }: PageProps<'/painel/turmas/[id]'>) {
  const { papel, escola } = await exigirPapel(['dono', 'gestor', 'professor']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  // Professor de outra turma recebe null pelo RLS e vê "não encontrada".
  const turma = await consultarComoUsuario((tx) => obterTurmaDetalhe(tx, escola.id, id));
  if (!turma) notFound();

  return <TurmaFicha turma={turma} podeGerenciar={papel !== 'professor'} hoje={hojeEmSaoPaulo()} />;
}
