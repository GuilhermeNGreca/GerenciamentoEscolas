import { Paper, SimpleGrid, Text } from '@mantine/core';

import type { ResumoDoMes } from '@/features/cobrancas/types';
import { formatarMoeda } from '@/lib/format';

export function ResumoFinanceiro({ resumo }: { resumo: ResumoDoMes }) {
  const itens = [
    { rotulo: 'Previsto', valor: resumo.previstoCentavos, cor: undefined },
    { rotulo: 'Recebido', valor: resumo.recebidoCentavos, cor: 'green' },
    { rotulo: 'A vencer', valor: resumo.emAbertoCentavos, cor: undefined },
    { rotulo: 'Em atraso', valor: resumo.emAtrasoCentavos, cor: 'red' },
  ];
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
      {itens.map((item) => (
        <Paper key={item.rotulo} withBorder p="sm">
          <Text size="xs" c="dimmed">
            {item.rotulo}
          </Text>
          <Text fw={700} c={item.cor}>
            {formatarMoeda(item.valor)}
          </Text>
        </Paper>
      ))}
    </SimpleGrid>
  );
}
