import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';

import { AlunosTable } from '@/features/alunos/components/AlunosTable';
import { alunosFicticios } from '@/features/alunos/dadosFicticios';

export const metadata: Metadata = { title: 'Alunos' };

export default function AlunosPage() {
  return (
    <Stack gap="md">
      <Title order={2}>Alunos</Title>
      <AlunosTable alunos={alunosFicticios} />
    </Stack>
  );
}
