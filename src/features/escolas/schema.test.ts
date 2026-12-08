import { describe, expect, it } from 'vitest';

import { novaEscolaSchema, sugerirSlug } from './schema';

const VALIDA = {
  nomeDono: 'Marina Duarte',
  nome: 'Studio Dança Livre',
  telefone: '(35) 97777-6666',
  cidade: 'Itajubá',
  uf: 'MG',
  slug: 'Studio-Danca-Livre',
  modalidade: 'Ballet',
  planoNome: 'Mensal',
  planoValor: 150.5,
  site: '',
};

describe('cadastro de escola nova', () => {
  it('sugerirSlug tira acentos e símbolos', () => {
    expect(sugerirSlug('  Studio Dança & Arte Livre! ')).toBe('studio-danca-arte-livre');
    expect(sugerirSlug('Escola São João — Futebol')).toBe('escola-sao-joao-futebol');
  });

  it('valida, normaliza o endereço e converte o valor em centavos', () => {
    expect(novaEscolaSchema.parse(VALIDA)).toMatchObject({
      slug: 'studio-danca-livre',
      telefone: '35977776666',
      planoValorCentavos: 15050,
    });
  });

  it('recusa endereço com espaço e o campo anti-robô preenchido', () => {
    const resultado = novaEscolaSchema.safeParse({ ...VALIDA, slug: 'studio danca', site: 'x' });
    expect(resultado.error?.issues.map((i) => i.path.join('.'))).toEqual(['slug', 'site']);
  });
});
