import { and, eq, isNull, ne } from 'drizzle-orm';

import { alunos, cobrancas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { hojeEmSaoPaulo } from '@/lib/datas';

import { emissaoDaCobranca } from './emissaoNaTela';
import { estaEmAtraso } from './regras';
import type { EmissaoDaCobranca } from './types';

export type MensalidadeDoPortal = {
  id: string;
  alunoNome: string;
  descricao: string;
  valorCentavos: number;
  /** AAAA-MM-DD */
  vencimento: string;
  situacao: 'paga' | 'pendente' | 'atrasada';
  /** Data do pagamento em ISO (UTC), quando paga. */
  pagoEm: string | null;
  /** Pix ou boleto já emitido, nas mensalidades em aberto. */
  emissao: EmissaoDaCobranca | null;
};

/**
 * Cobranças do usuário do portal: as do próprio cadastro de aluno e as dos alunos de quem é
 * responsável. O filtro por pessoa é feito pelo RLS (alunos_do_usuario).
 */
export async function listarMensalidadesDoPortal(
  tx: TxRls,
  escolaId: string,
  agora: Date = new Date(),
): Promise<MensalidadeDoPortal[]> {
  const hoje = hojeEmSaoPaulo(agora);
  const linhas = await tx
    .select({
      id: cobrancas.id,
      alunoNome: alunos.nome,
      descricao: cobrancas.descricao,
      valorCentavos: cobrancas.valorCentavos,
      vencimento: cobrancas.vencimento,
      status: cobrancas.status,
      pagoEm: cobrancas.pagoEm,
      formaEmitida: cobrancas.formaEmitida,
      pixCopiaECola: cobrancas.pixCopiaECola,
      boletoUrl: cobrancas.boletoUrl,
      boletoLinhaDigitavel: cobrancas.boletoLinhaDigitavel,
    })
    .from(cobrancas)
    .innerJoin(alunos, eq(alunos.id, cobrancas.alunoId))
    .where(
      and(
        eq(cobrancas.escolaId, escolaId),
        ne(cobrancas.status, 'cancelada'),
        isNull(cobrancas.arquivadoEm),
      ),
    );

  return linhas
    .map((linha) => ({
      id: linha.id,
      alunoNome: linha.alunoNome,
      descricao: linha.descricao,
      valorCentavos: linha.valorCentavos,
      vencimento: linha.vencimento,
      situacao:
        linha.status === 'paga'
          ? ('paga' as const)
          : estaEmAtraso(linha, hoje)
            ? ('atrasada' as const)
            : ('pendente' as const),
      pagoEm: linha.pagoEm?.toISOString() ?? null,
      emissao: emissaoDaCobranca(linha),
    }))
    .sort((a, b) => b.vencimento.localeCompare(a.vencimento));
}
