import { SimpleGrid, Stack, Title } from '@mantine/core';
import { IconAlertTriangle, IconCash, IconUserPlus, IconUsers } from '@tabler/icons-react';
import type { Metadata } from 'next';

import { StatCard } from '@/components/ui/StatCard';
import { PrimeirosPassosCard } from '@/features/escolas/components/PrimeirosPassosCard';
import { obterPrimeirosPassos } from '@/features/escolas/primeirosPassos';
import { obterIndicadores } from '@/features/indicadores/queries';
import { AulasDeHoje } from '@/features/presencas/components/AulasDeHoje';
import { listarAulasDoDia } from '@/features/presencas/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { formatarMoeda } from '@/lib/format';

export const metadata: Metadata = { title: 'Início' };

export default async function PainelInicioPage() {
  const { papel, nomeMembro, escola } = await exigirPapel(['dono', 'gestor', 'professor']);

  // Os indicadores são financeiros e de captação: só para a gestão da escola.
  if (papel === 'professor') {
    // O RLS limita as aulas às turmas do professor.
    const aulas = await consultarComoUsuario((tx) =>
      listarAulasDoDia(tx, escola.id, hojeEmSaoPaulo()),
    );
    return (
      <Stack gap="md">
        <Title order={2}>Olá, {nomeMembro}!</Title>
        <AulasDeHoje aulas={aulas} />
      </Stack>
    );
  }

  const { indicadores, passos } = await consultarComoUsuario(async (tx) => ({
    indicadores: await obterIndicadores(tx, escola.id),
    passos: await obterPrimeirosPassos(tx, escola.id),
  }));
  const cobrancas = indicadores.cobrancasEmAtraso;

  return (
    <Stack gap="md">
      <Title order={2}>Início</Title>
      <PrimeirosPassosCard passos={passos} papel={papel} />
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
          descricao={`${cobrancas} ${cobrancas === 1 ? 'cobrança vencida' : 'cobranças vencidas'}`}
        />
        <StatCard
          titulo="Novos leads"
          valor={String(indicadores.novosLeadsNoMes)}
          icone={<IconUserPlus size={20} stroke={1.5} />}
          cor="blue"
          descricao="Neste mês"
        />
      </SimpleGrid>
    </Stack>
  );
}
