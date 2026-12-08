'use client';

import {
  Alert,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconChecks, IconFirstAidKit } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { salvarChamadaAction } from '@/features/presencas/actions';
import type { Chamada } from '@/features/presencas/queries';
import { formatarDataHora } from '@/lib/format';

import classes from './ChamadaForm.module.css';

type ChamadaFormProps = {
  chamada: Chamada;
  /** Mensagem quando a chamada desta data não pode ser feita (só leitura). */
  bloqueio: string | null;
};

export function ChamadaForm({ chamada, bloqueio }: ChamadaFormProps) {
  // Sem registro, começa com todos presentes: só se toca em quem faltou.
  const [presencas, setPresencas] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(chamada.alunos.map((a) => [a.alunoId, a.presente ?? true])),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  const presentes = Object.values(presencas).filter(Boolean).length;
  const faltas = chamada.alunos.length - presentes;
  const somenteLeitura = bloqueio !== null;

  function salvar() {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await salvarChamadaAction({
        turmaId: chamada.turma.id,
        data: chamada.data,
        presencas: chamada.alunos.map((a) => ({
          alunoId: a.alunoId,
          presente: presencas[a.alunoId] ?? true,
        })),
      });
      if (resultado.ok) {
        notifications.show({ color: 'green', message: 'Chamada salva.' });
      } else {
        setErro(resultado.erro);
      }
    });
  }

  if (chamada.alunos.length === 0) {
    return (
      <Paper withBorder p="xl">
        <Text ta="center" c="dimmed">
          Nenhum aluno com matrícula ativa nesta turma.
        </Text>
      </Paper>
    );
  }

  return (
    <Stack gap="sm">
      {bloqueio && <Alert color="yellow">{bloqueio}</Alert>}
      {erro && (
        <Alert color="red" icon={<IconAlertCircle size={18} />}>
          {erro}
        </Alert>
      )}
      {chamada.registro && (
        <Text size="sm" c="dimmed">
          Chamada feita{chamada.registro.por ? ` por ${chamada.registro.por}` : ''} em{' '}
          {formatarDataHora(chamada.registro.em)}.
        </Text>
      )}

      {chamada.alunos.map((aluno) => {
        const presente = presencas[aluno.alunoId] ?? true;
        return (
          <Paper key={aluno.alunoId} withBorder p="sm" aria-label={`Chamada de ${aluno.nome}`}>
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Group gap={6} wrap="nowrap" className={classes.nome}>
                <Text fw={500}>{aluno.nome}</Text>
                {aluno.observacoesSaude && (
                  <Tooltip
                    label={aluno.observacoesSaude}
                    multiline
                    w={240}
                    events={{ hover: true, focus: true, touch: true }}
                  >
                    <ThemeIcon
                      color="orange"
                      variant="light"
                      size="sm"
                      aria-label={`Observação de saúde: ${aluno.observacoesSaude}`}
                    >
                      <IconFirstAidKit size={14} />
                    </ThemeIcon>
                  </Tooltip>
                )}
              </Group>
              <SegmentedControl
                size="sm"
                disabled={somenteLeitura}
                value={presente ? 'presente' : 'faltou'}
                onChange={(valor) =>
                  setPresencas((atual) => ({ ...atual, [aluno.alunoId]: valor === 'presente' }))
                }
                color={presente ? 'teal' : 'red'}
                data={[
                  { value: 'presente', label: 'Presente' },
                  { value: 'faltou', label: 'Faltou' },
                ]}
                aria-label={`Presença de ${aluno.nome}`}
              />
            </Group>
          </Paper>
        );
      })}

      {!somenteLeitura && (
        <div className={classes.rodape}>
          <Group justify="space-between" gap="xs">
            <Text size="sm">
              {presentes} {presentes === 1 ? 'presente' : 'presentes'} · {faltas}{' '}
              {faltas === 1 ? 'falta' : 'faltas'}
            </Text>
            <Group gap="xs">
              <Button
                variant="default"
                leftSection={<IconChecks size={16} />}
                onClick={() =>
                  setPresencas(Object.fromEntries(chamada.alunos.map((a) => [a.alunoId, true])))
                }
              >
                Todos presentes
              </Button>
              <Button loading={pendente} onClick={salvar}>
                Salvar chamada
              </Button>
            </Group>
          </Group>
        </div>
      )}
    </Stack>
  );
}
