'use client';

import { ActionIcon, Divider, Group, Menu, Paper, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArchive, IconDots, IconPencil } from '@tabler/icons-react';

import { ConfirmacaoModal } from '@/components/ui/ConfirmacaoModal';
import { arquivarModalidadeAction } from '@/features/modalidades/actions';
import type { ModalidadeDaEscola } from '@/features/modalidades/queries';

import { ModalidadeFormModal } from './ModalidadeFormModal';
import { NivelItem } from './NivelItem';
import { NovoNivelForm } from './NovoNivelForm';

export function ModalidadeCard({ modalidade }: { modalidade: ModalidadeDaEscola }) {
  const [edicaoAberta, edicao] = useDisclosure(false);
  const [arquivoAberto, arquivo] = useDisclosure(false);
  const { niveis, turmasAtivas } = modalidade;

  return (
    <Paper withBorder p="sm" aria-label={`Modalidade ${modalidade.nome}`}>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
          <Stack gap={2}>
            <Text fw={600}>{modalidade.nome}</Text>
            {modalidade.descricao && (
              <Text size="sm" c="dimmed">
                {modalidade.descricao}
              </Text>
            )}
            <Text size="sm">
              {turmasAtivas.length === 0
                ? 'Nenhuma turma ativa'
                : `Turmas: ${turmasAtivas.join(', ')}`}
            </Text>
          </Stack>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Ações da modalidade ${modalidade.nome}`}
              >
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
        </Group>

        <Divider />
        <Text size="xs" c="dimmed" fw={500}>
          Níveis (do primeiro ao último)
        </Text>
        {niveis.length === 0 && (
          <Text size="sm" c="dimmed">
            Nenhum nível. Use níveis se a modalidade tiver etapas, como Iniciante e Avançado.
          </Text>
        )}
        {niveis.map((nivel, indice) => (
          <NivelItem
            key={nivel.id}
            nivel={nivel}
            primeiro={indice === 0}
            ultimo={indice === niveis.length - 1}
          />
        ))}
        <NovoNivelForm modalidadeId={modalidade.id} modalidade={modalidade.nome} />
      </Stack>

      <ModalidadeFormModal
        aberto={edicaoAberta}
        aoFechar={edicao.close}
        modalidadeId={modalidade.id}
        valoresIniciais={{ nome: modalidade.nome, descricao: modalidade.descricao ?? '' }}
      />
      <ConfirmacaoModal
        aberto={arquivoAberto}
        aoFechar={arquivo.close}
        titulo="Arquivar modalidade"
        rotuloConfirmar="Arquivar modalidade"
        mensagemDeSucesso="Modalidade arquivada."
        aoConfirmar={() => arquivarModalidadeAction(modalidade.id)}
      >
        <Text size="sm">
          Arquivar <strong>{modalidade.nome}</strong>? Ela deixa de aparecer no cadastro de turmas e
          no mini-site.
        </Text>
      </ConfirmacaoModal>
    </Paper>
  );
}
