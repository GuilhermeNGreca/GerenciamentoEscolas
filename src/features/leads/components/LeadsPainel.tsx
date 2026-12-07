'use client';

import { Badge, Button, Chip, Group, Paper, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconCalendarEvent, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';

import type { LeadDoPainel } from '@/features/leads/queries';
import { ETAPAS } from '@/features/leads/regras';
import { ETAPAS_LEAD, type EtapaLead } from '@/features/leads/schema';
import { formatarData, formatarDataHora, formatarTelefone } from '@/lib/format';

import { LeadAcoes } from './LeadAcoes';
import { LeadFormModal, type TurmaParaLead } from './LeadFormModal';
import classes from './LeadsPainel.module.css';

type LeadsPainelProps = {
  leads: LeadDoPainel[];
  turmas: TurmaParaLead[];
  nomeEscola: string;
  hoje: string;
};

export function LeadsPainel({ leads, turmas, nomeEscola, hoje }: LeadsPainelProps) {
  const contagem = Object.fromEntries(
    ETAPAS_LEAD.map((etapa) => [etapa, leads.filter((l) => l.etapa === etapa).length]),
  ) as Record<EtapaLead, number>;
  const [etapa, setEtapa] = useState<EtapaLead>(
    ETAPAS_LEAD.find((e) => contagem[e] > 0 && e !== 'matriculado' && e !== 'perdido') ?? 'novo',
  );
  const [novoAberto, novo] = useDisclosure(false);
  const visiveis = leads.filter((lead) => lead.etapa === etapa);

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="sm">
        <Chip.Group multiple={false} value={etapa} onChange={(v) => setEtapa(v as EtapaLead)}>
          <Group gap={6}>
            {ETAPAS_LEAD.map((e) => (
              <Chip key={e} value={e} size="sm" color={ETAPAS[e].cor}>
                {ETAPAS[e].rotulo} ({contagem[e]})
              </Chip>
            ))}
          </Group>
        </Chip.Group>
        <Button leftSection={<IconPlus size={16} />} onClick={novo.open}>
          Novo lead
        </Button>
      </Group>

      {visiveis.length === 0 ? (
        <Paper withBorder p="xl">
          <Text ta="center" c="dimmed">
            Nenhum lead em &quot;{ETAPAS[etapa].rotulo}&quot;.
          </Text>
        </Paper>
      ) : (
        visiveis.map((lead) => (
          <Paper key={lead.id} withBorder p="sm" aria-label={`Lead ${lead.nome}`}>
            <Stack gap={6}>
              <Group justify="space-between" gap="xs" wrap="nowrap" align="flex-start">
                <Stack gap={0} miw={0}>
                  <Text fw={600}>{lead.nome}</Text>
                  {lead.telefone && (
                    <Text size="sm" c="dimmed">
                      {formatarTelefone(lead.telefone)}
                    </Text>
                  )}
                </Stack>
                <Badge variant="light" color={ETAPAS[lead.etapa].cor}>
                  {ETAPAS[lead.etapa].rotulo}
                </Badge>
              </Group>
              <Text size="sm">
                {lead.turmaInteresse ?? lead.modalidadeInteresse ?? 'Interesse não informado'}
                <Text span size="sm" c="dimmed">
                  {' '}
                  · {lead.origem ?? 'Origem não informada'} · {formatarData(lead.criadoEm)}
                </Text>
              </Text>
              {lead.aulaExperimental && (
                <Group gap={6} wrap="nowrap">
                  <IconCalendarEvent size={16} />
                  <Text size="sm">
                    Aula experimental: {formatarDataHora(lead.aulaExperimental)}
                  </Text>
                </Group>
              )}
              {lead.observacoes && (
                <Text size="sm" c="dimmed" className={classes.observacoes}>
                  {lead.observacoes}
                </Text>
              )}
              <LeadAcoes lead={lead} turmas={turmas} nomeEscola={nomeEscola} hoje={hoje} />
            </Stack>
          </Paper>
        ))
      )}

      <LeadFormModal aberto={novoAberto} aoFechar={novo.close} turmas={turmas} />
    </Stack>
  );
}
