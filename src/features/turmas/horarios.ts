/** Regras e formatação de horários de turma. Horas no formato "HH:MM" (ou "HH:MM:SS" do banco). */

export type Horario = { diaSemana: number; horaInicio: string; horaFim: string };

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "15:00:00" → "15:00". */
function hhmm(hora: string): string {
  return hora.slice(0, 5);
}

/** Dois horários se sobrepõem se são no mesmo dia e um começa antes do outro terminar. */
export function seSobrepoem(a: Horario, b: Horario): boolean {
  return (
    a.diaSemana === b.diaSemana &&
    hhmm(a.horaInicio) < hhmm(b.horaFim) &&
    hhmm(b.horaInicio) < hhmm(a.horaFim)
  );
}

/** Índices dos horários da lista que se sobrepõem a algum horário anterior da mesma lista. */
export function indicesSobrepostos(horarios: readonly Horario[]): number[] {
  return horarios.flatMap((horario, i) =>
    horarios.slice(0, i).some((anterior) => seSobrepoem(anterior, horario)) ? [i] : [],
  );
}

export type HorarioDeOutraTurma = Horario & {
  turmaId: string;
  turmaNome: string;
  professorId: string | null;
};

/**
 * Turmas do mesmo professor que acontecem ao mesmo tempo que algum dos horários informados.
 * Serve só para avisar: às vezes é intencional (duas turmas pequenas dividindo a aula).
 */
export function conflitosDoProfessor(
  horarios: readonly Horario[],
  professorId: string | null,
  outras: readonly HorarioDeOutraTurma[],
  turmaAtualId?: string,
): string[] {
  if (!professorId) return [];
  const nomes = outras
    .filter((outra) => outra.professorId === professorId && outra.turmaId !== turmaAtualId)
    .filter((outra) => horarios.some((horario) => seSobrepoem(horario, outra)))
    .map((outra) => outra.turmaNome);
  return [...new Set(nomes)];
}

/**
 * Agrupa por faixa de horário: [{1,15-16},{3,15-16}] → "Seg e Qua, 15:00 às 16:00".
 * Grupos diferentes são separados por " · ".
 */
export function formatarHorarios(horarios: readonly Horario[]): string {
  if (horarios.length === 0) return 'Sem horário definido';
  const grupos = new Map<string, number[]>();
  const ordenados = [...horarios].sort(
    (a, b) => a.diaSemana - b.diaSemana || hhmm(a.horaInicio).localeCompare(hhmm(b.horaInicio)),
  );
  for (const horario of ordenados) {
    const faixa = `${hhmm(horario.horaInicio)} às ${hhmm(horario.horaFim)}`;
    grupos.set(faixa, [...(grupos.get(faixa) ?? []), horario.diaSemana]);
  }
  return [...grupos]
    .map(([faixa, dias]) => {
      const nomes = dias.map((dia) => DIAS_CURTOS[dia] ?? '');
      const lista =
        nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
      return `${lista}, ${faixa}`;
    })
    .join(' · ');
}

/** "3 a 6 anos", "A partir de 18 anos", "Até 10 anos" ou null quando não há faixa. */
export function formatarFaixaEtaria(minima: number | null, maxima: number | null): string | null {
  if (minima !== null && maxima !== null) return `${minima} a ${maxima} anos`;
  if (minima !== null) return `A partir de ${minima} anos`;
  if (maxima !== null) return `Até ${maxima} anos`;
  return null;
}

/** "12/15 vagas" ou "12 alunos" (sem limite). */
export function formatarOcupacao(ocupacao: number, capacidade: number | null): string {
  if (capacidade === null) return `${ocupacao} ${ocupacao === 1 ? 'aluno' : 'alunos'}`;
  return `${ocupacao}/${capacidade} vagas`;
}
