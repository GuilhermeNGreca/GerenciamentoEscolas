import { PainelShell } from '@/components/layout/PainelShell';

export default function PainelLayout({ children }: LayoutProps<'/painel'>) {
  return <PainelShell>{children}</PainelShell>;
}
