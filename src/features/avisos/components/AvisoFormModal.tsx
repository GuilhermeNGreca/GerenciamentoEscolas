'use client';

import { Alert, Button, Group, Modal, Select, Stack, Textarea, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { atualizarAvisoAction, criarAvisoAction } from '@/features/avisos/actions';
import { AVISO_FORM_VAZIO, avisoFormSchema, type AvisoFormValores } from '@/features/avisos/schema';

export type OpcaoDestino = { value: string; label: string };

type AvisoFormModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  destinos: OpcaoDestino[];
  /** Ausente: aviso novo. */
  avisoId?: string;
  valoresIniciais?: AvisoFormValores;
};

export function AvisoFormModal({
  aberto,
  aoFechar,
  destinos,
  avisoId,
  valoresIniciais = AVISO_FORM_VAZIO,
}: AvisoFormModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<AvisoFormValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(avisoFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = avisoId
        ? await atualizarAvisoAction(avisoId, valores)
        : await criarAvisoAction(valores);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: avisoId ? 'Aviso atualizado.' : 'Aviso publicado.',
        });
        if (!avisoId) form.reset();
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
      title={avisoId ? 'Editar aviso' : 'Novo aviso'}
      centered
    >
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <Select
            label="Para"
            placeholder="Escolha"
            withAsterisk
            data={destinos}
            {...form.getInputProps('destino')}
          />
          <TextInput label="Título" withAsterisk {...form.getInputProps('titulo')} />
          <Textarea
            label="Mensagem"
            withAsterisk
            autosize
            minRows={4}
            maxRows={12}
            {...form.getInputProps('mensagem')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={aoFechar}>
              Voltar
            </Button>
            <Button type="submit" loading={pendente}>
              {avisoId ? 'Salvar' : 'Publicar'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
