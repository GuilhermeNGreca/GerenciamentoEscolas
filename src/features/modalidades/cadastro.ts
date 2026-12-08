import { and, asc, count, eq, isNull } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { alunos, modalidades, niveis } from '@/db/schema';
import { ErroDeNegocio } from '@/lib/erros';

import { listarModalidades } from './queries';
import type { DadosModalidade, Direcao } from './schema';

const MODALIDADE_NAO_ENCONTRADA = 'Modalidade não encontrada.';
const NIVEL_NAO_ENCONTRADO = 'Nível não encontrado.';

async function obterModalidade(tx: TxRls, escolaId: string, modalidadeId: string) {
  const modalidade = (await listarModalidades(tx, escolaId)).find((m) => m.id === modalidadeId);
  if (!modalidade) throw new ErroDeNegocio(MODALIDADE_NAO_ENCONTRADA);
  return modalidade;
}

export async function criarModalidade(
  tx: TxRls,
  escolaId: string,
  dados: DadosModalidade,
): Promise<string> {
  const [modalidade] = await tx
    .insert(modalidades)
    .values({ escolaId, ...dados })
    .returning({ id: modalidades.id });
  return modalidade!.id;
}

export async function atualizarModalidade(
  tx: TxRls,
  escolaId: string,
  modalidadeId: string,
  dados: DadosModalidade,
): Promise<void> {
  const alteradas = await tx
    .update(modalidades)
    .set(dados)
    .where(
      and(
        eq(modalidades.escolaId, escolaId),
        eq(modalidades.id, modalidadeId),
        isNull(modalidades.arquivadoEm),
      ),
    )
    .returning({ id: modalidades.id });
  if (alteradas.length === 0) throw new ErroDeNegocio(MODALIDADE_NAO_ENCONTRADA);
}

export async function arquivarModalidade(
  tx: TxRls,
  escolaId: string,
  modalidadeId: string,
): Promise<void> {
  const { turmasAtivas } = await obterModalidade(tx, escolaId, modalidadeId);
  if (turmasAtivas.length > 0) {
    throw new ErroDeNegocio(
      `Desative antes as turmas desta modalidade: ${turmasAtivas.join(', ')}.`,
    );
  }
  await tx
    .update(modalidades)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(modalidades.escolaId, escolaId), eq(modalidades.id, modalidadeId)));
}

/** Níveis ativos da modalidade, na ordem em que aparecem. */
async function niveisEmOrdem(tx: TxRls, escolaId: string, modalidadeId: string) {
  return tx
    .select({ id: niveis.id })
    .from(niveis)
    .where(
      and(
        eq(niveis.escolaId, escolaId),
        eq(niveis.modalidadeId, modalidadeId),
        isNull(niveis.arquivadoEm),
      ),
    )
    .orderBy(asc(niveis.ordem), asc(niveis.nome));
}

async function obterNivel(tx: TxRls, escolaId: string, nivelId: string) {
  const [nivel] = await tx
    .select({ id: niveis.id, modalidadeId: niveis.modalidadeId })
    .from(niveis)
    .where(and(eq(niveis.escolaId, escolaId), eq(niveis.id, nivelId), isNull(niveis.arquivadoEm)));
  if (!nivel) throw new ErroDeNegocio(NIVEL_NAO_ENCONTRADO);
  return nivel;
}

export async function criarNivel(
  tx: TxRls,
  escolaId: string,
  modalidadeId: string,
  nome: string,
): Promise<string> {
  await obterModalidade(tx, escolaId, modalidadeId);
  const existentes = await niveisEmOrdem(tx, escolaId, modalidadeId);
  const [nivel] = await tx
    .insert(niveis)
    .values({ escolaId, modalidadeId, nome, ordem: existentes.length + 1 })
    .returning({ id: niveis.id });
  return nivel!.id;
}

export async function renomearNivel(
  tx: TxRls,
  escolaId: string,
  nivelId: string,
  nome: string,
): Promise<void> {
  await obterNivel(tx, escolaId, nivelId);
  await tx
    .update(niveis)
    .set({ nome })
    .where(and(eq(niveis.escolaId, escolaId), eq(niveis.id, nivelId)));
}

/** Troca o nível de lugar com o vizinho e renumera a modalidade (1, 2, 3…). */
export async function moverNivel(
  tx: TxRls,
  escolaId: string,
  nivelId: string,
  direcao: Direcao,
): Promise<void> {
  const { modalidadeId } = await obterNivel(tx, escolaId, nivelId);
  const ids = (await niveisEmOrdem(tx, escolaId, modalidadeId)).map((n) => n.id);
  const posicao = ids.indexOf(nivelId);
  const destino = direcao === 'subir' ? posicao - 1 : posicao + 1;
  if (destino < 0 || destino >= ids.length) return;
  [ids[posicao], ids[destino]] = [ids[destino]!, ids[posicao]!];
  for (const [indice, id] of ids.entries()) {
    await tx
      .update(niveis)
      .set({ ordem: indice + 1 })
      .where(and(eq(niveis.escolaId, escolaId), eq(niveis.id, id)));
  }
}

export async function arquivarNivel(tx: TxRls, escolaId: string, nivelId: string): Promise<void> {
  await obterNivel(tx, escolaId, nivelId);
  const [contagem] = await tx
    .select({ total: count() })
    .from(alunos)
    .where(
      and(eq(alunos.escolaId, escolaId), eq(alunos.nivelId, nivelId), isNull(alunos.arquivadoEm)),
    );
  const total = contagem?.total ?? 0;
  if (total > 0) {
    throw new ErroDeNegocio(
      total === 1
        ? 'Há 1 aluno neste nível. Mude o nível dele antes de arquivar.'
        : `Há ${total} alunos neste nível. Mude o nível deles antes de arquivar.`,
    );
  }
  await tx
    .update(niveis)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(niveis.escolaId, escolaId), eq(niveis.id, nivelId)));
}
