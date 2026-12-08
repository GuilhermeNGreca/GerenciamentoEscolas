'use client';

import { Anchor, Badge, Group, Paper, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';

import { METODOS, SITUACOES } from '@/features/cobrancas/rotulos';
import type { CobrancaDoPainel, SituacaoCobranca } from '@/features/cobrancas/types';
import { formatarData, formatarDataHora, formatarMoeda } from '@/lib/format';

import { CobrancaAcoes } from './CobrancaAcoes';
import classes from './CobrancasLista.module.css';
import { DadosDoPagamento } from './DadosDoPagamento';

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function detalhe(cobranca: CobrancaDoPainel): string {
  if (cobranca.situacao === 'paga' && cobranca.pagoEm) {
    const metodo = cobranca.metodo ? ` · ${METODOS[cobranca.metodo]}` : '';
    return `Pago em ${formatarData(cobranca.pagoEm)}${metodo}`;
  }
  return `Vence em ${formatarData(cobranca.vencimento)}`;
}

type CobrancasListaProps = {
  cobrancas: CobrancaDoPainel[];
  hoje: string;
  /** Na ficha do aluno, o nome não se repete e não há filtros. */
  mostrarAluno?: boolean;
  mensagemVazia: string;
  /** Provedor de pagamentos de teste: permite simular o pagamento. */
  simulacaoDisponivel?: boolean;
};

export function CobrancasLista({
  cobrancas,
  hoje,
  mostrarAluno = true,
  mensagemVazia,
  simulacaoDisponivel = false,
}: CobrancasListaProps) {
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState<SituacaoCobranca | null>(null);

  const termo = normalizar(busca.trim());
  const visiveis = cobrancas.filter(
    (c) =>
      (!situacao || c.situacao === situacao) && (!termo || normalizar(c.alunoNome).includes(termo)),
  );

  return (
    <Stack gap="sm">
      {mostrarAluno && cobrancas.length > 0 && (
        <Group gap="sm" grow preventGrowOverflow={false} wrap="wrap">
          <TextInput
            aria-label="Buscar por aluno"
            placeholder="Buscar aluno"
            leftSection={<IconSearch size={16} />}
            value={busca}
            onChange={(evento) => setBusca(evento.currentTarget.value)}
            miw={180}
          />
          <Select
            aria-label="Filtrar por situação"
            placeholder="Todas as situações"
            clearable
            data={Object.entries(SITUACOES).map(([value, { rotulo }]) => ({
              value,
              label: rotulo,
            }))}
            value={situacao}
            onChange={(valor) => setSituacao(valor as SituacaoCobranca | null)}
            miw={180}
          />
        </Group>
      )}

      {visiveis.length === 0 ? (
        <Text size="sm" c="dimmed" ta="center" py="md">
          {cobrancas.length === 0 ? mensagemVazia : 'Nenhuma cobrança com esses filtros.'}
        </Text>
      ) : (
        visiveis.map((cobranca) => (
          <Paper key={cobranca.id} withBorder p="sm" aria-label={`Cobrança ${cobranca.descricao}`}>
            <Stack gap={6}>
              <Group justify="space-between" align="flex-start" gap="xs" wrap="nowrap">
                <Stack gap={2} className={classes.texto}>
                  {mostrarAluno && (
                    <Anchor href={`/painel/alunos/${cobranca.alunoId}`} fw={600} size="sm">
                      {cobranca.alunoNome}
                    </Anchor>
                  )}
                  <Text size="sm" fw={mostrarAluno ? undefined : 600}>
                    {cobranca.descricao}
                  </Text>
                </Stack>
                <Stack gap={4} align="flex-end" className={classes.lateral}>
                  <Text size="sm" fw={600} className={classes.valor}>
                    {formatarMoeda(cobranca.valorCentavos)}
                  </Text>
                  <Badge variant="light" color={SITUACOES[cobranca.situacao].cor}>
                    {SITUACOES[cobranca.situacao].rotulo}
                  </Badge>
                </Stack>
              </Group>
              <Group justify="space-between" align="center" gap="xs" wrap="nowrap">
                <Stack gap={0} className={classes.texto}>
                  <Text size="xs" c="dimmed">
                    {detalhe(cobranca)}
                  </Text>
                  {cobranca.ultimoLembreteEm && cobranca.situacao !== 'paga' && (
                    <Text size="xs" c="dimmed">
                      Lembrete enviado em {formatarDataHora(cobranca.ultimoLembreteEm)}
                    </Text>
                  )}
                </Stack>
                <CobrancaAcoes
                  cobranca={cobranca}
                  hoje={hoje}
                  simulacaoDisponivel={simulacaoDisponivel}
                />
              </Group>
              {cobranca.emissao && <DadosDoPagamento emissao={cobranca.emissao} />}
            </Stack>
          </Paper>
        ))
      )}
    </Stack>
  );
}
