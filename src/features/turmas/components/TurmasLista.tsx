'use client';

import {
  Badge,
  Card,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core';
import { IconCalendarEvent, IconUser } from '@tabler/icons-react';
import Link from 'next/link';
import { useState } from 'react';

import { formatarHorarios, formatarOcupacao } from '@/features/turmas/horarios';
import type { TurmaResumo } from '@/features/turmas/types';

type TurmasListaProps = { turmas: TurmaResumo[]; mensagemVazia: string };

export function TurmasLista({ turmas, mensagemVazia }: TurmasListaProps) {
  const [filtro, setFiltro] = useState<'ativas' | 'inativas'>('ativas');
  const inativas = turmas.filter((turma) => !turma.ativa).length;
  const visiveis = turmas.filter((turma) => turma.ativa === (filtro === 'ativas'));

  return (
    <Stack gap="md">
      {inativas > 0 && (
        <SegmentedControl
          value={filtro}
          onChange={(valor) => setFiltro(valor === 'inativas' ? 'inativas' : 'ativas')}
          data={[
            { value: 'ativas', label: `Ativas (${turmas.length - inativas})` },
            { value: 'inativas', label: `Inativas (${inativas})` },
          ]}
          aria-label="Filtrar turmas"
        />
      )}

      {visiveis.length === 0 ? (
        <Paper withBorder p="xl">
          <Text ta="center" c="dimmed">
            {mensagemVazia}
          </Text>
        </Paper>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {visiveis.map((turma) => {
            const lotada = turma.capacidade !== null && turma.ocupacao >= turma.capacidade;
            return (
              <Card
                key={turma.id}
                withBorder
                padding="md"
                component={Link}
                href={`/painel/turmas/${turma.id}`}
              >
                <Stack gap={6}>
                  <Group justify="space-between" wrap="nowrap" gap="xs">
                    <Text fw={600} truncate>
                      {turma.nome}
                    </Text>
                    <Badge variant="light" color={lotada ? 'red' : 'teal'}>
                      {formatarOcupacao(turma.ocupacao, turma.capacidade)}
                    </Badge>
                  </Group>
                  <Text size="sm" c="dimmed">
                    {turma.modalidade}
                  </Text>
                  <Group gap={6} wrap="nowrap">
                    <IconCalendarEvent size={16} stroke={1.5} />
                    <Text size="sm">{formatarHorarios(turma.horarios)}</Text>
                  </Group>
                  <Group gap={6} wrap="nowrap">
                    <IconUser size={16} stroke={1.5} />
                    <Text size="sm">{turma.professor ?? 'Sem professor'}</Text>
                  </Group>
                </Stack>
              </Card>
            );
          })}
        </SimpleGrid>
      )}
    </Stack>
  );
}
