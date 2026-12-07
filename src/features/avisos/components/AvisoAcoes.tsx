'use client';

import { ActionIcon, Button, Group, Menu, Modal, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDots, IconPencil, IconTrash } from '@tabler/icons-react';
import { useTransition } from 'react';

import { removerAvisoAction } from '@/features/avisos/actions';
import type { Aviso } from '@/features/avisos/queries';
import { ESCOLA_TODA } from '@/features/avisos/schema';

import { AvisoFormModal, type OpcaoDestino } from './AvisoFormModal';

type AvisoAcoesProps = { aviso: Aviso; destinos: OpcaoDestino[] };

export function AvisoAcoes({ aviso, destinos }: AvisoAcoesProps) {
  const [edicaoAberta, edicao] = useDisclosure(false);
  const [remocaoAberta, remocao] = useDisclosure(false);
  const [pendente, iniciarTransicao] = useTransition();

  function remover() {
    iniciarTransicao(async () => {
      const resultado = await removerAvisoAction(aviso.id);
      notifications.show(
        resultado.ok
          ? { color: 'green', message: 'Aviso removido.' }
          : { color: 'red', message: resultado.erro },
      );
      remocao.close();
    });
  }

  return (
    <>
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" aria-label={`Ações do aviso ${aviso.titulo}`}>
            <IconDots size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={edicao.open}>
            Editar
          </Menu.Item>
          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={remocao.open}>
            Remover
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>

      <AvisoFormModal
        aberto={edicaoAberta}
        aoFechar={edicao.close}
        destinos={destinos}
        avisoId={aviso.id}
        valoresIniciais={{
          titulo: aviso.titulo,
          mensagem: aviso.mensagem,
          destino: aviso.turmaId ?? ESCOLA_TODA,
        }}
      />
      <Modal opened={remocaoAberta} onClose={remocao.close} title="Remover aviso" centered>
        <Stack gap="sm">
          <Text size="sm">
            Remover <strong>{aviso.titulo}</strong>? Ele deixa de aparecer no painel e no portal.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={remocao.close}>
              Voltar
            </Button>
            <Button color="red" loading={pendente} onClick={remover}>
              Remover aviso
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
