import { Button, Container, Stack, Text, Title } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';

// Página temporária para verificar o Mantine; será substituída pela landing na Etapa 3.
export default function Home() {
  return (
    <Container size="sm" py="xl">
      <Stack gap="md">
        <Title order={1}>Mantine configurado</Title>
        <Text c="dimmed">Tema, fonte Inter e ícones funcionando.</Text>
        <Button leftSection={<IconCheck size={16} />} w="fit-content">
          Botão de teste
        </Button>
      </Stack>
    </Container>
  );
}
