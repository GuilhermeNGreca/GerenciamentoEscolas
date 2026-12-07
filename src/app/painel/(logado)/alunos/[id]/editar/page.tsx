import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { AlunoForm } from '@/features/alunos/components/AlunoForm';
import { obterAlunoDetalhe, obterOpcoesDoCadastro } from '@/features/alunos/queries';
import type { AlunoFormValores } from '@/features/alunos/schema';
import type { AlunoDetalhe } from '@/features/alunos/types';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { formatarTelefone } from '@/lib/format';

export const metadata: Metadata = { title: 'Editar aluno' };

function valoresDoAluno(aluno: AlunoDetalhe): AlunoFormValores {
  return {
    nome: aluno.nome,
    dataNascimento: aluno.dataNascimento,
    telefone: aluno.telefone ? formatarTelefone(aluno.telefone) : '',
    observacoesSaude: aluno.observacoesSaude ?? '',
    nivelId: aluno.nivel?.id ?? null,
    modoResponsavel: aluno.responsavel ? 'existente' : 'nenhum',
    responsavelId: aluno.responsavel?.id ?? '',
    responsavelNome: '',
    responsavelTelefone: '',
    responsavelEmail: '',
    responsavelCpf: '',
  };
}

export default async function EditarAlunoPage({ params }: PageProps<'/painel/alunos/[id]/editar'>) {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const { aluno, opcoes } = await consultarComoUsuario(async (tx) => ({
    aluno: await obterAlunoDetalhe(tx, escola.id, id),
    opcoes: await obterOpcoesDoCadastro(tx, escola.id),
  }));
  if (!aluno) {
    notFound();
  }

  return (
    <Stack gap="md">
      <Title order={2}>Editar aluno</Title>
      <AlunoForm
        opcoes={opcoes}
        alunoId={aluno.id}
        valoresIniciais={valoresDoAluno(aluno)}
        hoje={hojeEmSaoPaulo()}
      />
    </Stack>
  );
}
