'use client';

import { Alert, Button, Group, Modal, Select, Stack, Text } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { registrarPagamentoAction } from '@/features/cobrancas/actions';
import { METODOS } from '@/features/cobrancas/rotulos';
import { pagamentoFormSchema, type PagamentoFormValores } from '@/features/cobrancas/schema';
import type { CobrancaDoPainel } from '@/features/cobrancas/types';
import { lerDataDigitada } from '@/lib/datas';
import { formatarMoeda } from '@/lib/format';

type RegistrarPagamentoModalProps = {
  cobranca: CobrancaDoPainel;
  hoje: string;
  aberto: boolean;
  aoFechar: () => void;
};

export function RegistrarPagamentoModal({
  cobranca,
  hoje,
  aberto,
  aoFechar,
}: RegistrarPagamentoModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<PagamentoFormValores>({
    initialValues: { pagoEm: hoje, metodo: null },
    validate: schemaResolver(pagamentoFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await registrarPagamentoAction({ cobrancaId: cobranca.id, ...valores });
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Pagamento registrado.' });
        form.reset();
        aoFechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Modal opened={aberto} onClose={aoFechar} title="Registrar pagamento" centered>
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <Text size="sm">
            {cobranca.alunoNome} · {cobranca.descricao} ·{' '}
            <strong>{formatarMoeda(cobranca.valorCentavos)}</strong>
          </Text>
          <DateInput
            dateParser={lerDataDigitada}
            label="Data do pagamento"
            valueFormat="DD/MM/YYYY"
            maxDate={hoje}
            withAsterisk
            {...form.getInputProps('pagoEm')}
          />
          <Select
            label="Forma de pagamento"
            placeholder="Escolha"
            withAsterisk
            data={Object.entries(METODOS).map(([value, label]) => ({ value, label }))}
            {...form.getInputProps('metodo')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={aoFechar}>
              Voltar
            </Button>
            <Button type="submit" color="green" loading={pendente}>
              Registrar
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
