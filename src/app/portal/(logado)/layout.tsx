import { redirect } from 'next/navigation';

import { PortalShell } from '@/components/layout/PortalShell';
import { temAcessoAoPortal } from '@/lib/auth/sessao';

// Nome fictício até o portal ler a escola do aluno logado (Etapa 6).
const NOME_ESCOLA_FICTICIO = 'Escola Ginga';

export default async function PortalLogadoLayout({ children }: LayoutProps<'/portal'>) {
  if (!(await temAcessoAoPortal())) {
    redirect('/portal/entrar');
  }

  return <PortalShell nomeEscola={NOME_ESCOLA_FICTICIO}>{children}</PortalShell>;
}
