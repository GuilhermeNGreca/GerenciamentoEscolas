import { describe, expect, it } from 'vitest';

import { instanteEmSaoPaulo, linkWhatsApp, observacoesDoPedido } from './regras';
import { leadFormSchema, pedidoAulaSchema, pedidoAulaVazio } from './schema';

describe('regras de leads', () => {
  it('monta o link do WhatsApp com DDI e texto codificado', () => {
    expect(linkWhatsApp('35999990001')).toBe('https://wa.me/5535999990001');
    expect(linkWhatsApp('(35) 99999-0001', 'Olá, tudo bem?')).toBe(
      'https://wa.me/5535999990001?text=Ol%C3%A1%2C%20tudo%20bem%3F',
    );
  });

  it('converte data e hora de São Paulo para UTC', () => {
    expect(instanteEmSaoPaulo('2026-12-10', '17:30').toISOString()).toBe(
      '2026-12-10T20:30:00.000Z',
    );
  });

  it('junta idade e mensagem nas observações', () => {
    expect(observacoesDoPedido(7, 'Ela já fez ballet.')).toBe(
      'Idade do aluno: 7 anos.\nEla já fez ballet.',
    );
    expect(observacoesDoPedido(null, null)).toBeNull();
  });
});

describe('pedidoAulaSchema', () => {
  const valido = {
    ...pedidoAulaVazio(),
    nome: 'Marina Lopes',
    telefone: '(35) 99876-5432',
    consentimento: true,
  };

  it('aceita o pedido e normaliza os campos', () => {
    expect(pedidoAulaSchema.parse({ ...valido, idade: 7 })).toMatchObject({
      telefone: '35998765432',
      turmaId: null,
      idade: 7,
      mensagem: null,
    });
  });

  it('exige consentimento e celular válido, sem repetir o dado no erro', () => {
    const resultado = pedidoAulaSchema.safeParse({
      ...valido,
      telefone: '12345',
      consentimento: false,
    });
    expect(resultado.success).toBe(false);
    const mensagens = resultado.error!.issues.map((issue) => issue.message);
    expect(mensagens).toContain('Para enviar, autorize o contato da escola.');
    expect(mensagens.join(' ')).not.toContain('12345');
  });
});

describe('leadFormSchema', () => {
  it('exige origem e aceita turma vazia', () => {
    const base = {
      nome: 'Rui Alves',
      telefone: '35999990002',
      modalidadeInteresse: '',
      turmaInteresseId: null,
      observacoes: '',
    };
    expect(leadFormSchema.safeParse({ ...base, origem: null }).success).toBe(false);
    expect(leadFormSchema.parse({ ...base, origem: 'Instagram' })).toMatchObject({
      turmaInteresseId: null,
      modalidadeInteresse: null,
    });
  });
});
