'use client';

import { AppShell, Burger, Button, Group, NavLink, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconCalendarEvent,
  IconCash,
  IconHome,
  IconLogout,
  IconSettings,
  IconSpeakerphone,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { sairDoPainel } from '@/features/auth/actions';

import classes from './PainelShell.module.css';

const links = [
  { href: '/painel', rotulo: 'Início', Icone: IconHome },
  { href: '/painel/alunos', rotulo: 'Alunos', Icone: IconUsers },
  { href: '/painel/turmas', rotulo: 'Turmas', Icone: IconCalendarEvent },
  { href: '/painel/financeiro', rotulo: 'Financeiro', Icone: IconCash },
  { href: '/painel/leads', rotulo: 'Leads', Icone: IconUserPlus },
  { href: '/painel/avisos', rotulo: 'Avisos', Icone: IconSpeakerphone },
  { href: '/painel/configuracoes', rotulo: 'Configurações', Icone: IconSettings },
] as const;

function estaAtivo(pathname: string, href: string): boolean {
  if (href === '/painel') {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

type PainelShellProps = {
  nomeEscola: string;
  nomeUsuario: string;
  children: React.ReactNode;
};

export function PainelShell({ nomeEscola, nomeUsuario, children }: PainelShellProps) {
  const [menuAberto, { toggle, close }] = useDisclosure();
  const pathname = usePathname();

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !menuAberto } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" gap="sm" wrap="nowrap">
          <Burger
            opened={menuAberto}
            onClick={toggle}
            hiddenFrom="sm"
            size="sm"
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
          />
          <Text className={classes.marca} truncate>
            {nomeEscola}
          </Text>
          <Group gap="xs" ml="auto" wrap="nowrap">
            <Text size="sm" c="dimmed" visibleFrom="sm">
              {nomeUsuario}
            </Text>
            <form action={sairDoPainel}>
              <Button
                type="submit"
                variant="subtle"
                color="gray"
                size="compact-sm"
                leftSection={<IconLogout size={16} />}
              >
                Sair
              </Button>
            </form>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" aria-label="Menu principal">
        {links.map(({ href, rotulo, Icone }) => {
          const ativo = estaAtivo(pathname, href);
          return (
            <NavLink
              key={href}
              component={Link}
              href={href}
              label={rotulo}
              leftSection={<Icone size={18} stroke={1.5} />}
              active={ativo}
              aria-current={ativo ? 'page' : undefined}
              onClick={close}
              className={classes.navLink}
            />
          );
        })}
      </AppShell.Navbar>

      <AppShell.Main className={classes.main}>{children}</AppShell.Main>
    </AppShell>
  );
}
