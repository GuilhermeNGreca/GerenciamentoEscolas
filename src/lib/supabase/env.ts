// Acesso literal a process.env.NEXT_PUBLIC_* para o Next embutir os valores no bundle do navegador.
export function obterConfigPublicaSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chaveAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chaveAnon) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY precisam estar no .env.local.',
    );
  }
  return { url, chaveAnon };
}
