'use client';

import {
  ActionIcon,
  Alert,
  Button,
  Grid,
  GridCol,
  Group,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { TimeInput } from '@mantine/dates';
import { schemaResolver, useForm } from '@mantine/form';
import { IconAlertCircle, IconAlertTriangle, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';

import { atualizarTurmaAction, criarTurmaAction } from '@/features/turmas/actions';
import { conflitosDoProfessor, type Horario } from '@/features/turmas/horarios';
import {
  HORARIO_VAZIO,
  NOVA_MODALIDADE,
  TURMA_FORM_VAZIA,
  turmaFormSchema,
  type TurmaFormValores,
} from '@/features/turmas/schema';
import type { OpcoesDaTurma } from '@/features/turmas/types';
import { formatarDiaSemana } from '@/lib/format';

// Segunda primeiro, domingo por último (como as escolas costumam pensar a semana).
const DIAS = [1, 2, 3, 4, 5, 6, 0].map((dia) => ({
  value: String(dia),
  label: formatarDiaSemana(dia),
}));

const HORA = /^\d{2}:\d{2}$/;

type TurmaFormProps = {
  opcoes: OpcoesDaTurma;
  /** Ausente: turma nova. */
  turmaId?: string;
  valoresIniciais?: TurmaFormValores;
};

export function TurmaForm({ opcoes, turmaId, valoresIniciais = TURMA_FORM_VAZIA }: TurmaFormProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  const form = useForm<TurmaFormValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(turmaFormSchema, { sync: true }),
  });

  const horariosValidos: Horario[] = form.values.horarios.flatMap((h) =>
    h.diaSemana !== null && HORA.test(h.horaInicio) && HORA.test(h.horaFim)
      ? [{ diaSemana: Number(h.diaSemana), horaInicio: h.horaInicio, horaFim: h.horaFim }]
      : [],
  );
  const conflitos = conflitosDoProfessor(
    horariosValidos,
    form.values.professorId,
    opcoes.horariosDeOutrasTurmas,
    turmaId,
  );
  const professor = opcoes.professores.find((p) => p.id === form.values.professorId);

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = turmaId
        ? await atualizarTurmaAction(turmaId, valores)
        : await criarTurmaAction(valores);
      // Quando dá certo, a action redireciona para a ficha da turma.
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
              Turma
            </Title>
            <TextInput
              label="Nome da turma"
              placeholder="Ex.: Ballet Infantil"
              withAsterisk
              {...form.getInputProps('nome')}
            />
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <Stack gap="xs">
                <Select
                  label="Modalidade"
                  placeholder="Escolha a modalidade"
                  withAsterisk
                  searchable
                  data={[
                    ...opcoes.modalidades.map((m) => ({ value: m.id, label: m.nome })),
                    { value: NOVA_MODALIDADE, label: '+ Nova modalidade' },
                  ]}
                  {...form.getInputProps('modalidadeId')}
                />
                {form.values.modalidadeId === NOVA_MODALIDADE && (
                  <TextInput
                    label="Nome da nova modalidade"
                    placeholder="Ex.: Pilates"
                    withAsterisk
                    {...form.getInputProps('modalidadeNova')}
                  />
                )}
              </Stack>
              <Select
                label="Professor"
                placeholder="Sem professor"
                clearable
                data={opcoes.professores.map((p) => ({ value: p.id, label: p.nome }))}
                {...form.getInputProps('professorId')}
              />
            </SimpleGrid>
            <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="sm">
              <NumberInput
                label="Capacidade"
                description="Vazio = sem limite"
                min={1}
                allowDecimal={false}
                allowNegative={false}
                {...form.getInputProps('capacidade')}
              />
              <NumberInput
                label="Idade mínima"
                min={0}
                allowDecimal={false}
                allowNegative={false}
                {...form.getInputProps('faixaEtariaMin')}
              />
              <NumberInput
                label="Idade máxima"
                min={0}
                allowDecimal={false}
                allowNegative={false}
                {...form.getInputProps('faixaEtariaMax')}
              />
            </SimpleGrid>
          </Stack>
        </Paper>

        <Paper withBorder p="md">
          <Stack gap="sm">
            <Title order={3} size="h4">
              Horários
            </Title>
            {form.values.horarios.length === 0 && (
              <Text size="sm" c="dimmed">
                Nenhum horário ainda.
              </Text>
            )}
            {form.values.horarios.map((_, indice) => (
              <Group key={form.key(`horarios.${indice}`)} align="flex-start" gap="xs" wrap="nowrap">
                {/* Celular: dia numa linha, início e fim lado a lado. Telas maiores: tudo numa linha. */}
                <Grid gap="xs" flex={1}>
                  <GridCol span={{ base: 12, xs: 4 }}>
                    <Select
                      label="Dia"
                      aria-label={`Dia do horário ${indice + 1}`}
                      placeholder="Escolha"
                      data={DIAS}
                      {...form.getInputProps(`horarios.${indice}.diaSemana`)}
                    />
                  </GridCol>
                  <GridCol span={{ base: 6, xs: 4 }}>
                    <TimeInput
                      label="Início"
                      aria-label={`Início do horário ${indice + 1}`}
                      {...form.getInputProps(`horarios.${indice}.horaInicio`)}
                    />
                  </GridCol>
                  <GridCol span={{ base: 6, xs: 4 }}>
                    <TimeInput
                      label="Fim"
                      aria-label={`Fim do horário ${indice + 1}`}
                      {...form.getInputProps(`horarios.${indice}.horaFim`)}
                    />
                  </GridCol>
                </Grid>
                <ActionIcon
                  variant="subtle"
                  color="red"
                  size="lg"
                  mt={24}
                  aria-label={`Remover horário ${indice + 1}`}
                  onClick={() => form.removeListItem('horarios', indice)}
                >
                  <IconTrash size={18} />
                </ActionIcon>
              </Group>
            ))}
            <Group>
              <Button
                variant="light"
                size="xs"
                leftSection={<IconPlus size={14} />}
                onClick={() => form.insertListItem('horarios', { ...HORARIO_VAZIO })}
              >
                Adicionar horário
              </Button>
            </Group>
            {conflitos.length > 0 && professor && (
              <Alert color="yellow" icon={<IconAlertTriangle size={18} />} p="xs">
                {professor.nome} já dá aula em {conflitos.join(', ')} nesse horário. Você pode
                salvar assim mesmo, se for intencional.
              </Alert>
            )}
          </Stack>
        </Paper>

        <Group justify="flex-end">
          <Button
            component={Link}
            href={turmaId ? `/painel/turmas/${turmaId}` : '/painel/turmas'}
            variant="default"
          >
            Cancelar
          </Button>
          <Button type="submit" loading={pendente}>
            {turmaId ? 'Salvar alterações' : 'Criar turma'}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
