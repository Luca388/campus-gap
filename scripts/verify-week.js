// 실제 수업 여부와 구별해, 공개 시간표의 매 분과 화면 계산 결과를 대조한다.
import { readFileSync } from 'node:fs'
import { describe } from '../src/model.js'
import { schools, inTerm } from '../shared/time.js'

const rooms = JSON.parse(readFileSync(new URL('../data/rooms.json', import.meta.url)))
const states = ['free', 'class', 'unknown']
const totals = [0, 0, 0]
// 모든 학교에서 학기 안에 있는 월요일부터 일요일까지를 고른다.
const monday = Date.parse('2026-12-07T00:00Z')
for (let day = 1; day <= 7; day++) {
  const now = monday + (day - 1) * 86400000
  const date = new Date(now).toISOString().slice(0, 10)
  if (!Object.keys(schools).every((school) => inTerm(school, date)))
    throw Error('공통 학기 안의 일주일을 선택하세요.')
  for (const room of rooms) {
    const minutes = new Uint8Array(1440)
    for (const [d, start, end, flag] of room.slots)
      if (d === day) minutes.fill(flag === 'check' ? 2 : 1, start, end)
    let gap = 0
    for (let m = 1439; m >= 480; m--) {
      const expected = minutes[m]
      gap = expected === 0 ? gap + 1 : 0
      const result = describe(room, date, m, now)
      if (result.state !== states[expected] || result.gap !== gap) {
        console.error(room.school, room.campus, room.building, room.number, date, m)
        throw Error('공강 판정 또는 잔여 시간 불일치')
      }
      totals[expected]++
    }
  }
}
console.log(
  rooms.length,
  '실',
  totals.reduce((a, b) => a + b),
  '분 대조 완료'
)
console.log(Object.fromEntries(states.map((name, i) => [name, totals[i]])))
