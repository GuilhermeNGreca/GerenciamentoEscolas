import { and, eq, isNull } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { escolas, membrosEscola, modalidades, planos } from '@/db/schema';
import { ErroDeNegocio } from '@/lib/erros';

import type { DadosNovaEscola } from './schema';

const ENDERECO_EM_USO = 'Este endereço já está em uso. Escolha outro.';

export async function enderecoDisponivel(tx: TxRls, slug: string): Promise<boolean> {
  const [existente] = await tx
    .select({ id: escolas.id })
    .from(escolas)
    .where(eq(escolas.slug, slug))
    .limit(1);
  return !existente;
}

function ehViolacaoDeUnicidade(erro: unknown): boolean {
  const causa = erro instanceof Error && 'cause' in erro ? erro.cause : erro;
  return typeof causa === 'object' && causa !== null && 'code' in causa && causa.code === '23505';
}

/**
 * Cria a escola com quem se cadastrou como dono, a primeira modalidade e o primeiro plano
 * (mensal), tudo na mesma transação. Roda no servidor fora do RLS: ninguém tem permissão de criar
 * escolas pelo banco, e quem chama já confirmou o e-mail (sessão do Supabase Auth).
 */
export async function criarEscola(
  tx: TxRls,
  userId: string,
  dados: DadosNovaEscola,
): Promise<string> {
  const [vinculo] = await tx
    .select({ id: membrosEscola.id })
    .from(membrosEscola)
    .where(and(eq(membrosEscola.userId, userId), isNull(membrosEscola.arquivadoEm)))
    .limit(1);
  if (vinculo) {
    throw new ErroDeNegocio(
      'Esta conta já faz parte de uma escola. Para criar outra, use outro e-mail.',
    );
  }
  if (!(await enderecoDisponivel(tx, dados.slug))) throw new ErroDeNegocio(ENDERECO_EM_USO, 'slug');

  let escolaId: string;
  try {
    const [escola] = await tx
      .insert(escolas)
      .values({
        nome: dados.nome,
        slug: dados.slug,
        telefone: dados.telefone,
        cidade: dados.cidade,
        uf: dados.uf,
      })
      .returning({ id: escolas.id });
    escolaId = escola!.id;
  } catch (erro) {
    // Outra escola pegou o mesmo endereço ao mesmo tempo.
    if (ehViolacaoDeUnicidade(erro)) throw new ErroDeNegocio(ENDERECO_EM_USO, 'slug');
    throw erro;
  }
  await tx.insert(membrosEscola).values({ escolaId, userId, papel: 'dono', nome: dados.nomeDono });
  await tx.insert(modalidades).values({ escolaId, nome: dados.modalidade });
  await tx.insert(planos).values({
    escolaId,
    nome: dados.planoNome,
    valorCentavos: dados.planoValorCentavos,
    periodicidade: 'mensal',
  });
  return escolaId;
}
