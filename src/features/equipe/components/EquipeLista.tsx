import { Badge, Group, Paper, Stack, Text } from '@mantine/core';

import type { MembroDaEquipe } from '@/features/equipe/queries';
import { PAPEIS } from '@/features/equipe/rotulos';

import classes from './EquipeLista.module.css';
import { MembroAcoes } from './MembroAcoes';

type EquipeListaProps = {
  membros: MembroDaEquipe[];
  emails: Record<string, string>;
  /** Membro logado: não altera o próprio acesso. */
  membroAtualId: string;
};

export function EquipeLista({ membros, emails, membroAtualId }: EquipeListaProps) {
  return (
    <Stack gap="sm">
      {membros.map((membro) => (
        <Paper key={membro.id} withBorder p="sm" aria-label={`Membro ${membro.nome}`}>
          <Group justify="space-between" wrap="nowrap" align="flex-start" gap="xs">
            <Stack gap={2} className={classes.dados}>
              <Group gap="xs">
                <Text fw={600}>{membro.nome}</Text>
                <Badge color={PAPEIS[membro.papel].cor} variant="light">
                  {PAPEIS[membro.papel].rotulo}
                </Badge>
              </Group>
              {emails[membro.userId] && (
                <Text size="sm" c="dimmed" className={classes.email}>
                  {emails[membro.userId]}
                </Text>
              )}
              {membro.papel === 'professor' && (
                <Text size="sm">
                  {membro.turmas.length === 0
                    ? 'Nenhuma turma ativa'
                    : `Turmas: ${membro.turmas.join(', ')}`}
                </Text>
              )}
            </Stack>
            {membro.papel !== 'dono' && membro.id !== membroAtualId && (
              <MembroAcoes membro={membro} />
            )}
          </Group>
        </Paper>
      ))}
    </Stack>
  );
}
