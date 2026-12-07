import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Turmas' };

export default function TurmasPage() {
  return (
    <EmConstrucao
      titulo="Turmas"
      descricao="Aqui você vai organizar turmas, horários e professores."
    />
  );
}
