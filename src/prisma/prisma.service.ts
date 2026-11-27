import 'dotenv/config';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { Pool } from 'pg';

function createPrismaAdapter(): { pool: Pool; adapter: PrismaPg } {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString && process.env.NODE_ENV !== 'test') {
    throw new Error('DATABASE_URL environment variable must be configured');
  }

  const configuredMax = Number(process.env.PG_POOL_MAX);
  const max =
    Number.isFinite(configuredMax) && configuredMax > 0
      ? Math.trunc(configuredMax)
      : 10;

  const pool = new Pool({
    connectionString: connectionString || 'postgresql://postgres:postgres@localhost:5432/diploma_career_guide',
    max,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    keepAlive: true,
  });
  const adapter = new PrismaPg(pool);
  return { pool, adapter };
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor() {
    const { pool, adapter } = createPrismaAdapter();
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test' && !process.env.DATABASE_URL) {
      return;
    }

    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL via Prisma');
    } catch (error) {
      this.logger.error('Failed to connect to database', error);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
