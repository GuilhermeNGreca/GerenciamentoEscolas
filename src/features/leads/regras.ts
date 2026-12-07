import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

import { FUSO_HORARIO } from '@/lib/format';

import type { EtapaLead } from './schema';

dayjs.extend(utc);
dayjs.extend(timezone);

/** Pedidos do mesmo celular aceitos por escola em 24 horas (anti-spam do mini-site). */
export const LIMITE_PEDIDOS_POR_DIA = 3;

export const ETAPAS: Record<EtapaLead, { rotulo: string; cor: string }> = {
  novo: { rotulo: 'Novo', cor: 'blue' },
  contatado: { rotulo: 'Contatado', cor: 'cyan' },
  aula_experimental: { rotulo: 'Aula experimental', cor: 'violet' },
  matriculado: { rotulo: 'Matriculado', cor: 'green' },
  perdido: { rotulo: 'Perdido', cor: 'gray' },
};

/**
 * Link "clique para conversar" do WhatsApp (wa.me). Abre o app de quem clica; não é API.
 * `celular` com 11 dígitos (DDD + número).
 */
export function linkWhatsApp(celular: string, texto?: string): string {
  const base = `https://wa.me/55${celular.replace(/\D/g, '')}`;
  return texto ? `${base}?text=${encodeURIComponent(texto)}` : base;
}

/** Data (AAAA-MM-DD) e hora (HH:MM) de São Paulo → instante UTC. */
export function instanteEmSaoPaulo(data: string, hora: string): Date {
  return dayjs.tz(`${data} ${hora}`, FUSO_HORARIO).toDate();
}

/** Observações do pedido do mini-site: idade do aluno e mensagem, quando houver. */
export function observacoesDoPedido(idade: number | null, mensagem: string | null): string | null {
  const partes = [
    idade !== null ? `Idade do aluno: ${idade} ${idade === 1 ? 'ano' : 'anos'}.` : null,
    mensagem,
  ].filter((parte): parte is string => Boolean(parte));
  return partes.length ? partes.join('\n') : null;
}
