import 'server-only';

/** Lê uma variável obrigatória só quando ela é usada, para o site ser gerado sem segredos. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta a variável ${name}. Veja o arquivo .env.example.`);
  return value;
}
