'use client';

import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { schemaResolver, useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconAlertTriangle, IconPlus } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { matricularAlunoAction } from '@/features/matriculas/actions';
import type { OpcoesDeMatricula } from '@/features/matriculas/queries';
import { rotuloPeriodicidade } from '@/features/matriculas/rotulos';
import { matriculaSchema, type MatriculaFormValores } from '@/features/matriculas/schema';
import { lerDataDigitada } from '@/lib/datas';
import { formatarMoeda } from '@/lib/format';

type MatricularButtonProps = { alunoId: string; opcoes: OpcoesDeMatricula; hoje: string };

function rotuloOcupacao(capacidade: number | null, ocupacao: number) {
  return capacidade === null ? `${ocupacao} alunos` : `${ocupacao}/${capacidade} vagas ocupadas`;
}

export function MatricularButton({ alunoId, opcoes, hoje }: MatricularButtonProps) {
  const [aberto, { open: abrir, close: fechar }] = useDisclosure(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  const form = useForm<MatriculaFormValores>({
    initialValues: {
      turmaId: '',
      planoId: '',
      diaVencimento: 10,
      descontoReais: '',
      dataInicio: hoje,
    },
    validate: schemaResolver(matriculaSchema, { sync: true }),
  });

  const turma = opcoes.turmas.find((t) => t.id === form.values.turmaId);
  const lotada = turma && turma.capacidade !== null && turma.ocupacao >= turma.capacidade;
  const plano = opcoes.planos.find((p) => p.id === form.values.planoId);
  const desconto = typeof form.values.descontoReais === 'number' ? form.values.descontoReais : 0;
  const valorFinal = plano ? plano.valorCentavos - Math.round(desconto * 100) : null;

  function fecharEReiniciar() {
    fechar();
    form.reset();
    setErro(null);
  }

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await matricularAlunoAction(alunoId, valores);
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Aluno matriculado.' });
        fecharEReiniciar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <>
      <Button size="xs" leftSection={<IconPlus size={14} />} onClick={abrir}>
        Matricular
      </Button>
      <Modal opened={aberto} onClose={fecharEReiniciar} title="Nova matrícula" centered>
        <form onSubmit={salvar} noValidate>
          <Stack gap="sm">
            {erro && (
              <Alert color="red" icon={<IconAlertCircle size={18} />}>
                {erro}
              </Alert>
            )}
            <Select
              label="Turma"
              placeholder={opcoes.turmas.length ? 'Escolha a turma' : 'Nenhuma turma ativa'}
              withAsterisk
              searchable
              data={opcoes.turmas.map((t) => ({
                value: t.id,
                label: `${t.nome} (${rotuloOcupacao(t.capacidade, t.ocupacao)})`,
              }))}
              {...form.getInputProps('turmaId')}
            />
            {lotada && (
              <Alert color="yellow" icon={<IconAlertTriangle size={18} />} p="xs">
                Turma lotada ({turma.ocupacao}/{turma.capacidade}). A matrícula ficará acima da
                capacidade.
              </Alert>
            )}
            <Select
              label="Plano"
              placeholder={opcoes.planos.length ? 'Escolha o plano' : 'Nenhum plano cadastrado'}
              withAsterisk
              data={opcoes.planos.map((p) => ({
                value: p.id,
                label: `${p.nome} · ${formatarMoeda(p.valorCentavos)} ${rotuloPeriodicidade(p.periodicidade)}`,
              }))}
              {...form.getInputProps('planoId')}
            />
            <SimpleGrid cols={2} spacing="sm">
              <NumberInput
                label="Dia do vencimento"
                withAsterisk
                min={1}
                max={28}
                allowDecimal={false}
                allowNegative={false}
                {...form.getInputProps('diaVencimento')}
              />
              <NumberInput
                label="Desconto"
                placeholder="R$ 0,00"
                prefix="R$ "
                decimalSeparator=","
                thousandSeparator="."
                decimalScale={2}
                fixedDecimalScale
                allowNegative={false}
                {...form.getInputProps('descontoReais')}
              />
            </SimpleGrid>
            <DateInput
              dateParser={lerDataDigitada}
              label="Início"
              valueFormat="DD/MM/YYYY"
              withAsterisk
              {...form.getInputProps('dataInicio')}
            />
            {valorFinal !== null && (
              <Text size="sm">
                Valor com desconto:{' '}
                <Text span fw={600} c={valorFinal < 0 ? 'red' : undefined}>
                  {formatarMoeda(Math.max(valorFinal, 0))}
                </Text>{' '}
                {plano && rotuloPeriodicidade(plano.periodicidade)}
              </Text>
            )}
            <Text size="xs" c="dimmed">
              As mensalidades desta matrícula serão geradas pelo módulo financeiro.
            </Text>
            <Group justify="flex-end" mt="xs">
              <Button variant="default" onClick={fecharEReiniciar}>
                Cancelar
              </Button>
              <Button type="submit" loading={pendente}>
                Matricular
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
