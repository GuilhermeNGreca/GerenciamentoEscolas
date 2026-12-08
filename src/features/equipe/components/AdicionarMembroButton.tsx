'use client';

import { Alert, Button, Group, Modal, Radio, Stack, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconUserPlus } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { adicionarMembroAction } from '@/features/equipe/actions';
import { PAPEIS } from '@/features/equipe/rotulos';
import {
  NOVO_MEMBRO_VAZIO,
  novoMembroSchema,
  PAPEIS_DA_EQUIPE,
  type NovoMembroValores,
} from '@/features/equipe/schema';

export function AdicionarMembroButton() {
  const [aberto, { open, close }] = useDisclosure(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<NovoMembroValores>({
    initialValues: NOVO_MEMBRO_VAZIO,
    validate: schemaResolver(novoMembroSchema, { sync: true }),
  });

  function fechar() {
    setErro(null);
    close();
  }

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await adicionarMembroAction(valores);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: 'Acesso criado. A pessoa entra no painel com este e-mail e recebe um código.',
        });
        form.reset();
        fechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <>
      <Button leftSection={<IconUserPlus size={16} />} onClick={open}>
        Adicionar pessoa
      </Button>
      <Modal opened={aberto} onClose={fechar} title="Adicionar à equipe" centered>
        <form onSubmit={salvar} noValidate>
          <Stack gap="sm">
            {erro && (
              <Alert color="red" icon={<IconAlertCircle size={18} />}>
                {erro}
              </Alert>
            )}
            <TextInput label="Nome completo" withAsterisk {...form.getInputProps('nome')} />
            <TextInput
              label="E-mail"
              description="É com este e-mail que a pessoa entra no painel."
              type="email"
              inputMode="email"
              autoComplete="off"
              withAsterisk
              {...form.getInputProps('email')}
            />
            <Radio.Group label="Papel" withAsterisk {...form.getInputProps('papel')}>
              <Stack gap="xs" mt={6}>
                {PAPEIS_DA_EQUIPE.map((papel) => (
                  <Radio
                    key={papel}
                    value={papel}
                    label={PAPEIS[papel].rotulo}
                    description={PAPEIS[papel].descricao}
                  />
                ))}
              </Stack>
            </Radio.Group>
            <Group justify="flex-end">
              <Button variant="default" onClick={fechar}>
                Voltar
              </Button>
              <Button type="submit" loading={pendente}>
                Adicionar
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
