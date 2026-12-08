import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { EntrarComCodigoForm } from '@/features/auth/components/EntrarComCodigoForm';
import { SemAcesso } from '@/features/auth/components/SemAcesso';
import { TelaDeEntrada } from '@/features/auth/components/TelaDeEntrada';
import { obterAmbiente } from '@/lib/ambiente';
import { destinoSeguro } from '@/lib/auth/destino';
import { obterUsuarioAtual, temAcessoAoPortal } from '@/lib/auth/sessao';

export const metadata: Metadata = { title: 'Entrar' };

const DICAS = {
  desenvolvimento: 'Ambiente local: o código aparece no terminal do `pnpm dev`.',
  homologacao: 'Ambiente de testes: não sai SMS; o código aparece nos registros (Logs) da Vercel.',
  producao: undefined,
} as const;
const DICA_LOCAL = DICAS[obterAmbiente()];

export default async function PortalEntrarPage({ searchParams }: PageProps<'/portal/entrar'>) {
  const { proxima } = await searchParams;
  const proximaPagina = typeof proxima === 'string' ? proxima : undefined;

  const usuario = await obterUsuarioAtual();
  if (usuario && (await temAcessoAoPortal())) {
    redirect(destinoSeguro(proximaPagina, '/portal'));
  }

  return (
    <TelaDeEntrada
      titulo="Portal do aluno"
      subtitulo="Informe o celular cadastrado na escola e enviaremos um código de acesso."
    >
      {usuario ? (
        <SemAcesso area="portal" />
      ) : (
        <EntrarComCodigoForm tipo="telefone" proxima={proximaPagina} dica={DICA_LOCAL} />
      )}
    </TelaDeEntrada>
  );
}
