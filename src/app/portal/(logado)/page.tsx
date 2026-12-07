import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Início' };

export default function PortalInicioPage() {
  return (
    <EmConstrucao
      titulo="Início"
      descricao="Aqui você vai ver um resumo do cadastro e dos próximos vencimentos."
    />
  );
}
