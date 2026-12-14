import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, matches } from '../src/model.js'
import { kst, weekday, inTerm, clock, toMinute } from '../shared/time.js'

const data = JSON.parse(readFileSync('data/rooms.json'))
const room = data.find((r) => r.building === '공과대학 5호관' && r.number === '312')
const now = Date.parse('2026-12-14T13:00:00+09:00')
test('공개 시간표 표본 대조 및 정규화된 수업 구간 검증', () => {
  assert.equal(
    new Set(data.map((r) => [r.school, r.campus, r.building, r.number].join('|'))).size,
    data.length
  )
  assert.deepEqual(
    room.slots.filter(([day]) => day === 1),
    [
      [1, 660, 780],
      [1, 840, 1080],
      [1, 1140, 1320],
    ]
  )
  const dnue = data.find(
    (r) => r.school === 'dnue' && r.building === '상록교육관' && r.number === '701'
  )
  assert.ok(dnue.slots.some(([d, s, e]) => d === 1 && s === 840 && e === 1020))
  for (const room of data) {
    let last = 0
    for (const [day, s, e] of room.slots) {
      assert.ok(
        day >= 1 && day <= 7 && s >= 480 && e <= 1440 && s < e && s % 30 === 0 && e % 30 === 0
      )
      assert.ok(day * 1440 + s > last)
      last = day * 1440 + e
    }
  }
})
test('한국 시각 날짜 경계, 학기 종료와 요일', () => {
  assert.deepEqual(kst(Date.parse('2026-12-13T15:00Z')), { day: 1, date: '2026-12-14', minute: 0 })
  assert.equal(weekday('2026-12-13'), 7)
  assert.equal(inTerm('jbnu', '2026-12-22'), true)
  assert.equal(inTerm('dnue', '2026-12-22'), false)
  assert.equal(clock(toMinute('08:30')), '08:30')
})
test('공강 길이 및 수업 경계, 학기 외에는 공강으로 표시하지 않음', () => {
  const stateAt = (minute, date = '2026-12-14') => describe(room, date, minute, now)
  assert.equal(stateAt(779).state, 'class')
  assert.equal(stateAt(780).gap, 60)
  assert.equal(stateAt(839).gap, 1)
  assert.equal(stateAt(840).state, 'class')
  assert.equal(stateAt(780, '2026-12-28').state, 'unknown')
  assert.equal(stateAt(470).state, 'unknown')
})
test('실시간 제보는 다른 날짜나 시각에 적용하지 않고 공강 제보로 수업을 덮지 않음', () => {
  const live = { ...room, kind: 'locked', expires: now + 7200000 }
  assert.equal(describe(live, '2026-12-14', 780, now).state, 'blocked')
  assert.equal(describe(live, '2026-12-14', 781, now).state, 'free')
  assert.equal(describe(live, '2026-12-07', 780, now).state, 'free')
  assert.equal(describe({ ...live, kind: 'empty' }, '2026-12-14', 840, now + 3600000).state, 'class')
})
test('건물 별칭과 호실 검색', () => {
  for (const term of ['공대 5호관 312호', '공과대학5호관', '312', '312 공대'])
    assert.ok(matches(room, term))
  assert.ok(!matches(room, '공대 7호관'))
})
