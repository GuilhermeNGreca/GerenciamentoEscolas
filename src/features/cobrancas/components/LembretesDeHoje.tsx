import { Group, Paper, Stack, Text } from '@mantine/core';
import { IconBrandWhatsapp } from '@tabler/icons-react';

import type { LembretePendente, TipoLembrete } from '@/features/cobrancas/lembretes';

import { EnviarLembretesButton } from './EnviarLembretesButton';

const ROTULOS: Record<TipoLembrete, [string, string]> = {
  antes: ['vence nos próximos 3 dias', 'vencem nos próximos 3 dias'],
  no_dia: ['vence hoje', 'vencem hoje'],
  depois: ['está atrasada', 'estão atrasadas'],
};

/** Quantos lembretes de mensalidade cabem hoje, por tipo, e o botão para enviar. */
export function LembretesDeHoje({ pendentes }: { pendentes: LembretePendente[] }) {
  const partes = (Object.keys(ROTULOS) as TipoLembrete[]).flatMap((tipo) => {
    const total = pendentes.filter((p) => p.tipo === tipo).length;
    if (total === 0) return [];
    return [`${total} ${ROTULOS[tipo][total === 1 ? 0 : 1]}`];
  });

  return (
    <Paper withBorder p="sm" aria-label="Lembretes de hoje">
      <Group justify="space-between" gap="xs">
        <Group gap="xs" wrap="nowrap" align="flex-start">
          <IconBrandWhatsapp size={20} aria-hidden />
          <Stack gap={0}>
            <Text size="sm" fw={600}>
              Lembretes de hoje
            </Text>
            <Text size="sm" c="dimmed">
              {partes.length === 0 ? 'Nenhum lembrete a enviar.' : partes.join(' · ')}
            </Text>
          </Stack>
        </Group>
        {pendentes.length > 0 && <EnviarLembretesButton quantidade={pendentes.length} />}
      </Group>
    </Paper>
  );
}
