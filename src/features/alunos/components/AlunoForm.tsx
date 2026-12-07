'use client';

import { lerDataDigitada } from '@/lib/datas';
import {
  Alert,
  Button,
  Group,
  Paper,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { schemaResolver, useForm } from '@mantine/form';
import { IconAlertCircle } from '@tabler/icons-react';
import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';

import { atualizarAlunoAction, criarAlunoAction } from '@/features/alunos/actions';
import { ALUNO_FORM_VAZIO, alunoFormSchema, type AlunoFormValores } from '@/features/alunos/schema';
import type { OpcoesDoCadastro } from '@/features/alunos/types';

type AlunoFormProps = {
  opcoes: OpcoesDoCadastro;
  /** Ausente: cadastro novo. */
  alunoId?: string;
  valoresIniciais?: AlunoFormValores;
  hoje: string;
  /** Cadastro vindo de "Converter em aluno": ao salvar, o lead passa a "matriculado". */
  leadId?: string;
};

const MODOS = [
  { value: 'novo', label: 'Novo responsável' },
  { value: 'existente', label: 'Responsável já cadastrado' },
  { value: 'nenhum', label: 'Sem responsável (aluno adulto)' },
];

export function AlunoForm({
  opcoes,
  alunoId,
  valoresIniciais = ALUNO_FORM_VAZIO,
  hoje,
  leadId,
}: AlunoFormProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  const form = useForm<AlunoFormValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(alunoFormSchema, { sync: true }),
  });
  const modo = form.values.modoResponsavel;

  const niveis = useMemo(() => {
    const grupos = new Map<string, { value: string; label: string }[]>();
    for (const nivel of opcoes.niveis) {
      const itens = grupos.get(nivel.modalidade) ?? [];
      // A modalidade vai no rótulo: o item escolhido aparece sozinho no campo ("Ballet · Iniciante").
      itens.push({ value: nivel.id, label: `${nivel.modalidade} · ${nivel.nome}` });
      grupos.set(nivel.modalidade, itens);
    }
    return [...grupos].map(([group, items]) => ({ group, items }));
  }, [opcoes.niveis]);

  const responsaveis = opcoes.responsaveis.map((r) => ({
    value: r.id,
    label: r.finalCelular ? `${r.nome} · celular final ${r.finalCelular}` : r.nome,
  }));

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = alunoId
        ? await atualizarAlunoAction(alunoId, valores)
        : await criarAlunoAction(valores, leadId);
      // Quando dá certo, a action redireciona para a ficha do aluno.
      if (resultado && !resultado.ok) {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <form onSubmit={salvar} noValidate>
      <Stack gap="md">
        {erro && (
          <Alert color="red" icon={<IconAlertCircle size={18} />}>
            {erro}
          </Alert>
        )}

        <Paper withBorder p="md">
          <Stack gap="sm">
            <Title order={3} size="h4">
              Aluno
            </Title>
            <TextInput label="Nome completo" withAsterisk {...form.getInputProps('nome')} />
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <DateInput
                dateParser={lerDataDigitada}
                label="Data de nascimento"
                placeholder="DD/MM/AAAA"
                valueFormat="DD/MM/YYYY"
                maxDate={hoje}
                clearable
                {...form.getInputProps('dataNascimento')}
              />
              <TextInput
                label="Celular do aluno"
                description={modo === 'nenhum' ? 'Usado para entrar no portal' : 'Opcional'}
                withAsterisk={modo === 'nenhum'}
                type="tel"
                inputMode="tel"
                placeholder="(35) 99999-0001"
                {...form.getInputProps('telefone')}
              />
            </SimpleGrid>
            <Select
              label="Nível"
              placeholder={niveis.length ? 'Escolha o nível' : 'Nenhum nível cadastrado'}
              data={niveis}
              clearable
              searchable
              nothingFoundMessage="Nenhum nível encontrado"
              {...form.getInputProps('nivelId')}
            />
            <Textarea
              label="Observações de saúde"
              description="Alergias, asma, lesões ou cuidados. Visível também para os professores do aluno."
              autosize
              minRows={2}
              maxRows={6}
              {...form.getInputProps('observacoesSaude')}
            />
          </Stack>
        </Paper>

        <Paper withBorder p="md">
          <Stack gap="sm">
            <Title order={3} size="h4">
              Responsável
            </Title>
            <Radio.Group
              aria-label="Responsável pelo aluno"
              {...form.getInputProps('modoResponsavel')}
            >
              <Stack gap="xs">
                {MODOS.map((opcao) => (
                  <Radio key={opcao.value} value={opcao.value} label={opcao.label} />
                ))}
              </Stack>
            </Radio.Group>

            {modo === 'existente' && (
              <Select
                label="Responsável"
                placeholder="Busque pelo nome"
                data={responsaveis}
                searchable
                withAsterisk
                nothingFoundMessage="Nenhum responsável encontrado"
                {...form.getInputProps('responsavelId')}
              />
            )}

            {modo === 'novo' && (
              <>
                <TextInput
                  label="Nome do responsável"
                  withAsterisk
                  {...form.getInputProps('responsavelNome')}
                />
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                  <TextInput
                    label="Celular"
                    description="Usado para entrar no portal"
                    withAsterisk
                    type="tel"
                    inputMode="tel"
                    placeholder="(35) 99999-0001"
                    {...form.getInputProps('responsavelTelefone')}
                  />
                  <TextInput
                    label="E-mail"
                    type="email"
                    inputMode="email"
                    {...form.getInputProps('responsavelEmail')}
                  />
                </SimpleGrid>
                <TextInput
                  label="CPF"
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  {...form.getInputProps('responsavelCpf')}
                />
              </>
            )}

            {modo === 'nenhum' && (
              <Text size="sm" c="dimmed">
                Para alunos adultos: o próprio aluno recebe as cobranças e entra no portal com o
                celular dele.
              </Text>
            )}
          </Stack>
        </Paper>

        <Group justify="flex-end">
          <Button
            component={Link}
            href={alunoId ? `/painel/alunos/${alunoId}` : '/painel/alunos'}
            variant="default"
          >
            Cancelar
          </Button>
          <Button type="submit" loading={pendente}>
            {alunoId ? 'Salvar alterações' : 'Cadastrar aluno'}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
