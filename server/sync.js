import { openDB, transaction } from './db.js'
import { importSnapshot } from './snapshot.js'
const db = openDB()
try {
  console.log(
    '시간표 반영 결과',
    transaction(db, () => importSnapshot(db))
  )
} finally {
  db.close()
}
