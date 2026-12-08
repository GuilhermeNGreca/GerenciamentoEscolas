import { NextResponse, type NextRequest } from 'next/server';

import { destinoDoLink } from '@/lib/auth/loginPorEmail';
import { criarClienteServidor } from '@/lib/supabase/server';

/**
 * Volta do link de login enviado por e-mail (LOGIN_POR_EMAIL=link). O Supabase confirma o link e
 * manda para cá com ?code=...; trocamos o código pela sessão, o que só funciona no navegador que
 * pediu o link (ele guarda o "code verifier" num cookie).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const destino = destinoDoLink(searchParams.get('proxima'));
  const codigo = searchParams.get('code');

  if (codigo) {
    const supabase = await criarClienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) {
      return NextResponse.redirect(new URL(destino, request.url));
    }
    console.error('Falha ao entrar pelo link do e-mail:', error.code ?? error.status);
  }

  const falha = new URL(destino === '/cadastro' ? '/cadastro' : '/painel/entrar', request.url);
  falha.searchParams.set('erro', 'link');
  return NextResponse.redirect(falha);
}
