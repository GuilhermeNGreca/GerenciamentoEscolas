import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Avisos' };

export default function AvisosPage() {
  return (
    <EmConstrucao
      titulo="Avisos"
      descricao="Aqui você vai enviar avisos para turmas ou para a escola toda."
    />
  );
}
