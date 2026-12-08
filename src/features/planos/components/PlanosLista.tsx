import { Group, Paper, Stack, Text } from '@mantine/core';

import { rotuloPeriodicidade } from '@/features/matriculas/rotulos';
import type { PlanoDaEscola } from '@/features/planos/queries';
import { formatarMoeda } from '@/lib/format';

import { PlanoAcoes } from './PlanoAcoes';

function textoDasMatriculas(total: number): string {
  if (total === 0) return 'Nenhuma matrícula';
  return total === 1 ? '1 matrícula' : `${total} matrículas`;
}

export function PlanosLista({ planos }: { planos: PlanoDaEscola[] }) {
  if (planos.length === 0) {
    return (
      <Paper withBorder p="xl">
        <Text ta="center" c="dimmed">
          Nenhum plano cadastrado. Crie um plano para poder matricular alunos.
        </Text>
      </Paper>
    );
  }
  return (
    <Stack gap="sm">
      {planos.map((plano) => (
        <Paper key={plano.id} withBorder p="sm" aria-label={`Plano ${plano.nome}`}>
          <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
            <Stack gap={2}>
              <Text fw={600}>{plano.nome}</Text>
              <Text size="sm">
                {formatarMoeda(plano.valorCentavos)} {rotuloPeriodicidade(plano.periodicidade)}
                {plano.quantidadeAulas !== null && ` · ${plano.quantidadeAulas} aulas`}
              </Text>
              <Text size="sm" c="dimmed">
                {textoDasMatriculas(plano.matriculas)}
              </Text>
            </Stack>
            <PlanoAcoes plano={plano} />
          </Group>
        </Paper>
      ))}
    </Stack>
  );
}
