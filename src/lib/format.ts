import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);

export const FUSO_HORARIO = 'America/Sao_Paulo';

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/**
 * 15000 → "R$ 150,00". O espaço após "R$" é não separável (U+00A0), padrão do Intl,
 * para o símbolo nunca quebrar de linha longe do valor.
 */
export function formatarMoeda(centavos: number): string {
  return formatadorMoeda.format(centavos / 100);
}

const SOMENTE_DATA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formata como DD/MM/AAAA no fuso de São Paulo. Datas sem horário (colunas `date`, como
 * "2026-03-10") não são convertidas de fuso: tratá-las como meia-noite UTC voltaria um dia.
 * Retorna string vazia se a entrada for inválida.
 */
export function formatarData(iso: string): string {
  if (SOMENTE_DATA.test(iso)) {
    const data = dayjs(iso);
    return data.isValid() ? data.format('DD/MM/YYYY') : '';
  }
  const data = dayjs(iso);
  return data.isValid() ? data.tz(FUSO_HORARIO).format('DD/MM/YYYY') : '';
}

function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/**
 * Celular (11 dígitos) → "(11) 98765-4321"; fixo (10 dígitos) → "(11) 3456-7890".
 * Aceita o código do país 55 na frente. Outros formatos são devolvidos sem alteração.
 */
export function formatarTelefone(numero: string): string {
  let digitos = somenteDigitos(numero);
  if (digitos.length > 11 && digitos.startsWith('55')) {
    digitos = digitos.slice(2);
  }
  if (digitos.length === 11) {
    return digitos.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  if (digitos.length === 10) {
    return digitos.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  }
  return numero;
}

/** "12345678900" → "123.456.789-00". Entradas sem 11 dígitos são devolvidas sem alteração. */
export function formatarCpf(cpf: string): string {
  const digitos = somenteDigitos(cpf);
  if (digitos.length !== 11) {
    return cpf;
  }
  return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

const DIAS_DA_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** 0 → "Domingo" … 6 → "Sábado". */
export function formatarDiaSemana(dia: number): string {
  return DIAS_DA_SEMANA[dia] ?? '';
}

/** "15:00:00" → "15:00". */
export function formatarHora(hora: string): string {
  return hora.slice(0, 5);
}

const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

/** "2026-12" ou "2026-12-01" → "dez/2026". */
export function formatarMes(mes: string): string {
  const [ano, numero] = mes.split('-');
  return `${MESES_CURTOS[Number(numero) - 1] ?? '?'}/${ano}`;
}

/** Instante ISO → "10/12/2026 às 17:30", no fuso de São Paulo. */
export function formatarDataHora(iso: string): string {
  const data = dayjs(iso);
  return data.isValid() ? data.tz(FUSO_HORARIO).format('DD/MM/YYYY [às] HH:mm') : '';
}
