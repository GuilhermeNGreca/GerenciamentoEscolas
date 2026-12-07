/**
 * Geração e baixa de cobranças no banco LOCAL, com o RLS ativo. Cada teste roda numa transação
 * desfeita no fim.
 */
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
} from '@/db/apoioTestes';

const { alunos, cobrancas, matriculas } = await import('@/db/schema');
const { cancelarCobranca, desfazerPagamento, gerarCobrancasDoMes, registrarPagamento } =
  await import('@/features/cobrancas/cadastro');
const { listarCobrancasDoMes, previaDaGeracao, resumirCobrancas } =
  await import('@/features/cobrancas/painel');
const { ErroDeNegocio } = await import('@/lib/erros');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

const DEZEMBRO = '2026-12-01';
const HOJE = '2026-12-07';

/** Escola com três matrículas: ativa com desconto, pausada e ativa começando em janeiro. */
async function escolaComMatriculas(tx: TxRls) {
  const e = await criarEscolaDeTeste(tx, 'Escola Financeiro');
  const criar = async (nome: string, status: 'ativa' | 'pausada', dataInicio: string) => {
    const [aluno] = await tx
      .insert(alunos)
      .values({ escolaId: e.escolaId, nome })
      .returning({ id: alunos.id });
    const [matricula] = await tx
      .insert(matriculas)
      .values({
        escolaId: e.escolaId,
        alunoId: aluno!.id,
        turmaId: e.turmaId,
        planoId: e.planoId,
        diaVencimento: 10,
        descontoCentavos: nome === 'Ativa' ? 1500 : 0,
        status,
        dataInicio,
      })
      .returning({ id: matriculas.id });
    return { alunoId: aluno!.id, matriculaId: matricula!.id };
  };
  return {
    ...e,
    ativa: await criar('Ativa', 'ativa', '2026-03-01'),
    pausada: await criar('Pausada', 'pausada', '2026-03-01'),
    futura: await criar('Futura', 'ativa', '2027-01-05'),
  };
}

describe('geração de mensalidades', () => {
  it('gera só para a matrícula ativa do mês, com desconto, e não duplica ao rodar de novo', async () => {
    await cenario(async (tx) => {
      const e = await escolaComMatriculas(tx);

      const previa = await comoUsuario(tx, e.dono, (t) => previaDaGeracao(t, e.escolaId, DEZEMBRO));
      expect(previa.map((c) => c.matriculaId)).toEqual([e.ativa.matriculaId]);

      expect(
        await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO)),
      ).toBe(1);
      expect(
        await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO)),
      ).toBe(0);

      const lista = await comoUsuario(tx, e.dono, (t) =>
        listarCobrancasDoMes(t, e.escolaId, DEZEMBRO, HOJE),
      );
      expect(lista).toHaveLength(1);
      expect(lista[0]).toMatchObject({
        alunoNome: 'Ativa',
        descricao: 'Mensalidade Ballet Baby 12/2026',
        valorCentavos: 13500,
        vencimento: '2026-12-10',
        situacao: 'pendente',
      });
    });
  });

  it('cobrança cancelada libera o mês para gerar de novo', async () => {
    await cenario(async (tx) => {
      const e = await escolaComMatriculas(tx);
      await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO));
      const [cobranca] = await tx
        .select({ id: cobrancas.id })
        .from(cobrancas)
        .where(eq(cobrancas.escolaId, e.escolaId));
      await comoUsuario(tx, e.dono, (t) => cancelarCobranca(t, e.escolaId, cobranca!.id));
      expect(
        await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO)),
      ).toBe(1);
    });
  });

  it('o índice único impede duas cobranças da mesma matrícula no mesmo mês', async () => {
    await cenario(async (tx) => {
      const e = await escolaComMatriculas(tx);
      const valores = {
        escolaId: e.escolaId,
        matriculaId: e.ativa.matriculaId,
        alunoId: e.ativa.alunoId,
        descricao: 'Mensalidade',
        valorCentavos: 100,
        vencimento: '2026-12-10',
        competencia: DEZEMBRO,
      };
      await tx.insert(cobrancas).values(valores);
      await expect(
        tx.transaction((sp) => sp.insert(cobrancas).values(valores)),
      ).rejects.toMatchObject({ cause: { code: '23505' } });
    });
  });
});

describe('baixa manual', () => {
  it('registra, resume, desfaz e bloqueia pagamento no futuro', async () => {
    await cenario(async (tx) => {
      const e = await escolaComMatriculas(tx);
      await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO));
      const [cobranca] = await tx
        .select({ id: cobrancas.id })
        .from(cobrancas)
        .where(eq(cobrancas.escolaId, e.escolaId));
      const id = cobranca!.id;

      await expect(
        comoUsuario(tx, e.dono, (t) =>
          registrarPagamento(
            t,
            e.escolaId,
            { cobrancaId: id, pagoEm: '2026-12-08', metodo: 'pix' },
            HOJE,
          ),
        ),
      ).rejects.toBeInstanceOf(ErroDeNegocio);

      await comoUsuario(tx, e.dono, (t) =>
        registrarPagamento(
          t,
          e.escolaId,
          { cobrancaId: id, pagoEm: '2026-12-05', metodo: 'dinheiro' },
          HOJE,
        ),
      );
      let lista = await comoUsuario(tx, e.dono, (t) =>
        listarCobrancasDoMes(t, e.escolaId, DEZEMBRO, HOJE),
      );
      expect(lista[0]).toMatchObject({ situacao: 'paga', metodo: 'dinheiro', podeDesfazer: true });
      expect(lista[0]!.pagoEm).toBe('2026-12-05T15:00:00.000Z');
      expect(resumirCobrancas(lista)).toEqual({
        previstoCentavos: 13500,
        recebidoCentavos: 13500,
        emAbertoCentavos: 0,
        emAtrasoCentavos: 0,
      });

      await expect(
        comoUsuario(tx, e.dono, (t) => cancelarCobranca(t, e.escolaId, id)),
      ).rejects.toThrow('Desfaça o pagamento antes');

      await comoUsuario(tx, e.dono, (t) => desfazerPagamento(t, e.escolaId, id));
      lista = await comoUsuario(tx, e.dono, (t) =>
        listarCobrancasDoMes(t, e.escolaId, DEZEMBRO, '2026-12-11'),
      );
      expect(lista[0]).toMatchObject({ situacao: 'atrasada', pagoEm: null, metodo: null });
    });
  });

  it('não desfaz pagamento confirmado pelo provedor', async () => {
    await cenario(async (tx) => {
      const e = await escolaComMatriculas(tx);
      await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO));
      await tx
        .update(cobrancas)
        .set({ status: 'paga', pagoEm: new Date(), metodo: 'pix', idExterno: `ext-${e.escolaId}` })
        .where(eq(cobrancas.escolaId, e.escolaId));
      const [cobranca] = await tx
        .select({ id: cobrancas.id })
        .from(cobrancas)
        .where(eq(cobrancas.escolaId, e.escolaId));
      await expect(
        comoUsuario(tx, e.dono, (t) => desfazerPagamento(t, e.escolaId, cobranca!.id)),
      ).rejects.toThrow('provedor de pagamentos');
    });
  });

  it('professor e dono de outra escola não registram pagamento', async () => {
    await cenario(async (tx) => {
      const e = await escolaComMatriculas(tx);
      const outra = await criarEscolaDeTeste(tx, 'Outra escola');
      await comoUsuario(tx, e.dono, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO));
      const [cobranca] = await tx
        .select({ id: cobrancas.id })
        .from(cobrancas)
        .where(eq(cobrancas.escolaId, e.escolaId));
      const dados = { cobrancaId: cobranca!.id, pagoEm: HOJE, metodo: 'pix' as const };

      // Pelo RLS, nenhum dos dois enxerga a cobrança.
      await expect(
        comoUsuario(tx, e.professor, (t) => registrarPagamento(t, e.escolaId, dados, HOJE)),
      ).rejects.toThrow('Cobrança não encontrada.');
      await expect(
        comoUsuario(tx, outra.dono, (t) => registrarPagamento(t, e.escolaId, dados, HOJE)),
      ).rejects.toThrow('Cobrança não encontrada.');
      // E o professor também não gera mensalidades.
      await expect(
        comoUsuario(tx, e.professor, (t) => gerarCobrancasDoMes(t, e.escolaId, DEZEMBRO)),
      ).resolves.toBe(0);
    });
  });
});
