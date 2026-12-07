import { Group, Paper, Text, ThemeIcon, type MantineColor } from '@mantine/core';

import classes from './StatCard.module.css';

type StatCardProps = {
  titulo: string;
  valor: string;
  icone: React.ReactNode;
  cor?: MantineColor;
  descricao?: string;
};

export function StatCard({ titulo, valor, icone, cor, descricao }: StatCardProps) {
  return (
    <Paper withBorder p="md" className={classes.card}>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <div>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700} className={classes.titulo}>
            {titulo}
          </Text>
          <Text className={classes.valor}>{valor}</Text>
        </div>
        <ThemeIcon variant="light" color={cor} size="lg" aria-hidden>
          {icone}
        </ThemeIcon>
      </Group>
      {descricao && (
        <Text size="xs" c="dimmed" mt="sm">
          {descricao}
        </Text>
      )}
    </Paper>
  );
}
