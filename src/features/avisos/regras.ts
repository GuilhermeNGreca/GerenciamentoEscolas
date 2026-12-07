/** Avisos publicados há até 7 dias levam o selo "Novo" no portal. */
export const DIAS_AVISO_NOVO = 7;

export function avisoEhNovo(publicadoEm: string, agora: Date): boolean {
  return agora.getTime() - new Date(publicadoEm).getTime() <= DIAS_AVISO_NOVO * 24 * 60 * 60 * 1000;
}
