import { Group, Stack, Text } from '@mantine/core';
import type { Metadata } from 'next';

import { AdicionarMembroButton } from '@/features/equipe/components/AdicionarMembroButton';
import { EquipeLista } from '@/features/equipe/components/EquipeLista';
import { listarEquipe } from '@/features/equipe/queries';
import { emailsDasContas } from '@/lib/auth/contasPainel';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Equipe' };

export default async function EquipePage() {
  const { escola, membroId } = await exigirPapel(['dono']);
  const membros = await consultarComoUsuario((tx) => listarEquipe(tx, escola.id));
  // Só os e-mails de quem o RLS já deixou ver (membros da escola).
  const emails = await emailsDasContas(membros.map((m) => m.userId));
  return (
    <Stack gap="sm">
      <Group justify="space-between" gap="xs">
        <Text size="sm" c="dimmed">
          Quem entra no painel da escola. Cada pessoa entra com o próprio e-mail.
        </Text>
        <AdicionarMembroButton />
      </Group>
      <EquipeLista membros={membros} emails={emails} membroAtualId={membroId} />
    </Stack>
  );
}
