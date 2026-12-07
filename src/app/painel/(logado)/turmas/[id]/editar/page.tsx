import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { TurmaForm } from '@/features/turmas/components/TurmaForm';
import { obterOpcoesDaTurma, obterTurmaDetalhe } from '@/features/turmas/queries';
import type { TurmaFormValores } from '@/features/turmas/schema';
import type { TurmaDetalhe } from '@/features/turmas/types';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { formatarHora } from '@/lib/format';

export const metadata: Metadata = { title: 'Editar turma' };

function valoresDaTurma(turma: TurmaDetalhe): TurmaFormValores {
  return {
    nome: turma.nome,
    modalidadeId: turma.modalidadeId,
    modalidadeNova: '',
    professorId: turma.professorId,
    capacidade: turma.capacidade ?? '',
    faixaEtariaMin: turma.faixaEtariaMin ?? '',
    faixaEtariaMax: turma.faixaEtariaMax ?? '',
    horarios: turma.horarios.map((h) => ({
      diaSemana: String(h.diaSemana),
      horaInicio: formatarHora(h.horaInicio),
      horaFim: formatarHora(h.horaFim),
    })),
  };
}

export default async function EditarTurmaPage({ params }: PageProps<'/painel/turmas/[id]/editar'>) {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { turma, opcoes } = await consultarComoUsuario(async (tx) => ({
    turma: await obterTurmaDetalhe(tx, escola.id, id),
    opcoes: await obterOpcoesDaTurma(tx, escola.id),
  }));
  if (!turma) notFound();

  return (
    <Stack gap="md">
      <Title order={2}>Editar turma</Title>
      <TurmaForm opcoes={opcoes} turmaId={turma.id} valoresIniciais={valoresDaTurma(turma)} />
    </Stack>
  );
}
