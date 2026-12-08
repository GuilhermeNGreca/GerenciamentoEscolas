import type { MantineColor } from '@mantine/core';

import type { PapelMembro } from '@/lib/auth/sessao';

export const PAPEIS: Record<PapelMembro, { rotulo: string; cor: MantineColor; descricao: string }> =
  {
    dono: { rotulo: 'Dono', cor: 'grape', descricao: 'Acesso total, inclusive à equipe.' },
    gestor: {
      rotulo: 'Gestor',
      cor: 'blue',
      descricao: 'Alunos, turmas, financeiro, leads e configurações. Não mexe na equipe.',
    },
    professor: {
      rotulo: 'Professor',
      cor: 'teal',
      descricao: 'Vê as próprias turmas, faz a chamada e publica avisos para elas.',
    },
  };
