'use client';

import { Button } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';

import { ModalidadeFormModal } from './ModalidadeFormModal';

export function NovaModalidadeButton() {
  const [aberto, { open, close }] = useDisclosure(false);
  return (
    <>
      <Button leftSection={<IconPlus size={16} />} onClick={open}>
        Nova modalidade
      </Button>
      <ModalidadeFormModal aberto={aberto} aoFechar={close} />
    </>
  );
}
