import { Badge, Container, Group, Stack, Text, Title } from '@mantine/core';

export default async function MiniSitePage({ params }: PageProps<'/e/[slug]'>) {
  const { slug } = await params;

  return (
    <Container size="sm" py="xl">
      <Stack gap="md">
        <Title order={1}>Mini-site da escola</Title>
        <Text c="dimmed">
          Em breve: apresentação da escola, modalidades, horários e agendamento de aula
          experimental.
        </Text>
        <Group gap="xs">
          <Text>Endereço da escola:</Text>
          <Badge variant="light">{slug}</Badge>
        </Group>
      </Stack>
    </Container>
  );
}
