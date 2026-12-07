import { Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconTools } from '@tabler/icons-react';

type EmConstrucaoProps = {
  titulo: string;
  descricao?: string;
};

export function EmConstrucao({ titulo, descricao }: EmConstrucaoProps) {
  return (
    <Stack gap="md">
      <Title order={2}>{titulo}</Title>
      <Paper withBorder p="xl">
        <Stack align="center" gap="xs" ta="center">
          <ThemeIcon variant="light" size="xl" aria-hidden>
            <IconTools size={24} stroke={1.5} />
          </ThemeIcon>
          <Text fw={600}>Esta tela ainda está em construção.</Text>
          {descricao && (
            <Text size="sm" c="dimmed">
              {descricao}
            </Text>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}
