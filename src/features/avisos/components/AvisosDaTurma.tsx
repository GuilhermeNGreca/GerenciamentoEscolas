import { Group, Paper, Stack, Text, Title } from '@mantine/core';

import type { Aviso } from '@/features/avisos/queries';

import { AvisoAcoes } from './AvisoAcoes';
import type { OpcaoDestino } from './AvisoFormModal';
import { AvisoItem } from './AvisoItem';
import { NovoAvisoButton } from './NovoAvisoButton';

type AvisosDaTurmaProps = {
  avisos: Aviso[];
  /** Vazio: não mostra "Novo aviso" (turma inativa). */
  destinos: OpcaoDestino[];
  editaveis: string[];
  turmaId: string;
};

export function AvisosDaTurma({ avisos, destinos, editaveis, turmaId }: AvisosDaTurmaProps) {
  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3} size="h4">
            Avisos
          </Title>
          {destinos.length > 0 && (
            <NovoAvisoButton destinos={destinos} destinoInicial={turmaId} size="xs" />
          )}
        </Group>
        {avisos.length === 0 ? (
          <Text size="sm" c="dimmed">
            Nenhum aviso para esta turma.
          </Text>
        ) : (
          avisos.map((aviso) => (
            <AvisoItem
              key={aviso.id}
              aviso={aviso}
              acoes={
                editaveis.includes(aviso.id) ? (
                  <AvisoAcoes aviso={aviso} destinos={destinos} />
                ) : undefined
              }
            />
          ))
        )}
      </Stack>
    </Paper>
  );
}
