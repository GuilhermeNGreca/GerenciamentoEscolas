import { describe, expect, it } from 'vitest';

import { novoMembroSchema } from '@/features/equipe/schema';
import { dadosEscolaSchema } from '@/features/escolas/schema';

import { planoFormSchema } from './schema';

describe('planoFormSchema', () => {
  it('converte reais em centavos e ignora aulas fora do pacote', () => {
    expect(
      planoFormSchema.parse({
        nome: 'Mensal',
        valor: 149.9,
        periodicidade: 'mensal',
        quantidadeAulas: 8,
      }),
    ).toEqual({
      nome: 'Mensal',
      valorCentavos: 14990,
      periodicidade: 'mensal',
      quantidadeAulas: null,
    });
    expect(
      planoFormSchema.parse({
        nome: 'Pacote',
        valor: '300',
        periodicidade: 'pacote',
        quantidadeAulas: 10,
      }),
    ).toMatchObject({ valorCentavos: 30000, quantidadeAulas: 10 });
  });

  it('exige valor e a quantidade de aulas do pacote', () => {
    const resultado = planoFormSchema.safeParse({
      nome: 'Pacote',
      valor: '',
      periodicidade: 'pacote',
      quantidadeAulas: '',
    });
    expect(resultado.error?.issues.map((i) => i.path.join('.'))).toEqual([
      'valor',
      'quantidadeAulas',
    ]);
  });
});

describe('outros formulários das configurações', () => {
  it('e-mail da equipe em minúsculas, sem repetir o dado no erro', () => {
    expect(
      novoMembroSchema.parse({ nome: 'Paula Lima', email: ' Paula@Escola.TEST ', papel: 'gestor' })
        .email,
    ).toBe('paula@escola.test');
    const erro = novoMembroSchema.safeParse({ nome: 'Paula', email: 'paula@', papel: 'dono' });
    expect(erro.error?.issues.map((i) => i.message)).toEqual([
      'E-mail inválido.',
      'Escolha o papel.',
    ]);
  });

  it('WhatsApp da escola normalizado e estado obrigatório', () => {
    expect(
      dadosEscolaSchema.parse({
        nome: 'Escola Ginga',
        telefone: '(35) 99999-0000',
        cidade: 'Pouso Alegre',
        uf: 'MG',
      }).telefone,
    ).toBe('35999990000');
    expect(
      dadosEscolaSchema.safeParse({ nome: 'Escola', telefone: '1234', cidade: 'X', uf: null })
        .success,
    ).toBe(false);
  });
});
