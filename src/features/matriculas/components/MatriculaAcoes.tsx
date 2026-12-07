'use client';

import {
  ActionIcon,
  Button,
  Group,
  Menu,
  MenuDropdown,
  MenuItem,
  MenuTarget,
  Modal,
  Stack,
  Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDots, IconPlayerPause, IconPlayerPlay, IconX } from '@tabler/icons-react';
import { useTransition } from 'react';

import type { MatriculaDoAluno } from '@/features/alunos/types';
import { alterarStatusMatriculaAction } from '@/features/matriculas/actions';

const MENSAGENS = {
  pausar: 'Matrícula pausada.',
  reativar: 'Matrícula reativada.',
  cancelar: 'Matrícula cancelada.',
} as const;

export function MatriculaAcoes({ matricula }: { matricula: MatriculaDoAluno }) {
  const [confirmando, { open: abrirConfirmacao, close: fecharConfirmacao }] = useDisclosure(false);
  const [pendente, iniciarTransicao] = useTransition();

  if (matricula.status === 'cancelada') {
    return null;
  }

  function executar(acao: keyof typeof MENSAGENS) {
    iniciarTransicao(async () => {
      const resultado = await alterarStatusMatriculaAction({ matriculaId: matricula.id, acao });
      notifications.show(
        resultado.ok
          ? { color: 'green', message: MENSAGENS[acao] }
          : { color: 'red', message: resultado.erro },
      );
      fecharConfirmacao();
    });
  }

  return (
    <>
      <Menu position="bottom-end" withinPortal>
        <MenuTarget>
          <ActionIcon
            variant="subtle"
            color="gray"
            loading={pendente}
            aria-label={`Ações da matrícula em ${matricula.turma.nome}`}
          >
            <IconDots size={18} />
          </ActionIcon>
        </MenuTarget>
        <MenuDropdown>
          {matricula.status === 'ativa' ? (
            <MenuItem
              leftSection={<IconPlayerPause size={16} />}
              onClick={() => executar('pausar')}
            >
              Pausar
            </MenuItem>
          ) : (
            <MenuItem
              leftSection={<IconPlayerPlay size={16} />}
              onClick={() => executar('reativar')}
            >
              Reativar
            </MenuItem>
          )}
          <MenuItem color="red" leftSection={<IconX size={16} />} onClick={abrirConfirmacao}>
            Cancelar matrícula
          </MenuItem>
        </MenuDropdown>
      </Menu>
      <Modal opened={confirmando} onClose={fecharConfirmacao} title="Cancelar matrícula" centered>
        <Stack gap="sm">
          <Text>
            Cancelar a matrícula em <strong>{matricula.turma.nome}</strong>? A vaga é liberada e a
            matrícula não pode ser reativada (para voltar, faça uma nova).
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={fecharConfirmacao}>
              Voltar
            </Button>
            <Button color="red" loading={pendente} onClick={() => executar('cancelar')}>
              Cancelar matrícula
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
