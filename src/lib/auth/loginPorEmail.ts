/**
 * Como o login por e-mail chega à pessoa:
 * - "codigo" (padrão): e-mail com código de 6 números, digitado na tela. Exige poder editar o
 *   modelo de e-mail do Supabase (no Supabase hospedado, só com SMTP próprio);
 * - "link" (LOGIN_POR_EMAIL=link): o e-mail padrão do Supabase, com um link que volta para
 *   /auth/confirmar. Usado na homologação, que não tem SMTP próprio. O link só funciona no mesmo
 *   aparelho e navegador em que foi pedido (fluxo PKCE).
 */
export function loginPorLink(): boolean {
  return process.env.LOGIN_POR_EMAIL === 'link';
}

/** Para onde o link do e-mail pode levar: os dados da escola nova ou uma página do painel. */
export function destinoDoLink(proxima: string | null | undefined): string {
  if (proxima === '/cadastro') return '/cadastro';
  if (
    proxima &&
    proxima.startsWith('/painel') &&
    !proxima.startsWith('//') &&
    !proxima.includes('\\') &&
    (proxima === '/painel' || proxima.startsWith('/painel/') || proxima.startsWith('/painel?')) &&
    !proxima.startsWith('/painel/entrar')
  ) {
    return proxima;
  }
  return '/painel';
}

/** Endereço completo do /auth/confirmar, para o Supabase pôr no link do e-mail. */
export function enderecoDeConfirmacao(proxima: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? '';
  return `${base}/auth/confirmar?proxima=${encodeURIComponent(proxima)}`;
}
