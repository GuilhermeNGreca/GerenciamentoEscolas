import { Anchor, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';

import type { PrimeirosPassos } from '@/features/escolas/primeirosPassos';
import type { PapelMembro } from '@/lib/auth/sessao';

type Passo = { feito: boolean; texto: string; href: string; acao: string };

/** Lista de primeiros passos da escola nova; some quando tudo foi feito. */
export function PrimeirosPassosCard({
  passos,
  papel,
}: {
  passos: PrimeirosPassos;
  papel: PapelMembro;
}) {
  const lista: Passo[] = [
    {
      feito: passos.turma,
      texto: 'Criar a primeira turma',
      href: '/painel/turmas/nova',
      acao: 'Criar turma',
    },
    {
      feito: passos.aluno,
      texto: 'Cadastrar os alunos',
      href: '/painel/alunos/novo',
      acao: 'Cadastrar aluno',
    },
    // Só o dono mexe na equipe.
    ...(papel === 'dono'
      ? [
          {
            feito: passos.equipe,
            texto: 'Chamar os professores',
            href: '/painel/configuracoes/equipe',
            acao: 'Adicionar à equipe',
          },
        ]
      : []),
    {
      feito: passos.miniSite,
      texto: 'Divulgar o mini-site para receber pedidos de aula experimental',
      href: '/painel/configuracoes/escola',
      acao: 'Ver o link',
    },
  ];
  const feitos = lista.filter((p) => p.feito).length;
  if (feitos === lista.length) return null;

  return (
    <Paper withBorder p="md" aria-label="Primeiros passos">
      <Stack gap="sm">
        <Group justify="space-between" gap="xs">
          <Title order={3} size="h4">
            Primeiros passos
          </Title>
          <Text size="sm" c="dimmed">
            {feitos} de {lista.length}
          </Text>
        </Group>
        {lista.map((passo, indice) => (
          <Group key={passo.href} gap="sm" wrap="nowrap" align="flex-start">
            <ThemeIcon
              size="sm"
              radius="xl"
              color={passo.feito ? 'teal' : 'gray'}
              variant={passo.feito ? 'filled' : 'light'}
              aria-label={passo.feito ? 'Feito' : 'A fazer'}
            >
              {passo.feito ? (
                <IconCheck size={12} />
              ) : (
                <Text size="xs" fw={600}>
                  {indice + 1}
                </Text>
              )}
            </ThemeIcon>
            <Stack gap={0}>
              <Text
                size="sm"
                td={passo.feito ? 'line-through' : undefined}
                c={passo.feito ? 'dimmed' : undefined}
              >
                {passo.texto}
              </Text>
              {!passo.feito && (
                <Anchor href={passo.href} size="sm">
                  {passo.acao}
                </Anchor>
              )}
            </Stack>
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}
