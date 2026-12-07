'use client';

import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconAlertCircle, IconArchive } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { arquivarAlunoAction } from '@/features/alunos/actions';

export function ArquivarAlunoButton({ alunoId, nome }: { alunoId: string; nome: string }) {
  const [aberto, { open: abrir, close: fechar }] = useDisclosure(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function arquivar() {
    setErro(null);
    iniciarTransicao(async () => {
      // Quando dá certo, a action volta para a lista de alunos.
      const resultado = await arquivarAlunoAction(alunoId);
      if (resultado && !resultado.ok) setErro(resultado.erro);
    });
  }

  return (
    <>
      <Button variant="light" color="red" leftSection={<IconArchive size={16} />} onClick={abrir}>
        Arquivar
      </Button>
      <Modal opened={aberto} onClose={fechar} title="Arquivar aluno" centered>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <Text>
            Arquivar <strong>{nome}</strong>? O aluno sai da lista e as matrículas ativas ou
            pausadas são canceladas. O histórico (matrículas, mensalidades e presenças) fica
            guardado.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={fechar}>
              Voltar
            </Button>
            <Button color="red" loading={pendente} onClick={arquivar}>
              Arquivar aluno
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
