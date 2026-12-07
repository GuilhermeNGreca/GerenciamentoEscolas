import { describe, expect, it } from 'vitest';

import { ALUNO_FORM_VAZIO, alunoFormSchema, responsavelSchema } from '@/features/alunos/schema';

const UUID = '6a000000-0000-4000-8000-000000000001';

function caminhosComErro(entrada: unknown) {
  const resultado = alunoFormSchema.safeParse(entrada);
  return resultado.success ? [] : resultado.error.issues.map((issue) => issue.path.join('.'));
}

describe('responsavelSchema', () => {
  it('normaliza celular e CPF e trata opcionais vazios como null', () => {
    expect(
      responsavelSchema.parse({
        nome: '  Patrícia Silva ',
        telefone: '(35) 91234-0001',
        email: '',
        cpf: '529.982.247-25',
      }),
    ).toEqual({ nome: 'Patrícia Silva', telefone: '35912340001', email: null, cpf: '52998224725' });
  });

  it('exige celular válido e recusa CPF inválido sem repetir o valor na mensagem', () => {
    const resultado = responsavelSchema.safeParse({
      nome: 'Patrícia Silva',
      telefone: '3421-0001',
      email: 'nao-e-email',
      cpf: '529.982.247-26',
    });
    expect(resultado.success).toBe(false);
    const mensagens = resultado.error!.issues.map((issue) => issue.message).join(' | ');
    expect(mensagens).toContain('Celular inválido');
    expect(mensagens).toContain('CPF inválido.');
    expect(mensagens).toContain('E-mail inválido.');
    expect(mensagens).not.toContain('3421');
    expect(mensagens).not.toContain('529');
  });
});

describe('alunoFormSchema', () => {
  it('aluno com responsável novo', () => {
    const resultado = alunoFormSchema.parse({
      ...ALUNO_FORM_VAZIO,
      nome: 'Laura Mendes',
      dataNascimento: '2016-04-10',
      responsavelNome: 'Bruna Mendes',
      responsavelTelefone: '35 99876-5432',
    });
    expect(resultado).toEqual({
      aluno: {
        nome: 'Laura Mendes',
        dataNascimento: '2016-04-10',
        telefone: null,
        observacoesSaude: null,
        nivelId: null,
      },
      responsavel: {
        modo: 'novo',
        dados: { nome: 'Bruna Mendes', telefone: '35998765432', email: null, cpf: null },
      },
    });
  });

  it('erros do responsável novo apontam para os campos achatados do formulário', () => {
    expect(caminhosComErro({ ...ALUNO_FORM_VAZIO, nome: 'Laura Mendes' })).toEqual([
      'responsavelNome',
      'responsavelTelefone',
    ]);
  });

  it('aluno com responsável já cadastrado ignora os campos de responsável novo', () => {
    const resultado = alunoFormSchema.parse({
      ...ALUNO_FORM_VAZIO,
      nome: 'Laura Mendes',
      modoResponsavel: 'existente',
      responsavelId: UUID,
      responsavelTelefone: 'lixo',
    });
    expect(resultado.responsavel).toEqual({ modo: 'existente', id: UUID });
  });

  it('responsável existente exige a escolha', () => {
    expect(
      caminhosComErro({ ...ALUNO_FORM_VAZIO, nome: 'Laura Mendes', modoResponsavel: 'existente' }),
    ).toEqual(['responsavelId']);
  });

  it('aluno sem responsável precisa do próprio celular', () => {
    expect(
      caminhosComErro({ ...ALUNO_FORM_VAZIO, nome: 'Carlos Souza', modoResponsavel: 'nenhum' }),
    ).toEqual(['telefone']);

    const resultado = alunoFormSchema.parse({
      ...ALUNO_FORM_VAZIO,
      nome: 'Carlos Souza',
      modoResponsavel: 'nenhum',
      telefone: '(35) 98888-7777',
    });
    expect(resultado.aluno.telefone).toBe('35988887777');
    expect(resultado.responsavel).toEqual({ modo: 'nenhum' });
  });

  it('valida nome, data de nascimento e nível', () => {
    expect(
      caminhosComErro({
        ...ALUNO_FORM_VAZIO,
        nome: 'Lu',
        dataNascimento: '2999-01-01',
        nivelId: 'nao-e-uuid',
        responsavelNome: 'Bruna Mendes',
        responsavelTelefone: '35998765432',
      }),
    ).toEqual(['nome', 'dataNascimento', 'nivelId']);
  });
});
