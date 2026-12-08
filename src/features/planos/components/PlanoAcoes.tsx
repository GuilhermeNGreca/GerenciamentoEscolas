'use client';

import { ActionIcon, Menu, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArchive, IconDots, IconPencil } from '@tabler/icons-react';

import { ConfirmacaoModal } from '@/components/ui/ConfirmacaoModal';
import { arquivarPlanoAction } from '@/features/planos/actions';
import type { PlanoDaEscola } from '@/features/planos/queries';

import { PlanoFormModal } from './PlanoFormModal';

export function PlanoAcoes({ plano }: { plano: PlanoDaEscola }) {
  const [edicaoAberta, edicao] = useDisclosure(false);
  const [arquivoAberto, arquivo] = useDisclosure(false);

  return (
    <>
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" aria-label={`Ações do plano ${plano.nome}`}>
            <IconDots size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={edicao.open}>
            Editar
          </Menu.Item>
          <Menu.Item color="red" leftSection={<IconArchive size={16} />} onClick={arquivo.open}>
            Arquivar
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>

      <PlanoFormModal
        aberto={edicaoAberta}
        aoFechar={edicao.close}
        planoId={plano.id}
        matriculas={plano.matriculas}
        valoresIniciais={{
          nome: plano.nome,
          valor: plano.valorCentavos / 100,
          periodicidade: plano.periodicidade,
          quantidadeAulas: plano.quantidadeAulas ?? '',
        }}
      />
      <ConfirmacaoModal
        aberto={arquivoAberto}
        aoFechar={arquivo.close}
        titulo="Arquivar plano"
        rotuloConfirmar="Arquivar plano"
        mensagemDeSucesso="Plano arquivado."
        aoConfirmar={() => arquivarPlanoAction(plano.id)}
      >
        <Text size="sm">
          Arquivar <strong>{plano.nome}</strong>? Ele deixa de aparecer nas novas matrículas.
          {plano.matriculas === 1 &&
            ' A matrícula que já está nele continua sendo cobrada normalmente.'}
          {plano.matriculas > 1 &&
            ` As ${plano.matriculas} matrículas que já estão nele continuam sendo cobradas normalmente.`}
        </Text>
      </ConfirmacaoModal>
    </>
  );
}
