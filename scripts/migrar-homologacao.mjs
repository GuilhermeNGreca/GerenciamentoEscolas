// Aplica as migrações no banco de homologação (rode com `pnpm db:migrate:homologacao`).
// Lê o .env.homologacao e recusa seguir se a DATABASE_URL faltar ou apontar para o banco local,
// para nunca "dar certo" no banco errado. Mostra só o servidor, nunca a senha.
import { spawnSync } from 'node:child_process';

function falhar(mensagem) {
  console.error(`\n✖ ${mensagem}\n`);
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) {
  falhar(
    'DATABASE_URL não encontrada. Crie o arquivo .env.homologacao na pasta do projeto com a linha ' +
      'DATABASE_URL=... (string do Session pooler do Supabase).',
  );
}

let endereco;
try {
  endereco = new URL(url);
} catch {
  falhar('A DATABASE_URL do .env.homologacao não é um endereço válido. Confira se colou inteira.');
}
if (/^(127\.0\.0\.1|localhost)$/.test(endereco.hostname)) {
  falhar('A DATABASE_URL do .env.homologacao aponta para o banco local, não para o Supabase.');
}
if (url.includes('[YOUR-PASSWORD]')) {
  falhar('Troque [YOUR-PASSWORD] pela senha do banco na DATABASE_URL do .env.homologacao.');
}

console.log(`\nAplicando as migrações em ${endereco.host} (usuário ${endereco.username})...\n`);
const resultado = spawnSync(process.execPath, ['./node_modules/drizzle-kit/bin.cjs', 'migrate'], {
  stdio: 'inherit',
  env: process.env,
});
process.exit(resultado.status ?? 1);
