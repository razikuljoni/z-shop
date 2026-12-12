import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../prisma/generated/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
let instance: PrismaClient | undefined;

/** Neon URLs use the serverless driver; plain Postgres (CI, local) uses node-postgres. */
export function createPrismaClient(connectionString: string): PrismaClient {
  const adapter = /neon\.tech/i.test(connectionString)
    ? new PrismaNeon({ connectionString })
    : new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

function client(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;
  if (instance) return instance;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Add the pooled Neon URL to .env.local.');
  }

  instance = createPrismaClient(connectionString);
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = instance;
  }
  return instance;
}

// Lazy proxy: importing this module must not require DATABASE_URL so `next build`
// can collect page metadata without a database.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const instance = client() as unknown as Record<PropertyKey, unknown>;
    const value = instance[property];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
