// Server-only configuration. Nothing here is exposed to the browser bundle.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = join(here, '..');
export const DATA_DIR = join(here, 'data');
export const DB_PATH = process.env.DB_FILE || join(DATA_DIR, 'focus-buddy.sqlite');
export const DIST_DIR = join(PROJECT_ROOT, 'dist');

export const PORT = Number(process.env.PORT || 3001);
export const SESSION_TTL_MS = 20 * 60 * 60 * 1000; // 20 hours, per requirement.
export const COOKIE_NAME = 'fb_session';
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'mariamfakher0@gmail.com').trim().toLowerCase();
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// --- Database selection ----------------------------------------------------
// Local development and tests keep using the bundled SQLite file. Serverless
// deployments (Vercel) have a read-only, ephemeral filesystem, so they must use
// a hosted libSQL/Turso database; the SQL stays identical either way.
export const DB_URL = (process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || '').trim();
export const DB_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || '').trim();
export const DB_DRIVER = (process.env.DB_DRIVER || (DB_URL ? 'libsql' : 'sqlite')).trim().toLowerCase();
export const IS_SERVERLESS = Boolean(process.env.VERCEL) || process.env.SERVERLESS === '1';
