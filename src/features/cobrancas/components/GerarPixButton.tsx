'use client';

import { Alert, Button, Stack } from '@mantine/core';
import { IconQrcode } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { gerarPixDoPortalAction } from '@/features/cobrancas/actions';

/** No portal: o responsável gera o Pix da mensalidade quando quiser pagar. */
export function GerarPixButton({ cobrancaId }: { cobrancaId: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function gerar() {
    setErro(null);
    iniciarTransicao(async () => {
      const resultado = await gerarPixDoPortalAction({ cobrancaId });
      if (!resultado.ok) setErro(resultado.erro);
    });
  }

  return (
    <Stack gap={4}>
      <Button fullWidth leftSection={<IconQrcode size={18} />} loading={pendente} onClick={gerar}>
        Pagar com Pix
      </Button>
      {erro && (
        <Alert color="yellow" p="xs">
          {erro}
        </Alert>
      )}
    </Stack>
  );
}
