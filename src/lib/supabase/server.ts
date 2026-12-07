import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { obterConfigPublicaSupabase } from './env';

/**
 * Cliente do Supabase para Server Components, Server Actions e Route Handlers.
 * Usa a chave anon + a sessão do usuário (cookies), então respeita o RLS.
 * Crie um por requisição.
 */
export async function criarClienteServidor() {
  const { url, chaveAnon } = obterConfigPublicaSupabase();
  const cookieStore = await cookies();

  return createServerClient(url, chaveAnon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesParaDefinir) {
        try {
          for (const { name, value, options } of cookiesParaDefinir) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components não podem gravar cookies; o proxy.ts renova a sessão nesses casos.
        }
      },
    },
  });
}
