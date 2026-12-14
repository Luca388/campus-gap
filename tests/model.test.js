import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, matches, timeOptions } from '../src/model.js'
import { kst, weekday, inTerm, clock, toMinute, schools, sourceFor } from '../shared/time.js'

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
  const b119 = data.filter(
    (r) => r.school === 'knu' && r.building + r.number === '미래융합과학관(물리생명공학관)B119'
  )
  assert.equal(b119.length, 1)
  assert.deepEqual(
    b119[0].slots.filter(([day]) => day === 5),
    [
      [5, 540, 720],
      [5, 780, 810, 'check'],
      [5, 810, 900],
      [5, 900, 1020, 'check'],
    ]
  )
  const dnue = data.find(
    (r) => r.school === 'dnue' && r.building === '상록교육관' && r.number === '701'
  )
  assert.ok(dnue.slots.some(([d, s, e]) => d === 1 && s === 840 && e === 1020))
  for (const room of data) {
    let last = 0
    let previous
    assert.ok(schools[room.school].campuses.includes(room.campus))
    assert.ok(room.slots.length && room.building.trim() && room.number.trim())
    for (const [day, s, e, flag] of room.slots) {
      assert.ok(
        day >= 1 && day <= 7 && s >= 480 && e <= 1440 && s < e && [day, s, e].every(Number.isInteger)
      )
      assert.ok(flag === undefined || flag === 'check')
      assert.ok(day * 1440 + s >= last)
      if (day * 1440 + s === last) assert.notEqual(previous, flag)
      previous = flag
      last = day * 1440 + e
    }
  }
})
test('학교별 원본 시간과 교시 표본, 캠퍼스별 자료 기준일', () => {
  // 엑셀 행 번호는 첫 행을 1로 센다. 연속 교시는 합친 구간 안에 들어가야 한다.
  for (const [school, campus, building, number, day, start, end, flag] of [
    ['snu', '관악', '38동', 'B105', 1, 630, 740], // 강좌검색 4행
    ['pnu', '부산', '609동', '313', 1, 810, 885], // 학부 122행
    ['knu', '대구', '대학원동', '315', 2, 810, 900], // 전공 4행
    ['kangwon', '강릉', 'C2', '307', 1, 810, 885], // 10행 A4
    ['kangwon', '강릉', 'C2', '307', 1, 900, 975, 'check'], // 11행 장소 두 곳
    ['jejunu', '아라', '교양', '4232', 1, 540, 615], // 전체 179행
    ['ewha', '서울', '학', '505', 1, 750, 825], // 월요일 3행
  ]) {
    const r = data.find(
      (r) =>
        r.school === school && r.campus === campus && r.building === building && r.number === number
    )
    assert.ok(
      r?.slots.some(([d, a, b, tag]) => d === day && a <= start && b >= end && flag === tag),
      school
    )
  }
  assert.equal(sourceFor('kangwon', '강릉').updated, '2026.08.06')
  assert.equal(sourceFor('kangwon', '도계').updated, '2026.08.31')
  assert.equal(sourceFor('kangwon', '춘천').updated, '2026.09.10')
  assert.equal(inTerm('snu', '2026-12-15'), false)
})
test('불확실한 배정 전까지 공강, 해당 구간은 확인 필요, 종료 즉시 공강', () => {
  const possible = {
    ...room,
    slots: [
      [1, 750, 825, 'check'],
      [1, 840, 900],
    ],
  }
  const stateAt = (m) => describe(possible, '2026-12-14', m, now)
  assert.equal(stateAt(749).gap, 1)
  assert.match(stateAt(749).summary, /확인 필요/)
  assert.equal(stateAt(750).state, 'unknown')
  assert.equal(stateAt(824).gap, 0)
  assert.equal(stateAt(825).gap, 15)
  assert.equal(stateAt(840).state, 'class')
  const empty = { ...possible, kind: 'empty', expires: now + 60000 }
  assert.equal(describe(empty, '2026-12-14', 780, now).live, null)
  assert.equal(describe({ ...empty, kind: 'busy' }, '2026-12-14', 780, now).state, 'blocked')
  assert.ok(timeOptions([possible]).includes('13:45'))
  assert.ok(timeOptions([{ slots: [[1, 630, 740]] }]).includes('12:20'))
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
  assert.ok(matches({ building: 'C2', number: '307' }, 'C2-307'))
  assert.ok(matches({ building: '609동', number: '313' }, '609-313'))
  assert.ok(matches({ building: '학', number: '505' }, '학505'))
})
