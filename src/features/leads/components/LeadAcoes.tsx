'use client';

import { ActionIcon, Button, Group, Menu } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowRight,
  IconBrandWhatsapp,
  IconCalendarPlus,
  IconDots,
  IconPencil,
  IconUserCheck,
  IconUserX,
} from '@tabler/icons-react';
import { useTransition } from 'react';

import { alterarEtapaLeadAction } from '@/features/leads/actions';
import type { LeadDoPainel } from '@/features/leads/queries';
import { ETAPAS, linkWhatsApp } from '@/features/leads/regras';
import {
  ETAPAS_LEAD,
  ORIGENS_LEAD,
  type EtapaLead,
  type LeadFormValores,
} from '@/features/leads/schema';

import { AgendarAulaModal } from './AgendarAulaModal';
import { LeadFormModal, type TurmaParaLead } from './LeadFormModal';

function valoresDoLead(lead: LeadDoPainel): LeadFormValores {
  const origem = ORIGENS_LEAD.find((o) => o === lead.origem) ?? null;
  return {
    nome: lead.nome,
    telefone: lead.telefone ?? '',
    modalidadeInteresse: lead.modalidadeInteresse ?? '',
    turmaInteresseId: lead.turmaInteresseId,
    origem,
    observacoes: lead.observacoes ?? '',
  };
}

type LeadAcoesProps = {
  lead: LeadDoPainel;
  turmas: TurmaParaLead[];
  nomeEscola: string;
  hoje: string;
};

export function LeadAcoes({ lead, turmas, nomeEscola, hoje }: LeadAcoesProps) {
  const [edicaoAberta, edicao] = useDisclosure(false);
  const [agendaAberta, agenda] = useDisclosure(false);
  const [pendente, iniciarTransicao] = useTransition();
  const primeiroNome = lead.nome.split(' ')[0];

  function mudarEtapa(etapa: EtapaLead) {
    iniciarTransicao(async () => {
      const resultado = await alterarEtapaLeadAction({ leadId: lead.id, etapa });
      notifications.show(
        resultado.ok
          ? { color: 'green', message: `Lead movido para "${ETAPAS[etapa].rotulo}".` }
          : { color: 'red', message: resultado.erro },
      );
    });
  }

  return (
    <>
      <Group gap="xs" justify="space-between">
        {lead.telefone ? (
          <Button
            component="a"
            href={linkWhatsApp(
              lead.telefone,
              `Olá, ${primeiroNome}! Aqui é da ${nomeEscola}, sobre a aula experimental.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            size="compact-sm"
            variant="light"
            color="green"
            leftSection={<IconBrandWhatsapp size={16} />}
          >
            WhatsApp
          </Button>
        ) : (
          <span />
        )}
        <Group gap={4} wrap="nowrap" ml="auto">
          {lead.etapa !== 'matriculado' && (
            <Button
              component="a"
              href={`/painel/alunos/novo?lead=${lead.id}`}
              size="compact-sm"
              variant="subtle"
              leftSection={<IconUserCheck size={16} />}
            >
              Converter em aluno
            </Button>
          )}
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                loading={pendente}
                aria-label={`Mais ações de ${lead.nome}`}
              >
                <IconDots size={18} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconCalendarPlus size={16} />} onClick={agenda.open}>
                Agendar aula experimental
              </Menu.Item>
              <Menu.Item leftSection={<IconPencil size={16} />} onClick={edicao.open}>
                Editar
              </Menu.Item>
              <Menu.Divider />
              <Menu.Label>Mover para</Menu.Label>
              {ETAPAS_LEAD.filter((etapa) => etapa !== lead.etapa && etapa !== 'perdido').map(
                (etapa) => (
                  <Menu.Item
                    key={etapa}
                    leftSection={<IconArrowRight size={16} />}
                    onClick={() => mudarEtapa(etapa)}
                  >
                    {ETAPAS[etapa].rotulo}
                  </Menu.Item>
                ),
              )}
              {lead.etapa !== 'perdido' && (
                <Menu.Item
                  color="red"
                  leftSection={<IconUserX size={16} />}
                  onClick={() => mudarEtapa('perdido')}
                >
                  Marcar como perdido
                </Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      <LeadFormModal
        aberto={edicaoAberta}
        aoFechar={edicao.close}
        turmas={turmas}
        leadId={lead.id}
        valoresIniciais={valoresDoLead(lead)}
      />
      <AgendarAulaModal
        aberto={agendaAberta}
        aoFechar={agenda.close}
        leadId={lead.id}
        nome={lead.nome}
        hoje={hoje}
      />
    </>
  );
}
