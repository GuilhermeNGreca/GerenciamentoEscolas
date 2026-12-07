import { Container, Stack, Text, Title } from '@mantine/core';

export default function EscolaNaoEncontrada() {
  return (
    <Container size="sm" py="xl">
      <Stack gap="sm" align="center" ta="center">
        <Title order={1}>Escola não encontrada</Title>
        <Text c="dimmed">Confira o endereço que você recebeu da escola.</Text>
      </Stack>
    </Container>
  );
}
