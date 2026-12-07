import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';

import { TurmaForm } from '@/features/turmas/components/TurmaForm';
import { obterOpcoesDaTurma } from '@/features/turmas/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Nova turma' };

export default async function NovaTurmaPage() {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const opcoes = await consultarComoUsuario((tx) => obterOpcoesDaTurma(tx, escola.id));

  return (
    <Stack gap="md">
      <Title order={2}>Nova turma</Title>
      <TurmaForm opcoes={opcoes} />
    </Stack>
  );
}
