import { afterEach, describe, expect, it, vi } from 'vitest';

import { obterAmbiente, servicosDeTesteLiberados } from './ambiente';

afterEach(() => vi.unstubAllEnvs());

describe('obterAmbiente', () => {
  it('é desenvolvimento fora do build de produção', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('AMBIENTE', '');
    expect(obterAmbiente()).toBe('desenvolvimento');
    expect(servicosDeTesteLiberados()).toBe(true);
  });

  it('build de produção sem AMBIENTE é produção e bloqueia os serviços simulados', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AMBIENTE', '');
    expect(obterAmbiente()).toBe('producao');
    expect(servicosDeTesteLiberados()).toBe(false);
  });

  it('valor desconhecido em AMBIENTE também é produção', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AMBIENTE', 'Homologacao ');
    expect(obterAmbiente()).toBe('producao');
  });

  it('AMBIENTE=homologacao libera os serviços simulados no build de produção', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AMBIENTE', 'homologacao');
    expect(obterAmbiente()).toBe('homologacao');
    expect(servicosDeTesteLiberados()).toBe(true);
  });
});
