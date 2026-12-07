/**
 * Leads e mini-site no banco LOCAL. O mini-site roda fora do RLS (visitante sem login); o painel,
 * com o RLS ativo. Cada teste roda numa transação desfeita no fim.
 */
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
} from '@/db/apoioTestes';

const { alunos, escolas, leads, matriculas, turmas } = await import('@/db/schema');
const { obterMiniSite, registrarPedidoDeAula } = await import('@/features/leads/miniSite');
const { agendarAulaExperimental, alterarEtapa, criarLead } =
  await import('@/features/leads/cadastro');
const { contarLeadsNovos, listarLeads } = await import('@/features/leads/queries');
const { pedidoAulaSchema, pedidoAulaVazio } = await import('@/features/leads/schema');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

async function escolaComSlug(tx: TxRls, nome: string) {
  const e = await criarEscolaDeTeste(tx, nome);
  const [escola] = await tx
    .select({ slug: escolas.slug })
    .from(escolas)
    .where(eq(escolas.id, e.escolaId));
  return { ...e, slug: escola!.slug };
}

function pedido(campos: Partial<ReturnType<typeof pedidoAulaVazio>> = {}) {
  return pedidoAulaSchema.parse({
    ...pedidoAulaVazio(),
    nome: 'Marina Lopes',
    telefone: '35998765432',
    consentimento: true,
    ...campos,
  });
}

describe('mini-site', () => {
  it('mostra só turmas ativas, com "lotada" e sem dados de alunos', async () => {
    await cenario(async (tx) => {
      const e = await escolaComSlug(tx, 'Escola Mini-site');
      await tx.insert(turmas).values({
        escolaId: e.escolaId,
        modalidadeId: e.modalidadeId,
        nome: 'Turma inativa',
        ativa: false,
      });
      // A turma de teste tem capacidade 1: uma matrícula a deixa lotada.
      const [aluno] = await tx
        .insert(alunos)
        .values({ escolaId: e.escolaId, nome: 'Aluno' })
        .returning({ id: alunos.id });
      await tx.insert(matriculas).values({
        escolaId: e.escolaId,
        alunoId: aluno!.id,
        turmaId: e.turmaId,
        planoId: e.planoId,
        diaVencimento: 10,
        dataInicio: '2026-01-01',
      });

      const site = await obterMiniSite(tx, e.slug);
      expect(site?.escola.nome).toBe('Escola Mini-site');
      expect(site?.modalidades).toHaveLength(1);
      expect(site?.modalidades[0]!.turmas).toEqual([
        expect.objectContaining({ id: e.turmaId, nome: 'Ballet Baby', lotada: true }),
      ]);
      expect(JSON.stringify(site)).not.toContain('Aluno"');
      expect(await obterMiniSite(tx, 'escola-que-nao-existe')).toBeNull();
    });
  });

  it('grava o pedido na escola do endereço, com consentimento e observações', async () => {
    await cenario(async (tx) => {
      const e = await escolaComSlug(tx, 'Escola A');
      const outra = await escolaComSlug(tx, 'Escola B');
      const agora = new Date('2026-12-07T15:00:00Z');

      await registrarPedidoDeAula(
        tx,
        e.slug,
        pedido({ turmaId: e.turmaId, idade: 6, mensagem: 'Primeira vez.' }),
        agora,
      );
      const [lead] = await tx.select().from(leads).where(eq(leads.escolaId, e.escolaId));
      expect(lead).toMatchObject({
        nome: 'Marina Lopes',
        telefone: '35998765432',
        status: 'novo',
        origem: 'Mini-site',
        modalidadeInteresse: 'Ballet',
        turmaInteresseId: e.turmaId,
        observacoes: 'Idade do aluno: 6 anos.\nPrimeira vez.',
        consentimentoEm: agora,
      });

      // Turma de outra escola não é aceita.
      await expect(
        registrarPedidoDeAula(tx, e.slug, pedido({ turmaId: outra.turmaId }), agora),
      ).rejects.toThrow('Turma não encontrada');
    });
  });

  it('aceita até 3 pedidos do mesmo celular em 24 horas por escola', async () => {
    await cenario(async (tx) => {
      const e = await escolaComSlug(tx, 'Escola Spam');
      const outra = await escolaComSlug(tx, 'Outra escola');
      const agora = new Date();
      for (let i = 0; i < 3; i++) await registrarPedidoDeAula(tx, e.slug, pedido(), agora);
      await expect(registrarPedidoDeAula(tx, e.slug, pedido(), agora)).rejects.toThrow(
        'Recebemos seus pedidos anteriores',
      );
      // O limite é por escola.
      await expect(registrarPedidoDeAula(tx, outra.slug, pedido(), agora)).resolves.toBeUndefined();
    });
  });
});

describe('leads no painel', () => {
  it('dono lista, conta novos, agenda aula; professor e outra escola não veem', async () => {
    await cenario(async (tx) => {
      const e = await escolaComSlug(tx, 'Escola Leads');
      const outra = await escolaComSlug(tx, 'Escola Vizinha');
      const leadId = await comoUsuario(tx, e.dono, (t) =>
        criarLead(t, e.escolaId, {
          nome: 'Rui Alves',
          telefone: '35999990002',
          modalidadeInteresse: 'Ballet',
          turmaInteresseId: e.turmaId,
          origem: 'Instagram',
          observacoes: null,
        }),
      );

      expect(await comoUsuario(tx, e.dono, (t) => contarLeadsNovos(t, e.escolaId))).toBe(1);
      await comoUsuario(tx, e.dono, (t) =>
        agendarAulaExperimental(t, e.escolaId, leadId, '2026-12-10', '17:30'),
      );
      const [lead] = await comoUsuario(tx, e.dono, (t) => listarLeads(t, e.escolaId));
      expect(lead).toMatchObject({
        nome: 'Rui Alves',
        turmaInteresse: 'Ballet Baby',
        etapa: 'aula_experimental',
        aulaExperimental: '2026-12-10T20:30:00.000Z',
      });

      expect(await comoUsuario(tx, e.professor, (t) => listarLeads(t, e.escolaId))).toEqual([]);
      expect(await comoUsuario(tx, outra.dono, (t) => listarLeads(t, e.escolaId))).toEqual([]);
      await expect(
        comoUsuario(tx, outra.dono, (t) => alterarEtapa(t, e.escolaId, leadId, 'perdido')),
      ).rejects.toThrow('Lead não encontrado.');
      await expect(
        comoUsuario(tx, e.professor, (t) => alterarEtapa(t, e.escolaId, leadId, 'perdido')),
      ).rejects.toThrow('Lead não encontrado.');
    });
  });
});
