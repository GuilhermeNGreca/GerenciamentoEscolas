import { Alert } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';

/** Mostrado quando o link de login do e-mail não funcionou (/auth/confirmar devolve ?erro=link). */
export function LinkInvalidoAviso() {
  return (
    <Alert color="red" icon={<IconAlertCircle size={18} />} role="alert">
      Não foi possível entrar com esse link. Ele pode ter expirado, já ter sido usado ou ter sido
      aberto em outro aparelho. Peça um novo link e abra no mesmo aparelho.
    </Alert>
  );
}
