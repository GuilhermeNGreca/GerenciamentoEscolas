import { Group, Stack, Text, Title } from '@mantine/core';
import type { Metadata } from 'next';

import { AvisosPainel } from '@/features/avisos/components/AvisosPainel';
import { NovoAvisoButton } from '@/features/avisos/components/NovoAvisoButton';
import { listarAvisos, listarDestinos } from '@/features/avisos/queries';
import { ESCOLA_TODA } from '@/features/avisos/schema';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Avisos' };

export default async function AvisosPage() {
  const { escola, papel, membroId } = await exigirPapel(['dono', 'gestor', 'professor']);
  const ehProfessor = papel === 'professor';
  const { avisos, turmas } = await consultarComoUsuario(async (tx) => ({
    avisos: await listarAvisos(tx, escola.id),
    turmas: await listarDestinos(tx, escola.id),
  }));

  // O professor publica só para as turmas dele (o RLS também garante).
  const destinos = [
    ...(ehProfessor ? [] : [{ value: ESCOLA_TODA, label: 'Escola toda' }]),
    ...turmas.map((t) => ({ value: t.id, label: t.nome })),
  ];
  const editaveis = avisos
    .filter((a) => !ehProfessor || a.autorMembroId === membroId)
    .map((a) => a.id);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Avisos</Title>
        {destinos.length > 0 && <NovoAvisoButton destinos={destinos} />}
      </Group>
      {ehProfessor && (
        <Text size="sm" c="dimmed">
          Você publica avisos para as suas turmas. Os da escola toda são da coordenação.
        </Text>
      )}
      <AvisosPainel avisos={avisos} destinos={destinos} editaveis={editaveis} />
    </Stack>
  );
}
