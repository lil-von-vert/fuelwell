// Local development without Postgres: generates a SQLite copy of the Prisma schema,
// creates/updates prisma/local/dev.db and generates the Prisma client against it.
// Production (Vercel) always builds from prisma/schema.prisma (PostgreSQL).
// Usage: node scripts/local-db.mjs   then   npm run dev:local
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const src = readFileSync('prisma/schema.prisma', 'utf8').replace('provider = "postgresql"', 'provider = "sqlite"').replace('env("DATABASE_URL")', '"file:./dev.db"');
mkdirSync('prisma/local', { recursive: true });
writeFileSync('prisma/local/schema.prisma', src);
execSync('npx prisma db push --schema prisma/local/schema.prisma --skip-generate', { stdio: 'inherit' });
execSync('npx prisma generate --schema prisma/local/schema.prisma', { stdio: 'inherit' });
console.log('Local SQLite database ready at prisma/local/dev.db');
