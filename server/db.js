import { importSnapshot } from './snapshot.js'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function openDB(path = process.env.DB_PATH || '.local/campus.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  transaction(db, () => {
    if (!db.prepare("SELECT 1 FROM pragma_table_info('slots') WHERE name='uncertain'").get())
      db.exec(
        'ALTER TABLE slots ADD COLUMN uncertain INTEGER NOT NULL DEFAULT 0 CHECK(uncertain IN (0,1))'
      )
    if (db.prepare('SELECT 1 FROM rooms LIMIT 1').get()) return
    importSnapshot(db)
  })
  return db
}
