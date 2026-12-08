/** Quantos dias para trás o professor pode fazer ou corrigir uma chamada. */
export const DIAS_RETROATIVOS_PROFESSOR = 7;

/** Janela usada nas frequências da ficha da turma e do aluno. */
export const DIAS_DA_FREQUENCIA = 30;

const UM_DIA_MS = 24 * 60 * 60 * 1000;

function paraData(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function paraIso(data: Date): string {
  return data.toISOString().slice(0, 10);
}

/** AAAA-MM-DD somado de N dias (negativo volta). */
export function somarDias(iso: string, dias: number): string {
  return paraIso(new Date(paraData(iso).getTime() + dias * UM_DIA_MS));
}

/** 0 = domingo … 6 = sábado, de uma data AAAA-MM-DD. */
export function diaDaSemana(iso: string): number {
  return paraData(iso).getUTCDay();
}

export function temAulaNoDia(diasDeAula: readonly number[], iso: string): boolean {
  return diasDeAula.includes(diaDaSemana(iso));
}

/** As últimas datas com aula na grade (hoje incluído), da mais recente para a mais antiga. */
export function datasDeAulaRecentes(
  diasDeAula: readonly number[],
  hoje: string,
  quantidade = 6,
): string[] {
  const datas: string[] = [];
  for (let i = 0; i < 28 && datas.length < quantidade; i++) {
    const data = somarDias(hoje, -i);
    if (temAulaNoDia(diasDeAula, data)) datas.push(data);
  }
  return datas;
}

/**
 * Mensagem de por que a chamada não pode ser feita nessa data, ou null se pode.
 * Ninguém registra o futuro; o professor só até 7 dias para trás.
 */
export function motivoParaBloquearChamada(
  papel: 'dono' | 'gestor' | 'professor',
  data: string,
  hoje: string,
): string | null {
  if (data > hoje) return 'Não dá para fazer chamada de uma data futura.';
  if (papel === 'professor' && data < somarDias(hoje, -DIAS_RETROATIVOS_PROFESSOR)) {
    return `O professor faz ou corrige chamadas de até ${DIAS_RETROATIVOS_PROFESSOR} dias atrás. Para datas mais antigas, fale com a coordenação.`;
  }
  return null;
}

export type Frequencia = {
  aulas: number;
  presencas: number;
  faltas: number;
  /** 0 a 100, arredondado; null quando ainda não houve chamada. */
  percentual: number | null;
};

export function calcularFrequencia(registros: readonly { presente: boolean }[]): Frequencia {
  const presencas = registros.filter((r) => r.presente).length;
  const aulas = registros.length;
  return {
    aulas,
    presencas,
    faltas: aulas - presencas,
    percentual: aulas === 0 ? null : Math.round((presencas / aulas) * 100),
  };
}

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "2026-12-07" → "Seg 07/12". */
export function rotuloDaAula(iso: string): string {
  return `${DIAS_CURTOS[diaDaSemana(iso)]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
