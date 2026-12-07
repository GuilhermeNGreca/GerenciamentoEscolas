'use client';

import { ActionIcon, Button, Group, Menu, Modal, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArrowBackUp, IconCash, IconDots, IconX } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { cancelarCobrancaAction, desfazerPagamentoAction } from '@/features/cobrancas/actions';
import type { CobrancaDoPainel } from '@/features/cobrancas/types';

import { RegistrarPagamentoModal } from './RegistrarPagamentoModal';

type Confirmacao = 'desfazer' | 'cancelar';

const TEXTOS: Record<Confirmacao, { titulo: string; texto: string; botao: string; ok: string }> = {
  desfazer: {
    titulo: 'Desfazer pagamento',
    texto: 'A cobrança volta a ficar em aberto. Use só para corrigir um registro feito por engano.',
    botao: 'Desfazer pagamento',
    ok: 'Pagamento desfeito.',
  },
  cancelar: {
    titulo: 'Cancelar cobrança',
    texto: 'A cobrança deixa de ser devida e sai dos totais. Isto não pode ser desfeito.',
    botao: 'Cancelar cobrança',
    ok: 'Cobrança cancelada.',
  },
};

type CobrancaAcoesProps = { cobranca: CobrancaDoPainel; hoje: string };

export function CobrancaAcoes({ cobranca, hoje }: CobrancaAcoesProps) {
  const [pagamentoAberto, pagamento] = useDisclosure(false);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const emAberto = cobranca.situacao === 'pendente' || cobranca.situacao === 'atrasada';

  if (!emAberto && !cobranca.podeDesfazer) return null;

  function confirmar(acao: Confirmacao) {
    iniciarTransicao(async () => {
      const entrada = { cobrancaId: cobranca.id };
      const resultado =
        acao === 'desfazer'
          ? await desfazerPagamentoAction(entrada)
          : await cancelarCobrancaAction(entrada);
      notifications.show(
        resultado.ok
          ? { color: 'green', message: TEXTOS[acao].ok }
          : { color: 'red', message: resultado.erro },
      );
      setConfirmacao(null);
    });
  }

  return (
    <>
      <Group gap={4} wrap="nowrap">
        {emAberto && (
          <Button
            size="compact-sm"
            variant="light"
            color="green"
            leftSection={<IconCash size={14} />}
            onClick={pagamento.open}
          >
            Recebi
          </Button>
        )}
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label="Mais ações da cobrança">
              <IconDots size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {cobranca.podeDesfazer && (
              <Menu.Item
                leftSection={<IconArrowBackUp size={16} />}
                onClick={() => setConfirmacao('desfazer')}
              >
                Desfazer pagamento
              </Menu.Item>
            )}
            {emAberto && (
              <Menu.Item
                color="red"
                leftSection={<IconX size={16} />}
                onClick={() => setConfirmacao('cancelar')}
              >
                Cancelar cobrança
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      </Group>

      {emAberto && (
        <RegistrarPagamentoModal
          cobranca={cobranca}
          hoje={hoje}
          aberto={pagamentoAberto}
          aoFechar={pagamento.close}
        />
      )}

      <Modal
        opened={confirmacao !== null}
        onClose={() => setConfirmacao(null)}
        title={confirmacao ? TEXTOS[confirmacao].titulo : ''}
        centered
      >
        {confirmacao && (
          <Stack gap="sm">
            <Text size="sm">
              {cobranca.alunoNome} · {cobranca.descricao}
            </Text>
            <Text size="sm">{TEXTOS[confirmacao].texto}</Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setConfirmacao(null)}>
                Voltar
              </Button>
              <Button color="red" loading={pendente} onClick={() => confirmar(confirmacao)}>
                {TEXTOS[confirmacao].botao}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
