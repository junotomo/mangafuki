import 'server-only';
import { attachDatabasePool } from '@vercel/functions';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { requireEnv } from '@/env';
import * as schema from './schema';

type Database = NodePgDatabase<typeof schema>;

// O recarregamento em desenvolvimento repete este módulo. O global evita abrir conexões novas.
const cache = globalThis as { mangafukiDb?: Database };

function connect(): Database {
  const pool = new Pool({ connectionString: requireEnv('DATABASE_URL'), idleTimeoutMillis: 5000 });
  // O banco pode fechar uma conexão parada. Sem isto, o erro derruba o site.
  pool.on('error', (error) => console.error('Conexão com o banco perdida.', error));
  // Na Vercel, fecha as conexões paradas antes de a cópia do site dormir. Fora dela, não faz nada.
  attachDatabasePool(pool);
  return drizzle(pool, { schema });
}

export function getDb(): Database {
  cache.mangafukiDb ??= connect();
  return cache.mangafukiDb;
}
