// Database adapter.
//
// The application SQL was written for SQLite. This module keeps the exact same
// synchronous better-sqlite3/node:sqlite style API while allowing the backend to
// talk to either:
//   * the local SQLite file used in development and tests, or
//   * a hosted libSQL/Turso database used in serverless production.
//
// Only this file (plus config.js) knows which engine is active. Everything else
// keeps calling db.prepare(...).get()/run()/all() and db.exec(...).
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  DB_AUTH_TOKEN, DB_DRIVER, DB_PATH, DB_URL, IS_SERVERLESS,
} from './config.js';

const useRemote = DB_DRIVER === 'libsql' && Boolean(DB_URL);
const useLibsql = useRemote || DB_DRIVER === 'libsql';

function ensureDir(file) {
  if (!file || file === ':memory:' || file.startsWith('file:')) return;
  mkdirSync(dirname(file), { recursive: true });
}

let engine;
let mode;

if (useLibsql) {
  if (IS_SERVERLESS && !useRemote) {
    throw new Error(
      'No hosted database is configured. Vercel cannot keep a local SQLite file. '
      + 'Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN (or LIBSQL_URL / LIBSQL_AUTH_TOKEN).',
    );
  }
  if (!useRemote) ensureDir(DB_PATH);
  const { default: Database } = await import('libsql');
  const options = DB_AUTH_TOKEN ? { authToken: DB_AUTH_TOKEN } : undefined;
  engine = new Database(useRemote ? DB_URL : DB_PATH, options);
  mode = useRemote ? 'libsql-remote' : 'libsql';
} else {
  if (IS_SERVERLESS) {
    throw new Error(
      'No hosted database is configured. Vercel cannot keep a local SQLite file. '
      + 'Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN (or LIBSQL_URL / LIBSQL_AUTH_TOKEN).',
    );
  }
  ensureDir(DB_PATH);
  const { DatabaseSync } = await import('node:sqlite');
  engine = new DatabaseSync(DB_PATH);
  mode = 'sqlite';
}

export const DB_MODE = mode;
export const IS_REMOTE_DB = mode === 'libsql-remote';

function normalizeValue(value) {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === undefined) return null;
  if (value instanceof Date) return value.getTime();
  return value;
}

function isBindObject(value) {
  return value !== null && typeof value === 'object'
    && !Array.isArray(value) && !Buffer.isBuffer(value);
}

function normalizeParams(params) {
  if (params.length === 1 && isBindObject(params[0])) {
    const named = {};
    for (const [key, value] of Object.entries(params[0])) named[key] = normalizeValue(value);
    return [named];
  }
  return params.map(normalizeValue);
}

/** libSQL adds a non-column `_metadata` property to single-row results. */
function cleanRow(row) {
  if (!row || typeof row !== 'object' || !('_metadata' in row)) return row;
  const { _metadata, ...rest } = row;
  return rest;
}

function cleanRows(rows) {
  return rows.map(cleanRow);
}

function wrapStatement(statement) {
  return {
    run(...params) { return statement.run(...normalizeParams(params)); },
    get(...params) { return cleanRow(statement.get(...normalizeParams(params))); },
    all(...params) { return cleanRows(statement.all(...normalizeParams(params))); },
    iterate(...params) {
      const iterator = statement.iterate(...normalizeParams(params));
      return {
        [Symbol.iterator]() { return this; },
        next() {
          const step = iterator.next();
          if (step.done) return step;
          return { done: false, value: cleanRow(step.value) };
        },
      };
    },
    columns(...params) {
      return typeof statement.columns === 'function' ? statement.columns(...params) : undefined;
    },
  };
}

/**
 * Shared database handle with a stable, engine-independent API.
 * `exec` accepts one or more semicolon-separated statements, like node:sqlite.
 */
export const db = {
  prepare(sql) { return wrapStatement(engine.prepare(sql)); },
  exec(sql) { return engine.exec(sql); },
  close() { return engine.close ? engine.close() : undefined; },
  get mode() { return mode; },
};
