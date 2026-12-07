'use client';

import { AppShell, Container, Group, Text, UnstyledButton } from '@mantine/core';
import { IconBell, IconCalendarTime, IconHome, IconReceipt } from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import classes from './PortalShell.module.css';

const itens = [
  { href: '/portal', rotulo: 'Início', Icone: IconHome },
  { href: '/portal/mensalidades', rotulo: 'Mensalidades', Icone: IconReceipt },
  { href: '/portal/horarios', rotulo: 'Horários', Icone: IconCalendarTime },
  { href: '/portal/avisos', rotulo: 'Avisos', Icone: IconBell },
] as const;

function estaAtivo(pathname: string, href: string): boolean {
  if (href === '/portal') {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

type PortalShellProps = {
  nomeEscola: string;
  children: React.ReactNode;
};

export function PortalShell({ nomeEscola, children }: PortalShellProps) {
  const pathname = usePathname();
  // A tela de login não mostra a navegação inferior.
  const mostrarNavegacao = pathname !== '/portal/entrar';

  return (
    <AppShell
      header={{ height: 56 }}
      footer={mostrarNavegacao ? { height: 64 } : undefined}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md">
          <Text className={classes.nomeEscola} truncate>
            {nomeEscola}
          </Text>
        </Group>
      </AppShell.Header>

      <AppShell.Main className={classes.main}>
        <Container size="sm" p={0}>
          {children}
        </Container>
      </AppShell.Main>

      {mostrarNavegacao && (
        <AppShell.Footer>
          <nav aria-label="Navegação do portal" className={classes.navInferior}>
            {itens.map(({ href, rotulo, Icone }) => {
              const ativo = estaAtivo(pathname, href);
              return (
                <UnstyledButton
                  key={href}
                  component={Link}
                  href={href}
                  className={classes.itemNav}
                  data-active={ativo || undefined}
                  aria-current={ativo ? 'page' : undefined}
                >
                  <Icone size={22} stroke={1.5} />
                  <span>{rotulo}</span>
                </UnstyledButton>
              );
            })}
          </nav>
        </AppShell.Footer>
      )}
    </AppShell>
  );
}
