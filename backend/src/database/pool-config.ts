import { PoolConfig } from 'pg';

export function buildPoolConfig(max = 20): PoolConfig {
  const connectionString =
    process.env.DATABASE_URL || 'postgres://lms:lms@localhost:5432/lms';
  const needsSsl =
    process.env.DB_SSL === 'true' ||
    /sslmode=require|neon\.tech|supabase\.co|supabase\.com|render\.com|amazonaws\.com|railway\.app/i.test(
      connectionString,
    );

  return {
    connectionString,
    max,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}
