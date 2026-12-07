import type { Metadata } from 'next';

import { EmConstrucao } from '@/components/ui/EmConstrucao';

export const metadata: Metadata = { title: 'Horários' };

export default function HorariosPage() {
  return (
    <EmConstrucao
      titulo="Horários"
      descricao="Aqui você vai ver os dias e horários das suas turmas."
    />
  );
}
