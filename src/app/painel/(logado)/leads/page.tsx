import { Anchor, Group, Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';

import { LeadsPainel } from '@/features/leads/components/LeadsPainel';
import { listarLeads, listarTurmasParaLead } from '@/features/leads/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';

export const metadata: Metadata = { title: 'Leads' };

export default async function LeadsPage() {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const { leads, turmas } = await consultarComoUsuario(async (tx) => ({
    leads: await listarLeads(tx, escola.id),
    turmas: await listarTurmasParaLead(tx, escola.id),
  }));

  return (
    <Stack gap="md">
      <Group justify="space-between" align="baseline">
        <Title order={2}>Leads</Title>
        <Anchor href={`/e/${escola.slug}`} target="_blank" size="sm">
          Ver o mini-site da escola
        </Anchor>
      </Group>
      <LeadsPainel leads={leads} turmas={turmas} nomeEscola={escola.nome} hoje={hojeEmSaoPaulo()} />
    </Stack>
  );
}
