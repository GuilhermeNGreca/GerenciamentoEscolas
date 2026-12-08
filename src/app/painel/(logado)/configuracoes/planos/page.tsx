import { Group, Stack, Text } from '@mantine/core';
import type { Metadata } from 'next';

import { NovoPlanoButton } from '@/features/planos/components/NovoPlanoButton';
import { PlanosLista } from '@/features/planos/components/PlanosLista';
import { listarPlanos } from '@/features/planos/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Planos e preços' };

export default async function PlanosPage() {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const planos = await consultarComoUsuario((tx) => listarPlanos(tx, escola.id));
  return (
    <Stack gap="sm">
      <Group justify="space-between" gap="xs">
        <Text size="sm" c="dimmed">
          Os planos aparecem na matrícula e definem o valor das mensalidades.
        </Text>
        <NovoPlanoButton />
      </Group>
      <PlanosLista planos={planos} />
    </Stack>
  );
}
