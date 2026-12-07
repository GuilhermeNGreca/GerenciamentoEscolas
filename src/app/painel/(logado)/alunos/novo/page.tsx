import { Alert, Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { z } from 'zod';

import { AlunoForm } from '@/features/alunos/components/AlunoForm';
import { obterOpcoesDoCadastro } from '@/features/alunos/queries';
import { ALUNO_FORM_VAZIO } from '@/features/alunos/schema';
import { obterLead } from '@/features/leads/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';

export const metadata: Metadata = { title: 'Novo aluno' };

export default async function NovoAlunoPage({ searchParams }: PageProps<'/painel/alunos/novo'>) {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const { lead: leadParam } = await searchParams;
  const leadId = z.uuid().safeParse(leadParam);

  const { opcoes, lead } = await consultarComoUsuario(async (tx) => ({
    opcoes: await obterOpcoesDoCadastro(tx, escola.id),
    lead: leadId.success ? await obterLead(tx, escola.id, leadId.data) : null,
  }));

  // O contato do lead costuma ser o responsável (a maioria dos alunos é criança). Para aluno
  // adulto, basta escolher "Sem responsável" e informar o celular do aluno.
  const valoresIniciais = lead
    ? { ...ALUNO_FORM_VAZIO, responsavelNome: lead.nome, responsavelTelefone: lead.telefone ?? '' }
    : ALUNO_FORM_VAZIO;

  return (
    <Stack gap="md">
      <Title order={2}>Novo aluno</Title>
      {lead && (
        <Alert color="blue">
          Cadastro a partir do lead <strong>{lead.nome}</strong>. Ao salvar, o lead passa para
          &quot;Matriculado&quot;.
        </Alert>
      )}
      <AlunoForm
        opcoes={opcoes}
        hoje={hojeEmSaoPaulo()}
        valoresIniciais={valoresIniciais}
        leadId={lead?.id}
      />
    </Stack>
  );
}
