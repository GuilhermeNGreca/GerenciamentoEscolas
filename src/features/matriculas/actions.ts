'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { consultarComoUsuario, exigirPapel } from '@/lib/auth/sessao';
import { hojeEmSaoPaulo } from '@/lib/datas';
import { resultadoDaValidacao, resultadoDoErro, type ResultadoFormulario } from '@/lib/erros';

import { alterarStatusMatricula, criarMatricula } from './cadastro';
import { alterarStatusMatriculaSchema, matriculaSchema, paraDadosMatricula } from './schema';

const GESTAO = ['dono', 'gestor'] as const;

function atualizarTelas(alunoId: string) {
  revalidatePath(`/painel/alunos/${alunoId}`);
  revalidatePath('/painel/alunos');
  revalidatePath('/painel');
}

export async function matricularAlunoAction(
  alunoId: unknown,
  entrada: unknown,
): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const id = z.uuid().safeParse(alunoId);
  if (!id.success) return { ok: false, erro: 'Aluno não encontrado.' };
  const dados = matriculaSchema.safeParse(entrada);
  if (!dados.success) return resultadoDaValidacao(dados.error.issues);

  try {
    await consultarComoUsuario((tx) =>
      criarMatricula(tx, escola.id, id.data, paraDadosMatricula(dados.data)),
    );
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao matricular aluno');
  }
  atualizarTelas(id.data);
  return { ok: true };
}

export async function alterarStatusMatriculaAction(entrada: unknown): Promise<ResultadoFormulario> {
  const { escola } = await exigirPapel(GESTAO);
  const dados = alterarStatusMatriculaSchema.safeParse(entrada);
  if (!dados.success) return { ok: false, erro: 'Matrícula não encontrada.' };

  try {
    const alunoId = await consultarComoUsuario((tx) =>
      alterarStatusMatricula(
        tx,
        escola.id,
        dados.data.matriculaId,
        dados.data.acao,
        hojeEmSaoPaulo(),
      ),
    );
    atualizarTelas(alunoId);
  } catch (erro) {
    return resultadoDoErro(erro, 'Falha ao alterar matrícula');
  }
  return { ok: true };
}
