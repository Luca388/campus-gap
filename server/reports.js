import { transaction } from './db.js'
import { member, admin } from './auth.js'
import { check, id, roomById } from './errors.js'
import { kinds, kst, inTerm } from '../shared/time.js'

const lifetime = 60 * 60 * 1000

function event(db, report, actor, action, now) {
  db.prepare('INSERT INTO events(report,actor,action,time) VALUES(?,?,?,?)').run(
    report,
    actor,
    action,
    now
  )
}
function change(db, report, actor, state, now) {
  db.prepare('UPDATE reports SET state=?,version=version+1 WHERE id=?').run(state, report)
  event(db, report, actor, state, now)
}
export function expire(db, now) {
  const overdue = db
    .prepare("SELECT id FROM reports WHERE expires<=? AND state IN ('pending','approved')")
    .all(now)
  if (overdue.length)
    transaction(db, () => {
      for (const row of overdue) change(db, row.id, null, 'expired', now)
    })
}
function validKind(db, room, kind, now) {
  check(typeof kind === 'string' && Object.hasOwn(kinds, kind), 400, '현장 상태를 선택하세요.')
  if (kind !== 'empty') return
  const { date, day, minute } = kst(now)
  check(inTerm(room.school, date) && minute >= 480, 409, '조회 범위 밖의 공강은 확인할 수 없어요.')
  const busy = db
    .prepare('SELECT uncertain FROM slots WHERE room=? AND day=? AND start<=? AND end>?')
    .get(room.id, day, minute, minute)
  check(
    !busy?.uncertain,
    409,
    '강의실 배정을 확인해야 하는 시간에는 공강으로 제보하거나 승인할 수 없어요.'
  )
  check(!busy, 409, '정규 수업 시간에는 비어 있음으로 제보하거나 승인할 수 없어요.')
}
function input(db, req, room) {
  const { kind, note = '' } = req.body
  validKind(db, room, kind, req.now)
  check(typeof note === 'string' && note.length <= 160, 400, '내용은 160자 이내로 작성하세요.')
  return [kind, note.trim()]
}
function pending(db, req, own) {
  const report = db.prepare('SELECT * FROM reports WHERE id=?').get(id(req.params.id))
  check(report, 404, '제보를 찾을 수 없어요.')
  if (own) check(report.user === req.user.id, 403, '본인 제보만 변경할 수 있어요.')
  else check(report.user !== req.user.id, 403, '본인의 제보는 검토할 수 없어요.')
  check(
    report.state === 'pending' && report.expires > req.now,
    409,
    '이미 처리되거나 만료된 제보예요.'
  )
  check(req.body.version === report.version, 409, '제보가 변경됐어요. 새로고침 후 다시 확인하세요.')
  return report
}
export function reports(api, db) {
  api.get('/reports', member, (req, res) => {
    const review = req.query.review === '1'
    if (review) check(req.user.role === 'admin', 403, '관리자만 검토할 수 있어요.')
    const rows = db
      .prepare(
        `SELECT r.*,u.name,b.school,b.campus,b.building,b.number
    FROM reports r JOIN users u ON r.user=u.id JOIN rooms b ON b.id=r.room
    WHERE ${review ? "r.state='pending'" : 'r.user=?'} ORDER BY r.id DESC`
      )
      .all(...(review ? [] : [req.user.id]))
    res.json(rows)
  })
  api.post('/rooms/:id/reports', member, (req, res) => {
    const room = roomById(db, req.params.id)
    const [kind, note] = input(db, req, room)
    const result = transaction(db, () => {
      const row = db
        .prepare(
          `INSERT INTO reports(user,room,kind,note,created,expires) VALUES (?,?,?,?,?,?)
      ON CONFLICT DO NOTHING RETURNING *`
        )
        .get(req.user.id, room.id, kind, note, req.now, req.now + lifetime)
      check(row, 409, '이미 검토 대기 중인 제보가 있어요. 내 제보에서 수정하세요.')
      event(db, row.id, req.user.id, 'created', req.now)
      return row
    })
    res.status(201).json(result)
  })
  api.patch('/reports/:id', member, (req, res) => {
    transaction(db, () => {
      const row = pending(db, req, true)
      const [kind, note] = input(db, req, roomById(db, row.room))
      db.prepare('UPDATE reports SET kind=?,note=?,version=version+1 WHERE id=?').run(
        kind,
        note,
        row.id
      )
      event(db, row.id, req.user.id, 'edited', req.now)
    })
    res.json({ ok: true })
  })
  api.delete('/reports/:id', member, (req, res) => {
    transaction(db, () => change(db, pending(db, req, true).id, req.user.id, 'withdrawn', req.now))
    res.json({ ok: true })
  })
  api.post('/reports/:id/review', member, admin, (req, res) => {
    const { state } = req.body
    check(['approved', 'rejected'].includes(state), 400, '승인 또는 반려를 선택하세요.')
    transaction(db, () => {
      const row = pending(db, req, false)
      if (state === 'approved') {
        validKind(db, roomById(db, row.room), row.kind, req.now)
        const previous = db
          .prepare("SELECT id FROM reports WHERE room=? AND state='approved'")
          .get(row.room)
        if (previous) {
          check(previous.id < row.id, 409, '이미 더 최근 제보가 승인됐어요.')
          change(db, previous.id, req.user.id, 'replaced', req.now)
        }
      }
      change(db, row.id, req.user.id, state, req.now)
    })
    res.json({ ok: true })
  })
}
