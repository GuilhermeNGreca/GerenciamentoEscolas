'use client';

import { Alert, Button, Group, Modal, Stack, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { renomearNivelAction } from '@/features/modalidades/actions';
import { nivelFormSchema, type NivelFormValores } from '@/features/modalidades/schema';

type NomeDoNivelModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  nivelId: string;
  nome: string;
};

export function NomeDoNivelModal({ aberto, aoFechar, nivelId, nome }: NomeDoNivelModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<NivelFormValores>({
    initialValues: { nome },
    validate: schemaResolver(nivelFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await renomearNivelAction(nivelId, valores);
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Nível renomeado.' });
        aoFechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Modal opened={aberto} onClose={aoFechar} title="Renomear nível" centered>
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <TextInput label="Nome do nível" withAsterisk {...form.getInputProps('nome')} />
          <Group justify="flex-end">
            <Button variant="default" onClick={aoFechar}>
              Voltar
            </Button>
            <Button type="submit" loading={pendente}>
              Salvar
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
