import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './helpers.mjs';
import { onRequestPost } from '../functions/api/partners.js';
import { onRequestPost as joinWaitlist } from '../functions/api/waitlist.js';

const details = {
  full_name: 'Meera Iyer',
  business_name: 'Happy Tails',
  email: 'meera@example.com',
  phone: '',
  city: 'Pune',
  service: 'walking',
};

const post = (handler, path, DB, body, ip = '203.0.113.1') => handler({
  env: { DB },
  request: new Request(`https://furvana.in${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify(body),
  }),
});
const apply = (DB, changes = {}, ip) => post(onRequestPost, '/api/partners', DB, { ...details, ...changes }, ip);
const rows = (DB) => DB.sqlite.prepare('SELECT * FROM partner_applications').all();

test('saves a partner application', async () => {
  const DB = createDb();
  assert.equal((await apply(DB)).status, 201);
  const [row] = rows(DB);
  assert.equal(row.full_name, 'Meera Iyer');
  assert.equal(row.business_name, 'Happy Tails');
  assert.equal(row.city, 'Pune');
  assert.equal(row.service, 'walking');
  assert.equal(row.phone, null);
});

test('names each required field that is missing', async () => {
  const DB = createDb();
  const response = await apply(DB, { full_name: '', email: '', city: '', service: '' });
  assert.equal(response.status, 400);
  assert.deepEqual(Object.keys((await response.json()).fieldErrors), ['full_name', 'email', 'city', 'service']);
  assert.equal(rows(DB).length, 0);
});

test('rejects a service that is not offered', async () => {
  const DB = createDb();
  const response = await apply(DB, { service: 'insurance' });
  assert.equal(response.status, 400);
  assert.ok((await response.json()).fieldErrors.service);
});

test('keeps one application per email and service', async () => {
  const DB = createDb();
  await apply(DB);
  assert.equal((await apply(DB, { email: 'MEERA@example.com' })).status, 409);
  assert.equal((await apply(DB, { service: 'training' })).status, 201);
  assert.equal(rows(DB).length, 2);
});

test('ignores submissions that fill the hidden field', async () => {
  const DB = createDb();
  assert.equal((await apply(DB, { website: 'https://spam.example' })).status, 200);
  assert.equal(rows(DB).length, 0);
});

test('reports an error when the application cannot be saved', async (t) => {
  t.mock.method(console, 'error', () => {});
  const DB = createDb(['0003_create_partner_applications.sql']);
  assert.equal((await apply(DB)).status, 500);
});

test('limits partner applications without using up waitlist attempts', async () => {
  const DB = createDb();
  for (let i = 0; i < 20; i += 1) await apply(DB, { email: `p${i}@example.com` });
  assert.equal((await apply(DB, { email: 'extra@example.com' })).status, 429);
  const waitlist = await post(joinWaitlist, '/api/waitlist', DB, { full_name: 'Asha Rao', email: 'asha@example.com' });
  assert.equal(waitlist.status, 201);
});
