import { ActionIcon, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import type { Metadata } from 'next';

import { CobrancasLista } from '@/features/cobrancas/components/CobrancasLista';
import { GerarMensalidadesButton } from '@/features/cobrancas/components/GerarMensalidadesButton';
import { LembretesDeHoje } from '@/features/cobrancas/components/LembretesDeHoje';
import { listarLembretesPendentes } from '@/features/cobrancas/lembretes';
import { ResumoFinanceiro } from '@/features/cobrancas/components/ResumoFinanceiro';
import { competenciaDoMes, mesesVizinhos } from '@/features/cobrancas/geracao';
import {
  listarCobrancasDoMes,
  listarCobrancasEmAtraso,
  previaDaGeracao,
  resumirCobrancas,
} from '@/features/cobrancas/painel';
import { mesSchema } from '@/features/cobrancas/schema';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { pagamentosDeTeste } from '@/lib/pagamentos';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { formatarMes, formatarMoeda } from '@/lib/format';

export const metadata: Metadata = { title: 'Financeiro' };

export default async function FinanceiroPage({ searchParams }: PageProps<'/painel/financeiro'>) {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const parametros = await searchParams;
  const hoje = hojeEmSaoPaulo();
  const mesPedido = mesSchema.safeParse(parametros.mes);
  const mes = mesPedido.success ? mesPedido.data : hoje.slice(0, 7);
  const verAtrasadas = parametros.ver === 'atrasadas';

  if (verAtrasadas) {
    const atrasadas = await consultarComoUsuario((tx) =>
      listarCobrancasEmAtraso(tx, escola.id, hoje),
    );
    const total = atrasadas.reduce((soma, c) => soma + c.valorCentavos, 0);
    return (
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={2}>Em atraso</Title>
          <Button component="a" href={`/painel/financeiro?mes=${mes}`} variant="default">
            Ver por mês
          </Button>
        </Group>
        <Paper withBorder p="sm">
          <Text size="sm">
            {atrasadas.length} {atrasadas.length === 1 ? 'cobrança' : 'cobranças'} ·{' '}
            <Text span fw={700} c="red">
              {formatarMoeda(total)}
            </Text>
          </Text>
        </Paper>
        <CobrancasLista
          cobrancas={atrasadas}
          hoje={hoje}
          mensagemVazia="Nenhuma cobrança em atraso."
          simulacaoDisponivel={pagamentosDeTeste()}
        />
      </Stack>
    );
  }

  const competencia = competenciaDoMes(mes);
  const { cobrancas, aGerar, lembretes } = await consultarComoUsuario(async (tx) => ({
    cobrancas: await listarCobrancasDoMes(tx, escola.id, competencia, hoje),
    aGerar: (await previaDaGeracao(tx, escola.id, competencia)).length,
    lembretes: await listarLembretesPendentes(tx, escola.id, hoje),
  }));
  const { anterior, seguinte } = mesesVizinhos(mes);

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="sm">
        <Title order={2}>Financeiro</Title>
        <Button
          component="a"
          href={`/painel/financeiro?ver=atrasadas&mes=${mes}`}
          variant="light"
          color="red"
          leftSection={<IconAlertTriangle size={16} />}
        >
          Todas em atraso
        </Button>
      </Group>

      <Group justify="space-between" gap="sm">
        <Group gap="xs" wrap="nowrap">
          <ActionIcon
            component="a"
            href={`/painel/financeiro?mes=${anterior}`}
            variant="default"
            size="lg"
            aria-label={`Mês anterior (${formatarMes(anterior)})`}
          >
            <IconChevronLeft size={18} />
          </ActionIcon>
          <Text fw={600} miw={80} ta="center">
            {formatarMes(mes)}
          </Text>
          <ActionIcon
            component="a"
            href={`/painel/financeiro?mes=${seguinte}`}
            variant="default"
            size="lg"
            aria-label={`Mês seguinte (${formatarMes(seguinte)})`}
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </Group>
        <GerarMensalidadesButton mes={mes} quantidade={aGerar} />
      </Group>

      <ResumoFinanceiro resumo={resumirCobrancas(cobrancas)} />

      <LembretesDeHoje pendentes={lembretes} />

      <CobrancasLista
        cobrancas={cobrancas}
        hoje={hoje}
        mensagemVazia="Nenhuma cobrança neste mês. Use “Gerar mensalidades” para criar as do mês."
        simulacaoDisponivel={pagamentosDeTeste()}
      />
    </Stack>
  );
}
