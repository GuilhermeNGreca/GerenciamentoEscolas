import type { SituacaoFinanceira } from '@/features/cobrancas/regras';

export type StatusFinanceiro = SituacaoFinanceira['status'];

export type AlunoResumo = {
  id: string;
  nome: string;
  /** Turmas com matrícula ativa ou pausada, separadas por vírgula. */
  turma: string | null;
  /** Vencimento mais antigo em atraso ou o próximo a vencer (AAAA-MM-DD). */
  vencimento: string | null;
  status: StatusFinanceiro;
};

export type AlunoArquivado = {
  id: string;
  nome: string;
  /** AAAA-MM-DD, em São Paulo. */
  arquivadoEm: string;
};

export type StatusMatricula = 'ativa' | 'pausada' | 'cancelada';

export type MatriculaDoAluno = {
  id: string;
  status: StatusMatricula;
  diaVencimento: number;
  descontoCentavos: number;
  dataInicio: string;
  dataFim: string | null;
  turma: { id: string; nome: string };
  plano: { nome: string; valorCentavos: number; periodicidade: string };
};

export type ResponsavelDoAluno = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  cpf: string | null;
  temAcessoAoPortal: boolean;
};

export type AlunoDetalhe = {
  id: string;
  nome: string;
  dataNascimento: string | null;
  telefone: string | null;
  observacoesSaude: string | null;
  nivel: { id: string; nome: string; modalidade: string } | null;
  /** Dia do arquivamento (AAAA-MM-DD, em São Paulo), ou null se o aluno está ativo. */
  arquivadoEm: string | null;
  temAcessoAoPortal: boolean;
  responsavel: ResponsavelDoAluno | null;
  matriculas: MatriculaDoAluno[];
  situacao: { status: StatusFinanceiro; vencimento: string | null };
};

export type OpcoesDoCadastro = {
  niveis: { id: string; nome: string; modalidade: string }[];
  /** Para escolher responsável já cadastrado: só o final do celular, para diferenciar homônimos. */
  responsaveis: { id: string; nome: string; finalCelular: string | null }[];
};
