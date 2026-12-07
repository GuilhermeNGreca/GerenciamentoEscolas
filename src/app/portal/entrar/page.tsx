import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Entrar' };

export default function PortalEntrarPage() {
  return (
    <EmConstrucao
      titulo="Entrar"
      descricao="Em breve: acesso com o número de telefone e um código de confirmação."
    />
  );
}
