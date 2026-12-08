import { Stack, Title } from '@mantine/core';

import { ConfiguracoesAbas } from '@/components/layout/ConfiguracoesAbas';
import { exigirPapel } from '@/lib/auth/sessao';

export default async function ConfiguracoesLayout({
  children,
}: LayoutProps<'/painel/configuracoes'>) {
  const { papel } = await exigirPapel(['dono', 'gestor']);
  return (
    <Stack gap="md">
      <Title order={2}>Configurações</Title>
      <ConfiguracoesAbas mostrarEquipe={papel === 'dono'} />
      {children}
    </Stack>
  );
}
