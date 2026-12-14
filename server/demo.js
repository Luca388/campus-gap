import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { openDB } from './db.js'
import { createUser } from './auth.js'

const db = openDB()
const accounts = []
try {
  const suffix = randomBytes(3).toString('hex')
  for (const role of ['student', 'admin']) {
    const name = role + '_' + suffix
    const password = randomBytes(15).toString('base64url')
    await createUser(db, { name, password }, role)
    accounts.push({ role, name, password })
  }
  mkdirSync('.local', { recursive: true, mode: 0o700 })
  const file = '.local/accounts-' + suffix + '.json'
  writeFileSync(file, JSON.stringify(accounts, null, 2), { mode: 0o600, flag: 'wx' })
  console.log('새 시연 계정 파일', file)
} finally {
  db.close()
}
