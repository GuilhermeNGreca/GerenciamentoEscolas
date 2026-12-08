/**
 * Cadastro de escola nova no banco LOCAL. A criação roda fora do RLS (como no app); a leitura,
 * com o RLS do dono novo. Cada teste roda numa transação desfeita no fim.
 */
import { afterAll, describe, expect, it } from 'vitest';

import {
  cenario as cenarioNoBanco,
  comoUsuario,
  criarBancoDeTeste,
  criarEscolaDeTeste,
  criarUsuarioAuth,
} from '@/db/apoioTestes';

const { criarEscola } = await import('@/features/escolas/cadastro');
const { obterDadosDaEscola } = await import('@/features/escolas/configuracao');
const { obterPrimeirosPassos } = await import('@/features/escolas/primeirosPassos');
const { listarModalidades } = await import('@/features/modalidades/queries');
const { listarPlanos } = await import('@/features/planos/queries');
const { listarEquipe } = await import('@/features/equipe/queries');
type TxRls = import('@/db/rls').TxRls;

const banco = criarBancoDeTeste();
afterAll(() => banco.fechar());
const cenario = (teste: (tx: TxRls) => Promise<void>) => cenarioNoBanco(banco.db, teste);

const NOVA = {
  nomeDono: 'Marina Duarte',
  nome: 'Studio Dança Livre',
  telefone: '35977776666',
  cidade: 'Itajubá',
  uf: 'MG' as const,
  slug: 'studio-danca-livre-teste',
  modalidade: 'Dança contemporânea',
  planoNome: 'Mensal',
  planoValorCentavos: 16000,
};

describe('cadastro de escola nova', () => {
  it('cria escola, dono, modalidade e plano; o dono só enxerga a própria escola', async () => {
    await cenario(async (tx) => {
      const outra = await criarEscolaDeTeste(tx, 'Outra escola');
      const marina = await criarUsuarioAuth(tx);
      const escolaId = await criarEscola(tx, marina, NOVA);

      await comoUsuario(tx, marina, async (t) => {
        expect(await obterDadosDaEscola(t, escolaId)).toEqual({
          nome: 'Studio Dança Livre',
          slug: 'studio-danca-livre-teste',
          telefone: '35977776666',
          cidade: 'Itajubá',
          uf: 'MG',
        });
        expect((await listarEquipe(t, escolaId)).map((m) => [m.nome, m.papel])).toEqual([
          ['Marina Duarte', 'dono'],
        ]);
        expect((await listarModalidades(t, escolaId)).map((m) => m.nome)).toEqual([
          'Dança contemporânea',
        ]);
        expect(await listarPlanos(t, escolaId)).toMatchObject([
          { nome: 'Mensal', valorCentavos: 16000, periodicidade: 'mensal', matriculas: 0 },
        ]);
        expect(await obterPrimeirosPassos(t, escolaId)).toEqual({
          turma: false,
          aluno: false,
          equipe: false,
          miniSite: false,
        });
        expect(await obterDadosDaEscola(t, outra.escolaId)).toBeNull();
      });
    });
  });

  it('recusa endereço em uso e quem já faz parte de uma escola', async () => {
    await cenario(async (tx) => {
      const marina = await criarUsuarioAuth(tx);
      await criarEscola(tx, marina, NOVA);

      const outraPessoa = await criarUsuarioAuth(tx);
      await expect(criarEscola(tx, outraPessoa, NOVA)).rejects.toThrow(
        'Este endereço já está em uso.',
      );
      await expect(
        criarEscola(tx, marina, { ...NOVA, slug: 'segunda-escola-da-marina' }),
      ).rejects.toThrow('Esta conta já faz parte de uma escola.');
    });
  });
});
