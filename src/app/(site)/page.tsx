import { Anchor, Button, Container, Stack, Text, Title } from '@mantine/core';

export default function LandingPage() {
  return (
    <Container size="sm" py={{ base: 48, sm: 96 }}>
      <Stack align="center" gap="lg" ta="center">
        <Title order={1}>Gestão simples para a sua escola de dança, esporte ou luta</Title>
        <Text size="lg" c="dimmed">
          Alunos, turmas, mensalidades e matrículas num só lugar. Sem planilha e sem perder mensagem
          no WhatsApp.
        </Text>
        {/* component="a" porque um Server Component não pode passar o next/link como prop. */}
        <Button component="a" href="/cadastro" size="lg">
          Criar minha escola
        </Button>
        <Text size="sm">
          Já tem conta?{' '}
          <Anchor href="/painel" size="sm">
            Entrar no painel
          </Anchor>
        </Text>
      </Stack>
    </Container>
  );
}
