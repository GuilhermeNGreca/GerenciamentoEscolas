'use client';

import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { alterarAtivacaoTurmaAction } from '@/features/turmas/actions';

type AtivacaoTurmaButtonProps = { turmaId: string; nome: string; ativa: boolean };

export function AtivacaoTurmaButton({ turmaId, nome, ativa }: AtivacaoTurmaButtonProps) {
  const [aberto, { open: abrir, close: fechar }] = useDisclosure(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function alterar(novaSituacao: boolean) {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await alterarAtivacaoTurmaAction({ turmaId, ativa: novaSituacao });
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: novaSituacao ? 'Turma reativada.' : 'Turma desativada.',
        });
        fechar();
      } else {
        setErro(resultado.erro);
      }
    });
  }

  if (!ativa) {
    return (
      <Button
        variant="light"
        leftSection={<IconPlayerPlay size={16} />}
        loading={pendente}
        onClick={() => alterar(true)}
      >
        Reativar
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="light"
        color="red"
        leftSection={<IconPlayerPause size={16} />}
        onClick={abrir}
      >
        Desativar
      </Button>
      <Modal opened={aberto} onClose={fechar} title="Desativar turma" centered>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <Text>
            Desativar <strong>{nome}</strong>? Ela deixa de aparecer nas opções de matrícula e no
            portal. Dá para reativar depois.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={fechar}>
              Voltar
            </Button>
            <Button color="red" loading={pendente} onClick={() => alterar(false)}>
              Desativar turma
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
