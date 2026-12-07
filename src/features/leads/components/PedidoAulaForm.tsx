'use client';

import {
  Alert,
  Button,
  Checkbox,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { IconAlertCircle, IconCircleCheck } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { pedirAulaExperimentalAction } from '@/features/leads/actions';
import { pedidoAulaSchema, pedidoAulaVazio, type PedidoAulaValores } from '@/features/leads/schema';

import classes from './PedidoAulaForm.module.css';

type PedidoAulaFormProps = {
  slug: string;
  nomeEscola: string;
  turmas: { value: string; label: string }[];
  turmaInicial: string;
};

export function PedidoAulaForm({ slug, nomeEscola, turmas, turmaInicial }: PedidoAulaFormProps) {
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<PedidoAulaValores>({
    initialValues: pedidoAulaVazio(turmaInicial),
    validate: schemaResolver(pedidoAulaSchema, { sync: true }),
  });

  const enviar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await pedirAulaExperimentalAction(slug, valores);
      if (resultado.ok) {
        setEnviado(true);
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  if (enviado) {
    return (
      <Alert color="green" icon={<IconCircleCheck size={20} />} title="Pedido enviado!">
        A {nomeEscola} vai falar com você pelo WhatsApp para combinar a aula experimental.
      </Alert>
    );
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Stack gap="sm">
        {erro && (
          <Alert color="red" icon={<IconAlertCircle size={18} />}>
            {erro}
          </Alert>
        )}
        <TextInput
          label="Seu nome"
          placeholder="Nome completo"
          withAsterisk
          autoComplete="name"
          {...form.getInputProps('nome')}
        />
        <TextInput
          label="Celular (WhatsApp)"
          withAsterisk
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(35) 99999-0001"
          {...form.getInputProps('telefone')}
        />
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <Select
            label="Turma de interesse"
            placeholder="Ainda não sei"
            clearable
            data={turmas}
            {...form.getInputProps('turmaId')}
            value={form.values.turmaId || null}
            onChange={(valor) => form.setFieldValue('turmaId', valor ?? '')}
          />
          <NumberInput
            label="Idade do aluno"
            description="Opcional"
            min={1}
            max={99}
            allowDecimal={false}
            allowNegative={false}
            {...form.getInputProps('idade')}
          />
        </SimpleGrid>
        <Textarea
          label="Mensagem"
          description="Opcional"
          autosize
          minRows={2}
          maxRows={6}
          {...form.getInputProps('mensagem')}
        />
        <div className={classes.campoOculto} aria-hidden="true">
          <TextInput
            label="Site"
            tabIndex={-1}
            autoComplete="off"
            {...form.getInputProps('site')}
          />
        </div>
        <Checkbox
          label={`Autorizo a ${nomeEscola} a entrar em contato comigo por WhatsApp ou telefone sobre a aula experimental.`}
          {...form.getInputProps('consentimento', { type: 'checkbox' })}
        />
        <Button type="submit" size="md" loading={pendente}>
          Quero agendar
        </Button>
        <Text size="xs" c="dimmed">
          Seus dados são usados só pela escola para responder a este pedido.
        </Text>
      </Stack>
    </form>
  );
}
