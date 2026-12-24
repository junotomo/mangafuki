import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { requireEnv } from '@/env';
import * as schema from './schema';

type Database = NodePgDatabase<typeof schema>;

// O recarregamento em desenvolvimento repete este módulo. O global evita abrir conexões novas.
const cache = globalThis as { mangafukiDb?: Database };

export function getDb(): Database {
  cache.mangafukiDb ??= drizzle(new Pool({ connectionString: requireEnv('DATABASE_URL') }), { schema });
  return cache.mangafukiDb;
}
