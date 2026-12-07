import { createClient } from '@supabase/supabase-js';

import { obterConfigPublicaSupabase } from './env';

/**
 * Client do Supabase com a service_role key: ignora o RLS e administra contas.
 * SOMENTE SERVIDOR. A variável não tem o prefixo NEXT_PUBLIC_, então o Next nunca a envia ao
 * navegador; a checagem abaixo impede o uso por engano num componente de cliente.
 */
export function criarClienteAdmin() {
  if (typeof window !== 'undefined') {
    throw new Error('O client admin do Supabase só pode ser usado no servidor.');
  }
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY precisa estar no .env.local.');
  }
  return createClient(obterConfigPublicaSupabase().url, chave, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
