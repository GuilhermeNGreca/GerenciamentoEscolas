'use client';

import { Button, Group, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useTransition } from 'react';

import { criarNivelAction } from '@/features/modalidades/actions';
import { nivelFormSchema, type NivelFormValores } from '@/features/modalidades/schema';

type NovoNivelFormProps = { modalidadeId: string; modalidade: string };

export function NovoNivelForm({ modalidadeId, modalidade }: NovoNivelFormProps) {
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<NivelFormValores>({
    initialValues: { nome: '' },
    validate: schemaResolver(nivelFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    iniciarTransicao(async () => {
      const resultado = await criarNivelAction(modalidadeId, valores);
      if (resultado.ok) {
        form.reset();
      } else if (resultado.campos?.nome) {
        form.setFieldError('nome', resultado.campos.nome);
      } else {
        notifications.show({ color: 'red', message: resultado.erro });
      }
    });
  });

  return (
    <form onSubmit={salvar} noValidate>
      <Group gap="xs" align="flex-start" wrap="nowrap">
        <TextInput
          size="xs"
          flex={1}
          placeholder="Novo nível"
          aria-label={`Novo nível de ${modalidade}`}
          {...form.getInputProps('nome')}
        />
        <Button type="submit" size="xs" variant="light" loading={pendente}>
          Adicionar
        </Button>
      </Group>
    </form>
  );
}
