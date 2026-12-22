import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

const migrationsDir = new URL('../migrations/', import.meta.url);

// Runs the real migrations on in-memory SQLite behind D1's prepare/bind API.
export function createDb(skip = []) {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(migrationsDir).sort()) {
    if (!skip.includes(file)) sqlite.exec(readFileSync(new URL(file, migrationsDir), 'utf8'));
  }
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    run: async () => sqlite.prepare(sql).run(...args),
  });
  return { sqlite, prepare: (sql) => statement(sql) };
}
