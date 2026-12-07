'use client';

import { lerDataDigitada } from '@/lib/datas';
import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { DateInput, TimeInput } from '@mantine/dates';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { agendarAulaAction } from '@/features/leads/actions';
import { agendarAulaFormSchema } from '@/features/leads/schema';

type AgendarAulaModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  leadId: string;
  nome: string;
  hoje: string;
};

export function AgendarAulaModal({ aberto, aoFechar, leadId, nome, hoje }: AgendarAulaModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<{ data: string | null; hora: string }>({
    initialValues: { data: null, hora: '' },
    validate: schemaResolver(agendarAulaFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await agendarAulaAction({ leadId, ...valores });
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Aula experimental agendada.' });
        aoFechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Modal opened={aberto} onClose={aoFechar} title="Agendar aula experimental" centered>
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <Text size="sm">{nome}</Text>
          <Group grow align="flex-start">
            <DateInput
              dateParser={lerDataDigitada}
              label="Data"
              valueFormat="DD/MM/YYYY"
              minDate={hoje}
              withAsterisk
              {...form.getInputProps('data')}
            />
            <TimeInput label="Hora" withAsterisk {...form.getInputProps('hora')} />
          </Group>
          <Group justify="flex-end">
            <Button variant="default" onClick={aoFechar}>
              Voltar
            </Button>
            <Button type="submit" loading={pendente}>
              Agendar
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
