import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { obterConfigPublicaSupabase } from './env';

/**
 * Renova a sessão do Supabase a cada requisição (usado pelo src/proxy.ts).
 * Devolve o cliente, os claims do usuário (ou null) e a resposta que carrega os cookies renovados.
 */
export async function atualizarSessao(request: NextRequest) {
  const { url, chaveAnon } = obterConfigPublicaSupabase();
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(url, chaveAnon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesParaDefinir, cabecalhos) {
        for (const { name, value } of cookiesParaDefinir) {
          request.cookies.set(name, value);
        }
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of cookiesParaDefinir) {
          resposta.cookies.set(name, value, options);
        }
        for (const [nome, valor] of Object.entries(cabecalhos)) {
          resposta.headers.set(nome, valor);
        }
      },
    },
  });

  // Recomendação do Supabase: nada entre criar o cliente e o getClaims, senão a sessão pode cair.
  const { data } = await supabase.auth.getClaims();

  return { supabase, claims: data?.claims ?? null, obterResposta: () => resposta };
}

/** Redireciona preservando os cookies e cabeçalhos de cache da sessão renovada. */
export function redirecionarComSessao(destino: URL, respostaDaSessao: NextResponse) {
  const redirecionamento = NextResponse.redirect(destino);
  for (const cookie of respostaDaSessao.cookies.getAll()) {
    redirecionamento.cookies.set(cookie);
  }
  for (const nome of ['cache-control', 'expires', 'pragma']) {
    const valor = respostaDaSessao.headers.get(nome);
    if (valor) redirecionamento.headers.set(nome, valor);
  }
  return redirecionamento;
}
