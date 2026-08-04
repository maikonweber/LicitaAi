import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { PlanOrmEntity } from './entities';
import { validateEnv, getDatabaseUrl } from '@licitamais/config';

config({ path: '.env' });

const PLANS = [
  {
    id: 'FREE',
    name: 'Free',
    priceCents: 0,
    limits: { seats: 1, alerts: 1, aiTokens: 10000, storageMb: 50, channels: ['EMAIL', 'DISCORD'] },
  },
  {
    id: 'STARTER',
    name: 'Starter',
    priceCents: 9900,
    limits: { seats: 3, alerts: 5, aiTokens: 100000, storageMb: 1024, channels: ['EMAIL', 'DISCORD'] },
  },
  {
    id: 'PRO',
    name: 'Pro',
    priceCents: 29900,
    limits: {
      seats: 10,
      alerts: 25,
      aiTokens: 500000,
      storageMb: 10240,
      channels: ['EMAIL', 'DISCORD', 'WHATSAPP', 'TELEGRAM'],
    },
  },
  {
    id: 'BUSINESS',
    name: 'Business',
    priceCents: 79900,
    limits: {
      seats: 30,
      alerts: -1,
      aiTokens: 2000000,
      storageMb: 51200,
      channels: ['EMAIL', 'DISCORD', 'WHATSAPP', 'TELEGRAM', 'PUSH'],
    },
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    priceCents: 0,
    limits: { seats: -1, alerts: -1, aiTokens: -1, storageMb: -1, channels: ['*'] },
  },
];

async function seed() {
  const env = validateEnv(process.env as Record<string, unknown>);
  const url = getDatabaseUrl(env);
  const useSsl = env.DATABASE_SSL === true || /[?&]sslmode=require/.test(url);

  const ds = new DataSource({
    type: 'postgres',
    url,
    schema: env.DATABASE_SCHEMA || 'public',
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    entities: [PlanOrmEntity],
    synchronize: true,
  });

  await ds.initialize();
  const repo = ds.getRepository(PlanOrmEntity);

  for (const plan of PLANS) {
    await repo.upsert(plan, ['id']);
    console.log(`Plan ${plan.id} seeded`);
  }

  await ds.destroy();
  console.log('Seed concluído');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
