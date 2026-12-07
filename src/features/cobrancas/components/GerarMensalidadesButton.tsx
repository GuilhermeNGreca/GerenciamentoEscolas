'use client';

import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconReceipt } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { gerarCobrancasAction } from '@/features/cobrancas/actions';
import { formatarMes } from '@/lib/format';

type GerarMensalidadesButtonProps = {
  /** AAAA-MM */
  mes: string;
  /** Quantas cobranças seriam geradas agora. */
  quantidade: number;
};

export function GerarMensalidadesButton({ mes, quantidade }: GerarMensalidadesButtonProps) {
  const [aberto, { open: abrir, close: fechar }] = useDisclosure(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const rotulo = formatarMes(mes);

  function gerar() {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await gerarCobrancasAction(mes);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message:
            resultado.geradas === 1
              ? '1 mensalidade gerada.'
              : `${resultado.geradas} mensalidades geradas.`,
        });
        fechar();
      } else {
        setErro(resultado.erro);
      }
    });
  }

  return (
    <>
      <Button
        leftSection={<IconReceipt size={16} />}
        onClick={abrir}
        disabled={quantidade === 0}
        variant={quantidade === 0 ? 'default' : 'filled'}
      >
        {quantidade === 0 ? `Mensalidades de ${rotulo} geradas` : `Gerar mensalidades de ${rotulo}`}
      </Button>
      <Modal opened={aberto} onClose={fechar} title={`Gerar mensalidades de ${rotulo}`} centered>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <Text size="sm">
            {quantidade === 1
              ? '1 matrícula ativa ainda não tem cobrança neste mês.'
              : `${quantidade} matrículas ativas ainda não têm cobrança neste mês.`}{' '}
            Matrículas pausadas não são cobradas.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={fechar}>
              Voltar
            </Button>
            <Button loading={pendente} onClick={gerar}>
              Gerar {quantidade}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
