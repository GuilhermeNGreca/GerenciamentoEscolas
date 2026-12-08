import { Group, Paper, Stack, Text } from '@mantine/core';
import type { Metadata } from 'next';

import { ModalidadeCard } from '@/features/modalidades/components/ModalidadeCard';
import { NovaModalidadeButton } from '@/features/modalidades/components/NovaModalidadeButton';
import { listarModalidades } from '@/features/modalidades/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Modalidades e níveis' };

export default async function ModalidadesPage() {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const modalidades = await consultarComoUsuario((tx) => listarModalidades(tx, escola.id));
  return (
    <Stack gap="sm">
      <Group justify="space-between" gap="xs">
        <Text size="sm" c="dimmed">
          As modalidades agrupam as turmas; os níveis ficam no cadastro do aluno.
        </Text>
        <NovaModalidadeButton />
      </Group>
      {modalidades.length === 0 ? (
        <Paper withBorder p="xl">
          <Text ta="center" c="dimmed">
            Nenhuma modalidade cadastrada.
          </Text>
        </Paper>
      ) : (
        modalidades.map((m) => <ModalidadeCard key={m.id} modalidade={m} />)
      )}
    </Stack>
  );
}
