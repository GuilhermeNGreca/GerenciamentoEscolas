'use client';

import { Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconSend } from '@tabler/icons-react';
import { useTransition } from 'react';

import { enviarLembretesAction } from '@/features/cobrancas/actions';

export function EnviarLembretesButton({ quantidade }: { quantidade: number }) {
  const [pendente, iniciarTransicao] = useTransition();

  function enviar() {
    iniciarTransicao(async () => {
      const resultado = await enviarLembretesAction();
      if (!resultado.ok) {
        notifications.show({ color: 'red', message: resultado.erro });
        return;
      }
      const { enviados, semCelular, falhas } = resultado;
      notifications.show({
        color: enviados > 0 ? 'green' : 'yellow',
        message: enviados === 1 ? '1 lembrete enviado.' : `${enviados} lembretes enviados.`,
      });
      if (semCelular.length > 0) {
        notifications.show({
          color: 'yellow',
          autoClose: false,
          title: 'Sem celular cadastrado',
          message: `Não receberam: ${semCelular.join(', ')}. Cadastre o celular do responsável.`,
        });
      }
      if (falhas > 0) {
        notifications.show({
          color: 'red',
          message: `${falhas} ${falhas === 1 ? 'lembrete não foi enviado' : 'lembretes não foram enviados'}. Tente de novo.`,
        });
      }
    });
  }

  return (
    <Button leftSection={<IconSend size={16} />} loading={pendente} onClick={enviar}>
      Enviar {quantidade === 1 ? '1 lembrete' : `${quantidade} lembretes`}
    </Button>
  );
}
