'use client';

import { Alert, Anchor, Button, Group, PinInput, Stack, Text, TextInput } from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { IconAlertCircle, IconMail } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import {
  confirmarEmailDoCadastro,
  enviarCodigoDeCadastro,
  enviarCodigoPorEmail,
  enviarCodigoPorTelefone,
  entrarComCodigoDoEmail,
  entrarComCodigoDoTelefone,
  type ResultadoAcao,
} from '@/features/auth/actions';
import { emailSchema, telefoneSchema } from '@/features/auth/schema';

type EntrarComCodigoFormProps = {
  tipo: 'email' | 'telefone';
  proxima?: string;
  /** Dica mostrada abaixo do formulário (ex.: onde ver o código no ambiente local). */
  dica?: React.ReactNode;
  /** Cadastro de escola nova: cria a conta e, confirmado o e-mail, segue para os dados da escola. */
  cadastro?: boolean;
  /**
   * Login por link (LOGIN_POR_EMAIL=link, homologação): depois do envio, pede para abrir o link
   * do e-mail em vez de digitar o código. Só vale para e-mail.
   */
  porLink?: boolean;
};

const textos = {
  email: {
    rotulo: 'E-mail',
    placeholder: 'voce@escola.com.br',
    tipoInput: 'email',
    inputMode: 'email',
    enviadoPara: 'o e-mail',
    trocar: 'Usar outro e-mail',
  },
  telefone: {
    rotulo: 'Celular com DDD',
    placeholder: '(35) 99999-0001',
    tipoInput: 'tel',
    inputMode: 'tel',
    enviadoPara: 'o celular',
    trocar: 'Usar outro número',
  },
} as const;

export function EntrarComCodigoForm({
  tipo,
  proxima,
  dica,
  cadastro = false,
  porLink = false,
}: EntrarComCodigoFormProps) {
  const texto = textos[tipo];
  const link = porLink && tipo === 'email';
  const [etapa, setEtapa] = useState<'identificacao' | 'codigo' | 'link'>('identificacao');
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  const form = useForm<Record<string, string>>({
    mode: 'uncontrolled',
    initialValues: { [tipo]: '' },
    validate: schemaResolver(tipo === 'email' ? emailSchema : telefoneSchema, { sync: true }),
  });

  const identificador = () => form.getValues()[tipo] ?? '';

  function tratar(resultado: ResultadoAcao | undefined, aoDarCerto?: () => void) {
    // Quando o login dá certo, a server action redireciona e não devolve resultado.
    if (!resultado) return;
    if (resultado.ok) {
      setErro(null);
      aoDarCerto?.();
    } else {
      setErro(resultado.erro);
    }
  }

  function enviarCodigo() {
    setAviso(null);
    iniciarTransicao(async () => {
      const dados = { [tipo]: identificador() };
      const resultado = cadastro
        ? await enviarCodigoDeCadastro(dados)
        : tipo === 'email'
          ? await enviarCodigoPorEmail(dados, proxima)
          : await enviarCodigoPorTelefone(dados);
      tratar(resultado, () => {
        setCodigo('');
        if (link) {
          setEtapa('link');
          setAviso(
            cadastro
              ? 'Enviamos um link para o seu e-mail.'
              : 'Se o e-mail estiver cadastrado, enviamos um link para ele.',
          );
          return;
        }
        setEtapa('codigo');
        setAviso(
          cadastro
            ? 'Enviamos um código de 6 números para o seu e-mail.'
            : `Se ${texto.enviadoPara} estiver cadastrado, você vai receber um código de 6 números.`,
        );
      });
    });
  }

  function entrar(codigoDigitado: string) {
    iniciarTransicao(async () => {
      const dados = { [tipo]: identificador(), codigo: codigoDigitado, proxima };
      const resultado = cadastro
        ? await confirmarEmailDoCadastro(dados)
        : tipo === 'email'
          ? await entrarComCodigoDoEmail(dados)
          : await entrarComCodigoDoTelefone(dados);
      tratar(resultado);
    });
  }

  return (
    <Stack gap="md">
      {erro && (
        <Alert color="red" icon={<IconAlertCircle size={18} />} role="alert">
          {erro}
        </Alert>
      )}

      {etapa === 'identificacao' ? (
        <form onSubmit={form.onSubmit(enviarCodigo)} noValidate>
          <Stack gap="md">
            <TextInput
              label={texto.rotulo}
              placeholder={texto.placeholder}
              type={texto.tipoInput}
              inputMode={texto.inputMode}
              autoComplete={tipo === 'email' ? 'email' : 'tel'}
              autoFocus
              key={form.key(tipo)}
              {...form.getInputProps(tipo)}
            />
            <Button type="submit" loading={pendente} fullWidth>
              {link ? 'Enviar link' : 'Enviar código'}
            </Button>
          </Stack>
        </form>
      ) : etapa === 'link' ? (
        <Stack gap="md">
          <Alert color="teal" icon={<IconMail size={18} />} title={aviso ?? undefined}>
            Abra o e-mail <strong>neste mesmo aparelho e navegador</strong> e toque no link para
            {cadastro ? ' continuar o cadastro' : ' entrar'}. Se não chegar em alguns minutos, olhe
            o spam.
          </Alert>
          <Group justify="space-between">
            <Anchor
              component="button"
              type="button"
              size="sm"
              onClick={() => setEtapa('identificacao')}
            >
              {texto.trocar}
            </Anchor>
            <Anchor
              component="button"
              type="button"
              size="sm"
              onClick={enviarCodigo}
              disabled={pendente}
            >
              Reenviar link
            </Anchor>
          </Group>
        </Stack>
      ) : (
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            entrar(codigo);
          }}
        >
          <Stack gap="md">
            {aviso && (
              <Text size="sm" c="dimmed">
                {aviso}
              </Text>
            )}
            <Stack gap={6}>
              <Text size="sm" fw={500}>
                Código de acesso
              </Text>
              <PinInput
                length={6}
                type="number"
                oneTimeCode
                autoFocus
                value={codigo}
                onChange={setCodigo}
                onComplete={entrar}
                aria-label="Código de acesso"
              />
            </Stack>
            <Button type="submit" loading={pendente} disabled={codigo.length !== 6} fullWidth>
              {cadastro ? 'Continuar' : 'Entrar'}
            </Button>
            <Group justify="space-between">
              <Anchor
                component="button"
                type="button"
                size="sm"
                onClick={() => setEtapa('identificacao')}
              >
                {texto.trocar}
              </Anchor>
              <Anchor
                component="button"
                type="button"
                size="sm"
                onClick={enviarCodigo}
                disabled={pendente}
              >
                Reenviar código
              </Anchor>
            </Group>
          </Stack>
        </form>
      )}

      {dica && (
        <Text size="xs" c="dimmed">
          {dica}
        </Text>
      )}
    </Stack>
  );
}
