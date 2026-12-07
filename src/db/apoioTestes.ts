/**
 * Apoio aos testes de banco (*.db.test.ts): transações desfeitas, execução com o RLS de um
 * usuário e uma escola mínima de teste. Usado só pelos testes, no Supabase LOCAL.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

import { sql, TransactionRollbackError } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { obterDatabaseUrl } from './env';
import type { TxRls } from './rls';
import * as schema from './schema';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

export function criarBancoDeTeste() {
  const conexao = postgres(obterDatabaseUrl(), { prepare: false, max: 1, onnotice: () => {} });
  return { db: drizzle(conexao, { schema }), fechar: () => conexao.end() };
}

type BancoDeTeste = ReturnType<typeof criarBancoDeTeste>['db'];

/** Roda o cenário numa transação que sempre é desfeita. */
export async function cenario(db: BancoDeTeste, teste: (tx: TxRls) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await teste(tx);
      tx.rollback();
    });
  } catch (erro) {
    if (!(erro instanceof TransactionRollbackError)) throw erro;
  }
}

/** Executa como o usuário (papel authenticated + JWT), num savepoint: erros desfazem só ele. */
export function comoUsuario<T>(tx: TxRls, userId: string, consulta: (tx: TxRls) => Promise<T>) {
  return tx.transaction(async (sp) => {
    const claims = JSON.stringify({ sub: userId, role: 'authenticated' });
    await sp.execute(sql`select set_config('request.jwt.claims', ${claims}, true)`);
    await sp.execute(sql`set local role authenticated`);
    const resultado = await consulta(sp);
    await sp.execute(sql`reset role`);
    return resultado;
  });
}

export async function criarUsuarioAuth(tx: TxRls) {
  const id = randomUUID();
  await tx.execute(sql`
    insert into auth.users (instance_id, id, aud, role, email)
    values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
            ${`teste-${id}@apoio.test`})`);
  return id;
}

/** Escola com dono, professor, modalidade, nível, uma turma (capacidade 1) e um plano. */
export async function criarEscolaDeTeste(tx: TxRls, nome: string) {
  const { escolas, membrosEscola, modalidades, niveis, planos, turmas } = schema;
  const [escola] = await tx
    .insert(escolas)
    .values({ nome, slug: `teste-${randomUUID()}` })
    .returning({ id: escolas.id });
  const escolaId = escola!.id;
  const dono = await criarUsuarioAuth(tx);
  const professor = await criarUsuarioAuth(tx);
  const membros = await tx
    .insert(membrosEscola)
    .values([
      { escolaId, userId: dono, papel: 'dono', nome: 'Dono' },
      { escolaId, userId: professor, papel: 'professor', nome: 'Professor' },
    ])
    .returning({ id: membrosEscola.id, papel: membrosEscola.papel });
  const professorMembroId = membros.find((m) => m.papel === 'professor')!.id;
  const [modalidade] = await tx
    .insert(modalidades)
    .values({ escolaId, nome: 'Ballet' })
    .returning({ id: modalidades.id });
  const [nivel] = await tx
    .insert(niveis)
    .values({ escolaId, modalidadeId: modalidade!.id, nome: 'Iniciante' })
    .returning({ id: niveis.id });
  const [turma] = await tx
    .insert(turmas)
    .values({ escolaId, modalidadeId: modalidade!.id, nome: 'Ballet Baby', capacidade: 1 })
    .returning({ id: turmas.id });
  const [plano] = await tx
    .insert(planos)
    .values({ escolaId, nome: 'Mensal', valorCentavos: 15000, periodicidade: 'mensal' })
    .returning({ id: planos.id });
  return {
    escolaId,
    dono,
    professor,
    professorMembroId,
    modalidadeId: modalidade!.id,
    nivelId: nivel!.id,
    turmaId: turma!.id,
    planoId: plano!.id,
  };
}
