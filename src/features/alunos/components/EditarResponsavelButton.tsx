'use client';

import { Alert, Button, Group, Modal, Stack, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconPencil } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { atualizarResponsavelAction } from '@/features/alunos/actions';
import { responsavelSchema, type ResponsavelFormValores } from '@/features/alunos/schema';
import type { ResponsavelDoAluno } from '@/features/alunos/types';
import { formatarCpf, formatarTelefone } from '@/lib/format';

export function EditarResponsavelButton({ responsavel }: { responsavel: ResponsavelDoAluno }) {
  const [aberto, { open: abrir, close: fechar }] = useDisclosure(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  const form = useForm<ResponsavelFormValores>({
    initialValues: {
      nome: responsavel.nome,
      telefone: responsavel.telefone ? formatarTelefone(responsavel.telefone) : '',
      email: responsavel.email ?? '',
      cpf: responsavel.cpf ? formatarCpf(responsavel.cpf) : '',
    },
    validate: schemaResolver(responsavelSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await atualizarResponsavelAction(responsavel.id, valores);
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Responsável atualizado.' });
        fechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <>
      <Button variant="subtle" size="xs" leftSection={<IconPencil size={14} />} onClick={abrir}>
        Editar
      </Button>
      <Modal opened={aberto} onClose={fechar} title="Editar responsável" centered>
        <form onSubmit={salvar} noValidate>
          <Stack gap="sm">
            {erro && (
              <Alert color="red" icon={<IconAlertCircle size={18} />}>
                {erro}
              </Alert>
            )}
            <TextInput label="Nome" withAsterisk {...form.getInputProps('nome')} />
            <TextInput
              label="Celular"
              description="Usado para entrar no portal. Se mudar, o acesso passa para o novo número."
              withAsterisk
              type="tel"
              inputMode="tel"
              {...form.getInputProps('telefone')}
            />
            <TextInput label="E-mail" type="email" {...form.getInputProps('email')} />
            <TextInput label="CPF" inputMode="numeric" {...form.getInputProps('cpf')} />
            <Group justify="flex-end" mt="xs">
              <Button variant="default" onClick={fechar}>
                Cancelar
              </Button>
              <Button type="submit" loading={pendente}>
                Salvar
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
