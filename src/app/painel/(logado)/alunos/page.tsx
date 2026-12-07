import { Button, Group, Stack, Title } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import type { Metadata } from 'next';

import { AlunosTable } from '@/features/alunos/components/AlunosTable';
import { listarAlunosDoPainel } from '@/features/alunos/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Alunos' };

export default async function AlunosPage() {
  // A tabela mostra a situação financeira: só para a gestão da escola.
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const alunos = await consultarComoUsuario((tx) => listarAlunosDoPainel(tx, escola.id));

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Alunos</Title>
        <Button component="a" href="/painel/alunos/novo" leftSection={<IconPlus size={16} />}>
          Novo aluno
        </Button>
      </Group>
      <AlunosTable alunos={alunos} />
    </Stack>
  );
}
