// Sobe o `pnpm dev` para os testes E2E e copia a saída para e2e/.servidor.log.
// O código de acesso do portal (login por celular) só aparece no terminal em desenvolvimento,
// então os testes leem esse arquivo.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';

const log = createWriteStream(new URL('./.servidor.log', import.meta.url));
const servidor = spawn('pnpm', ['dev'], { shell: true, env: process.env });
for (const saida of [servidor.stdout, servidor.stderr]) {
  saida.on('data', (dados) => {
    process.stdout.write(dados);
    log.write(dados);
  });
}
servidor.on('exit', (codigo) => process.exit(codigo ?? 0));
for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, () => servidor.kill(sinal));
}
