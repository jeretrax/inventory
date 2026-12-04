'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {once} = require('node:events');
const {readFileSync, mkdtempSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {PGlite} = require('@electric-sql/pglite');
const {createPostgresStore} = require('./postgres.cjs');
const {createServer, seed, SCHEMA} = require('./server.cjs');

test('database-backed HTTP edits persist after restart and reject stale saves', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'inventory-test-'));
  let database = new PGlite(directory);
  // The migration guards the target database name. PGlite uses its own database name,
  // so run the unchanged DDL and category inserts after the database guard.
  const migration = readFileSync(join(__dirname, 'db/001-inventory-schema.sql'), 'utf8');
  await database.exec(migration.replace(/DO \$\$[\s\S]*?\$\$;/, ''));
  assert.equal((await database.query('SELECT count(*) FROM inventory.categories')).rows[0].count, 12);
  const pool = {query: (...args) => database.query(...args), end: () => database.close()};
  let store = createPostgresStore(pool);
  const imported = seed()[0];
  imported.id = 'LI-01-00002';
  imported.status = '';
  imported.routing = '';
  imported.fields.J = '2026-11-24T00:00:00';
  imported.fields.Y = 'Original long note '.repeat(30);
  imported.fields.EXTRA = 'Original workbook value';
  await store.save(imported, null);
  let instance;
  async function start() {
    instance = createServer({store});
    instance.listen(0, '127.0.0.1');
    await once(instance, 'listening');
    return 'http://127.0.0.1:' + instance.address().port;
  }
  async function stop() {
    await new Promise(resolve => {instance.close(resolve); instance.closeAllConnections();});
  }
  t.after(async () => {
    if (instance?.listening) await stop();
    await database.close();
    rmSync(directory, {recursive: true, force: true});
  });
  let base = await start();
  let response = await fetch(base + '/hardware');
  const listing = await response.text();
  assert.match(listing, /LI-01-00002/);
  assert.match(listing, /Unclassified/);
  assert.match(listing, /PostgreSQL/);
  assert.doesNotMatch(listing, /DEMO-001/);
  const editor = await (await fetch(base + '/record?id=' + imported.id)).text();
  assert.match(editor, /value="2026-11-24"/);
  assert.match(editor, /value="" selected>Unclassified/);
  const before = (await store.list())[0];
  const form = {
    id: before.id, category: before.category, version: before.version,
    status: '', routing: '', f_M: 'Updated laptop', f_J: '2026-11-24'
  };
  const submit = data => fetch(base + '/record', {
    method: 'POST', body: new URLSearchParams(data), redirect: 'manual'
  });
  assert.equal((await submit(form)).status, 303);
  assert.equal((await submit(form)).status, 409);
  const updated = (await store.list())[0];
  assert.equal(updated.fields.Y, imported.fields.Y);
  assert.equal(updated.fields.EXTRA, imported.fields.EXTRA);
  assert.equal(updated.fields.M, 'Updated laptop');
  assert.equal(updated.routing, '');
  assert.equal(updated.status, '');
  const stale = {...before, fields: {...before.fields, M: 'stale write'}};
  await assert.rejects(store.save(stale, before), error => error.status === 409);
  assert.equal((await store.list())[0].fields.M, 'Updated laptop');

  await stop();
  await database.close();
  database = new PGlite(directory);
  store = createPostgresStore(pool);
  base = await start();
  response = await fetch(base + '/hardware');
  assert.match(await response.text(), /Updated laptop/);
  const fresh = (await store.list())[0];
  assert.equal(fresh.fields.Y, imported.fields.Y);
  assert.equal(fresh.routing, '');
  assert.equal((await (await fetch(base + '/health')).json()).mode, 'postgres');
  assert.equal(Object.keys(SCHEMA).length, 12);
});

test('hosted HTTP requires configured credentials and rejects cross-origin writes', async t => {
  const token = 'a'.repeat(32);
  const store = {list: async () => [], save: async () => {}};
  assert.throws(() => createServer({store, origin: 'https://inventory.example'}), /ACCESS_TOKEN/);
  const instance = createServer({store, origin: 'https://inventory.example', accessToken: token});
  instance.listen(0, '127.0.0.1');
  await once(instance, 'listening');
  t.after(() => new Promise(resolve => {instance.close(resolve); instance.closeAllConnections();}));
  const base = 'http://127.0.0.1:' + instance.address().port;
  function request(path, {method='GET', headers, body}={}) {
    return new Promise((resolve,reject)=>{
      const req=require('node:http').request(path,{method,headers},res=>{
        res.resume();
        res.on('end',()=>resolve({status:res.statusCode}));
      });
      req.on('error',reject);
      req.end(body?.toString());
    });
  }
  const headers = {host: 'inventory.example'};
  assert.equal((await request(base + '/hardware', {headers})).status, 401);
  headers.authorization = 'Basic ' + Buffer.from('inventory:' + token).toString('base64');
  assert.equal((await request(base + '/hardware', {headers})).status, 200);
  assert.equal((await request(base + '/record', {
    method: 'POST', headers: {...headers, origin: 'https://other.example'},
    body: new URLSearchParams({category: 'Desktops & Laptops'})
  })).status, 403);
  assert.equal((await request(base + '/hardware', {
    headers: {...headers, 'sec-fetch-site': 'cross-site'}
  })).status, 403);
});

test('Entra mode requires the expected tenant and an approved administrator', async t => {
  const store = {list: async () => [], save: async () => {}};
  const instance = createServer({
    store, origin: 'https://inventory.example', authMode: 'entra',
    tenantId: 'tenant-test', adminIds: ['admin-test']
  });
  instance.listen(0, '127.0.0.1');
  await once(instance, 'listening');
  t.after(() => new Promise(resolve => {instance.close(resolve); instance.closeAllConnections();}));
  const call = principal => new Promise((resolve, reject) => {
    const req = require('node:http').request({
      hostname: '127.0.0.1', port: instance.address().port, path: '/hardware',
      headers: {
        host: 'inventory.example',
        'sec-fetch-site': 'cross-site',
        'x-ms-client-principal': Buffer.from(JSON.stringify(principal)).toString('base64')
      }
    }, res => {res.resume();res.on('end', () => resolve(res.statusCode));});
    req.on('error', reject);
    req.end();
  });
  const principal = (tenant, oid) => ({
    auth_typ: 'aad', claims: [{typ:'tid',val:tenant},{typ:'oid',val:oid}]
  });
  assert.equal(await call(principal('tenant-test','admin-test')), 200);
  assert.equal(await call(principal('tenant-test','other-user')), 403);
  assert.equal(await call(principal('other-tenant','admin-test')), 403);
  assert.equal(await call({}), 403);
});
