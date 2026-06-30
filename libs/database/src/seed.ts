import { DataSource } from 'typeorm';
import { PlanOrmEntity } from './entities';

const PLANS = [
  {
    id: 'FREE',
    name: 'Free',
    priceCents: 0,
    limits: { seats: 1, alerts: 1, aiTokens: 10000, storageMb: 50, channels: ['EMAIL'] },
  },
  {
    id: 'STARTER',
    name: 'Starter',
    priceCents: 9900,
    limits: { seats: 3, alerts: 5, aiTokens: 100000, storageMb: 1024, channels: ['EMAIL'] },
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
      channels: ['EMAIL', 'WHATSAPP', 'TELEGRAM'],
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
      channels: ['EMAIL', 'WHATSAPP', 'TELEGRAM', 'PUSH'],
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
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: Number(process.env.DATABASE_PORT ?? 5432),
    username: process.env.DATABASE_USER ?? 'licita',
    password: process.env.DATABASE_PASSWORD ?? 'licita',
    database: process.env.DATABASE_NAME ?? 'licitamais',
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
