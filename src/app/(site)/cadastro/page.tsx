import { Alert, Button, Stack } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { sairDoPainel } from '@/features/auth/actions';
import { EntrarComCodigoForm } from '@/features/auth/components/EntrarComCodigoForm';
import { LinkInvalidoAviso } from '@/features/auth/components/LinkInvalidoAviso';
import { TelaDeEntrada } from '@/features/auth/components/TelaDeEntrada';
import { NovaEscolaForm } from '@/features/escolas/components/NovaEscolaForm';
import { loginPorLink } from '@/lib/auth/loginPorEmail';
import { obterEscolaAtual, obterUsuarioAtual } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Cadastre sua escola', robots: { index: false } };

const DICA_LOCAL =
  process.env.NODE_ENV === 'development'
    ? 'Ambiente local: o e-mail com o código chega no Mailpit (http://127.0.0.1:54324).'
    : undefined;

export default async function CadastroPage({ searchParams }: PageProps<'/cadastro'>) {
  const { erro } = await searchParams;
  const usuario = await obterUsuarioAtual();
  if (usuario && (await obterEscolaAtual())) redirect('/painel');

  // Passo 1: confirmar o e-mail (cria a conta).
  if (!usuario) {
    return (
      <TelaDeEntrada
        titulo="Cadastre sua escola"
        subtitulo="Comece pelo seu e-mail: é com ele que você vai entrar no painel."
      >
        <Stack gap="md">
          {erro === 'link' && <LinkInvalidoAviso />}
          <EntrarComCodigoForm tipo="email" cadastro porLink={loginPorLink()} dica={DICA_LOCAL} />
        </Stack>
      </TelaDeEntrada>
    );
  }

  // Conta do portal (entrou pelo celular): o painel usa e-mail.
  if (!usuario.email) {
    return (
      <TelaDeEntrada titulo="Cadastre sua escola" subtitulo="O painel da escola usa e-mail.">
        <Stack gap="md">
          <Alert color="yellow">
            Você entrou com o celular, pelo portal. Saia e comece o cadastro com o seu e-mail.
          </Alert>
          <form action={sairDoPainel}>
            <Button
              type="submit"
              variant="default"
              fullWidth
              leftSection={<IconLogout size={16} />}
            >
              Sair
            </Button>
          </form>
        </Stack>
      </TelaDeEntrada>
    );
  }

  // Passo 2: dados da escola.
  return (
    <TelaDeEntrada
      titulo="Dados da escola"
      subtitulo={`E-mail confirmado: ${usuario.email}. Falta pouco.`}
    >
      <NovaEscolaForm enderecoDoSite={process.env.NEXT_PUBLIC_APP_URL ?? ''} />
    </TelaDeEntrada>
  );
}
