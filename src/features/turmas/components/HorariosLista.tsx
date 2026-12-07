import { Badge, Card, Group, List, ListItem, Paper, Stack, Text } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';

import type { TurmaDoPortal } from '@/features/turmas/queries';
import { formatarDiaSemana, formatarHora } from '@/lib/format';

import classes from './HorariosLista.module.css';

export function HorariosLista({ turmas }: { turmas: TurmaDoPortal[] }) {
  if (turmas.length === 0) {
    return (
      <Paper withBorder p="xl">
        <Text ta="center" c="dimmed">
          Nenhuma turma com matrícula ativa.
        </Text>
      </Paper>
    );
  }

  const variosAlunos = new Set(turmas.map((t) => t.alunoNome)).size > 1;

  return (
    <Stack gap="sm">
      {turmas.map((turma) => (
        <Card key={turma.matriculaId} withBorder padding="md">
          <Stack gap="xs">
            <Group justify="space-between" wrap="nowrap" align="flex-start">
              <div>
                <Text fw={600}>{turma.turmaNome}</Text>
                {variosAlunos && (
                  <Text size="sm" c="dimmed">
                    {turma.alunoNome}
                  </Text>
                )}
              </div>
              <Badge className={classes.badge} variant="light">
                {turma.modalidade}
              </Badge>
            </Group>
            {turma.horarios.length === 0 ? (
              <Text size="sm" c="dimmed">
                Horários a definir.
              </Text>
            ) : (
              <List spacing={4} size="sm" icon={<IconClock size={16} stroke={1.5} />} center>
                {turma.horarios.map((horario) => (
                  <ListItem key={`${horario.diaSemana}-${horario.horaInicio}`}>
                    {formatarDiaSemana(horario.diaSemana)}, {formatarHora(horario.horaInicio)} às{' '}
                    {formatarHora(horario.horaFim)}
                  </ListItem>
                ))}
              </List>
            )}
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}
