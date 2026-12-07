import { Button, Paper, Stack, Text, Title } from '@mantine/core';

export default function TurmaNaoEncontrada() {
  return (
    <Paper withBorder p="xl">
      <Stack gap="sm" align="center">
        <Title order={2} size="h3">
          Turma não encontrada
        </Title>
        <Text c="dimmed" ta="center">
          A turma não existe ou você não tem acesso a ela.
        </Text>
        <Button component="a" href="/painel/turmas" variant="default">
          Voltar para turmas
        </Button>
      </Stack>
    </Paper>
  );
}
