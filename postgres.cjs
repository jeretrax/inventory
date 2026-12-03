'use strict';

const {Pool} = require('pg');

const columns = [
  'id', 'category', 'fields', 'status', 'routing', 'ticket', 'agreement',
  'customer_ref', 'customer_note', 'billing_checked', 'committed', 'consumed', 'billed'
];

function fromRow(row) {
  return {
    id: row.id, category: row.category, fields: row.fields, status: row.status,
    routing: row.routing, ticket: row.ticket, agreement: row.agreement,
    customerRef: row.customer_ref, customerNote: row.customer_note,
    billingChecked: row.billing_checked, committed: row.committed,
    consumed: row.consumed, billed: row.billed, version: row.version
  };
}

function conflict() {
  const error = new Error('Record changed in another session. Reload it before saving.');
  error.status = 409;
  return error;
}

function createPostgresStore(pool) {
  return {
    async list() {
      const result = await pool.query(
        'SELECT *, xmin::text AS version FROM inventory.records ORDER BY category, id'
      );
      return result.rows.map(fromRow);
    },
    async save(record, prior) {
      const values = [
        record.id, record.category, record.fields, record.status, record.routing,
        record.ticket, record.agreement, record.customerRef, record.customerNote,
        record.billingChecked, record.committed, record.consumed, record.billed
      ];
      if (!prior) {
        await pool.query(
          'INSERT INTO inventory.records (' + columns.join(', ') + ') VALUES (' +
          columns.map((_, index) => '$' + (index + 1)).join(', ') + ')', values
        );
        return;
      }
      const result = await pool.query(
        'UPDATE inventory.records SET ' +
        columns.slice(1).map((name, index) => name + ' = $' + (index + 2)).join(', ') +
        ' WHERE id = $1 AND xmin::text = $14 RETURNING id',
        [...values, prior.version]
      );
      if (result.rowCount !== 1) throw conflict();
    },
    close() { return pool.end(); }
  };
}

async function connectPostgres(env = process.env) {
  const config = {
    host: env.PGHOST,
    port: Number(env.PGPORT || 5432),
    database: env.PGDATABASE || 'inventory',
    user: env.PGUSER,
    password: env.PGPASSWORD,
    max: 5,
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
    ssl: env.PGSSLMODE === 'disable' ? false : {
      rejectUnauthorized: true,
      ...(env.PGSSLROOTCERT ? {ca: require('node:fs').readFileSync(env.PGSSLROOTCERT, 'utf8')} : {})
    }
  };
  if (!config.host || !config.user) throw new Error('Set PGHOST and PGUSER for PostgreSQL.');
  if (config.database !== 'inventory') throw new Error('PGDATABASE must be inventory.');
  if (env.PGAUTH === 'managed-identity') {
    const {ManagedIdentityCredential} = require('@azure/identity');
    const credential = new ManagedIdentityCredential(
      env.AZURE_CLIENT_ID ? {clientId: env.AZURE_CLIENT_ID} : {}
    );
    config.password = async () => {
      const token = await credential.getToken('https://ossrdbms-aad.database.windows.net/.default');
      return token.token;
    };
  } else if (!config.password) {
    throw new Error('Set PGPASSWORD or PGAUTH=managed-identity.');
  }
  const pool = new Pool(config);
  pool.on('error', () => console.error('Idle PostgreSQL connection failed.'));
  const store = createPostgresStore(pool);
  try {
    const result = await pool.query('SELECT current_database() AS name');
    if (result.rows[0].name !== 'inventory') throw new Error('Unexpected database.');
    await store.list();
    return store;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

module.exports = {createPostgresStore, connectPostgres};
