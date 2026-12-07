import {
  Anchor,
  Badge,
  Button,
  Group,
  List,
  ListItem,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconFirstAidKit, IconPencil } from '@tabler/icons-react';

import {
  formatarFaixaEtaria,
  formatarHorarios,
  formatarOcupacao,
} from '@/features/turmas/horarios';
import type { AlunoDaTurma, TurmaDetalhe } from '@/features/turmas/types';
import { calcularIdade } from '@/lib/datas';
import { formatarDiaSemana, formatarHora } from '@/lib/format';

import { AtivacaoTurmaButton } from './AtivacaoTurmaButton';
import classes from './TurmaFicha.module.css';

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {rotulo}
      </Text>
      <Text size="sm">{children}</Text>
    </div>
  );
}

function AlunoItem({
  aluno,
  linkParaFicha,
  hoje,
}: {
  aluno: AlunoDaTurma;
  linkParaFicha: boolean;
  hoje: string;
}) {
  return (
    <Paper withBorder p="sm">
      <Stack gap={4}>
        <Group justify="space-between" wrap="nowrap" gap="xs">
          {linkParaFicha ? (
            <Anchor href={`/painel/alunos/${aluno.alunoId}`} fw={600}>
              {aluno.nome}
            </Anchor>
          ) : (
            <Text fw={600}>{aluno.nome}</Text>
          )}
          {aluno.statusMatricula === 'pausada' && (
            <Badge color="yellow" variant="light">
              Pausada
            </Badge>
          )}
        </Group>
        {aluno.dataNascimento && (
          <Text size="sm" c="dimmed">
            {calcularIdade(aluno.dataNascimento, hoje)} anos
          </Text>
        )}
        {aluno.observacoesSaude && (
          <Group gap={6} wrap="nowrap" align="flex-start">
            <ThemeIcon color="orange" variant="light" size="sm">
              <IconFirstAidKit size={14} />
            </ThemeIcon>
            <Text size="sm" className={classes.observacoes}>
              {aluno.observacoesSaude}
            </Text>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}

type TurmaFichaProps = {
  turma: TurmaDetalhe;
  podeGerenciar: boolean;
  hoje: string;
  /** Seção de avisos da turma, montada pela página. */
  avisos?: React.ReactNode;
};

export function TurmaFicha({ turma, podeGerenciar, hoje, avisos }: TurmaFichaProps) {
  const faixaEtaria = formatarFaixaEtaria(turma.faixaEtariaMin, turma.faixaEtariaMax);
  const comSaude = turma.alunos.filter((aluno) => aluno.observacoesSaude).length;

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="sm">
        <Group gap="sm">
          <Title order={2}>{turma.nome}</Title>
          {!turma.ativa && (
            <Badge color="gray" variant="light">
              Inativa
            </Badge>
          )}
        </Group>
        {podeGerenciar && (
          <Group gap="xs">
            <Button
              component="a"
              href={`/painel/turmas/${turma.id}/editar`}
              variant="default"
              leftSection={<IconPencil size={16} />}
            >
              Editar
            </Button>
            <AtivacaoTurmaButton turmaId={turma.id} nome={turma.nome} ativa={turma.ativa} />
          </Group>
        )}
      </Group>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Paper withBorder p="md">
          <SimpleGrid cols={2} spacing="sm">
            <Campo rotulo="Modalidade">{turma.modalidade}</Campo>
            <Campo rotulo="Professor">{turma.professor ?? 'Sem professor'}</Campo>
            <Campo rotulo="Ocupação">{formatarOcupacao(turma.ocupacao, turma.capacidade)}</Campo>
            <Campo rotulo="Faixa etária">{faixaEtaria ?? 'Livre'}</Campo>
          </SimpleGrid>
        </Paper>
        <Paper withBorder p="md">
          <Stack gap="xs">
            <Text size="xs" c="dimmed">
              Horários
            </Text>
            {turma.horarios.length === 0 ? (
              <Text size="sm">{formatarHorarios([])}</Text>
            ) : (
              <List spacing={4} size="sm">
                {turma.horarios.map((h) => (
                  <ListItem key={`${h.diaSemana}-${h.horaInicio}`}>
                    {formatarDiaSemana(h.diaSemana)}, {formatarHora(h.horaInicio)} às{' '}
                    {formatarHora(h.horaFim)}
                  </ListItem>
                ))}
              </List>
            )}
          </Stack>
        </Paper>
      </SimpleGrid>

      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group justify="space-between">
            <Title order={3} size="h4">
              Alunos ({turma.alunos.length})
            </Title>
            {comSaude > 0 && (
              <Badge color="orange" variant="light" leftSection={<IconFirstAidKit size={12} />}>
                {comSaude} com observação de saúde
              </Badge>
            )}
          </Group>
          {turma.alunos.length === 0 ? (
            <Text size="sm" c="dimmed">
              Nenhum aluno matriculado.
              {podeGerenciar && ' Para matricular, abra a ficha do aluno em Alunos.'}
            </Text>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              {turma.alunos.map((aluno) => (
                <AlunoItem
                  key={aluno.alunoId}
                  aluno={aluno}
                  linkParaFicha={podeGerenciar}
                  hoje={hoje}
                />
              ))}
            </SimpleGrid>
          )}
        </Stack>
      </Paper>

      {avisos}
    </Stack>
  );
}
