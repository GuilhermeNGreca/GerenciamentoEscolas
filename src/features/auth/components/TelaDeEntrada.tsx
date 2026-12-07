import { Center, Container, Paper, Stack, Text, Title } from '@mantine/core';

type TelaDeEntradaProps = {
  titulo: string;
  subtitulo: string;
  children: React.ReactNode;
};

export function TelaDeEntrada({ titulo, subtitulo, children }: TelaDeEntradaProps) {
  return (
    <Center mih="100dvh" bg="gray.0" px="md">
      <Container size={420} w="100%" px={0}>
        <Paper withBorder p="lg">
          <Stack gap="lg">
            <Stack gap={4}>
              <Title order={2}>{titulo}</Title>
              <Text c="dimmed" size="sm">
                {subtitulo}
              </Text>
            </Stack>
            {children}
          </Stack>
        </Paper>
      </Container>
    </Center>
  );
}
