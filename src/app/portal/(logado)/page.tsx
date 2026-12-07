import { Anchor, Group, Paper, Stack, Text, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AvisoItem } from '@/features/avisos/components/AvisoItem';
import { listarAvisos } from '@/features/avisos/queries';
import { avisoEhNovo } from '@/features/avisos/regras';
import { consultarComoUsuario, obterEscolaDoPortalAtual } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Início' };

export default async function PortalInicioPage() {
  const escola = await obterEscolaDoPortalAtual();
  if (!escola) redirect('/portal/entrar');
  const [ultimo] = await consultarComoUsuario((tx) => listarAvisos(tx, escola.id, 1));

  return (
    <Stack gap="md">
      <Title order={2}>Início</Title>
      <Stack gap="sm">
        <Group justify="space-between" align="baseline">
          <Title order={3} size="h4">
            Último aviso
          </Title>
          {ultimo && <Anchor href="/portal/avisos">Ver todos</Anchor>}
        </Group>
        {ultimo ? (
          <AvisoItem aviso={ultimo} novo={avisoEhNovo(ultimo.publicadoEm, new Date())} />
        ) : (
          <Paper withBorder p="md">
            <Text c="dimmed">Nenhum aviso por enquanto.</Text>
          </Paper>
        )}
      </Stack>
      <Text size="sm" c="dimmed">
        Use o menu para ver as mensalidades e os horários.
      </Text>
    </Stack>
  );
}
