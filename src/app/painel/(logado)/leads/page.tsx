import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Leads' };

export default function LeadsPage() {
  return (
    <EmConstrucao
      titulo="Leads"
      descricao="Aqui você vai acompanhar os interessados e as aulas experimentais."
    />
  );
}
