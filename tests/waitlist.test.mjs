import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { onRequestPost } from '../functions/api/waitlist.js';

const migrationsDir = new URL('../migrations/', import.meta.url);

// Runs the real migrations on in-memory SQLite behind D1's prepare/bind API.
function createDb(skip = []) {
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

const join = (DB, email, ip = '203.0.113.1') => onRequestPost({
  env: { DB },
  request: new Request('https://furvana.in/api/waitlist', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify({ full_name: 'Asha Rao', email, interest: 'services' }),
  }),
});

const count = (DB) => DB.sqlite.prepare('SELECT count(*) AS n FROM waitlist').get().n;

test('saves a signup using the schema built from migrations', async () => {
  const DB = createDb();
  assert.equal((await join(DB, 'asha@example.com')).status, 201);
  assert.equal(DB.sqlite.prepare('SELECT interest FROM waitlist').get().interest, 'services');
});

test('reports a repeated email as already joined', async () => {
  const DB = createDb();
  await join(DB, 'asha@example.com');
  assert.equal((await join(DB, 'ASHA@example.com')).status, 409);
  assert.equal(count(DB), 1);
});

test('reports a duplicate that slips past the lookup as already joined', async () => {
  const DB = createDb();
  await join(DB, 'asha@example.com');
  const racing = {
    prepare: (sql) => (sql.startsWith('SELECT id')
      ? { bind: () => ({ first: async () => null }) }
      : DB.prepare(sql)),
  };
  assert.equal((await join(racing, 'asha@example.com')).status, 409);
});

test('reports an error when another constraint prevents saving', async (t) => {
  t.mock.method(console, 'error', () => {});
  const DB = createDb();
  DB.sqlite.exec(`CREATE TRIGGER reject BEFORE INSERT ON waitlist
    BEGIN SELECT RAISE(ABORT, 'CHECK constraint failed: interest'); END`);
  assert.equal((await join(DB, 'asha@example.com')).status, 500);
});

test('limits one address to 20 submissions per window', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  const DB = createDb();
  for (let i = 0; i < 20; i += 1) assert.equal((await join(DB, `p${i}@example.com`)).status, 201);

  assert.equal((await join(DB, 'extra@example.com')).status, 429);
  assert.equal(count(DB), 20);
  assert.equal((await join(DB, 'other@example.com', '203.0.113.2')).status, 201);

  t.mock.timers.tick(10 * 60 * 1000);
  assert.equal((await join(DB, 'extra@example.com')).status, 201);
  assert.equal(DB.sqlite.prepare('SELECT count(*) AS n FROM waitlist_rate_limit').get().n, 1);
});

test('does not store the raw address', async () => {
  const DB = createDb();
  await join(DB, 'asha@example.com');
  const row = DB.sqlite.prepare('SELECT ip_hash FROM waitlist_rate_limit').get();
  assert.match(row?.ip_hash ?? '', /^[0-9a-f]{64}$/);
});

test('still accepts signups if the rate limit table is missing', async (t) => {
  t.mock.method(console, 'error', () => {});
  const DB = createDb(['0002_add_waitlist_rate_limit.sql']);
  assert.equal((await join(DB, 'asha@example.com')).status, 201);
});
