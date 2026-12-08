import { Alert, Button, Stack } from '@mantine/core';
import { IconBuildingStore, IconLock, IconLogout } from '@tabler/icons-react';

import { sairDoPainel, sairDoPortal } from '@/features/auth/actions';

type SemAcessoProps = { area: 'painel' | 'portal' };

/** Usuário logado, mas sem vínculo com a área (ex.: responsável tentando abrir o painel). */
export function SemAcesso({ area }: SemAcessoProps) {
  const mensagem =
    area === 'painel'
      ? 'Esta conta não faz parte da equipe de nenhuma escola. Se você é responsável ou aluno, use o portal.'
      : 'Esta conta não está ligada a nenhum aluno ou responsável. Fale com a escola.';

  return (
    <Stack gap="md">
      <Alert color="yellow" icon={<IconLock size={18} />} title="Sem acesso">
        {mensagem}
      </Alert>
      {area === 'painel' && (
        <Button
          component="a"
          href="/cadastro"
          fullWidth
          leftSection={<IconBuildingStore size={16} />}
        >
          Cadastrar minha escola
        </Button>
      )}
      <form action={area === 'painel' ? sairDoPainel : sairDoPortal}>
        <Button type="submit" variant="default" fullWidth leftSection={<IconLogout size={16} />}>
          Sair e entrar com outra conta
        </Button>
      </form>
    </Stack>
  );
}
