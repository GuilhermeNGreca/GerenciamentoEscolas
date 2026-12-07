/**
 * Erro de regra de negócio com mensagem segura para mostrar ao usuário (sem dados pessoais).
 * `campo` indica qual campo do formulário destacar.
 */
export class ErroDeNegocio extends Error {
  constructor(
    message: string,
    readonly campo?: string,
  ) {
    super(message);
    this.name = 'ErroDeNegocio';
  }
}

/**
 * Só o código do erro, para o log. Mensagens do Postgres e do Supabase podem conter os valores
 * gravados (ex.: "Key (telefone)=(...)"), e dados pessoais não podem ir para o log (LGPD).
 */
export function codigoDoErro(erro: unknown): string {
  if (typeof erro === 'object' && erro !== null) {
    const { code, status, name } = erro as { code?: unknown; status?: unknown; name?: unknown };
    if (typeof code === 'string' || typeof code === 'number') return String(code);
    if (typeof status === 'number') return `status ${status}`;
    if (typeof name === 'string') return name;
  }
  return 'desconhecido';
}

export type ResultadoFormulario =
  { ok: true } | { ok: false; erro: string; campos?: Record<string, string> };

/** Converte um erro em resposta de formulário, registrando no log só o código dos inesperados. */
export function resultadoDoErro(erro: unknown, contexto: string): ResultadoFormulario {
  if (erro instanceof ErroDeNegocio) {
    return {
      ok: false,
      erro: erro.message,
      campos: erro.campo ? { [erro.campo]: erro.message } : undefined,
    };
  }
  console.error(`${contexto}:`, codigoDoErro(erro));
  return { ok: false, erro: 'Não foi possível salvar. Tente novamente.' };
}

/** Erros de validação do Zod → mensagem geral + mensagem por campo (a primeira de cada campo). */
export function resultadoDaValidacao(
  issues: readonly {
    path: readonly PropertyKey[];
    message: string;
  }[],
): ResultadoFormulario {
  const campos: Record<string, string> = {};
  for (const issue of issues) {
    const campo = issue.path.map(String).join('.');
    if (campo && !campos[campo]) campos[campo] = issue.message;
  }
  return { ok: false, erro: 'Confira os campos destacados.', campos };
}
