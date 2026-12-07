import { Paper, Stack, Text, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AvisoItem } from '@/features/avisos/components/AvisoItem';
import { listarAvisos } from '@/features/avisos/queries';
import { avisoEhNovo } from '@/features/avisos/regras';
import { consultarComoUsuario, obterEscolaDoPortalAtual } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Avisos' };

export default async function PortalAvisosPage() {
  const escola = await obterEscolaDoPortalAtual();
  if (!escola) redirect('/portal/entrar');
  // O RLS entrega só os avisos gerais e os das turmas do responsável ou aluno.
  const avisos = await consultarComoUsuario((tx) => listarAvisos(tx, escola.id, 50));
  const agora = new Date();

  return (
    <Stack gap="md">
      <Title order={2}>Avisos</Title>
      {avisos.length === 0 ? (
        <Paper withBorder p="xl">
          <Text ta="center" c="dimmed">
            Nenhum aviso por enquanto.
          </Text>
        </Paper>
      ) : (
        avisos.map((aviso) => (
          <AvisoItem key={aviso.id} aviso={aviso} novo={avisoEhNovo(aviso.publicadoEm, agora)} />
        ))
      )}
    </Stack>
  );
}
