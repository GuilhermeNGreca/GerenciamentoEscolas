import type { StatusMatricula } from '@/features/alunos/types';

import type { Horario, HorarioDeOutraTurma } from './horarios';

export type TurmaResumo = {
  id: string;
  nome: string;
  modalidade: string;
  professor: string | null;
  capacidade: number | null;
  /** Matrículas ativas ou pausadas. */
  ocupacao: number;
  ativa: boolean;
  horarios: Horario[];
};

export type AlunoDaTurma = {
  alunoId: string;
  nome: string;
  dataNascimento: string | null;
  observacoesSaude: string | null;
  statusMatricula: Exclude<StatusMatricula, 'cancelada'>;
};

export type TurmaDetalhe = TurmaResumo & {
  modalidadeId: string;
  professorId: string | null;
  faixaEtariaMin: number | null;
  faixaEtariaMax: number | null;
  alunos: AlunoDaTurma[];
};

export type OpcoesDaTurma = {
  modalidades: { id: string; nome: string }[];
  /** Membros da escola que podem dar aula (em escola pequena, o dono também dá aula). */
  professores: { id: string; nome: string }[];
  horariosDeOutrasTurmas: HorarioDeOutraTurma[];
};
