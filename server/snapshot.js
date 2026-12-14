import { readFileSync } from 'node:fs'
import { schools } from '../shared/time.js'

// Run inside a transaction. Preserve room IDs referenced by favorites and reports.
export function importSnapshot(
  db,
  rows = JSON.parse(readFileSync(new URL('../data/rooms.json', import.meta.url)))
) {
  const campuses = new Set(rows.map((row) => row.school + '/' + row.campus))
  for (const [school, entry] of Object.entries(schools))
    for (const campus of entry.campuses)
      if (!campuses.has(school + '/' + campus)) throw Error('캠퍼스 누락')
  db.exec("DELETE FROM slots WHERE source='public'")
  const upsert = db.prepare(`INSERT INTO rooms (school,campus,building,number) VALUES (?,?,?,?)
    ON CONFLICT(school,campus,building,number) DO UPDATE SET number=excluded.number RETURNING id`)
  const overlap = db.prepare('SELECT 1 FROM slots WHERE room=? AND day=? AND start<? AND end>?')
  const addSlot = db.prepare('INSERT INTO slots (room,day,start,end,uncertain) VALUES (?,?,?,?,?)')
  const seen = new Set()
  let count = 0
  for (const { school, campus, building, number, slots } of rows) {
    if (!schools[school]?.campuses?.includes(campus) || !building || !number || !slots.length)
      throw Error('강의실 자료 확인 필요')
    const { id } = upsert.get(school, campus, building, number)
    if (seen.has(id)) throw Error('강의실 중복')
    seen.add(id)
    for (const slot of slots) {
      const [day, start, end, flag] = slot
      if (
        ![day, start, end].every(Number.isInteger) ||
        !(slot.length === 3 || (slot.length === 4 && flag === 'check'))
      )
        throw Error('수업 시간 또는 배정 상태 확인 필요')
      if (overlap.get(id, day, end, start))
        throw new Error(`${campus} ${building} ${number}호 일정 충돌`)
      addSlot.run(id, day, start, end, flag === 'check' ? 1 : 0)
      count++
    }
  }
  return { rooms: rows.length, slots: count }
}
