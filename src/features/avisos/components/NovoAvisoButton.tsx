'use client';

import { Button } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';

import { AVISO_FORM_VAZIO } from '@/features/avisos/schema';

import { AvisoFormModal, type OpcaoDestino } from './AvisoFormModal';

type NovoAvisoButtonProps = {
  destinos: OpcaoDestino[];
  /** Destino já escolhido (ex.: na ficha da turma). */
  destinoInicial?: string;
  size?: 'xs' | 'sm';
};

export function NovoAvisoButton({ destinos, destinoInicial, size = 'sm' }: NovoAvisoButtonProps) {
  const [aberto, { open: abrir, close: fechar }] = useDisclosure(false);
  return (
    <>
      <Button size={size} leftSection={<IconPlus size={16} />} onClick={abrir}>
        Novo aviso
      </Button>
      <AvisoFormModal
        aberto={aberto}
        aoFechar={fechar}
        destinos={destinos}
        valoresIniciais={{ ...AVISO_FORM_VAZIO, destino: destinoInicial ?? null }}
      />
    </>
  );
}
