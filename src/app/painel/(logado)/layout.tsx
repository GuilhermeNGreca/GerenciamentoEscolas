import { redirect } from 'next/navigation';

import { PainelShell } from '@/components/layout/PainelShell';
import { contarLeadsNovos } from '@/features/leads/queries';
import { consultarComoUsuario, obterEscolaAtual } from '@/lib/auth/sessao';

export default async function PainelLogadoLayout({ children }: LayoutProps<'/painel'>) {
  // O proxy.ts já barra quem não é membro; aqui é a segunda verificação, no servidor.
  const escolaAtual = await obterEscolaAtual();
  if (!escolaAtual) {
    redirect('/painel/entrar');
  }

  // O professor não vê leads (o RLS também bloquearia a contagem).
  const leadsNovos =
    escolaAtual.papel === 'professor'
      ? 0
      : await consultarComoUsuario((tx) => contarLeadsNovos(tx, escolaAtual.escola.id));

  return (
    <PainelShell
      leadsNovos={leadsNovos}
      papel={escolaAtual.papel}
      nomeEscola={escolaAtual.escola.nome}
      nomeUsuario={escolaAtual.nomeMembro}
    >
      {children}
    </PainelShell>
  );
}
