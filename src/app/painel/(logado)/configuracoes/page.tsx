import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Configurações' };

export default function ConfiguracoesPage() {
  return (
    <EmConstrucao
      titulo="Configurações"
      descricao="Aqui você vai ajustar os dados da escola, planos e modalidades."
    />
  );
}
