import { Button, Group, Stack, Title } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import type { Metadata } from 'next';

import { TurmasLista } from '@/features/turmas/components/TurmasLista';
import { listarTurmasDoPainel } from '@/features/turmas/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Turmas' };

export default async function TurmasPage() {
  const { papel, escola } = await exigirPapel(['dono', 'gestor', 'professor']);
  // O RLS limita o professor às turmas dele.
  const turmas = await consultarComoUsuario((tx) => listarTurmasDoPainel(tx, escola.id));
  const ehProfessor = papel === 'professor';

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>{ehProfessor ? 'Minhas turmas' : 'Turmas'}</Title>
        {!ehProfessor && (
          <Button component="a" href="/painel/turmas/nova" leftSection={<IconPlus size={16} />}>
            Nova turma
          </Button>
        )}
      </Group>
      <TurmasLista
        turmas={turmas}
        mensagemVazia={ehProfessor ? 'Você ainda não tem turmas.' : 'Nenhuma turma aqui ainda.'}
      />
    </Stack>
  );
}
