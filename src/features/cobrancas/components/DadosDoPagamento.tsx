'use client';

import { Anchor, Button, CopyButton, Group, Stack, Text } from '@mantine/core';
import { IconCheck, IconCopy, IconExternalLink } from '@tabler/icons-react';

import type { EmissaoDaCobranca } from '@/features/cobrancas/types';

import classes from './DadosDoPagamento.module.css';

function BotaoCopiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <CopyButton value={valor}>
      {({ copied, copy }) => (
        <Button
          size="compact-sm"
          variant="light"
          color={copied ? 'teal' : undefined}
          leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          onClick={copy}
        >
          {copied ? 'Copiado' : rotulo}
        </Button>
      )}
    </CopyButton>
  );
}

/** Pix copia e cola ou boleto já emitidos, com os botões de copiar. */
export function DadosDoPagamento({ emissao }: { emissao: EmissaoDaCobranca }) {
  if (emissao.forma === 'pix' && emissao.pixCopiaECola) {
    return (
      <Stack gap={4} className={classes.caixa}>
        <Text size="xs" fw={500}>
          Pix copia e cola
        </Text>
        <Text size="xs" c="dimmed" className={classes.codigo} aria-label="Código Pix">
          {emissao.pixCopiaECola}
        </Text>
        <Group>
          <BotaoCopiar valor={emissao.pixCopiaECola} rotulo="Copiar Pix" />
        </Group>
      </Stack>
    );
  }
  if (emissao.forma === 'boleto' && emissao.boletoUrl) {
    return (
      <Stack gap={4} className={classes.caixa}>
        <Text size="xs" fw={500}>
          Boleto
        </Text>
        {emissao.boletoLinhaDigitavel && (
          <Text size="xs" c="dimmed" className={classes.codigo}>
            {emissao.boletoLinhaDigitavel}
          </Text>
        )}
        <Group gap="xs">
          {emissao.boletoLinhaDigitavel && (
            <BotaoCopiar valor={emissao.boletoLinhaDigitavel} rotulo="Copiar código" />
          )}
          <Anchor href={emissao.boletoUrl} target="_blank" rel="noopener noreferrer" size="sm">
            <Group gap={4} component="span">
              Abrir boleto <IconExternalLink size={14} />
            </Group>
          </Anchor>
        </Group>
      </Stack>
    );
  }
  return null;
}
