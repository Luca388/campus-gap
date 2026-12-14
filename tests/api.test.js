import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { openDB } from '../server/db.js'
import { createApp } from '../server/app.js'
import { createUser } from '../server/auth.js'
import { schools } from '../shared/time.js'

const password = randomUUID()
const snapshot = JSON.parse(readFileSync('data/rooms.json'))
const slotCount = snapshot.reduce((n, r) => n + r.slots.length, 0)
async function setup(t) {
  const db = openDB(':memory:')
  let now = Date.parse('2026-12-14T13:15:00+09:00')
  const server = createApp(db, () => now).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    db.close()
  })
  const base = 'http://127.0.0.1:' + server.address().port + '/api'
  function client() {
    let cookie = ''
    return async function request(path, method = 'GET', body = {}, status = 200) {
      const response = await fetch(base + path, {
        method,
        headers: { cookie, 'Content-Type': 'application/json', 'X-Campus': '1' },
        body: method === 'GET' ? undefined : JSON.stringify(body),
      })
      if (response.headers.has('set-cookie')) {
        const value = response.headers.get('set-cookie')
        assert.match(value, /HttpOnly/)
        cookie = value.split(';')[0]
      }
      const result = await response.json()
      if (status)
        assert.equal(response.status, status, path + ': ' + (result?.error ?? 'unexpected response'))
      else return response.status
      return result
    }
  }
  const room = db
    .prepare("SELECT id FROM rooms WHERE building='공과대학 5호관' AND number='312'")
    .get().id
  const student = client(),
    admin = client(),
    other = client()
  async function accounts() {
    await createUser(db, { name: '담당자', password }, 'admin')
    await student('/register', 'POST', { name: '학생', password, role: 'admin' })
    await other('/register', 'POST', { name: '다른학생', password })
    await admin('/login', 'POST', { name: '담당자', password })
  }
  return {
    db,
    base,
    room,
    student,
    admin,
    other,
    accounts,
    advance: (mins) => (now += mins * 60000),
    path: '/rooms/' + room + '/reports',
    list: '/rooms?campus=전주',
  }
}
test('계정 검증, 해시 저장, 역할 강제, 로그아웃과 세션 만료', async (t) => {
  const { db, student, room, list, advance, base } = await setup(t)
  await student('/register', 'POST', { name: 'a', password: 'short' }, 400)
  const login = { name: 'Student', password, role: 'admin' }
  const user = await student('/register', 'POST', login)
  assert.equal(user.role, 'student')
  assert.notEqual(db.prepare('SELECT password FROM users').get().password, password)
  await student('/register', 'POST', { ...login, name: 'student' }, 409)
  await student('/reports?review=1', 'GET', {}, 403)
  await student('/logout', 'POST')
  assert.equal((await student(list)).user, null)
  await student('/rooms/' + room + '/favorite', 'PUT', { saved: true }, 401)
  await student('/login', 'POST', { ...login, password: password + 'x' }, 401)
  await student('/login', 'POST', login)
  advance(7 * 24 * 60)
  await student('/reports', 'GET', {}, 401)
  assert.equal((await fetch(base + '/register', { method: 'POST', body: '{}' })).status, 400)
})
test('캠퍼스별 실제 등록 수, 본인 즐겨찾기 추가·해제와 중복 멱등성', async (t) => {
  const { db, student, room, accounts, other, list } = await setup(t)
  await accounts()
  const route = '/rooms/' + room + '/favorite'
  assert.deepEqual(await student('/schools'), schools)
  for (const [school, { campuses }] of Object.entries(schools)) {
    for (const campus of campuses) {
      const rooms = (await student('/rooms?' + new URLSearchParams({ school, campus }))).rooms
      const expected = snapshot.filter((r) => r.school === school && r.campus === campus)
      assert.ok(rooms.length)
      assert.equal(rooms.length, expected.length)
      const slots = new Map(expected.map((r) => [r.building + '/' + r.number, r.slots]))
      for (const r of rooms) {
        assert.ok(r.school === school && r.campus === campus)
        assert.deepEqual(r.slots, slots.get(r.building + '/' + r.number))
      }
    }
  }
  await student('/rooms?campus=대구', 'GET', {}, 400)
  await student('/rooms?school=jbnu&campus=대구', 'GET', {}, 400)
  await student('/rooms?campus=없음', 'GET', {}, 400)
  await student('/rooms/999999/favorite', 'PUT', { saved: true }, 404)
  await student(route, 'PUT', { saved: 'true' }, 400)
  await student(route, 'PUT', { saved: true })
  await student(route, 'PUT', { saved: true })
  assert.equal(db.prepare('SELECT count(*) n FROM favorites').get().n, 1)
  assert.ok((await student(list)).rooms.find((r) => r.id === room).saved)
  assert.ok(!(await other(list)).rooms.some((r) => r.saved))
  await student(route, 'PUT', { saved: false })
  assert.equal(db.prepare('SELECT count(*) n FROM favorites').get().n, 0)
})
test('동일 제보 동시 접수·권한 위반·수정·버전 충돌·본인 취소·재승인 차단', async (t) => {
  const { accounts, student, other, admin, path, db } = await setup(t)
  await student(path, 'POST', { kind: 'busy' }, 401)
  await accounts()
  await student(path, 'POST', { kind: 'other' }, 400)
  await student(path, 'POST', { kind: 'busy', note: 'n'.repeat(161) }, 400)
  const results = await Promise.all([1, 2].map(() => student(path, 'POST', { kind: 'busy' }, 0)))
  assert.deepEqual(results.sort(), [201, 409])
  const [row] = await student('/reports')
  const route = '/reports/' + row.id
  const approval = { state: 'approved', version: 1 }
  await other(route, 'DELETE', { version: 1 }, 403)
  await other(route, 'PATCH', { kind: 'locked', version: 1 }, 403)
  await student(route + '/review', 'POST', approval, 403)
  await student(route, 'PATCH', { kind: 'locked', version: 1 })
  await admin(route + '/review', 'POST', approval, 409)
  await student(route, 'DELETE', { version: 2 })
  await admin(route + '/review', 'POST', { ...approval, version: 3 }, 409)
  assert.equal((await student('/reports'))[0].state, 'withdrawn')
  assert.deepEqual(
    db
      .prepare('SELECT action FROM events ORDER BY id')
      .all()
      .map((x) => x.action),
    ['created', 'edited', 'withdrawn']
  )
})
test('승인 후 공개 범위, 신규 승인으로 이전 제보 대체, 반려, 만료', async (t) => {
  const { accounts, student, other, admin, path, advance, list, room } = await setup(t)
  await accounts()
  const live = async () => (await other(list)).rooms.find((r) => r.id === room)
  const a = await student(path, 'POST', { kind: 'locked', note: '비공개 메모' }, 201)
  const decide = (row, state = 'approved', expected = 200) =>
    admin('/reports/' + row.id + '/review', 'POST', { version: 1, state }, expected)
  assert.equal((await live()).kind, null)
  await decide(a)
  assert.equal((await live()).kind, 'locked')
  assert.equal((await live()).note, undefined)
  await decide(a, 'approved', 409)
  const b = await other(path, 'POST', { kind: 'busy' }, 201)
  await decide(b)
  assert.equal((await student('/reports'))[0].state, 'replaced')
  const c = await student(path, 'POST', { kind: 'busy' }, 201)
  await decide(c, 'rejected')
  assert.equal((await student('/reports'))[0].state, 'rejected')
  const d = await student(path, 'POST', { kind: 'busy' }, 201)
  advance(60)
  assert.equal((await live()).kind, null)
  assert.equal((await student('/reports'))[0].state, 'expired')
  await decide(d, 'approved', 409)
})
test('수업 시작 경계에서 공강 등록·승인 차단, 수업 종료 후 허용', async (t) => {
  const { accounts, student, other, admin, path, advance } = await setup(t)
  await accounts()
  const row = await student(path, 'POST', { kind: 'empty' }, 201)
  advance(45)
  await other(path, 'POST', { kind: 'empty' }, 409)
  await admin('/reports/' + row.id + '/review', 'POST', { state: 'approved', version: 1 }, 409)
  advance(240)
  await other(path, 'POST', { kind: 'empty' }, 201)
})
test('본인 승인 방지 및 나중에 접수된 제보 우선', async (t) => {
  const { accounts, student, other, admin, path } = await setup(t)
  await accounts()
  const review = ({ id }, code) =>
    admin('/reports/' + id + '/review', 'POST', { state: 'approved', version: 1 }, code)
  await review(await admin(path, 'POST', { kind: 'busy' }, 201), 403)
  const old = await student(path, 'POST', { kind: 'locked' }, 201)
  await review(await other(path, 'POST', { kind: 'busy' }, 201), 200)
  await review(old, 409)
})
test('배정 확인이 필요한 시간에는 공강 제보와 승인 모두 거절', async (t) => {
  const { accounts, student, other, admin, advance, list } = await setup(t)
  await accounts()
  const r = (await student(list)).rooms.find(
    (r) => r.building === '공과대학 8호관' && r.number === '208'
  )
  assert.ok(r.slots.some(([d, a, b, f]) => d === 1 && a === 660 && b === 840 && f === 'check'))
  const path = '/rooms/' + r.id + '/reports'
  const err = await student(path, 'POST', { kind: 'empty' }, 409)
  assert.match(err.error, /배정을 확인/)
  await student(path, 'POST', { kind: 'locked' }, 201)
  advance(45)
  await other(path, 'POST', { kind: 'empty' }, 201)
  const future = (await student(list)).rooms.find(
    (r) => r.building === '공과대학 8호관' && r.number === '301'
  )
  advance(270) // 18:30 제보, 19:00부터 배정 불확실
  const pending = await student('/rooms/' + future.id + '/reports', 'POST', { kind: 'empty' }, 201)
  advance(30)
  await admin('/reports/' + pending.id + '/review', 'POST', { state: 'approved', version: 1 }, 409)
})
test('승인 이력 저장 오류 발생 시 기존 승인 및 새 접수 상태 모두 롤백', async (t) => {
  const { accounts, student, other, admin, path, db } = await setup(t)
  await accounts()
  const approve = ({ id }, status) =>
    admin('/reports/' + id + '/review', 'POST', { state: 'approved', version: 1 }, status)
  await approve(await student(path, 'POST', { kind: 'busy' }, 201), 200)
  const row = await other(path, 'POST', { kind: 'locked' }, 201)
  db.exec(
    "CREATE TEMP TRIGGER fail BEFORE INSERT ON events WHEN NEW.action='approved' BEGIN SELECT RAISE(ABORT,'simulated failure'); END"
  )
  await approve(row, 500)
  assert.deepEqual(
    db
      .prepare('SELECT state FROM reports ORDER BY id')
      .all()
      .map((r) => r.state),
    ['approved', 'pending']
  )
  assert.equal(db.prepare("SELECT count(*) n FROM events WHERE action='replaced'").get().n, 0)
})
test('관리자 주간 일정 일괄 추가, 겹침·형식 오류 롤백, 삭제 제한', async (t) => {
  const { db, room, student, admin, accounts } = await setup(t)
  await accounts()
  const route = '/rooms/' + room + '/slots'
  const add = (slots, status) => admin(route, 'POST', { slots }, status)
  const manual = () => db.prepare("SELECT * FROM slots WHERE source='manual'").all()
  await student(route, 'POST', { slots: [[1, 780, 840]] }, 403)
  await add(
    [
      [1, 780, 840],
      [1, 840, 900],
    ],
    409
  )
  await add(
    [
      [1, 780, 840],
      [7, 421, 500],
    ],
    400
  )
  await add(
    [
      [1, 780, 840],
      [1, 810, 840],
    ],
    409
  )
  assert.equal(manual().length, 0)
  await add(
    [
      [1, 780, 840],
      [7, 480, 540],
    ],
    201
  )
  assert.equal(manual().length, 2)
  await admin('/slots/1', 'DELETE', {}, 404)
  await admin('/slots/' + manual()[0].id, 'DELETE')
  assert.equal(manual().length, 1)
})
test('SQLite 재시작 시 회원·시간표 유지 및 중복 초기화 방지', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gap-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'test.sqlite')
  const db = openDB(path)
  await createUser(db, { name: '재시작', password })
  db.close()
  const next = openDB(path)
  assert.equal(next.prepare('SELECT count(*) n FROM users').get().n, 1)
  assert.equal(next.prepare('SELECT count(*) n FROM slots').get().n, slotCount)
  next.close()
})
test('시간표 갱신 후 즐겨찾기 유지, 수동 일정과 충돌하면 전체 롤백', async (t) => {
  const { db, accounts, student, room, admin } = await setup(t)
  const { importSnapshot } = await import('../server/snapshot.js')
  const { transaction } = await import('../server/db.js')
  await accounts()
  await student('/rooms/' + room + '/favorite', 'PUT', { saved: true })
  await admin('/rooms/' + room + '/slots', 'POST', { slots: [[7, 480, 540]] }, 201)
  transaction(db, () => importSnapshot(db))
  const next = JSON.parse(readFileSync('data/rooms.json'))
  next.find((r) => r.number === '312' && r.building === '공과대학 5호관').slots.push([7, 480, 540])
  assert.throws(() => transaction(db, () => importSnapshot(db, next)), /일정 충돌/)
  assert.equal(db.prepare('SELECT count(*) n FROM slots').get().n, slotCount + 1)
  assert.equal(db.prepare('SELECT room FROM favorites').get().room, room)
})
test('이전 DB에 배정 상태 열을 한 번만 추가하고 기존 수동 일정과 즐겨찾기 보존', async (t) => {
  const { DatabaseSync } = await import('node:sqlite')
  const dir = mkdtempSync(join(tmpdir(), 'gap-migrate-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'old.sqlite')
  const old = new DatabaseSync(path)
  old.exec(readFileSync('server/schema.sql', 'utf8').replace(/^.*uncertain INTEGER.*$/m, ''))
  old.exec(`INSERT INTO users VALUES(1,'이전계정','test','student');
    INSERT INTO rooms VALUES(5,'jbnu','전주','공과대학 5호관','312');
    INSERT INTO slots VALUES(10,5,7,480,540,'manual');
    INSERT INTO favorites VALUES(1,5);`)
  old.close()
  const { importSnapshot } = await import('../server/snapshot.js')
  const { transaction } = await import('../server/db.js')
  const changed = openDB(path)
  transaction(changed, () => importSnapshot(changed))
  changed.close()
  const next = openDB(path)
  assert.equal(next.prepare('SELECT uncertain FROM slots WHERE id=10').get().uncertain, 0)
  assert.equal(
    next.prepare('SELECT number FROM rooms JOIN favorites ON rooms.id=favorites.room').get().number,
    '312'
  )
  assert.equal(
    next.prepare('SELECT sum(uncertain) AS n FROM slots').get().n,
    snapshot.reduce((n, r) => n + r.slots.filter((s) => s[3] === 'check').length, 0)
  )
  assert.deepEqual(next.prepare('PRAGMA foreign_key_check').all(), [])
  next.close()
})
test('동명 캠퍼스 누락 및 알 수 없는 배정 상태가 들어오면 공개 시간표 보존', async (t) => {
  const { db } = await setup(t)
  const { importSnapshot } = await import('../server/snapshot.js')
  const { transaction } = await import('../server/db.js')
  const apply = (rows) => transaction(db, () => importSnapshot(db, rows))
  assert.throws(() => apply(snapshot.filter((r) => r.school !== 'dnue')), /캠퍼스 누락/)
  const invalid = structuredClone(snapshot)
  invalid[0].slots[0][3] = 'tentative'
  assert.throws(() => apply(invalid), /배정 상태/)
  assert.equal(db.prepare('SELECT count(*) n FROM slots').get().n, slotCount)
})
