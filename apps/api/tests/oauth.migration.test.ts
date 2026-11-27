import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import '../src/config/index.js';

// No application pool, no DDL on the source database. Build 0000..0007 in a
// disposable database, insert legacy data, then exercise generated 0008 SQL.
const url = new URL(process.env.DATABASE_URL!);
url.pathname = '/postgres';
const admin = new pg.Client({ connectionString: url.toString() });
await admin.connect();
const name = `oauth_migration_${randomUUID().replaceAll('-', '')}`;
await admin.query(`CREATE DATABASE "${name}"`);
url.pathname = `/${name}`;
const client = new pg.Client({ connectionString: url.toString() });
try {
  await client.connect();
  const migrations = readMigrationFiles({ migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  assert.equal(migrations.length, 9, 'Update this test when later migrations are added');
  for (const migration of migrations.slice(0, -1)) {
    await client.query('BEGIN');
    for (const statement of migration.sql) await client.query(statement);
    await client.query('COMMIT');
  }
  const legacy = (await client.query(`INSERT INTO users(email,password_hash,must_change_password)
    VALUES('legacy@oauth.test','legacy-hash-fixture',true) RETURNING *`)).rows[0];
  await client.query('BEGIN');
  for (const statement of migrations.at(-1)!.sql) await client.query(statement);
  await client.query('COMMIT');
  const after = (await client.query('SELECT * FROM users WHERE user_id=$1', [legacy.user_id])).rows[0];
  assert.deepEqual(after, { ...legacy, google_subject: null, facebook_subject: null });
  await client.query(`INSERT INTO users(email,password_hash) VALUES('nullable-a@oauth.test',NULL),('nullable-b@oauth.test',NULL)`);
  for (const field of ['google_subject', 'facebook_subject']) {
    await client.query(`UPDATE users SET ${field}='unique-subject' WHERE email='nullable-a@oauth.test'`);
    await assert.rejects(client.query(`UPDATE users SET ${field}='unique-subject' WHERE email='nullable-b@oauth.test'`),
      (error: unknown) => (error as { code: string }).code === '23505');
  }
  assert.equal((await client.query('SELECT count(*)::int AS count FROM users')).rows[0].count, 3);
  console.log('PASS: OAuth migration preserves legacy rows/passwords/gates; nullable password and both unique provider constraints verified.');
} finally {
  await client.end();
  assert.match(name, /^oauth_migration_[a-f0-9]{32}$/);
  await admin.query(`DROP DATABASE "${name}"`);
  await admin.end();
}
