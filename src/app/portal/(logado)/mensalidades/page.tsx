import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Mensalidades' };

export default function MensalidadesPage() {
  return (
    <EmConstrucao
      titulo="Mensalidades"
      descricao="Aqui você vai ver as mensalidades, os valores e os vencimentos."
    />
  );
}
