import { member, admin } from './auth.js'
import { check, id, roomById } from './errors.js'
import { transaction } from './db.js'
import { schools } from '../shared/time.js'

export function rooms(api, db) {
  api.get('/schools', (req, res) => res.json(schools))
  api.get('/rooms', (req, res) => {
    const { campus } = req.query
    const candidates = Object.keys(schools).filter((id) => schools[id].campuses.includes(campus))
    const school = req.query.school ?? (candidates.length === 1 ? candidates[0] : null)
    check(candidates.includes(school), 400, '대학교와 캠퍼스를 함께 선택하세요.')
    const rows = db
      .prepare(
        `SELECT b.*,f.room IS NOT NULL AS saved,r.kind,r.created,r.expires FROM rooms b
   LEFT JOIN favorites f ON f.room=b.id AND f.user=?
   LEFT JOIN reports r ON r.room=b.id AND r.state='approved' AND r.expires>?
    WHERE b.school=? AND b.campus=? AND EXISTS(SELECT 1 FROM slots WHERE room=b.id AND source='public') ORDER BY b.building,b.number`
      )
      .all(req.user?.id ?? 0, req.now, school, campus)
    const byRoom = new Map(rows.map((r) => [r.id, { ...r, slots: [] }]))
    for (const s of db
      .prepare(
        'SELECT s.* FROM slots s JOIN rooms b ON s.room=b.id WHERE b.school=? AND b.campus=? ORDER BY s.day,s.start'
      )
      .all(school, campus)) {
      const slot = [s.day, s.start, s.end]
      if (s.source === 'manual') slot.push(s.id)
      else if (s.uncertain) slot.push('check')
      byRoom.get(s.room)?.slots.push(slot)
    }
    res.json({ rooms: [...byRoom.values()], now: req.now, user: req.user ?? null })
  })
  api.put('/rooms/:id/favorite', member, (req, res) => {
    const room = roomById(db, req.params.id)
    check(typeof req.body.saved === 'boolean', 400, '저장 여부를 선택하세요.')
    db.prepare(
      req.body.saved
        ? 'INSERT OR IGNORE INTO favorites VALUES (?,?)'
        : 'DELETE FROM favorites WHERE user=? AND room=?'
    ).run(req.user.id, room.id)
    res.json({ saved: req.body.saved })
  })
  api.post('/rooms/:id/slots', member, admin, (req, res) => {
    const room = roomById(db, req.params.id)
    const { slots } = req.body
    check(
      Array.isArray(slots) && slots.length > 0 && slots.length <= 100,
      400,
      '1~100개 일정을 등록하세요.'
    )
    transaction(db, () => {
      const overlap = db.prepare('SELECT 1 FROM slots WHERE room=? AND day=? AND start<? AND end>?')
      const add = db.prepare("INSERT INTO slots(room,day,start,end,source) VALUES(?,?,?,?,'manual')")
      for (const slot of slots) {
        check(
          Array.isArray(slot) && slot.length === 3 && slot.every(Number.isInteger),
          400,
          '요일과 시작·종료 시각이 필요해요.'
        )
        const [day, start, end] = slot
        check(
          day >= 1 &&
            day <= 7 &&
            start >= 480 &&
            start < end &&
            end <= 1440 &&
            start % 30 === 0 &&
            end % 30 === 0,
          400,
          '08~24시 중 30분 단위로 입력하세요.'
        )
        check(
          !overlap.get(room.id, day, end, start),
          409,
          '기존 수업 또는 입력한 일정이 겹쳐 전부 취소했어요.'
        )
        add.run(room.id, day, start, end)
      }
    })
    res.status(201).json({ count: slots.length })
  })
  api.delete('/slots/:id', member, admin, (req, res) => {
    const result = db
      .prepare("DELETE FROM slots WHERE id=? AND source='manual'")
      .run(id(req.params.id))
    check(result.changes, 404, '직접 추가한 일정만 삭제할 수 있어요.')
    res.json({ ok: true })
  })
}
