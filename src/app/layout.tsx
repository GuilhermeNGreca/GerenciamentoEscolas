import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import '@/theme/global.css';

import { ColorSchemeScript, MantineProvider, mantineHtmlProps } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import type { Metadata } from 'next';

import { DatesLocaleProvider } from '@/components/layout/DatesLocaleProvider';
import { classeComFaixa, FaixaDeTeste } from '@/components/layout/FaixaDeTeste';
import { obterAmbiente } from '@/lib/ambiente';
import { theme } from '@/theme/theme';

export const metadata: Metadata = {
  title: { default: 'Gestão de Escolas', template: '%s · Gestão de Escolas' },
  description: 'Gestão de alunos, turmas e mensalidades para escolas de atividades físicas.',
  ...(obterAmbiente() === 'homologacao' && { robots: { index: false, follow: false } }),
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const homologacao = obterAmbiente() === 'homologacao';
  return (
    <html lang="pt-BR" {...mantineHtmlProps} className={homologacao ? classeComFaixa : undefined}>
      <head>
        <ColorSchemeScript />
      </head>
      <body>
        <MantineProvider theme={theme}>
          {homologacao && <FaixaDeTeste />}
          <Notifications />
          <DatesLocaleProvider>{children}</DatesLocaleProvider>
        </MantineProvider>
      </body>
    </html>
  );
}
