import { describe, expect, it } from 'vitest';

import { destinoSeguro } from '@/lib/auth/destino';

describe('destinoSeguro', () => {
  it('aceita caminhos internos da área', () => {
    expect(destinoSeguro('/painel/alunos', '/painel')).toBe('/painel/alunos');
    expect(destinoSeguro('/painel/alunos?busca=ana', '/painel')).toBe('/painel/alunos?busca=ana');
    expect(destinoSeguro('/portal', '/portal')).toBe('/portal');
  });

  it('usa a página inicial da área quando não há destino', () => {
    expect(destinoSeguro(undefined, '/painel')).toBe('/painel');
    expect(destinoSeguro('', '/portal')).toBe('/portal');
  });

  it('recusa sites externos e truques de URL', () => {
    expect(destinoSeguro('https://malicioso.com', '/painel')).toBe('/painel');
    expect(destinoSeguro('//malicioso.com', '/painel')).toBe('/painel');
    expect(destinoSeguro('/\\malicioso.com', '/painel')).toBe('/painel');
  });

  it('recusa caminhos de outra área ou parecidos', () => {
    expect(destinoSeguro('/portal/mensalidades', '/painel')).toBe('/painel');
    expect(destinoSeguro('/painelfalso', '/painel')).toBe('/painel');
    expect(destinoSeguro('/painel/entrar', '/painel')).toBe('/painel');
  });
});
