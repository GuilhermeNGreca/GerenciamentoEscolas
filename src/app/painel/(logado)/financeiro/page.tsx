import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Financeiro' };

export default function FinanceiroPage() {
  return (
    <EmConstrucao
      titulo="Financeiro"
      descricao="Aqui você vai acompanhar mensalidades, pagamentos e inadimplência."
    />
  );
}
