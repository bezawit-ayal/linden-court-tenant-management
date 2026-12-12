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
  const addTenant = db.prepare('INSERT INTO tenants VALUES (?, ?, ?, ?, ?, ?)');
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
    if (db.prepare("INSERT OR IGNORE INTO settings VALUES ('initialized')").run().changes) seedTenants();
  });

  return {
    tenants: () => db.prepare('SELECT * FROM tenants ORDER BY rowid').all(),
    submissions: () => db.prepare('SELECT * FROM submissions ORDER BY created DESC, rowid DESC').all(),
    addTenant: item => addTenant.run(item.id, item.name, item.category, item.floor, item.unit, item.description),
    editTenant: item => db.prepare('UPDATE tenants SET name=?, category=?, floor=?, unit=?, description=? WHERE id=?')
      .run(item.name, item.category, item.floor, item.unit, item.description, item.id),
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

