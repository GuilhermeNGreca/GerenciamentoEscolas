import { redirect } from 'next/navigation';

import { PortalShell } from '@/components/layout/PortalShell';
import { obterEscolaDoPortalAtual } from '@/lib/auth/sessao';

export default async function PortalLogadoLayout({ children }: LayoutProps<'/portal'>) {
  // O proxy.ts já barra quem não tem vínculo; aqui é a segunda verificação, no servidor.
  const escola = await obterEscolaDoPortalAtual();
  if (!escola) {
    redirect('/portal/entrar');
  }

  return <PortalShell nomeEscola={escola.nome}>{children}</PortalShell>;
}
