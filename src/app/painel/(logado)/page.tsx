import { SimpleGrid, Stack, Title } from '@mantine/core';
import { IconAlertTriangle, IconCash, IconUserPlus, IconUsers } from '@tabler/icons-react';
import type { Metadata } from 'next';

import { StatCard } from '@/components/ui/StatCard';
import { indicadoresFicticios } from '@/features/indicadores/dadosFicticios';
import { formatarMoeda } from '@/lib/format';

export const metadata: Metadata = { title: 'Início' };

export default function PainelInicioPage() {
  const indicadores = indicadoresFicticios;

  return (
    <Stack gap="md">
      <Title order={2}>Início</Title>
      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} spacing="md">
        <StatCard
          titulo="Alunos ativos"
          valor={String(indicadores.alunosAtivos)}
          icone={<IconUsers size={20} stroke={1.5} />}
          descricao="Com matrícula ativa"
        />
        <StatCard
          titulo="Recebido no mês"
          valor={formatarMoeda(indicadores.recebidoNoMesCentavos)}
          icone={<IconCash size={20} stroke={1.5} />}
          cor="green"
          descricao="Pagamentos confirmados"
        />
        <StatCard
          titulo="Em atraso"
          valor={formatarMoeda(indicadores.emAtrasoCentavos)}
          icone={<IconAlertTriangle size={20} stroke={1.5} />}
          cor="red"
          descricao={`${indicadores.cobrancasEmAtraso} cobranças vencidas`}
        />
        <StatCard
          titulo="Novos leads"
          valor={String(indicadores.novosLeads)}
          icone={<IconUserPlus size={20} stroke={1.5} />}
          cor="blue"
          descricao="Neste mês"
        />
      </SimpleGrid>
    </Stack>
  );
}
