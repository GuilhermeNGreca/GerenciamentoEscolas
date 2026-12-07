import { createBrowserClient } from '@supabase/ssr';

import { obterConfigPublicaSupabase } from './env';

/** Cliente do Supabase para Client Components (navegador). Nunca use a service_role aqui. */
export function criarClienteNavegador() {
  const { url, chaveAnon } = obterConfigPublicaSupabase();
  return createBrowserClient(url, chaveAnon);
}
