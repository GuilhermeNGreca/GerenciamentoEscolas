'use client';

import { Button, Group } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useRouter } from 'next/navigation';

import { rotuloDaAula } from '@/features/presencas/regras';
import { lerDataDigitada } from '@/lib/datas';

type EscolhaDaDataProps = {
  turmaId: string;
  data: string;
  hoje: string;
  /** Últimas datas com aula na grade. */
  recentes: string[];
};

export function EscolhaDaData({ turmaId, data, hoje, recentes }: EscolhaDaDataProps) {
  const router = useRouter();
  const ir = (nova: string) => router.push(`/painel/turmas/${turmaId}/chamada?data=${nova}`);
  // Hoje fica sempre disponível, mesmo sem aula na grade (reposição ou aula extra).
  const opcoes = [...new Set([hoje, data, ...recentes])].sort().reverse();

  return (
    <Group gap="xs" align="flex-end">
      {opcoes.map((d) => (
        <Button
          key={d}
          size="compact-sm"
          variant={d === data ? 'filled' : 'default'}
          onClick={() => ir(d)}
          aria-pressed={d === data}
        >
          {d === hoje ? `Hoje (${rotuloDaAula(d)})` : rotuloDaAula(d)}
        </Button>
      ))}
      <DateInput
        size="xs"
        w={140}
        placeholder="Outra data"
        aria-label="Outra data"
        valueFormat="DD/MM/YYYY"
        dateParser={lerDataDigitada}
        maxDate={hoje}
        value={null}
        onChange={(valor) => valor && ir(valor)}
      />
    </Group>
  );
}
