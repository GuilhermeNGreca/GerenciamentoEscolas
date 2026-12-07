import {
  Badge,
  Button,
  Container,
  Group,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconBrandWhatsapp, IconCalendarEvent, IconMapPin } from '@tabler/icons-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { db } from '@/db/client';
import { PedidoAulaForm } from '@/features/leads/components/PedidoAulaForm';
import { obterMiniSite } from '@/features/leads/miniSite';
import { linkWhatsApp } from '@/features/leads/regras';
import { formatarFaixaEtaria, formatarHorarios } from '@/features/turmas/horarios';

const carregarMiniSite = cache((slug: string) => db.transaction((tx) => obterMiniSite(tx, slug)));

export async function generateMetadata({ params }: PageProps<'/e/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const site = await carregarMiniSite(slug);
  return {
    title: site ? `${site.escola.nome} · Aula experimental` : 'Escola não encontrada',
    // Fora dos buscadores até a escola decidir publicar o mini-site.
    robots: { index: false, follow: false },
  };
}

export default async function MiniSitePage({ params, searchParams }: PageProps<'/e/[slug]'>) {
  const { slug } = await params;
  const site = await carregarMiniSite(slug);
  if (!site) notFound();

  const { turma } = await searchParams;
  const turmas = site.modalidades.flatMap((m) =>
    m.turmas.map((t) => ({ value: t.id, label: `${m.nome} · ${t.nome}` })),
  );
  const turmaInicial =
    typeof turma === 'string' && turmas.some((t) => t.value === turma) ? turma : '';
  const { escola } = site;
  const local = [escola.cidade, escola.uf].filter(Boolean).join(' - ');

  return (
    <Container size="sm" py="xl" px="md">
      <Stack gap="xl">
        <Stack gap="xs">
          <Title order={1}>{escola.nome}</Title>
          {local && (
            <Group gap={6} c="dimmed">
              <IconMapPin size={18} />
              <Text>{local}</Text>
            </Group>
          )}
          {escola.telefone && (
            <Group>
              <Button
                component="a"
                href={linkWhatsApp(
                  escola.telefone,
                  `Olá! Vim pelo site e quero saber mais sobre as aulas da ${escola.nome}.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                variant="light"
                color="green"
                leftSection={<IconBrandWhatsapp size={18} />}
              >
                Falar no WhatsApp
              </Button>
            </Group>
          )}
        </Stack>

        {site.modalidades.length > 0 && (
          <Stack gap="md">
            <Title order={2}>Modalidades e horários</Title>
            {site.modalidades.map((modalidade) => (
              <Paper key={modalidade.id} withBorder p="md">
                <Stack gap="sm">
                  <div>
                    <Title order={3}>{modalidade.nome}</Title>
                    {modalidade.descricao && <Text c="dimmed">{modalidade.descricao}</Text>}
                  </div>
                  {modalidade.turmas.map((t) => {
                    const faixa = formatarFaixaEtaria(t.faixaEtariaMin, t.faixaEtariaMax);
                    return (
                      <Paper key={t.id} withBorder p="sm" bg="gray.0">
                        <Stack gap={6}>
                          <Group justify="space-between" gap="xs">
                            <Text fw={600}>{t.nome}</Text>
                            {t.lotada && (
                              <Badge color="orange" variant="light">
                                Lista de espera
                              </Badge>
                            )}
                          </Group>
                          {faixa && (
                            <Text size="sm" c="dimmed">
                              {faixa}
                            </Text>
                          )}
                          <Group gap={6} wrap="nowrap" align="flex-start">
                            <ThemeIcon variant="transparent" color="gray" size="sm">
                              <IconCalendarEvent size={16} />
                            </ThemeIcon>
                            <Text size="sm">{formatarHorarios(t.horarios)}</Text>
                          </Group>
                          <Group>
                            <Button
                              component="a"
                              href={`/e/${slug}?turma=${t.id}#agendar`}
                              size="xs"
                              variant="light"
                            >
                              Quero experimentar
                            </Button>
                          </Group>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}

        <Paper withBorder p="md" id="agendar">
          <Stack gap="sm">
            <Title order={2}>Agende uma aula experimental</Title>
            <PedidoAulaForm
              key={turmaInicial}
              slug={slug}
              nomeEscola={escola.nome}
              turmas={turmas}
              turmaInicial={turmaInicial}
            />
          </Stack>
        </Paper>
      </Stack>
    </Container>
  );
}
