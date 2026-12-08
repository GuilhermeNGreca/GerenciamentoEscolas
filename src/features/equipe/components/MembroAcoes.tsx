'use client';

import { ActionIcon, Menu, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconDots, IconUserOff, IconUserShield } from '@tabler/icons-react';
import { useTransition } from 'react';

import { ConfirmacaoModal } from '@/components/ui/ConfirmacaoModal';
import { alterarPapelAction, desativarMembroAction } from '@/features/equipe/actions';
import type { MembroDaEquipe } from '@/features/equipe/queries';
import { PAPEIS } from '@/features/equipe/rotulos';

export function MembroAcoes({ membro }: { membro: MembroDaEquipe }) {
  const [desativacaoAberta, desativacao] = useDisclosure(false);
  const [, iniciarTransicao] = useTransition();
  const novoPapel = membro.papel === 'professor' ? 'gestor' : 'professor';

  function mudarPapel() {
    iniciarTransicao(async () => {
      const resultado = await alterarPapelAction({ membroId: membro.id, papel: novoPapel });
      notifications.show(
        resultado.ok
          ? { color: 'green', message: `${membro.nome} agora é ${PAPEIS[novoPapel].rotulo}.` }
          : { color: 'red', message: resultado.erro },
      );
    });
  }

  return (
    <>
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" aria-label={`Ações de ${membro.nome}`}>
            <IconDots size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconUserShield size={16} />} onClick={mudarPapel}>
            Tornar {PAPEIS[novoPapel].rotulo}
          </Menu.Item>
          <Menu.Item color="red" leftSection={<IconUserOff size={16} />} onClick={desativacao.open}>
            Desativar
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <ConfirmacaoModal
        aberto={desativacaoAberta}
        aoFechar={desativacao.close}
        titulo="Desativar acesso"
        rotuloConfirmar="Desativar"
        mensagemDeSucesso="Acesso desativado."
        aoConfirmar={() => desativarMembroAction(membro.id)}
      >
        <Text size="sm">
          Desativar o acesso de <strong>{membro.nome}</strong>? A pessoa deixa de entrar no painel.
          Para devolver o acesso, adicione de novo com o mesmo e-mail.
        </Text>
      </ConfirmacaoModal>
    </>
  );
}
