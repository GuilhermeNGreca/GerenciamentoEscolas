'use client';

import { ActionIcon, Group, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArchive, IconArrowDown, IconArrowUp, IconPencil } from '@tabler/icons-react';
import { useTransition } from 'react';

import { ConfirmacaoModal } from '@/components/ui/ConfirmacaoModal';
import { arquivarNivelAction, moverNivelAction } from '@/features/modalidades/actions';
import type { NivelDaModalidade } from '@/features/modalidades/queries';
import type { Direcao } from '@/features/modalidades/schema';

import classes from './NivelItem.module.css';
import { NomeDoNivelModal } from './NomeDoNivelModal';

type NivelItemProps = { nivel: NivelDaModalidade; primeiro: boolean; ultimo: boolean };

export function NivelItem({ nivel, primeiro, ultimo }: NivelItemProps) {
  const [renomeAberto, renome] = useDisclosure(false);
  const [arquivoAberto, arquivo] = useDisclosure(false);
  const [pendente, iniciarTransicao] = useTransition();

  function mover(direcao: Direcao) {
    iniciarTransicao(async () => {
      const resultado = await moverNivelAction(nivel.id, direcao);
      if (!resultado.ok) notifications.show({ color: 'red', message: resultado.erro });
    });
  }

  return (
    <Group justify="space-between" wrap="nowrap" gap="xs" aria-label={`Nível ${nivel.nome}`}>
      <Text size="sm" className={classes.nome}>
        {nivel.nome}
      </Text>
      <Group gap={4} wrap="nowrap">
        <ActionIcon
          variant="subtle"
          color="gray"
          disabled={primeiro || pendente}
          onClick={() => mover('subir')}
          aria-label={`Subir ${nivel.nome}`}
        >
          <IconArrowUp size={16} />
        </ActionIcon>
        <ActionIcon
          variant="subtle"
          color="gray"
          disabled={ultimo || pendente}
          onClick={() => mover('descer')}
          aria-label={`Descer ${nivel.nome}`}
        >
          <IconArrowDown size={16} />
        </ActionIcon>
        <ActionIcon
          variant="subtle"
          color="gray"
          onClick={renome.open}
          aria-label={`Renomear ${nivel.nome}`}
        >
          <IconPencil size={16} />
        </ActionIcon>
        <ActionIcon
          variant="subtle"
          color="red"
          onClick={arquivo.open}
          aria-label={`Arquivar ${nivel.nome}`}
        >
          <IconArchive size={16} />
        </ActionIcon>
      </Group>

      <NomeDoNivelModal
        key={nivel.nome}
        aberto={renomeAberto}
        aoFechar={renome.close}
        nivelId={nivel.id}
        nome={nivel.nome}
      />
      <ConfirmacaoModal
        aberto={arquivoAberto}
        aoFechar={arquivo.close}
        titulo="Arquivar nível"
        rotuloConfirmar="Arquivar nível"
        mensagemDeSucesso="Nível arquivado."
        aoConfirmar={() => arquivarNivelAction(nivel.id)}
      >
        <Text size="sm">
          Arquivar o nível <strong>{nivel.nome}</strong>? Ele deixa de aparecer no cadastro de
          alunos.
        </Text>
      </ConfirmacaoModal>
    </Group>
  );
}
