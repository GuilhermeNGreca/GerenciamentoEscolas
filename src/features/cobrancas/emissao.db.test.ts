/**
 * Pix, boleto e lembretes no banco LOCAL, com o RLS ativo e os provedores de teste. Cada teste
 * roda numa transação desfeita no fim.
 */
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it, vi } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
} from '@/db/apoioTestes';

const { alunos, cobrancas, matriculas, responsaveis } = await import('@/db/schema');
const { emitirCobranca, eventoDePagamentoSimulado, PagadorIncompleto } =
  await import('@/features/cobrancas/emissao');
const { aplicarEventoDePagamento } = await import('@/features/cobrancas/webhook');
const { registrarPagamento } = await import('@/features/cobrancas/cadastro');
const { listarCobrancasDoAluno } = await import('@/features/cobrancas/painel');
const { enviarLembretes, listarLembretesPendentes } =
  await import('@/features/cobrancas/lembretes');
const { criarProvedorFake } = await import('@/lib/pagamentos/fake');
const { formatarMoeda } = await import('@/lib/format');
const { criarProvedorWhatsAppFake } = await import('@/lib/whatsapp/fake');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

const HOJE = '2026-12-08';

type Pagador = { nome: string; cpf: string | null; telefone: string | null } | null;

/** Escola com um aluno (e pagador opcional) e mensalidades com os vencimentos pedidos. */
async function alunoComMensalidades(tx: TxRls, pagador: Pagador, vencimentos: string[]) {
  const e = await criarEscolaDeTeste(tx, 'Escola Pix');
  const [responsavel] = pagador
    ? await tx
        .insert(responsaveis)
        .values({ escolaId: e.escolaId, ...pagador })
        .returning({ id: responsaveis.id })
    : [];
  const [aluno] = await tx
    .insert(alunos)
    .values({ escolaId: e.escolaId, nome: 'Ana Souza', responsavelId: responsavel?.id ?? null })
    .returning({ id: alunos.id });
  const [matricula] = await tx
    .insert(matriculas)
    .values({
      escolaId: e.escolaId,
      alunoId: aluno!.id,
      turmaId: e.turmaId,
      planoId: e.planoId,
      diaVencimento: 10,
      dataInicio: '2026-01-01',
    })
    .returning({ id: matriculas.id });
  const ids: string[] = [];
  for (const [indice, vencimento] of vencimentos.entries()) {
    const [cobranca] = await tx
      .insert(cobrancas)
      .values({
        escolaId: e.escolaId,
        matriculaId: matricula!.id,
        alunoId: aluno!.id,
        descricao: `Mensalidade ${indice + 1}`,
        valorCentavos: 15000,
        vencimento,
        competencia: `2026-${String(indice + 1).padStart(2, '0')}-01`,
      })
      .returning({ id: cobrancas.id });
    ids.push(cobranca!.id);
  }
  return { ...e, alunoId: aluno!.id, responsavelId: responsavel?.id ?? null, cobrancas: ids };
}

const PATRICIA = { nome: 'Patrícia Souza', cpf: '52998224725', telefone: '35912340001' };

describe('emissão de Pix e boleto', () => {
  it('exige responsável com CPF', async () => {
    await cenario(async (tx) => {
      const provedor = criarProvedorFake();
      const semResponsavel = await alunoComMensalidades(tx, null, ['2026-12-10']);
      const emitir = (e: typeof semResponsavel) =>
        comoUsuario(tx, e.dono, (t) =>
          emitirCobranca(t, e.escolaId, e.cobrancas[0]!, 'pix', provedor, HOJE),
        );
      await expect(emitir(semResponsavel)).rejects.toBeInstanceOf(PagadorIncompleto);

      const semCpf = await alunoComMensalidades(tx, { ...PATRICIA, cpf: null }, ['2026-12-10']);
      await expect(emitir(semCpf)).rejects.toThrow('Cadastre o CPF de Patrícia Souza');
    });
  });

  it('emite Pix sem duplicar, troca para boleto e reaproveita o cliente no provedor', async () => {
    await cenario(async (tx) => {
      const provedor = criarProvedorFake();
      const criarCliente = vi.spyOn(provedor, 'criarCliente');
      const cancelar = vi.spyOn(provedor, 'cancelarCobranca');
      const e = await alunoComMensalidades(tx, PATRICIA, ['2026-12-01', '2027-01-10']);
      const [atrasada, futura] = e.cobrancas as [string, string];
      const emitir = (id: string, forma: 'pix' | 'boleto') =>
        comoUsuario(tx, e.dono, (t) => emitirCobranca(t, e.escolaId, id, forma, provedor, HOJE));
      const ler = async (id: string) =>
        (await tx.select().from(cobrancas).where(eq(cobrancas.id, id)))[0]!;

      await emitir(atrasada, 'pix');
      const comPix = await ler(atrasada);
      expect(comPix).toMatchObject({ formaEmitida: 'pix', boletoUrl: null });
      expect(comPix.pixCopiaECola).toMatch(/^000201/);
      await emitir(atrasada, 'pix');
      expect((await ler(atrasada)).idExterno).toBe(comPix.idExterno);

      await emitir(atrasada, 'boleto');
      const comBoleto = await ler(atrasada);
      expect(comBoleto).toMatchObject({ formaEmitida: 'boleto', pixCopiaECola: null });
      expect(comBoleto.idExterno).not.toBe(comPix.idExterno);
      expect(cancelar).toHaveBeenCalledWith(comPix.idExterno);

      await emitir(futura, 'pix');
      expect(criarCliente).toHaveBeenCalledTimes(1);
      const [responsavel] = await tx
        .select({ cliente: responsaveis.clienteIdExterno })
        .from(responsaveis)
        .where(eq(responsaveis.id, e.responsavelId!));
      expect(responsavel?.cliente).toMatch(/^cus_fake_/);
    });
  });

  it('pagamento confirmado pelo provedor marca como paga e não pode ser desfeito', async () => {
    await cenario(async (tx) => {
      const provedor = criarProvedorFake();
      const e = await alunoComMensalidades(tx, PATRICIA, ['2026-12-10']);
      const id = e.cobrancas[0]!;
      await comoUsuario(tx, e.dono, async (t) => {
        await expect(eventoDePagamentoSimulado(t, e.escolaId, id)).rejects.toThrow(
          'Gere o Pix ou o boleto',
        );
        await emitirCobranca(t, e.escolaId, id, 'pix', provedor, HOJE);
        const evento = await eventoDePagamentoSimulado(t, e.escolaId, id);
        expect(await aplicarEventoDePagamento(t, evento)).toBe('atualizada');
      });
      const [cobranca] = await comoUsuario(tx, e.dono, (t) =>
        listarCobrancasDoAluno(t, e.escolaId, e.alunoId, HOJE),
      );
      expect(cobranca).toMatchObject({
        situacao: 'paga',
        metodo: 'pix',
        podeDesfazer: false,
        emissao: null,
      });
    });
  });

  it('baixa manual cancela o Pix no provedor e pode ser desfeita', async () => {
    await cenario(async (tx) => {
      const provedor = criarProvedorFake();
      const e = await alunoComMensalidades(tx, PATRICIA, ['2026-12-10']);
      const id = e.cobrancas[0]!;
      await comoUsuario(tx, e.dono, async (t) => {
        await emitirCobranca(t, e.escolaId, id, 'pix', provedor, HOJE);
        const [{ idExterno }] = (await tx
          .select({ idExterno: cobrancas.idExterno })
          .from(cobrancas)
          .where(eq(cobrancas.id, id))) as [{ idExterno: string }];
        await registrarPagamento(
          t,
          e.escolaId,
          { cobrancaId: id, pagoEm: HOJE, metodo: 'dinheiro' },
          HOJE,
          new Date(),
          provedor,
        );
        expect((await provedor.consultarCobranca(idExterno)).status).toBe('cancelada');
      });
      const [cobranca] = await comoUsuario(tx, e.dono, (t) =>
        listarCobrancasDoAluno(t, e.escolaId, e.alunoId, HOJE),
      );
      expect(cobranca).toMatchObject({ situacao: 'paga', metodo: 'dinheiro', podeDesfazer: true });
    });
  });

  it('professor e outra escola não emitem', async () => {
    await cenario(async (tx) => {
      const provedor = criarProvedorFake();
      const e = await alunoComMensalidades(tx, PATRICIA, ['2026-12-10']);
      const outra = await criarEscolaDeTeste(tx, 'Outra');
      for (const usuario of [e.professor, outra.dono]) {
        await expect(
          comoUsuario(tx, usuario, (t) =>
            emitirCobranca(t, e.escolaId, e.cobrancas[0]!, 'pix', provedor, HOJE),
          ),
        ).rejects.toThrow('Mensalidade não encontrada.');
      }
    });
  });
});

describe('lembretes por WhatsApp', () => {
  it('envia um lembrete de cada tipo uma vez só e avisa quem não tem celular', async () => {
    await cenario(async (tx) => {
      // Vence em 2 dias, hoje, há 5 dias (lembrete) e daqui a 6 dias (ainda não).
      const e = await alunoComMensalidades(tx, PATRICIA, [
        '2026-12-10',
        '2026-12-08',
        '2026-12-03',
        '2026-12-14',
      ]);
      const semCelular = await alunoComMensalidades(tx, { ...PATRICIA, telefone: null }, [
        '2026-12-08',
      ]);
      const whatsapp = criarProvedorWhatsAppFake();
      const link = 'http://localhost:3000/portal/mensalidades';

      const pendentes = await comoUsuario(tx, e.dono, (t) =>
        listarLembretesPendentes(t, e.escolaId, HOJE),
      );
      expect(pendentes.map((p) => [p.vencimento, p.tipo])).toEqual([
        ['2026-12-03', 'depois'],
        ['2026-12-08', 'no_dia'],
        ['2026-12-10', 'antes'],
      ]);
      expect(
        await comoUsuario(tx, e.professor, (t) => listarLembretesPendentes(t, e.escolaId, HOJE)),
      ).toEqual([]);

      const enviar = () =>
        comoUsuario(tx, e.dono, (t) => enviarLembretes(t, e.escolaId, HOJE, whatsapp, link));
      expect(await enviar()).toEqual({ enviados: 3, semCelular: [], falhas: 0 });
      expect(await enviar()).toEqual({ enviados: 0, semCelular: [], falhas: 0 });
      expect(whatsapp.enviadas.map((m) => (m.tipo === 'template' ? m.template : ''))).toEqual([
        'lembrete_mensalidade_atrasada',
        'lembrete_mensalidade_hoje',
        'lembrete_mensalidade_antes',
      ]);
      const [primeira] = whatsapp.enviadas;
      expect(primeira).toMatchObject({
        para: '5535912340001',
        parametros: ['Patrícia', 'Ana Souza', formatarMoeda(15000), '03/12/2026', link],
      });

      // A de 14/12 ainda não recebeu lembrete.
      const comLembrete = await comoUsuario(tx, e.dono, (t) =>
        listarCobrancasDoAluno(t, e.escolaId, e.alunoId, HOJE),
      );
      expect(comLembrete.filter((c) => c.ultimoLembreteEm !== null)).toHaveLength(3);

      expect(
        await comoUsuario(tx, semCelular.dono, (t) =>
          enviarLembretes(t, semCelular.escolaId, HOJE, whatsapp, link),
        ),
      ).toEqual({ enviados: 0, semCelular: ['Ana Souza'], falhas: 0 });
    });
  });
});
