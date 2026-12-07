'use client';

import { DatesProvider } from '@mantine/dates';
import 'dayjs/locale/pt-br';

// O locale do dayjs precisa ser carregado no cliente também, por isso este wrapper é client component.
export function DatesLocaleProvider({ children }: { children: React.ReactNode }) {
  return <DatesProvider settings={{ locale: 'pt-br' }}>{children}</DatesProvider>;
}
