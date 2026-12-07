import type { NextRequest } from 'next/server';

import { atualizarSessao, redirecionarComSessao } from '@/lib/supabase/proxy';

/**
 * Protege /painel e /portal (no Next 16 o antigo middleware.ts se chama proxy.ts).
 * - /painel/**: usuário logado e membro ativo de uma escola (membros_escola);
 * - /portal/**: usuário logado vinculado a um responsável ou aluno.
 * As páginas e server actions também verificam a sessão: o proxy não é a única barreira.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const area = pathname.startsWith('/painel') ? 'painel' : 'portal';
  const paginaDeEntrada = `/${area}/entrar`;

  const { supabase, claims, obterResposta } = await atualizarSessao(request);

  if (pathname === paginaDeEntrada) {
    return obterResposta();
  }

  const destino = new URL(paginaDeEntrada, request.url);

  if (!claims) {
    destino.searchParams.set('proxima', `${pathname}${search}`);
    return redirecionarComSessao(destino, obterResposta());
  }

  // As consultas passam pelo RLS: cada usuário só enxerga os próprios vínculos.
  const temAcesso =
    area === 'painel'
      ? await ehMembroDeEscola(supabase, claims.sub)
      : await temVinculoNoPortal(supabase);

  if (!temAcesso) {
    destino.searchParams.set('erro', 'sem-acesso');
    return redirecionarComSessao(destino, obterResposta());
  }

  return obterResposta();
}

type ClienteSupabase = Awaited<ReturnType<typeof atualizarSessao>>['supabase'];

async function ehMembroDeEscola(supabase: ClienteSupabase, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('membros_escola')
    .select('id')
    .eq('user_id', userId)
    .is('arquivado_em', null)
    .limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}

async function temVinculoNoPortal(supabase: ClienteSupabase): Promise<boolean> {
  const { data, error } = await supabase.rpc('escolas_do_usuario');
  return !error && Array.isArray(data) && data.length > 0;
}

export const config = {
  matcher: ['/painel/:path*', '/portal/:path*'],
};
