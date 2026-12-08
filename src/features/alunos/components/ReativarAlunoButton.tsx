'use client';

import { Alert, Button, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconArchiveOff } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { reativarAlunoAction } from '@/features/alunos/actions';

export function ReativarAlunoButton({ alunoId }: { alunoId: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function reativar() {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await reativarAlunoAction(alunoId);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: 'Aluno reativado. Agora é só matricular em uma turma.',
        });
      } else {
        setErro(resultado.erro);
      }
    });
  }

  return (
    <Stack gap="xs">
      {erro && (
        <Alert color="red" icon={<IconAlertCircle size={18} />}>
          {erro}
        </Alert>
      )}
      <Button leftSection={<IconArchiveOff size={16} />} loading={pendente} onClick={reativar}>
        Reativar aluno
      </Button>
    </Stack>
  );
}
