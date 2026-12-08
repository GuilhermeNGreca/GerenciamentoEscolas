import { Anchor, Stack, Text } from '@mantine/core';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { EntrarComCodigoForm } from '@/features/auth/components/EntrarComCodigoForm';
import { SemAcesso } from '@/features/auth/components/SemAcesso';
import { TelaDeEntrada } from '@/features/auth/components/TelaDeEntrada';
import { destinoSeguro } from '@/lib/auth/destino';
import { obterEscolaAtual, obterUsuarioAtual } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Entrar no painel' };

const DICA_LOCAL =
  process.env.NODE_ENV === 'development'
    ? 'Ambiente local: o e-mail com o código chega no Mailpit (http://127.0.0.1:54324).'
    : undefined;

export default async function EntrarPainelPage({ searchParams }: PageProps<'/painel/entrar'>) {
  const { proxima } = await searchParams;
  const proximaPagina = typeof proxima === 'string' ? proxima : undefined;

  const usuario = await obterUsuarioAtual();
  if (usuario && (await obterEscolaAtual())) {
    redirect(destinoSeguro(proximaPagina, '/painel'));
  }

  return (
    <TelaDeEntrada
      titulo="Entrar no painel"
      subtitulo="Informe o seu e-mail e enviaremos um código de acesso."
    >
      {usuario ? (
        <SemAcesso area="painel" />
      ) : (
        <Stack gap="md">
          <EntrarComCodigoForm tipo="email" proxima={proximaPagina} dica={DICA_LOCAL} />
          <Text size="sm" ta="center">
            Ainda não tem conta?{' '}
            <Anchor href="/cadastro" size="sm">
              Cadastre sua escola
            </Anchor>
          </Text>
        </Stack>
      )}
    </TelaDeEntrada>
  );
}
