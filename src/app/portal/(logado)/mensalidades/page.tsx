import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { MensalidadesLista } from '@/features/cobrancas/components/MensalidadesLista';
import { listarMensalidadesDoPortal } from '@/features/cobrancas/queries';
import { consultarComoUsuario, obterEscolaDoPortalAtual } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Mensalidades' };

export default async function MensalidadesPage() {
  const escola = await obterEscolaDoPortalAtual();
  if (!escola) {
    redirect('/portal/entrar');
  }
  const mensalidades = await consultarComoUsuario((tx) =>
    listarMensalidadesDoPortal(tx, escola.id),
  );

  return (
    <Stack gap="md">
      <Title order={2}>Mensalidades</Title>
      <MensalidadesLista mensalidades={mensalidades} />
    </Stack>
  );
}
