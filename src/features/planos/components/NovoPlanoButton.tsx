'use client';

import { Button } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';

import { PlanoFormModal } from './PlanoFormModal';

export function NovoPlanoButton() {
  const [aberto, { open, close }] = useDisclosure(false);
  return (
    <>
      <Button leftSection={<IconPlus size={16} />} onClick={open}>
        Novo plano
      </Button>
      <PlanoFormModal aberto={aberto} aoFechar={close} />
    </>
  );
}
