import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';
import { validateEnv, getDatabaseUrl } from '@licitamais/config';
import { entities } from './entities';

config({ path: '.env' });

const env = validateEnv(process.env as Record<string, unknown>);

export default new DataSource({
  type: 'postgres',
  url: getDatabaseUrl(env),
  entities,
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  synchronize: false,
  logging: env.NODE_ENV === 'development',
});
