import { redirect } from 'next/navigation';

import { PainelShell } from '@/components/layout/PainelShell';
import { obterEscolaAtual } from '@/lib/auth/sessao';

export default async function PainelLogadoLayout({ children }: LayoutProps<'/painel'>) {
  // O proxy.ts já barra quem não é membro; aqui é a segunda verificação, no servidor.
  const escolaAtual = await obterEscolaAtual();
  if (!escolaAtual) {
    redirect('/painel/entrar');
  }

  return (
    <PainelShell
      papel={escolaAtual.papel}
      nomeEscola={escolaAtual.escola.nome}
      nomeUsuario={escolaAtual.nomeMembro}
    >
      {children}
    </PainelShell>
  );
}
