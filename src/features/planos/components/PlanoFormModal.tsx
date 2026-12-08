'use client';

import { Alert, Button, Group, Modal, NumberInput, Select, Stack, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { atualizarPlanoAction, criarPlanoAction } from '@/features/planos/actions';
import { PLANO_FORM_VAZIO, planoFormSchema, type PlanoFormValores } from '@/features/planos/schema';

const OPCOES_PERIODICIDADE = [
  { value: 'mensal', label: 'Mensal' },
  { value: 'trimestral', label: 'Trimestral' },
  { value: 'semestral', label: 'Semestral' },
  { value: 'anual', label: 'Anual' },
  { value: 'pacote', label: 'Pacote de aulas' },
];

type PlanoFormModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  /** Ausente: plano novo. */
  planoId?: string;
  valoresIniciais?: PlanoFormValores;
  /** Matrículas ativas ou pausadas no plano. */
  matriculas?: number;
};

export function PlanoFormModal({
  aberto,
  aoFechar,
  planoId,
  valoresIniciais = PLANO_FORM_VAZIO,
  matriculas = 0,
}: PlanoFormModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  // Reajuste de plano com matrículas pede uma segunda confirmação.
  const [confirmandoReajuste, setConfirmandoReajuste] = useState(false);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<PlanoFormValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(planoFormSchema, { sync: true }),
    onValuesChange: () => setConfirmandoReajuste(false),
  });
  const temMatriculas = Boolean(planoId) && matriculas > 0;

  function fechar() {
    setErro(null);
    setConfirmandoReajuste(false);
    aoFechar();
  }

  const salvar = form.onSubmit((valores) => {
    const mudouOValor = Number(valores.valor) !== Number(valoresIniciais.valor);
    if (temMatriculas && mudouOValor && !confirmandoReajuste) {
      setConfirmandoReajuste(true);
      return;
    }
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = planoId
        ? await atualizarPlanoAction(planoId, valores)
        : await criarPlanoAction(valores);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: planoId ? 'Plano atualizado.' : 'Plano criado.',
        });
        if (!planoId) form.reset();
        fechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Modal
      opened={aberto}
      onClose={fechar}
      title={planoId ? 'Editar plano' : 'Novo plano'}
      centered
    >
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <TextInput
            label="Nome"
            placeholder="Ex.: Mensal 2x por semana"
            withAsterisk
            {...form.getInputProps('nome')}
          />
          <NumberInput
            label="Valor"
            prefix="R$ "
            decimalSeparator=","
            thousandSeparator="."
            decimalScale={2}
            fixedDecimalScale
            min={0}
            hideControls
            inputMode="decimal"
            withAsterisk
            {...form.getInputProps('valor')}
          />
          <Select
            label="Periodicidade"
            data={OPCOES_PERIODICIDADE}
            allowDeselect={false}
            withAsterisk
            disabled={temMatriculas}
            description={
              temMatriculas ? 'Plano com matrículas: para mudar, crie um plano novo.' : undefined
            }
            {...form.getInputProps('periodicidade')}
          />
          {form.getValues().periodicidade === 'pacote' && (
            <NumberInput
              label="Quantidade de aulas"
              min={1}
              max={500}
              allowDecimal={false}
              withAsterisk
              disabled={temMatriculas}
              {...form.getInputProps('quantidadeAulas')}
            />
          )}
          {confirmandoReajuste && (
            <Alert color="yellow">
              O novo valor vale para as próximas mensalidades de{' '}
              {matriculas === 1 ? '1 matrícula' : `${matriculas} matrículas`}. As já geradas não
              mudam.
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={fechar}>
              Voltar
            </Button>
            <Button type="submit" loading={pendente}>
              {confirmandoReajuste ? 'Confirmar novo valor' : 'Salvar'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
