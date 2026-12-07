import type { MantineColor } from '@mantine/core';

import type { StatusMatricula } from '@/features/alunos/types';

export const STATUS_MATRICULA: Record<StatusMatricula, { rotulo: string; cor: MantineColor }> = {
  ativa: { rotulo: 'Ativa', cor: 'green' },
  pausada: { rotulo: 'Pausada', cor: 'yellow' },
  cancelada: { rotulo: 'Cancelada', cor: 'gray' },
};

const PERIODICIDADE: Record<string, string> = {
  mensal: 'por mês',
  trimestral: 'por trimestre',
  semestral: 'por semestre',
  anual: 'por ano',
  pacote: 'pacote',
};

export function rotuloPeriodicidade(periodicidade: string): string {
  return PERIODICIDADE[periodicidade] ?? periodicidade;
}
