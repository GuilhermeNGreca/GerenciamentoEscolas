import { Anchor, Group, Paper, Stack, Text } from '@mantine/core';

import type { AlunoArquivado } from '@/features/alunos/types';
import { formatarData } from '@/lib/format';

export function AlunosArquivadosLista({ alunos }: { alunos: AlunoArquivado[] }) {
  if (alunos.length === 0) {
    return (
      <Text c="dimmed" size="sm">
        Nenhum aluno arquivado.
      </Text>
    );
  }

  return (
    <Stack gap="xs">
      {alunos.map((aluno) => (
        <Paper key={aluno.id} withBorder p="sm">
          <Group justify="space-between" gap="xs">
            <Anchor href={`/painel/alunos/${aluno.id}`} fw={600}>
              {aluno.nome}
            </Anchor>
            <Text size="sm" c="dimmed">
              Arquivado em {formatarData(aluno.arquivadoEm)}
            </Text>
          </Group>
        </Paper>
      ))}
    </Stack>
  );
}
