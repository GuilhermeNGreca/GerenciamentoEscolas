'use server';

import { revalidatePath } from 'next/cache';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { salvarChamada } from './cadastro';
import { salvarChamadaSchema } from './schema';

export async function salvarChamadaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola, membroId, papel } = await exigirPapel(['dono', 'gestor', 'professor']);
  const dados = salvarChamadaSchema.safeParse(entrada);
  if (!dados.success) {
    return { ok: false, erro: dados.error.issues[0]?.message ?? 'Chamada inválida.' };
  }

  try {
    await consultarComoUsuario((tx) =>
      salvarChamada(tx, escola.id, { membroId, papel }, dados.data, hojeEmSaoPaulo()),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao salvar chamada');
  }
  revalidatePath(`/painel/turmas/${dados.data.turmaId}`, 'layout');
  revalidatePath('/painel');
  revalidatePath('/painel/alunos', 'layout');
  return { ok: true };
}
