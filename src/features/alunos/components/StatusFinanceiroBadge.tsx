import { Badge, type MantineColor } from '@mantine/core';

import type { StatusFinanceiro } from '@/features/alunos/types';

const configuracao: Record<StatusFinanceiro, { rotulo: string; cor: MantineColor }> = {
  em_dia: { rotulo: 'Em dia', cor: 'green' },
  em_atraso: { rotulo: 'Em atraso', cor: 'red' },
  a_vencer: { rotulo: 'A vencer', cor: 'yellow' },
};

export function StatusFinanceiroBadge({ status }: { status: StatusFinanceiro }) {
  const { rotulo, cor } = configuracao[status];
  return (
    <Badge color={cor} variant="light">
      {rotulo}
    </Badge>
  );
}
