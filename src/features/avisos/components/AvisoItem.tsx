import { Badge, Group, Paper, Stack, Text } from '@mantine/core';

import type { Aviso } from '@/features/avisos/queries';
import { formatarData } from '@/lib/format';

import classes from './AvisoItem.module.css';

type AvisoItemProps = {
  aviso: Aviso;
  novo?: boolean;
  /** Ações (editar, remover), quando quem vê pode gerenciar o aviso. */
  acoes?: React.ReactNode;
};

export function AvisoItem({ aviso, novo = false, acoes }: AvisoItemProps) {
  const rodape = [
    aviso.autor,
    formatarData(aviso.publicadoEm),
    aviso.editado ? 'editado' : null,
  ].filter(Boolean);

  return (
    <Paper withBorder p="md" aria-label={`Aviso ${aviso.titulo}`}>
      <Stack gap={6}>
        <Group justify="space-between" align="flex-start" gap="xs" wrap="nowrap">
          <Group gap={6} miw={0}>
            <Text fw={600}>{aviso.titulo}</Text>
            {novo && (
              <Badge size="sm" color="red" variant="filled">
                Novo
              </Badge>
            )}
          </Group>
          {acoes}
        </Group>
        <Group gap={6}>
          <Badge size="sm" variant="light" color={aviso.turma ? 'grape' : 'blue'}>
            {aviso.turma ? `Para: ${aviso.turma}` : 'Escola toda'}
          </Badge>
        </Group>
        <Text size="sm" className={classes.mensagem}>
          {aviso.mensagem}
        </Text>
        <Text size="xs" c="dimmed">
          {rodape.join(' · ')}
        </Text>
      </Stack>
    </Paper>
  );
}
