import { Badge, Button, Card, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconQrcode } from '@tabler/icons-react';

import type { MensalidadeDoPortal } from '@/features/cobrancas/queries';
import { formatarData, formatarMoeda } from '@/lib/format';

import classes from './MensalidadesLista.module.css';

const situacoes = {
  paga: { rotulo: 'Paga', cor: 'green' },
  pendente: { rotulo: 'A vencer', cor: 'yellow' },
  atrasada: { rotulo: 'Atrasada', cor: 'red' },
} as const;

type MensalidadesListaProps = {
  mensalidades: MensalidadeDoPortal[];
};

export function MensalidadesLista({ mensalidades }: MensalidadesListaProps) {
  if (mensalidades.length === 0) {
    return (
      <Paper withBorder p="xl">
        <Text ta="center" c="dimmed">
          Nenhuma mensalidade por enquanto.
        </Text>
      </Paper>
    );
  }

  // Com mais de um aluno (irmãos), o nome aparece em cada mensalidade.
  const variosAlunos = new Set(mensalidades.map((m) => m.alunoNome)).size > 1;
  const emAberto = mensalidades
    .filter((m) => m.situacao !== 'paga')
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const pagas = mensalidades.filter((m) => m.situacao === 'paga');
  const totalEmAberto = emAberto.reduce((total, m) => total + m.valorCentavos, 0);

  return (
    <Stack gap="lg">
      <Stack gap="sm">
        <Group justify="space-between" align="baseline">
          <Title order={3}>Em aberto</Title>
          {emAberto.length > 0 && <Text fw={600}>Total: {formatarMoeda(totalEmAberto)}</Text>}
        </Group>
        {emAberto.length === 0 ? (
          <Text c="dimmed">Tudo em dia. Obrigado!</Text>
        ) : (
          emAberto.map((mensalidade) => (
            <CartaoMensalidade
              key={mensalidade.id}
              mensalidade={mensalidade}
              mostrarAluno={variosAlunos}
            />
          ))
        )}
      </Stack>

      {pagas.length > 0 && (
        <Stack gap="sm">
          <Title order={3}>Pagas</Title>
          {pagas.map((mensalidade) => (
            <CartaoMensalidade
              key={mensalidade.id}
              mensalidade={mensalidade}
              mostrarAluno={variosAlunos}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

function CartaoMensalidade({
  mensalidade,
  mostrarAluno,
}: {
  mensalidade: MensalidadeDoPortal;
  mostrarAluno: boolean;
}) {
  const situacao = situacoes[mensalidade.situacao];
  const paga = mensalidade.situacao === 'paga';

  return (
    <Card withBorder padding="md">
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <div>
            <Text fw={600}>{mensalidade.descricao}</Text>
            {mostrarAluno && (
              <Text size="sm" c="dimmed">
                {mensalidade.alunoNome}
              </Text>
            )}
          </div>
          <Badge className={classes.badge} color={situacao.cor} variant="light">
            {situacao.rotulo}
          </Badge>
        </Group>
        <Group justify="space-between" align="baseline">
          <Text size="lg" fw={700}>
            {formatarMoeda(mensalidade.valorCentavos)}
          </Text>
          <Text size="sm" c="dimmed">
            {paga && mensalidade.pagoEm
              ? `Paga em ${formatarData(mensalidade.pagoEm)}`
              : `Vence em ${formatarData(mensalidade.vencimento)}`}
          </Text>
        </Group>
        {!paga && (
          <Stack gap={4}>
            <Button disabled fullWidth leftSection={<IconQrcode size={18} />}>
              Pagar
            </Button>
            <Text size="xs" c="dimmed" ta="center">
              Em breve: pagamento por Pix
            </Text>
          </Stack>
        )}
      </Stack>
    </Card>
  );
}
