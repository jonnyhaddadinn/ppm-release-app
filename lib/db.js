// Database connection. Runs ONLY on the server (Vercel), never in the browser.
// The connection string comes from the DATABASE_URL environment variable,
// so the password is never in the code or on GitHub.
import 'server-only';
import pg from 'pg';

// Return DATE columns (e.g. release_date) as plain 'YYYY-MM-DD' text,
// so dates don't shift because of time zones.
pg.types.setTypeParser(1082, (value) => value);

const globalForPool = globalThis;

export const pool =
  globalForPool.__ppmPool ??
  new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    // Supabase requires SSL. Set DATABASE_SSL=false only for a local database.
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    max: 3,
  });

if (!globalForPool.__ppmPool) globalForPool.__ppmPool = pool;

export async function query(text, params = []) {
  const result = await pool.query(text, params);
  return result.rows;
}
