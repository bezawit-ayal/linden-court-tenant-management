import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { tenants } from '../src/data.js';

const defaultPath = fileURLToPath(new URL('../data/linden-court.sqlite', import.meta.url));

export function openDatabase(path = process.env.LINDEN_DB_PATH || defaultPath) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
      floor TEXT NOT NULL, unit TEXT NOT NULL, description TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL,
      type TEXT NOT NULL, message TEXT NOT NULL, rating TEXT,
      created TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('New', 'Reviewed', 'Closed'))
    );
  `);
  const addTenant = db.prepare('INSERT INTO tenants (id, name, category, floor, unit, description) VALUES (?, ?, ?, ?, ?, ?)');
  const seedTenants = () => {
    for (const { id, name, category, floor, unit, description } of tenants) {
      addTenant.run(id, name, category, floor, unit, description);
    }
  };
  function transaction(change) {
    db.exec('BEGIN IMMEDIATE');
    try {
      change();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  transaction(() => {
    const columns = new Set(db.prepare('PRAGMA table_info(tenants)').all().map(column => column.name));
    for (const column of ["contactName","contactEmail","contactPhone","leaseEnd","leaseStatus","notes"]) {
      if (!columns.has(column)) db.exec("ALTER TABLE tenants ADD COLUMN " + column + " TEXT NOT NULL DEFAULT ''");
    }
    if (db.prepare("INSERT OR IGNORE INTO settings VALUES ('initialized')").run().changes) seedTenants();
  });

  return {
    tenants: () => db.prepare('SELECT id, name, category, floor, unit, description FROM tenants ORDER BY rowid').all(),
    managementTenants: () => db.prepare('SELECT * FROM tenants ORDER BY rowid').all(),
    tenant: id => db.prepare('SELECT * FROM tenants WHERE id=?').get(id),
    submissions: () => db.prepare('SELECT * FROM submissions ORDER BY created DESC, rowid DESC').all(),
    addTenant: item => db.prepare(
      'INSERT INTO tenants (id, name, category, floor, unit, description, contactName, contactEmail, contactPhone, leaseEnd, leaseStatus, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(item.id, item.name, item.category, item.floor, item.unit, item.description,
      item.contactName ?? '', item.contactEmail ?? '', item.contactPhone ?? '', item.leaseEnd ?? '', item.leaseStatus ?? '', item.notes ?? ''),
    editTenant: item => db.prepare('UPDATE tenants SET name=?, category=?, floor=?, unit=?, description=?, contactName=COALESCE(?, contactName), contactEmail=COALESCE(?, contactEmail), contactPhone=COALESCE(?, contactPhone), leaseEnd=COALESCE(?, leaseEnd), leaseStatus=COALESCE(?, leaseStatus), notes=COALESCE(?, notes) WHERE id=?')
      .run(item.name, item.category, item.floor, item.unit, item.description,
        item.contactName ?? null, item.contactEmail ?? null, item.contactPhone ?? null, item.leaseEnd ?? null, item.leaseStatus ?? null, item.notes ?? null, item.id),
    deleteTenant: id => db.prepare('DELETE FROM tenants WHERE id=?').run(id),
    addSubmission: item => db.prepare('INSERT INTO submissions VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(item.id, item.name, item.email, item.type, item.message, item.rating, item.created, item.status),
    updateStatus: (id, status) => db.prepare('UPDATE submissions SET status=? WHERE id=?').run(status, id),
    deleteSubmission: id => db.prepare('DELETE FROM submissions WHERE id=?').run(id),
    reset: () => transaction(() => {
      db.exec('DELETE FROM tenants; DELETE FROM submissions;');
      seedTenants();
    }),
    close: () => db.close(),
  };
}

