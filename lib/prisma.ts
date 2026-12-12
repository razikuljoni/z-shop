import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../prisma/generated/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
let instance: PrismaClient | undefined;

function client(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;
  if (instance) return instance;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Add the pooled Neon URL to .env.local.');
  }

  instance = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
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
