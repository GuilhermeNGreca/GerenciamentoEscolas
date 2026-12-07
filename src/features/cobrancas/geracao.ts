import dayjs from 'dayjs';

export type Periodicidade = 'mensal' | 'trimestral' | 'semestral' | 'anual' | 'pacote';

export type MatriculaParaCobrar = {
  id: string;
  alunoId: string;
  turmaNome: string;
  status: 'ativa' | 'pausada' | 'cancelada';
  diaVencimento: number;
  descontoCentavos: number;
  /** AAAA-MM-DD */
  dataInicio: string;
  /** AAAA-MM-DD */
  dataFim: string | null;
  plano: { periodicidade: Periodicidade; valorCentavos: number };
};

export type CobrancaNova = {
  matriculaId: string;
  alunoId: string;
  descricao: string;
  valorCentavos: number;
  /** AAAA-MM-DD */
  vencimento: string;
  /** AAAA-MM-01 */
  competencia: string;
};

const MESES_DO_CICLO: Record<Exclude<Periodicidade, 'pacote'>, number> = {
  mensal: 1,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

const PREFIXO: Record<Periodicidade, string> = {
  mensal: 'Mensalidade',
  trimestral: 'Trimestre',
  semestral: 'Semestre',
  anual: 'Anuidade',
  pacote: 'Pacote de aulas',
};

/** "2026-12" → "2026-12-01". Lança erro se o mês for inválido. */
export function competenciaDoMes(mes: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Error('Mês inválido.');
  return `${mes}-01`;
}

/** Meses inteiros entre o mês de `de` e o mês de `ate` (ambos AAAA-MM-DD). */
function mesesEntre(de: string, ate: string): number {
  const [anoA, mesA] = de.split('-').map(Number) as [number, number];
  const [anoB, mesB] = ate.split('-').map(Number) as [number, number];
  return (anoB - anoA) * 12 + (mesB - mesA);
}

/**
 * A cobrança que a matrícula deve ter na competência (AAAA-MM-01), ou null quando não há:
 * matrícula não ativa, fora do período, fora do ciclo do plano ou pacote já cobrado.
 * O primeiro mês é cobrado cheio; se a matrícula começa depois do dia de vencimento, vence no início.
 */
export function cobrancaDaCompetencia(
  matricula: MatriculaParaCobrar,
  competencia: string,
): CobrancaNova | null {
  if (matricula.status !== 'ativa') return null;

  const inicioDoMes = dayjs(competencia);
  const fimDoMes = inicioDoMes.endOf('month').format('YYYY-MM-DD');
  if (matricula.dataInicio > fimDoMes) return null;
  if (matricula.dataFim !== null && matricula.dataFim < competencia) return null;

  const meses = mesesEntre(matricula.dataInicio, competencia);
  const { periodicidade } = matricula.plano;
  if (periodicidade === 'pacote' ? meses !== 0 : meses % MESES_DO_CICLO[periodicidade] !== 0) {
    return null;
  }

  const diaNoMes = Math.min(matricula.diaVencimento, inicioDoMes.daysInMonth());
  const vencimentoNoDia = inicioDoMes.date(diaNoMes).format('YYYY-MM-DD');
  const vencimento =
    meses === 0 && matricula.dataInicio > vencimentoNoDia ? matricula.dataInicio : vencimentoNoDia;

  return {
    matriculaId: matricula.id,
    alunoId: matricula.alunoId,
    descricao: `${PREFIXO[periodicidade]} ${matricula.turmaNome} ${inicioDoMes.format('MM/YYYY')}`,
    valorCentavos: Math.max(0, matricula.plano.valorCentavos - matricula.descontoCentavos),
    vencimento,
    competencia,
  };
}

/** Cobranças a gerar na competência, sem repetir matrículas que já têm cobrança nela. */
export function cobrancasAGerar(
  matriculas: readonly MatriculaParaCobrar[],
  competencia: string,
  jaCobradas: ReadonlySet<string>,
): CobrancaNova[] {
  return matriculas.flatMap((matricula) => {
    if (jaCobradas.has(matricula.id)) return [];
    const cobranca = cobrancaDaCompetencia(matricula, competencia);
    return cobranca ? [cobranca] : [];
  });
}

/** Mês anterior e seguinte de um mês AAAA-MM. */
export function mesesVizinhos(mes: string): { anterior: string; seguinte: string } {
  const data = dayjs(`${mes}-01`);
  return {
    anterior: data.subtract(1, 'month').format('YYYY-MM'),
    seguinte: data.add(1, 'month').format('YYYY-MM'),
  };
}
