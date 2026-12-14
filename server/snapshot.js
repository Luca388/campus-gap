import { readFileSync } from 'node:fs'
import { schools } from '../shared/time.js'

// Run inside a transaction. Preserve room IDs referenced by favorites and reports.
export function importSnapshot(
  db,
  rows = JSON.parse(readFileSync(new URL('../data/rooms.json', import.meta.url)))
) {
  const campuses = new Set(rows.map((row) => row.campus))
  if (
    !Object.values(schools)
      .flatMap((s) => s.campuses)
      .every((c) => campuses.has(c))
  )
    throw Error('캠퍼스 누락')
  db.exec("DELETE FROM slots WHERE source='public'")
  const upsert = db.prepare(`INSERT INTO rooms (school,campus,building,number) VALUES (?,?,?,?)
    ON CONFLICT(school,campus,building,number) DO UPDATE SET number=excluded.number RETURNING id`)
  const overlap = db.prepare('SELECT 1 FROM slots WHERE room=? AND day=? AND start<? AND end>?')
  const addSlot = db.prepare('INSERT INTO slots (room,day,start,end) VALUES (?,?,?,?)')
  let count = 0
  for (const { school, campus, building, number, slots } of rows) {
    if (!schools[school]?.campuses.includes(campus) || !slots.length)
      throw Error('강의실 자료 확인 필요')
    const { id } = upsert.get(school, campus, building, number)
    for (const [day, start, end] of slots) {
      if (overlap.get(id, day, end, start))
        throw new Error(`${campus} ${building} ${number}호 일정 충돌`)
      addSlot.run(id, day, start, end)
      count++
    }
  }
  return { rooms: rows.length, slots: count }
}
