import { Button, Paper, Stack, Text, Title } from '@mantine/core';

export default function AlunoNaoEncontrado() {
  return (
    <Paper withBorder p="xl">
      <Stack gap="sm" align="center">
        <Title order={2} size="h3">
          Aluno não encontrado
        </Title>
        <Text c="dimmed" ta="center">
          O cadastro pode ter sido arquivado ou o link está incorreto.
        </Text>
        <Button component="a" href="/painel/alunos" variant="default">
          Voltar para alunos
        </Button>
      </Stack>
    </Paper>
  );
}
