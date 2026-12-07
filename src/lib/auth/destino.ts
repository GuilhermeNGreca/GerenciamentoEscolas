/**
 * Escolhe para onde ir depois do login, aceitando só caminhos internos da área certa.
 * Evita "open redirect" (ex.: ?proxima=https://site-malicioso.com).
 */
export function destinoSeguro(proxima: string | null | undefined, area: '/painel' | '/portal') {
  if (
    !proxima ||
    !proxima.startsWith('/') ||
    proxima.startsWith('//') ||
    proxima.includes('\\') ||
    !(proxima === area || proxima.startsWith(`${area}/`) || proxima.startsWith(`${area}?`)) ||
    proxima.startsWith(`${area}/entrar`)
  ) {
    return area;
  }
  return proxima;
}
