import { eq } from 'drizzle-orm';
import { authUsers } from 'drizzle-orm/supabase';

import { db } from '@/db/client';
import { codigoDoErro, ErroDeNegocio } from '@/lib/erros';
import { criarClienteAdmin } from '@/lib/supabase/admin';
import { celularParaAuth } from '@/lib/validacao';

/** Assinatura usada pelas regras de cadastro (permite trocar por um fake nos testes). */
export type GarantirContaDoPortal = (celular: string) => Promise<string>;

async function buscarContaPorCelular(telefoneAuth: string): Promise<string | null> {
  const [conta] = await db
    .select({ id: authUsers.id })
    .from(authUsers)
    .where(eq(authUsers.phone, telefoneAuth))
    .limit(1);
  return conta?.id ?? null;
}

/**
 * Devolve o id da conta do Supabase Auth ligada ao celular, criando-a se não existir.
 * É o que permite a um responsável (ou aluno adulto) cadastrado pelo painel entrar no portal:
 * o login do portal não cria contas sozinho, para não revelar quem é cadastrado.
 *
 * A mesma pessoa pode ser responsável em mais de uma escola: a conta é uma só, ligada a cada
 * cadastro pelo user_id.
 */
export const garantirContaDoPortal: GarantirContaDoPortal = async (celular) => {
  const telefoneAuth = celularParaAuth(celular);
  const existente = await buscarContaPorCelular(telefoneAuth);
  if (existente) {
    return existente;
  }

  const { data, error } = await criarClienteAdmin().auth.admin.createUser({
    phone: telefoneAuth,
    phone_confirm: true,
  });
  if (data.user) {
    return data.user.id;
  }
  // Duas criações ao mesmo tempo para o mesmo celular: a outra venceu.
  if (error?.code === 'phone_exists') {
    const criadaAgora = await buscarContaPorCelular(telefoneAuth);
    if (criadaAgora) return criadaAgora;
  }
  console.error('Falha ao criar a conta do portal:', codigoDoErro(error));
  throw new ErroDeNegocio('Não foi possível liberar o acesso ao portal. Tente novamente.');
};
