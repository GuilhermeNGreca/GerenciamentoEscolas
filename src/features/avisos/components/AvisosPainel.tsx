'use client';

import { Paper, Select, Stack, Text } from '@mantine/core';
import { useState } from 'react';

import type { Aviso } from '@/features/avisos/queries';
import { ESCOLA_TODA } from '@/features/avisos/schema';

import { AvisoAcoes } from './AvisoAcoes';
import type { OpcaoDestino } from './AvisoFormModal';
import { AvisoItem } from './AvisoItem';

type AvisosPainelProps = {
  avisos: Aviso[];
  destinos: OpcaoDestino[];
  /** Ids dos avisos que quem está logado pode editar e remover. */
  editaveis: string[];
};

export function AvisosPainel({ avisos, destinos, editaveis }: AvisosPainelProps) {
  const [filtro, setFiltro] = useState<string | null>(null);
  const opcoesDoFiltro = [
    { value: ESCOLA_TODA, label: 'Escola toda' },
    ...[
      ...new Map(avisos.filter((a) => a.turmaId).map((a) => [a.turmaId!, a.turma ?? ''])).entries(),
    ]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
  const visiveis = avisos.filter(
    (a) => !filtro || (filtro === ESCOLA_TODA ? a.turmaId === null : a.turmaId === filtro),
  );

  return (
    <Stack gap="sm">
      {avisos.length > 0 && (
        <Select
          aria-label="Filtrar por destino"
          placeholder="Todos os destinos"
          clearable
          data={opcoesDoFiltro}
          value={filtro}
          onChange={setFiltro}
          maw={320}
        />
      )}
      {visiveis.length === 0 ? (
        <Paper withBorder p="xl">
          <Text ta="center" c="dimmed">
            {avisos.length === 0
              ? 'Nenhum aviso publicado ainda.'
              : 'Nenhum aviso com esse filtro.'}
          </Text>
        </Paper>
      ) : (
        visiveis.map((aviso) => (
          <AvisoItem
            key={aviso.id}
            aviso={aviso}
            acoes={
              editaveis.includes(aviso.id) ? (
                <AvisoAcoes aviso={aviso} destinos={destinos} />
              ) : undefined
            }
          />
        ))
      )}
    </Stack>
  );
}
