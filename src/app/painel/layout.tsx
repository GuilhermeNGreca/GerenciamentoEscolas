import type { Metadata, Viewport } from 'next';

import { RegistroServiceWorker } from '@/components/layout/RegistroServiceWorker';
import { COR_TEMA_PWA } from '@/theme/theme';

// Metadados de PWA só no /painel: o portal (e o site) não oferecem instalação.
export const metadata: Metadata = {
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Painel', statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: COR_TEMA_PWA,
};

export default function PainelLayout({ children }: LayoutProps<'/painel'>) {
  return <RegistroServiceWorker>{children}</RegistroServiceWorker>;
}
