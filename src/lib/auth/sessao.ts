import { redirect } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';

import { executarComRls, type TxRls } from '@/db/rls';
import { obterEscolaDoPortal, type EscolaDoPortal } from '@/features/escolas/queries';
import { criarClienteServidor } from '@/lib/supabase/server';

export type PapelMembro = 'dono' | 'gestor' | 'professor';

export type UsuarioAtual = {
  id: string;
  email: string | null;
  telefone: string | null;
};

export type EscolaAtual = {
  membroId: string;
  papel: PapelMembro;
  nomeMembro: string;
  escola: { id: string; nome: string; slug: string };
};

/** Usuário logado (JWT verificado pelo Supabase com getClaims) ou null. Cacheado por requisição. */
export const obterUsuarioAtual = cache(async (): Promise<UsuarioAtual | null> => {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) {
    return null;
  }
  const { sub, email, phone } = data.claims;
  return { id: sub, email: email || null, telefone: phone || null };
});

const membroComEscolaSchema = z.object({
  id: z.string(),
  papel: z.enum(['dono', 'gestor', 'professor']),
  nome: z.string(),
  escola: z.object({ id: z.string(), nome: z.string(), slug: z.string() }),
});

/**
 * Escola do usuário logado no painel (vínculo ativo em membros_escola) ou null.
 * Se a pessoa for membro de mais de uma escola, usa o vínculo mais antigo; a troca de escola
 * fica para quando houver esse caso de uso.
 */
export const obterEscolaAtual = cache(async (): Promise<EscolaAtual | null> => {
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    return null;
  }
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from('membros_escola')
    .select('id, papel, nome, escola:escolas!inner(id, nome, slug)')
    .eq('user_id', usuario.id)
    .is('arquivado_em', null)
    .order('criado_em')
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    return null;
  }
  const membro = membroComEscolaSchema.safeParse(data);
  if (!membro.success) {
    return null;
  }
  return {
    membroId: membro.data.id,
    papel: membro.data.papel,
    nomeMembro: membro.data.nome,
    escola: membro.data.escola,
  };
});

/**
 * Garante que o usuário do painel tem um dos papéis informados.
 * Sem vínculo: vai para o login. Papel sem permissão: volta para o início do painel.
 */
export async function exigirPapel(papeis: readonly PapelMembro[]): Promise<EscolaAtual> {
  const escolaAtual = await obterEscolaAtual();
  if (!escolaAtual) {
    redirect('/painel/entrar');
  }
  if (!papeis.includes(escolaAtual.papel)) {
    redirect('/painel');
  }
  return escolaAtual;
}

/** Se o usuário logado está vinculado a algum responsável ou aluno (acesso ao portal). */
export const temAcessoAoPortal = cache(async (): Promise<boolean> => {
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    return false;
  }
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc('escolas_do_usuario');
  return !error && Array.isArray(data) && data.length > 0;
});

/**
 * Roda consultas do Drizzle com as permissões (RLS) do usuário logado.
 * Sem sessão válida, lança erro: as áreas logadas já redirecionam antes de chegar aqui.
 */
export async function consultarComoUsuario<T>(consulta: (tx: TxRls) => Promise<T>): Promise<T> {
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    throw new Error('Sessão expirada. Entre novamente.');
  }
  return executarComRls(usuario.id, consulta);
}

/** Escola do usuário do portal (nome no cabeçalho e filtro das consultas). Cacheado por requisição. */
export const obterEscolaDoPortalAtual = cache(async (): Promise<EscolaDoPortal | null> => {
  const usuario = await obterUsuarioAtual();
  if (!usuario) {
    return null;
  }
  return executarComRls(usuario.id, obterEscolaDoPortal);
});
