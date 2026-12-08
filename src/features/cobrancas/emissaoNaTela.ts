import type { EmissaoDaCobranca } from './types';

type LinhaComEmissao = {
  status: string;
  formaEmitida: 'pix' | 'boleto' | null;
  pixCopiaECola: string | null;
  boletoUrl: string | null;
  boletoLinhaDigitavel: string | null;
};

/** Dados para pagar, só enquanto a cobrança está em aberto. */
export function emissaoDaCobranca(linha: LinhaComEmissao): EmissaoDaCobranca | null {
  if (!linha.formaEmitida || linha.status === 'paga' || linha.status === 'cancelada') return null;
  return {
    forma: linha.formaEmitida,
    pixCopiaECola: linha.pixCopiaECola,
    boletoUrl: linha.boletoUrl,
    boletoLinhaDigitavel: linha.boletoLinhaDigitavel,
  };
}

/** timestamptz vindo de SQL puro (texto ou Date) → ISO em UTC. */
export function instanteOuNulo(valor: unknown): string | null {
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'string') return new Date(valor).toISOString();
  return null;
}
