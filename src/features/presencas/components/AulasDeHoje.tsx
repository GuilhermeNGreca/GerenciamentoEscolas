import { Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconChecklist } from '@tabler/icons-react';

import type { AulaDeHoje } from '@/features/presencas/queries';
import { formatarHora } from '@/lib/format';

export function AulasDeHoje({ aulas }: { aulas: AulaDeHoje[] }) {
  return (
    <Stack gap="sm">
      <Title order={3} size="h4">
        Aulas de hoje
      </Title>
      {aulas.length === 0 ? (
        <Paper withBorder p="md">
          <Text c="dimmed">Nenhuma aula hoje.</Text>
        </Paper>
      ) : (
        aulas.map((aula) => (
          <Paper
            key={`${aula.turmaId}-${aula.horaInicio}`}
            withBorder
            p="sm"
            aria-label={`Aula de ${aula.turma}`}
          >
            <Group justify="space-between" gap="xs">
              <div>
                <Text fw={600}>{aula.turma}</Text>
                <Text size="sm" c="dimmed">
                  {formatarHora(aula.horaInicio)} às {formatarHora(aula.horaFim)}
                </Text>
              </div>
              {aula.chamada ? (
                <Group gap="xs">
                  <Badge color="teal" variant="light">
                    Chamada feita · {aula.chamada.presentes} de {aula.chamada.total}
                  </Badge>
                  <Button
                    component="a"
                    href={`/painel/turmas/${aula.turmaId}/chamada`}
                    size="compact-sm"
                    variant="subtle"
                  >
                    Ver
                  </Button>
                </Group>
              ) : (
                <Button
                  component="a"
                  href={`/painel/turmas/${aula.turmaId}/chamada`}
                  leftSection={<IconChecklist size={16} />}
                >
                  Fazer chamada
                </Button>
              )}
            </Group>
          </Paper>
        ))
      )}
    </Stack>
  );
}
