import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

import { FUSO_HORARIO } from './format';

dayjs.extend(utc);
dayjs.extend(timezone);

/** Data de hoje no fuso de São Paulo, no formato AAAA-MM-DD (para comparar com colunas `date`). */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return dayjs(agora).tz(FUSO_HORARIO).format('YYYY-MM-DD');
}

/** Início (inclusivo) e fim (exclusivo) do mês corrente em São Paulo, como instantes UTC. */
export function intervaloDoMesEmSaoPaulo(agora: Date = new Date()): { inicio: Date; fim: Date } {
  const inicio = dayjs(agora).tz(FUSO_HORARIO).startOf('month');
  return { inicio: inicio.toDate(), fim: inicio.add(1, 'month').toDate() };
}

/** Dias entre duas datas AAAA-MM-DD (positivo quando `ate` é depois de `de`). */
export function diasEntre(de: string, ate: string): number {
  return dayjs(ate).diff(dayjs(de), 'day');
}
