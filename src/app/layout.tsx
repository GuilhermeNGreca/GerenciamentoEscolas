import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Gestão de Escolas',
  description: 'Gestão de alunos, turmas e mensalidades para escolas de atividades físicas.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
