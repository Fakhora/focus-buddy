// One-time migration: copy every table from the local SQLite database into the
// hosted libSQL/Turso database used in production.
//
// Usage (PowerShell):
//   $env:TURSO_DATABASE_URL="libsql://..."
//   $env:TURSO_AUTH_TOKEN="..."
//   node scripts/migrate-to-turso.mjs
//
// Optional: set DB_FILE to point at a different local SQLite file.
//
// The copy is a safe seed: existing hosted rows are never replaced or deleted
// (INSERT OR IGNORE), so re-running it can only add rows that are still
// missing. A partial run is therefore safe to repeat. Run it once before
// switching real users to the hosted deployment.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(here, '..');
const localPath = process.env.DB_FILE || join(projectRoot, 'server', 'data', 'focus-buddy.sqlite');

const remoteUrl = process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL;
const remoteToken = process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN;
if (!remoteUrl) {
  console.error('Set TURSO_DATABASE_URL (or LIBSQL_URL) before running this migration.');
  process.exit(1);
}
if (!remoteToken) {
  console.error('Set TURSO_AUTH_TOKEN (or LIBSQL_AUTH_TOKEN) before running this migration.');
  process.exit(1);
}
if (!existsSync(localPath)) {
  console.error(`Local database not found: ${localPath}`);
  process.exit(1);
}

const local = new DatabaseSync(localPath, { readOnly: true });
const { db } = await import('../server/db.js');
const { DB_MODE } = await import('../server/sqlite.js');
if (DB_MODE !== 'libsql-remote') {
  console.error('Refusing to write: the backend did not connect to the hosted database.');
  local.close();
  process.exit(1);
}

const tables = local.prepare(
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
).all();

let total = 0;
try {
  // Copy independent of table order, then re-enable enforcement afterwards.
  try { db.exec('PRAGMA foreign_keys = OFF'); } catch { /* remote may ignore it */ }

  for (const { name } of tables) {
    const columns = local.prepare(`PRAGMA table_info("${name}")`).all().map((column) => column.name);
    if (!columns.length) continue;
    const rows = local.prepare(`SELECT * FROM "${name}"`).all();
    if (!rows.length) continue;

    const columnList = columns.map((column) => `"${column}"`).join(', ');
    const placeholders = columns.map(() => '?').join(', ');
    // IGNORE keeps rows that already exist in the hosted database. This avoids
    // REPLACE's delete+insert, which would cascade-delete related rows.
    const insert = db.prepare(`INSERT OR IGNORE INTO "${name}" (${columnList}) VALUES (${placeholders})`);
    for (const row of rows) insert.run(...columns.map((column) => row[column]));
    total += rows.length;
    console.log(`  ${name}: ${rows.length}`);
  }
} finally {
  try { db.exec('PRAGMA foreign_keys = ON'); } catch { /* nothing to restore */ }
  local.close();
}

console.log(`Copied up to ${total} rows into the hosted database.`);
console.log('Existing hosted rows were left untouched.');
