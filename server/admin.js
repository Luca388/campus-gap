import { openDB } from './db.js'
import { createUser } from './auth.js'
const db = openDB()
try {
  const user = await createUser(
    db,
    { name: process.env.ADMIN_NAME, password: process.env.ADMIN_PASSWORD },
    'admin'
  )
  console.log('관리자 등록 완료', user.name)
} finally {
  db.close()
}
