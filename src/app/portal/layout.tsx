import { PortalShell } from '@/components/layout/PortalShell';

// Nome fictício até o portal ler a escola do aluno logado (Etapa 6).
const NOME_ESCOLA_FICTICIO = 'Escola Ginga';

export default function PortalLayout({ children }: LayoutProps<'/portal'>) {
  return <PortalShell nomeEscola={NOME_ESCOLA_FICTICIO}>{children}</PortalShell>;
}
