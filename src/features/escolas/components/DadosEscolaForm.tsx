'use client';

import {
  ActionIcon,
  Alert,
  Button,
  CopyButton,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconCheck, IconCopy } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { atualizarDadosDaEscolaAction } from '@/features/escolas/actions';
import { dadosEscolaSchema, UFS, type DadosEscolaValores } from '@/features/escolas/schema';

type DadosEscolaFormProps = {
  valoresIniciais: DadosEscolaValores;
  /** Endereço completo do mini-site da escola. */
  linkDoMiniSite: string;
};

export function DadosEscolaForm({ valoresIniciais, linkDoMiniSite }: DadosEscolaFormProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<DadosEscolaValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(dadosEscolaSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await atualizarDadosDaEscolaAction(valores);
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Dados da escola salvos.' });
        form.resetDirty();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Stack gap="md">
      <Paper withBorder p="md">
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            Mini-site da escola
          </Text>
          <Text size="sm" c="dimmed">
            Divulgue este link para receber pedidos de aula experimental.
          </Text>
          <Group gap="xs" wrap="nowrap">
            <Text size="sm" truncate="end" aria-label="Link do mini-site">
              {linkDoMiniSite}
            </Text>
            <CopyButton value={linkDoMiniSite}>
              {({ copied, copy }) => (
                <Tooltip label={copied ? 'Copiado' : 'Copiar link'} withArrow>
                  <ActionIcon
                    variant="light"
                    color={copied ? 'teal' : 'gray'}
                    onClick={copy}
                    aria-label="Copiar link"
                  >
                    {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  </ActionIcon>
                </Tooltip>
              )}
            </CopyButton>
          </Group>
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <form onSubmit={salvar} noValidate>
          <Stack gap="sm">
            {erro && (
              <Alert color="red" icon={<IconAlertCircle size={18} />}>
                {erro}
              </Alert>
            )}
            <TextInput label="Nome da escola" withAsterisk {...form.getInputProps('nome')} />
            <TextInput
              label="WhatsApp da escola"
              description="Aparece no mini-site para quem quer falar com a escola."
              placeholder="(35) 99999-0000"
              inputMode="tel"
              withAsterisk
              {...form.getInputProps('telefone')}
            />
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
              <TextInput label="Cidade" withAsterisk {...form.getInputProps('cidade')} />
              <Select
                label="Estado"
                placeholder="UF"
                data={[...UFS]}
                searchable
                withAsterisk
                {...form.getInputProps('uf')}
              />
            </SimpleGrid>
            <Group justify="flex-end">
              <Button type="submit" loading={pendente}>
                Salvar
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
