'use client';

import { Tabs } from '@mantine/core';
import { usePathname, useRouter } from 'next/navigation';

const ABAS = [
  { valor: 'escola', rotulo: 'Escola' },
  { valor: 'planos', rotulo: 'Planos' },
  { valor: 'modalidades', rotulo: 'Modalidades' },
  { valor: 'equipe', rotulo: 'Equipe' },
] as const;

/** Abas das configurações; cada uma é uma página própria. A equipe é só do dono. */
export function ConfiguracoesAbas({ mostrarEquipe }: { mostrarEquipe: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const atual = pathname.split('/')[3] ?? 'escola';
  const abas = ABAS.filter((a) => a.valor !== 'equipe' || mostrarEquipe);

  return (
    <Tabs
      value={atual}
      onChange={(valor) => valor && router.push(`/painel/configuracoes/${valor}`)}
    >
      <Tabs.List>
        {abas.map((aba) => (
          <Tabs.Tab key={aba.valor} value={aba.valor} px="xs">
            {aba.rotulo}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </Tabs>
  );
}
