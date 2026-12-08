import { afterEach, describe, expect, it, vi } from 'vitest';

import { destinoDoLink, enderecoDeConfirmacao, loginPorLink } from './loginPorEmail';

afterEach(() => vi.unstubAllEnvs());

describe('loginPorLink', () => {
  it('só liga com LOGIN_POR_EMAIL=link', () => {
    vi.stubEnv('LOGIN_POR_EMAIL', '');
    expect(loginPorLink()).toBe(false);
    vi.stubEnv('LOGIN_POR_EMAIL', 'link');
    expect(loginPorLink()).toBe(true);
  });
});

describe('destinoDoLink', () => {
  it('aceita o cadastro e páginas do painel', () => {
    expect(destinoDoLink('/cadastro')).toBe('/cadastro');
    expect(destinoDoLink('/painel/alunos?ver=arquivados')).toBe('/painel/alunos?ver=arquivados');
    expect(destinoDoLink('/painel')).toBe('/painel');
  });

  it('cai no painel para qualquer outro destino (evita redirecionamento para fora)', () => {
    for (const invalido of [
      null,
      undefined,
      '',
      'https://site-malicioso.com',
      '//site-malicioso.com',
      '/painelfalso',
      '/painel/entrar',
      '/portal',
      '/cadastro/../painel',
      '/painel\\..\\x',
    ]) {
      expect(destinoDoLink(invalido)).toBe('/painel');
    }
  });
});

describe('enderecoDeConfirmacao', () => {
  it('monta o link de volta com o destino codificado', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://teste.vercel.app');
    expect(enderecoDeConfirmacao('/painel/alunos?ver=arquivados')).toBe(
      'https://teste.vercel.app/auth/confirmar?proxima=%2Fpainel%2Falunos%3Fver%3Darquivados',
    );
  });
});
