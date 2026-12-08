'use server';

import type { AuthError } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import type { z } from 'zod';

import { destinoSeguro } from '@/lib/auth/destino';
import { destinoDoLink, enderecoDeConfirmacao, loginPorLink } from '@/lib/auth/loginPorEmail';
import { criarClienteServidor } from '@/lib/supabase/server';

import {
  emailSchema,
  telefoneSchema,
  verificarCodigoEmailSchema,
  verificarCodigoTelefoneSchema,
} from './schema';

export type ResultadoAcao = { ok: true } | { ok: false; erro: string };

function primeiraMensagem(erro: z.ZodError): string {
  return erro.issues[0]?.message ?? 'Dados inválidos.';
}

/**
 * Converte o erro do envio do código numa mensagem segura. Não diz se o e-mail ou telefone está
 * cadastrado (evita descobrir quem é aluno da escola), e nunca registra o dado pessoal no log.
 */
function resultadoDoEnvio(erro: AuthError | null): ResultadoAcao {
  if (!erro) {
    return { ok: true };
  }
  if (erro.code === 'otp_disabled' || erro.code === 'user_not_found') {
    // Cadastro inexistente: responde como sucesso, sem revelar isso.
    return { ok: true };
  }
  if (erro.status === 429 || erro.code?.startsWith('over_')) {
    return { ok: false, erro: 'Muitas tentativas. Aguarde um minuto e tente de novo.' };
  }
  console.error('Falha ao enviar código de acesso:', erro.code ?? erro.status);
  return { ok: false, erro: 'Não foi possível enviar o código. Tente novamente.' };
}

const CODIGO_INVALIDO: ResultadoAcao = { ok: false, erro: 'Código inválido ou expirado.' };

/** Com LOGIN_POR_EMAIL=link, o e-mail traz um link que volta para /auth/confirmar. */
function voltaDoLink(proxima: string) {
  return loginPorLink() ? { emailRedirectTo: enderecoDeConfirmacao(proxima) } : {};
}

export async function enviarCodigoPorEmail(
  entrada: unknown,
  proxima?: unknown,
): Promise<ResultadoAcao> {
  const dados = emailSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: primeiraMensagem(dados.error) };
  }
  const destino = destinoDoLink(typeof proxima === 'string' ? proxima : null);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email: dados.data.email,
    options: { shouldCreateUser: false, ...voltaDoLink(destino) },
  });
  return resultadoDoEnvio(error);
}

export async function entrarComCodigoDoEmail(entrada: unknown): Promise<ResultadoAcao> {
  const dados = verificarCodigoEmailSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: primeiraMensagem(dados.error) };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.verifyOtp({
    email: dados.data.email,
    token: dados.data.codigo,
    type: 'email',
  });
  if (error) {
    return CODIGO_INVALIDO;
  }
  redirect(destinoSeguro(dados.data.proxima, '/painel'));
}

/**
 * Código do cadastro de escola nova: o único fluxo que cria a conta no Supabase Auth. Quem já tem
 * conta recebe o código do mesmo jeito.
 */
export async function enviarCodigoDeCadastro(entrada: unknown): Promise<ResultadoAcao> {
  const dados = emailSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: primeiraMensagem(dados.error) };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email: dados.data.email,
    options: { shouldCreateUser: true, ...voltaDoLink('/cadastro') },
  });
  return resultadoDoEnvio(error);
}

/** Confirma o e-mail do cadastro e segue para os dados da escola. */
export async function confirmarEmailDoCadastro(entrada: unknown): Promise<ResultadoAcao> {
  const dados = verificarCodigoEmailSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: primeiraMensagem(dados.error) };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.verifyOtp({
    email: dados.data.email,
    token: dados.data.codigo,
    type: 'email',
  });
  if (error) {
    return CODIGO_INVALIDO;
  }
  redirect('/cadastro');
}

export async function enviarCodigoPorTelefone(entrada: unknown): Promise<ResultadoAcao> {
  const dados = telefoneSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: primeiraMensagem(dados.error) };
  }
  const supabase = await criarClienteServidor();
  // O Supabase gera o código e chama o hook /api/webhooks/auth/enviar-sms (ver enviarCodigo.ts).
  const { error } = await supabase.auth.signInWithOtp({
    phone: `+${dados.data.telefone}`,
    options: { shouldCreateUser: false },
  });
  return resultadoDoEnvio(error);
}

export async function entrarComCodigoDoTelefone(entrada: unknown): Promise<ResultadoAcao> {
  const dados = verificarCodigoTelefoneSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: primeiraMensagem(dados.error) };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.verifyOtp({
    phone: `+${dados.data.telefone}`,
    token: dados.data.codigo,
    type: 'sms',
  });
  if (error) {
    return CODIGO_INVALIDO;
  }
  redirect(destinoSeguro(dados.data.proxima, '/portal'));
}

async function sair(destino: '/painel/entrar' | '/portal/entrar'): Promise<never> {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect(destino);
}

export async function sairDoPainel(): Promise<never> {
  return sair('/painel/entrar');
}

export async function sairDoPortal(): Promise<never> {
  return sair('/portal/entrar');
}
