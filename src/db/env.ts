/** Lê a DATABASE_URL e falha com uma mensagem clara se ela não estiver definida. */
export function obterDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL não definida. Copie o .env.example para .env.local e preencha.');
  }
  return url;
}
