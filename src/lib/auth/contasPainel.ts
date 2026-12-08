import { inArray, sql } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';

import { db } from '@/db/client';
import { codigoDoErro, ErroDeNegocio } from '@/lib/erros';
import { criarClienteAdmin } from '@/lib/supabase/admin';

/** Assinatura usada pelas regras da equipe (permite trocar por um fake nos testes). */
export type GarantirContaDoPainel = (email: string) => Promise<string>;

async function buscarContaPorEmail(email: string): Promise<string | null> {
  const [conta] = await db
    .select({ id: authUsers.id })
    .from(authUsers)
    .where(sql`lower(${authUsers.email}) = ${email}`)
    .limit(1);
  return conta?.id ?? null;
}

/**
 * Devolve o id da conta do Supabase Auth com o e-mail (já em minúsculas), criando-a se não existir.
 * O login do painel não cria contas sozinho: quem entra na equipe ganha a conta aqui e passa a
 * receber o código por e-mail em /painel/entrar.
 */
export const garantirContaDoPainel: GarantirContaDoPainel = async (email) => {
  const existente = await buscarContaPorEmail(email);
  if (existente) return existente;

  const { data, error } = await criarClienteAdmin().auth.admin.createUser({
    email,
    email_confirm: true,
  });
  if (data.user) return data.user.id;
  // Duas criações ao mesmo tempo para o mesmo e-mail: a outra venceu.
  if (error?.code === 'email_exists') {
    const criadaAgora = await buscarContaPorEmail(email);
    if (criadaAgora) return criadaAgora;
  }
  console.error('Falha ao criar a conta do painel:', codigoDoErro(error));
  throw new ErroDeNegocio('Não foi possível criar o acesso. Tente novamente.');
};

/**
 * E-mail de login de cada conta. Lê auth.users fora do RLS: use só com ids que o usuário já pode
 * ver (os membros da escola dele).
 */
export async function emailsDasContas(userIds: string[]): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};
  const contas = await db
    .select({ id: authUsers.id, email: authUsers.email })
    .from(authUsers)
    .where(inArray(authUsers.id, userIds));
  return Object.fromEntries(contas.flatMap((c) => (c.email ? [[c.id, c.email]] : [])));
}
