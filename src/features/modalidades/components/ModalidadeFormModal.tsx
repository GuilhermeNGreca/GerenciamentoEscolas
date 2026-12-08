'use client';

import { Alert, Button, Group, Modal, Stack, Textarea, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { atualizarModalidadeAction, criarModalidadeAction } from '@/features/modalidades/actions';
import {
  MODALIDADE_FORM_VAZIO,
  modalidadeFormSchema,
  type ModalidadeFormValores,
} from '@/features/modalidades/schema';

type ModalidadeFormModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  /** Ausente: modalidade nova. */
  modalidadeId?: string;
  valoresIniciais?: ModalidadeFormValores;
};

export function ModalidadeFormModal({
  aberto,
  aoFechar,
  modalidadeId,
  valoresIniciais = MODALIDADE_FORM_VAZIO,
}: ModalidadeFormModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<ModalidadeFormValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(modalidadeFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = modalidadeId
        ? await atualizarModalidadeAction(modalidadeId, valores)
        : await criarModalidadeAction(valores);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: modalidadeId ? 'Modalidade atualizada.' : 'Modalidade criada.',
        });
        if (!modalidadeId) form.reset();
        aoFechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Modal
      opened={aberto}
      onClose={aoFechar}
      title={modalidadeId ? 'Editar modalidade' : 'Nova modalidade'}
      centered
    >
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <TextInput
            label="Nome"
            placeholder="Ex.: Ballet"
            withAsterisk
            {...form.getInputProps('nome')}
          />
          <Textarea
            label="Descrição"
            description="Aparece no mini-site da escola."
            autosize
            minRows={2}
            maxRows={6}
            {...form.getInputProps('descricao')}
          />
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
