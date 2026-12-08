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

/** Idade completa em anos numa data (AAAA-MM-DD), considerando se já fez aniversário no ano. */
export function calcularIdade(dataNascimento: string, hoje: string): number {
  const [anoN, mesN, diaN] = dataNascimento.split('-').map(Number) as [number, number, number];
  const [anoH, mesH, diaH] = hoje.split('-').map(Number) as [number, number, number];
  const jaFezAniversario = mesH > mesN || (mesH === mesN && diaH >= diaN);
  return anoH - anoN - (jaFezAniversario ? 0 : 1);
}

/**
 * Data digitada como DD/MM/AAAA → AAAA-MM-DD, ou null se não existir (ex.: 31/02/2026).
 * Usada como `dateParser` dos DateInput do Mantine, que sozinhos não entendem esse formato.
 */
export function lerDataDigitada(texto: string): string | null {
  const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto.trim());
  if (!partes) return null;
  const [, dia, mes, ano] = partes.map(Number) as [number, number, number, number];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    return null;
  }
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** AAAA-MM-DD de uma data que existe no calendário (recusa 2026-02-31). */
export function ehDataValida(iso: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return partes !== null && lerDataDigitada(`${partes[3]}/${partes[2]}/${partes[1]}`) === iso;
}
