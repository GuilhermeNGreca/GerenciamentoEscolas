'use client';

import { Anchor, Card, Group, Paper, Stack, Table, Text, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import type { AlunoResumo } from '@/features/alunos/types';
import { formatarData } from '@/lib/format';

import { StatusFinanceiroBadge } from './StatusFinanceiroBadge';

const SEM_VALOR = '—';

function formatarVencimento(vencimento: string | null): string {
  return vencimento ? formatarData(vencimento) : SEM_VALOR;
}

/** Busca sem diferenciar maiúsculas nem acentos ("joao" encontra "João"). */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function AlunosTable({ alunos }: { alunos: AlunoResumo[] }) {
  const [busca, setBusca] = useState('');

  const alunosFiltrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    if (!termo) {
      return alunos;
    }
    return alunos.filter((aluno) => normalizar(aluno.nome).includes(termo));
  }, [alunos, busca]);

  return (
    <Stack gap="md">
      <TextInput
        placeholder="Buscar por nome"
        aria-label="Buscar aluno por nome"
        leftSection={<IconSearch size={16} stroke={1.5} />}
        value={busca}
        onChange={(evento) => setBusca(evento.currentTarget.value)}
      />

      {alunosFiltrados.length === 0 ? (
        <Paper withBorder p="xl">
          <Text ta="center" c="dimmed">
            {alunos.length === 0 ? 'Nenhum aluno cadastrado ainda.' : 'Nenhum aluno encontrado.'}
          </Text>
        </Paper>
      ) : (
        <>
          {/* Desktop e tablet: tabela */}
          <Paper withBorder visibleFrom="sm">
            <Table highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Nome</Table.Th>
                  <Table.Th>Turma</Table.Th>
                  <Table.Th>Vencimento</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {alunosFiltrados.map((aluno) => (
                  <Table.Tr key={aluno.id}>
                    <Table.Td fw={500}>
                      <Anchor component={Link} href={`/painel/alunos/${aluno.id}`} inherit>
                        {aluno.nome}
                      </Anchor>
                    </Table.Td>
                    <Table.Td>{aluno.turma ?? SEM_VALOR}</Table.Td>
                    <Table.Td>{formatarVencimento(aluno.vencimento)}</Table.Td>
                    <Table.Td>
                      <StatusFinanceiroBadge status={aluno.status} />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Paper>

          {/* Celular: lista de cards */}
          <Stack gap="sm" hiddenFrom="sm">
            {alunosFiltrados.map((aluno) => (
              <Card
                key={aluno.id}
                withBorder
                padding="sm"
                component={Link}
                href={`/painel/alunos/${aluno.id}`}
              >
                <Group justify="space-between" wrap="nowrap" gap="xs">
                  <Text fw={600} truncate>
                    {aluno.nome}
                  </Text>
                  <StatusFinanceiroBadge status={aluno.status} />
                </Group>
                <Text size="sm" c="dimmed">
                  {aluno.turma ?? 'Sem turma'}
                </Text>
                <Text size="sm">Vencimento: {formatarVencimento(aluno.vencimento)}</Text>
              </Card>
            ))}
          </Stack>
        </>
      )}
    </Stack>
  );
}
