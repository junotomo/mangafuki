// Dá o papel de administrador a uma conta que já existe.
// Uso: npm run admin -- pessoa@exemplo.com
import { Client } from 'pg';

try {
  process.loadEnvFile('.env.local');
} catch {
  // Em produção, as variáveis já vêm do ambiente.
}

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Informe o e-mail da conta: npm run admin -- pessoa@exemplo.com');
  process.exit(1);
}

const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query<{ name: string }>(
  `UPDATE users SET role = 'admin' WHERE email = $1 RETURNING name`,
  [email],
);
await db.end();

if (rows[0]) {
  console.info(`${rows[0].name} agora é administrador.`);
} else {
  console.error('Nenhuma conta usa este e-mail. Crie a conta no site primeiro.');
  process.exitCode = 1;
}
