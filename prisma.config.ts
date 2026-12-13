import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Project convention: secrets live in .env.local (ignored). CI/Vercel provide process.env.
config({ path: '.env.local', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Prisma CLI (migrate/studio) talks to Neon directly; the app uses the pooled URL.
    // Neon's Vercel integration exposes DATABASE_URL_UNPOOLED; DIRECT_URL is the manual name.
    url:
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL_UNPOOLED ??
      '',
  },
});
