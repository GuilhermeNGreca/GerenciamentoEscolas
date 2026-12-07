import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Avisos' };

export default function PortalAvisosPage() {
  return (
    <EmConstrucao
      titulo="Avisos"
      descricao="Aqui você vai ver os avisos da escola e das suas turmas."
    />
  );
}
