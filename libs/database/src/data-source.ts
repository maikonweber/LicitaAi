import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';
import { validateEnv, getDatabaseUrl } from '@licitamais/config';
import { entities } from './entities';

config({ path: '.env' });

const env = validateEnv(process.env as Record<string, unknown>);
const url = getDatabaseUrl(env);
const useSsl = env.DATABASE_SSL === true || /[?&]sslmode=require/.test(url);

export default new DataSource({
  type: 'postgres',
  url,
  schema: env.DATABASE_SCHEMA || 'public',
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  entities,
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  synchronize: false,
  logging: env.NODE_ENV === 'development',
});
