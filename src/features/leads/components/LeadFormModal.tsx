'use client';

import { Alert, Button, Group, Modal, Select, Stack, Textarea, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { atualizarLeadAction, criarLeadAction } from '@/features/leads/actions';
import {
  LEAD_FORM_VAZIO,
  leadFormSchema,
  ORIGENS_LEAD,
  type LeadFormValores,
} from '@/features/leads/schema';

export type TurmaParaLead = { id: string; nome: string; modalidade: string };

type LeadFormModalProps = {
  aberto: boolean;
  aoFechar: () => void;
  turmas: TurmaParaLead[];
  /** Ausente: lead novo. */
  leadId?: string;
  valoresIniciais?: LeadFormValores;
};

export function LeadFormModal({
  aberto,
  aoFechar,
  turmas,
  leadId,
  valoresIniciais = LEAD_FORM_VAZIO,
}: LeadFormModalProps) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();
  const form = useForm<LeadFormValores>({
    initialValues: valoresIniciais,
    validate: schemaResolver(leadFormSchema, { sync: true }),
  });

  const salvar = form.onSubmit((valores) => {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = leadId
        ? await atualizarLeadAction(leadId, valores)
        : await criarLeadAction(valores);
      if (resultado.ok) {
        notifications.show({
          color: 'green',
          message: leadId ? 'Lead atualizado.' : 'Lead cadastrado.',
        });
        if (!leadId) form.reset();
        aoFechar();
      } else {
        setErro(resultado.erro);
        if (resultado.campos) form.setErrors(resultado.campos);
      }
    });
  });

  return (
    <Modal opened={aberto} onClose={aoFechar} title={leadId ? 'Editar lead' : 'Novo lead'} centered>
      <form onSubmit={salvar} noValidate>
        <Stack gap="sm">
          {erro && (
            <Alert color="red" icon={<IconAlertCircle size={18} />}>
              {erro}
            </Alert>
          )}
          <TextInput label="Nome" withAsterisk {...form.getInputProps('nome')} />
          <TextInput
            label="Celular (WhatsApp)"
            withAsterisk
            type="tel"
            inputMode="tel"
            placeholder="(35) 99999-0001"
            {...form.getInputProps('telefone')}
          />
          <Select
            label="Origem"
            placeholder="Como chegou até a escola"
            withAsterisk
            data={[...ORIGENS_LEAD]}
            {...form.getInputProps('origem')}
          />
          <Select
            label="Turma de interesse"
            placeholder="Nenhuma"
            clearable
            data={turmas.map((t) => ({ value: t.id, label: `${t.modalidade} · ${t.nome}` }))}
            {...form.getInputProps('turmaInteresseId')}
          />
          <TextInput
            label="Modalidade de interesse"
            description="Se ainda não escolheu turma"
            {...form.getInputProps('modalidadeInteresse')}
          />
          <Textarea
            label="Observações"
            autosize
            minRows={2}
            {...form.getInputProps('observacoes')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={aoFechar}>
              Voltar
            </Button>
            <Button type="submit" loading={pendente}>
              Salvar
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
