import { Stack, Title } from '@mantine/core';
import type { Metadata } from 'next';

import { AlunoForm } from '@/features/alunos/components/AlunoForm';
import { obterOpcoesDoCadastro } from '@/features/alunos/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';

export const metadata: Metadata = { title: 'Novo aluno' };

export default async function NovoAlunoPage() {
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const opcoes = await consultarComoUsuario((tx) => obterOpcoesDoCadastro(tx, escola.id));

  return (
    <Stack gap="md">
      <Title order={2}>Novo aluno</Title>
      <AlunoForm opcoes={opcoes} hoje={hojeEmSaoPaulo()} />
    </Stack>
  );
}
