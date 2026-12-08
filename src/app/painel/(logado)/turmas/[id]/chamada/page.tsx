import { Alert, Anchor, Stack, Text, Title } from '@mantine/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';

import { ChamadaForm } from '@/features/presencas/components/ChamadaForm';
import { EscolhaDaData } from '@/features/presencas/components/EscolhaDaData';
import { obterChamada } from '@/features/presencas/queries';
import {
  datasDeAulaRecentes,
  motivoParaBloquearChamada,
  rotuloDaAula,
  temAulaNoDia,
} from '@/features/presencas/regras';
import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { ehDataValida, hojeEmSaoPaulo } from '@/lib/datas';

export const metadata: Metadata = { title: 'Chamada' };

export default async function ChamadaPage({
  params,
  searchParams,
}: PageProps<'/painel/turmas/[id]/chamada'>) {
  const { escola, papel } = await exigirPapel(['dono', 'gestor', 'professor']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const hoje = hojeEmSaoPaulo();
  const { data: dataParam } = await searchParams;
  const data = typeof dataParam === 'string' && ehDataValida(dataParam) ? dataParam : hoje;

  // Professor de outra turma recebe null pelo RLS.
  const chamada = await consultarComoUsuario((tx) => obterChamada(tx, escola.id, id, data));
  if (!chamada) notFound();

  const bloqueio = chamada.turma.ativa
    ? motivoParaBloquearChamada(papel, data, hoje)
    : 'Esta turma está inativa.';
  const { diasDeAula } = chamada.turma;

  return (
    <Stack gap="md">
      <Stack gap={2}>
        <Anchor href={`/painel/turmas/${id}`} size="sm">
          ← {chamada.turma.nome}
        </Anchor>
        <Title order={2}>Chamada · {rotuloDaAula(data)}</Title>
      </Stack>
      <EscolhaDaData
        turmaId={id}
        data={data}
        hoje={hoje}
        recentes={datasDeAulaRecentes(diasDeAula, hoje)}
      />
      {diasDeAula.length === 0 ? (
        <Text size="sm" c="dimmed">
          A turma ainda não tem horários cadastrados.
        </Text>
      ) : (
        !temAulaNoDia(diasDeAula, data) && (
          <Alert color="blue">
            Esta turma não tem aula neste dia da semana. Se for reposição ou aula extra, pode fazer
            a chamada normalmente.
          </Alert>
        )
      )}
      <ChamadaForm key={data} chamada={chamada} bloqueio={bloqueio} />
    </Stack>
  );
}
