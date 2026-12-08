import { Alert, Badge, Button, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { IconArchive, IconFirstAidKit, IconPencil } from '@tabler/icons-react';

import { CobrancasLista } from '@/features/cobrancas/components/CobrancasLista';
import type { CobrancaDoPainel } from '@/features/cobrancas/types';
import type { FrequenciaNaTurma } from '@/features/presencas/queries';
import type { AlunoDetalhe, MatriculaDoAluno } from '@/features/alunos/types';
import { MatriculaAcoes } from '@/features/matriculas/components/MatriculaAcoes';
import { MatricularButton } from '@/features/matriculas/components/MatricularButton';
import type { OpcoesDeMatricula } from '@/features/matriculas/queries';
import { pagamentosDeTeste } from '@/lib/pagamentos';
import { rotuloPeriodicidade, STATUS_MATRICULA } from '@/features/matriculas/rotulos';
import { calcularIdade } from '@/lib/datas';
import { formatarCpf, formatarData, formatarMoeda, formatarTelefone } from '@/lib/format';

import { ArquivarAlunoButton } from './ArquivarAlunoButton';
import { EditarResponsavelButton } from './EditarResponsavelButton';
import { ReativarAlunoButton } from './ReativarAlunoButton';
import classes from './AlunoFicha.module.css';
import { StatusFinanceiroBadge } from './StatusFinanceiroBadge';

const SEM_VALOR = '—';

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {rotulo}
      </Text>
      <Text size="sm" className={classes.valor}>
        {children}
      </Text>
    </div>
  );
}

function AcessoAoPortal({ ativo }: { ativo: boolean }) {
  return ativo ? (
    <Badge variant="light" color="teal">
      Acessa o portal
    </Badge>
  ) : null;
}

function MatriculaItem({ matricula }: { matricula: MatriculaDoAluno }) {
  const status = STATUS_MATRICULA[matricula.status];
  const valor = matricula.plano.valorCentavos - matricula.descontoCentavos;
  return (
    <Paper withBorder p="sm">
      <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600}>{matricula.turma.nome}</Text>
            <Badge color={status.cor} variant="light">
              {status.rotulo}
            </Badge>
          </Group>
          <Text size="sm">
            {matricula.plano.nome} · {formatarMoeda(valor)}{' '}
            {rotuloPeriodicidade(matricula.plano.periodicidade)}
            {matricula.descontoCentavos > 0 &&
              ` (desconto de ${formatarMoeda(matricula.descontoCentavos)})`}
          </Text>
          <Text size="sm" c="dimmed">
            Vence todo dia {matricula.diaVencimento} · desde {formatarData(matricula.dataInicio)}
            {matricula.dataFim && ` até ${formatarData(matricula.dataFim)}`}
          </Text>
        </Stack>
        <MatriculaAcoes matricula={matricula} />
      </Group>
    </Paper>
  );
}

type AlunoFichaProps = {
  aluno: AlunoDetalhe;
  opcoesDeMatricula: OpcoesDeMatricula;
  cobrancas: CobrancaDoPainel[];
  /** Frequência dos últimos 30 dias em cada turma. */
  frequencias: FrequenciaNaTurma[];
  hoje: string;
};

export function AlunoFicha({
  aluno,
  opcoesDeMatricula,
  cobrancas,
  frequencias,
  hoje,
}: AlunoFichaProps) {
  const { responsavel } = aluno;
  const arquivado = aluno.arquivadoEm !== null;
  const nascimento = aluno.dataNascimento
    ? `${formatarData(aluno.dataNascimento)} (${calcularIdade(aluno.dataNascimento, hoje)} anos)`
    : SEM_VALOR;

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="sm">
        <Group gap="sm">
          <Title order={2}>{aluno.nome}</Title>
          {arquivado ? (
            <Badge color="gray" variant="light">
              Arquivado
            </Badge>
          ) : (
            <StatusFinanceiroBadge status={aluno.situacao.status} />
          )}
        </Group>
        {arquivado ? (
          <ReativarAlunoButton alunoId={aluno.id} />
        ) : (
          <Group gap="xs">
            <Button
              component="a"
              href={`/painel/alunos/${aluno.id}/editar`}
              variant="default"
              leftSection={<IconPencil size={16} />}
            >
              Editar
            </Button>
            <ArquivarAlunoButton alunoId={aluno.id} nome={aluno.nome} />
          </Group>
        )}
      </Group>

      {aluno.arquivadoEm && (
        <Alert color="gray" icon={<IconArchive size={18} />} title="Aluno arquivado">
          Arquivado em {formatarData(aluno.arquivadoEm)}. As matrículas foram canceladas e o
          histórico continua guardado. Para voltar às aulas, reative e matricule de novo.
        </Alert>
      )}

      {aluno.observacoesSaude && (
        <Alert color="orange" icon={<IconFirstAidKit size={18} />} title="Observações de saúde">
          <Text size="sm" className={classes.observacoes}>
            {aluno.observacoesSaude}
          </Text>
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Paper withBorder p="md">
          <Stack gap="sm">
            <Group justify="space-between">
              <Title order={3} size="h4">
                Dados do aluno
              </Title>
              <AcessoAoPortal ativo={aluno.temAcessoAoPortal} />
            </Group>
            <SimpleGrid cols={2} spacing="sm">
              <Campo rotulo="Nascimento">{nascimento}</Campo>
              <Campo rotulo="Celular">
                {aluno.telefone ? formatarTelefone(aluno.telefone) : SEM_VALOR}
              </Campo>
              <Campo rotulo="Nível">
                {aluno.nivel ? `${aluno.nivel.modalidade} · ${aluno.nivel.nome}` : SEM_VALOR}
              </Campo>
            </SimpleGrid>
          </Stack>
        </Paper>

        <Paper withBorder p="md">
          <Stack gap="sm">
            <Group justify="space-between">
              <Title order={3} size="h4">
                Responsável
              </Title>
              {responsavel && (
                <Group gap="xs">
                  <AcessoAoPortal ativo={responsavel.temAcessoAoPortal} />
                  {!arquivado && <EditarResponsavelButton responsavel={responsavel} />}
                </Group>
              )}
            </Group>
            {responsavel ? (
              <SimpleGrid cols={2} spacing="sm">
                <Campo rotulo="Nome">{responsavel.nome}</Campo>
                <Campo rotulo="Celular">
                  {responsavel.telefone ? formatarTelefone(responsavel.telefone) : SEM_VALOR}
                </Campo>
                <Campo rotulo="E-mail">{responsavel.email ?? SEM_VALOR}</Campo>
                <Campo rotulo="CPF">
                  {responsavel.cpf ? formatarCpf(responsavel.cpf) : SEM_VALOR}
                </Campo>
              </SimpleGrid>
            ) : (
              <Text size="sm" c="dimmed">
                Sem responsável: o próprio aluno recebe as cobranças e acessa o portal.
              </Text>
            )}
          </Stack>
        </Paper>
      </SimpleGrid>

      <Paper withBorder p="md">
        <Stack gap="sm">
          <Group justify="space-between">
            <Title order={3} size="h4">
              Matrículas
            </Title>
            {!arquivado && (
              <MatricularButton alunoId={aluno.id} opcoes={opcoesDeMatricula} hoje={hoje} />
            )}
          </Group>
          {aluno.matriculas.length === 0 ? (
            <Text size="sm" c="dimmed">
              Nenhuma matrícula ainda.
            </Text>
          ) : (
            aluno.matriculas.map((matricula) => (
              <MatriculaItem key={matricula.id} matricula={matricula} />
            ))
          )}
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <Stack gap="xs">
          <Title order={3} size="h4">
            Frequência nos últimos 30 dias
          </Title>
          {frequencias.length === 0 ? (
            <Text size="sm" c="dimmed">
              Nenhuma chamada registrada no período.
            </Text>
          ) : (
            frequencias.map((f) => (
              <Group key={f.turmaId} justify="space-between" gap="xs">
                <Text size="sm">{f.turma}</Text>
                <Text size="sm" c={f.percentual !== null && f.percentual < 75 ? 'red' : undefined}>
                  {f.percentual}% · {f.presencas} de {f.aulas} aulas
                </Text>
              </Group>
            ))
          )}
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <Stack gap="sm">
          <Title order={3} size="h4">
            Mensalidades
          </Title>
          <CobrancasLista
            cobrancas={cobrancas}
            hoje={hoje}
            mostrarAluno={false}
            mensagemVazia="Nenhuma cobrança ainda."
            simulacaoDisponivel={pagamentosDeTeste()}
          />
        </Stack>
      </Paper>
    </Stack>
  );
}
