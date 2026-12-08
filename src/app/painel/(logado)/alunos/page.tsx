import { Button, Group, Stack, Title } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import type { Metadata } from 'next';

import { AlunosArquivadosLista } from '@/features/alunos/components/AlunosArquivadosLista';
import { AlunosTable } from '@/features/alunos/components/AlunosTable';
import {
  contarAlunosArquivados,
  listarAlunosArquivados,
  listarAlunosDoPainel,
} from '@/features/alunos/queries';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Alunos' };

export default async function AlunosPage({ searchParams }: PageProps<'/painel/alunos'>) {
  // A tabela mostra a situação financeira: só para a gestão da escola.
  const { escola } = await exigirPapel(['dono', 'gestor']);
  const verArquivados = (await searchParams).ver === 'arquivados';
  const arquivados = verArquivados
    ? await consultarComoUsuario((tx) => listarAlunosArquivados(tx, escola.id))
    : null;
  const ativos = verArquivados
    ? null
    : await consultarComoUsuario(async (tx) => ({
        lista: await listarAlunosDoPainel(tx, escola.id),
        totalArquivados: await contarAlunosArquivados(tx, escola.id),
      }));

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>{verArquivados ? 'Alunos arquivados' : 'Alunos'}</Title>
        {!verArquivados && (
          <Button component="a" href="/painel/alunos/novo" leftSection={<IconPlus size={16} />}>
            Novo aluno
          </Button>
        )}
      </Group>
      {arquivados ? (
        <>
          <Group>
            <Button component="a" href="/painel/alunos" variant="default" size="xs">
              Voltar para os alunos ativos
            </Button>
          </Group>
          <AlunosArquivadosLista alunos={arquivados} />
        </>
      ) : (
        ativos && (
          <>
            <AlunosTable alunos={ativos.lista} />
            {ativos.totalArquivados > 0 && (
              <Group>
                <Button
                  component="a"
                  href="/painel/alunos?ver=arquivados"
                  variant="subtle"
                  color="gray"
                  size="xs"
                >
                  Ver arquivados ({ativos.totalArquivados})
                </Button>
              </Group>
            )}
          </>
        )
      )}
    </Stack>
  );
}
