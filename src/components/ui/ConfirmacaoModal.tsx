'use client';

import { Alert, Button, Group, Modal, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import type { ResultadoFormulario } from '@/lib/erros';

type ConfirmacaoModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  /** Explicação do que vai acontecer. */
  children: React.ReactNode;
  rotuloConfirmar: string;
  mensagemDeSucesso: string;
  aoConfirmar: () => Promise<ResultadoFormulario>;
};

/** Pede confirmação de uma ação (arquivar, desativar) e mostra o erro sem fechar. */
export function ConfirmacaoModal({
  aberto,
  aoFechar,
  titulo,
  children,
  rotuloConfirmar,
  mensagemDeSucesso,
  aoConfirmar,
}: ConfirmacaoModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function fechar() {
    setErro(null);
    aoFechar();
  }

  function confirmar() {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await aoConfirmar();
      if (resultado.ok) {
        notifications.show({ color: 'green', message: mensagemDeSucesso });
        aoFechar();
      } else {
        setErro(resultado.erro);
      }
    });
  }

  return (
    <Modal opened={aberto} onClose={fechar} title={titulo} centered>
      <Stack gap="sm">
        {erro && (
          <Alert color="red" icon={<IconAlertCircle size={18} />}>
            {erro}
          </Alert>
        )}
        {children}
        <Group justify="flex-end">
          <Button variant="default" onClick={fechar}>
            Voltar
          </Button>
          <Button color="red" loading={pendente} onClick={confirmar}>
            {rotuloConfirmar}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
