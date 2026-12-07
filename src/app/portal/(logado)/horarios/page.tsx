import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { HorariosLista } from '@/features/turmas/components/HorariosLista';
import { listarHorariosDoPortal } from '@/features/turmas/queries';
import { consultarComoUsuario, obterEscolaDoPortalAtual } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Horários' };

export default async function HorariosPage() {
  const escola = await obterEscolaDoPortalAtual();
  if (!escola) {
    redirect('/portal/entrar');
  }
  const turmas = await consultarComoUsuario((tx) => listarHorariosDoPortal(tx, escola.id));

  return (
    <Stack gap="md">
      <Title order={2}>Horários</Title>
      <HorariosLista turmas={turmas} />
    </Stack>
  );
}
