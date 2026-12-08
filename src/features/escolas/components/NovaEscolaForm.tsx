'use client';

import {
  Alert,
  Button,
  Divider,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { IconAlertCircle, IconCheck } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { criarEscolaAction, verificarEnderecoAction } from '@/features/escolas/actions';
import {
  novaEscolaSchema,
  sugerirSlug,
  UFS,
  type NovaEscolaValores,
} from '@/features/escolas/schema';

import classes from './NovaEscolaForm.module.css';

const VAZIO: NovaEscolaValores = {
  nomeDono: '',
  nome: '',
  telefone: '',
  cidade: '',
  uf: null,
  slug: '',
  modalidade: '',
  planoNome: 'Mensal',
  planoValor: '',
  site: '',
};

type NovaEscolaFormProps = {
  /** Endereço do site (ex.: https://app.com.br), para mostrar o link do mini-site. */
  enderecoDoSite: string;
};

export function NovaEscolaForm({ enderecoDoSite }: NovaEscolaFormProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [disponivel, setDisponivel] = useState<boolean | null>(null);
  // Enquanto a pessoa não mexe no endereço, ele acompanha o nome da escola.
  const [enderecoEditado, setEnderecoEditado] = useState(false);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<NovaEscolaValores>({
    initialValues: VAZIO,
    validate: schemaResolver(novaEscolaSchema, { sync: true }),
  });
  const slug = form.getValues().slug;

  function verificarEndereco(valor: string) {
    setDisponivel(null);
    if (valor.length < 3) return;
    iniciarTransicao(async () => {
      const resultado = await verificarEnderecoAction(valor);
      if ('erro' in resultado) {
        form.setFieldError('slug', resultado.erro);
      } else if (!resultado.disponivel) {
        form.setFieldError('slug', 'Este endereço já está em uso. Escolha outro.');
      } else {
        setDisponivel(true);
      }
    });
  }

  const criar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      // Dando certo, a ação leva ao painel e não devolve resultado.
      const resultado = await criarEscolaAction(valores);
      if (resultado && !resultado.ok) {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <form onSubmit={criar} noValidate>
      <Stack gap="sm">
        {erro && (
          <Alert color="red" icon={<IconAlertCircle size={18} />}>
            {erro}
          </Alert>
        )}
        <TextInput label="Seu nome" withAsterisk {...form.getInputProps('nomeDono')} />
        <TextInput
          label="Nome da escola"
          withAsterisk
          {...form.getInputProps('nome')}
          onChange={(evento) => {
            const nome = evento.currentTarget.value;
            form.setFieldValue('nome', nome);
            if (!enderecoEditado) {
              form.setFieldValue('slug', sugerirSlug(nome));
              setDisponivel(null);
            }
          }}
          onBlur={() => !enderecoEditado && verificarEndereco(form.getValues().slug)}
        />
        <TextInput
          label="Endereço do mini-site"
          description={`${enderecoDoSite}/e/${slug || 'sua-escola'}`}
          withAsterisk
          rightSection={disponivel ? <IconCheck size={16} aria-label="Disponível" /> : null}
          {...form.getInputProps('slug')}
          onChange={(evento) => {
            setEnderecoEditado(true);
            setDisponivel(null);
            form.setFieldValue('slug', evento.currentTarget.value.toLowerCase());
          }}
          onBlur={() => verificarEndereco(form.getValues().slug)}
        />
        <TextInput
          label="WhatsApp da escola"
          placeholder="(35) 99999-0000"
          inputMode="tel"
          withAsterisk
          {...form.getInputProps('telefone')}
        />
        <Group grow align="flex-start" gap="sm">
          <TextInput label="Cidade" withAsterisk {...form.getInputProps('cidade')} />
          <Select
            label="Estado"
            placeholder="UF"
            data={[...UFS]}
            searchable
            withAsterisk
            maw={110}
            {...form.getInputProps('uf')}
          />
        </Group>

        <Divider mt="xs" />
        <Text size="sm" c="dimmed">
          Para já poder matricular alunos. Dá para mudar e criar outros depois, em Configurações.
        </Text>
        <TextInput
          label="Modalidade principal"
          placeholder="Ex.: Ballet, Futebol, Jiu-jítsu"
          withAsterisk
          {...form.getInputProps('modalidade')}
        />
        <Group grow align="flex-start" gap="sm">
          <TextInput label="Plano" withAsterisk {...form.getInputProps('planoNome')} />
          <NumberInput
            label="Valor por mês"
            prefix="R$ "
            decimalSeparator=","
            thousandSeparator="."
            decimalScale={2}
            fixedDecimalScale
            min={0}
            hideControls
            inputMode="decimal"
            withAsterisk
            {...form.getInputProps('planoValor')}
          />
        </Group>

        <div className={classes.campoOculto} aria-hidden>
          <TextInput
            label="Site"
            tabIndex={-1}
            autoComplete="off"
            {...form.getInputProps('site')}
          />
        </div>

        <Button type="submit" loading={pendente} fullWidth mt="xs">
          Criar minha escola
        </Button>
      </Stack>
    </form>
  );
}
