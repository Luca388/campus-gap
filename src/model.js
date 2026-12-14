import { clock, weekday, inTerm, kst, kinds } from '../shared/time.js'
export async function api(path, method = 'GET', body = {}) {
  const res = await fetch('/api' + path, {
    method,
    ...(method === 'GET'
      ? {}
      : {
          headers: { 'Content-Type': 'application/json', 'X-Campus': '1' },
          body: JSON.stringify(body),
        }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}
export const labels = {
  all: '전체',
  free: '공강',
  class: '수업 중',
  blocked: '이용 제한',
  unknown: '확인 필요',
}
export const days = ' 월화수목금토일'
export function dateLabel(date) {
  const [, month, day] = date.split('-').map(Number)
  return month + '월 ' + day + '일 (' + days[weekday(date)] + ')'
}
export function describe(room, date, minute, now) {
  const today = kst(now)
  const live = today.date === date && minute === today.minute && room.expires > now ? room.kind : null
  const known = inTerm(room.school, date)
  const intervals = known ? room.slots.filter(([d]) => d === weekday(date)) : []
  const current = intervals.find(([, s, e]) => s <= minute && minute < e)
  const next = intervals.find(([, s]) => s > minute)
  let state = 'free',
    summary = next
      ? clock(next[1]) + (next[3] === 'check' ? '부터 확인 필요' : ' 다음 수업')
      : '남은 수업 없음'
  if (!known || minute < 480 || minute >= 1440) {
    state = 'unknown'
    summary = !known ? '학기 시간표 범위 밖' : '08:00부터 조회 가능'
  } else if (current?.[3] === 'check') {
    state = 'unknown'
    summary = clock(current[2]) + '까지 배정 불확실'
  } else if (current) {
    state = 'class'
    summary = clock(current[2]) + ' 수업 종료'
  }
  if (live && live !== 'empty') {
    state = 'blocked'
    summary = kinds[live] + ' 제보 · ' + clock(kst(room.expires).minute) + '까지'
  }
  return {
    ...room,
    state,
    known,
    intervals,
    summary,
    live: state !== 'free' && live === 'empty' ? null : live,
    gap: state === 'free' ? (next?.[1] ?? 1440) - minute : 0,
  }
}
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/공대/g, '공과대학')
    .replace(/인문대(?!학)/g, '인문대학')
    .replace(/자연대/g, '자연과학대학')
    .replace(/(\d)호$/, '$1')
export function matches(room, search) {
  const key = normalize(room.building + ' ' + room.number)
  const code = normalize(room.building.replace(/동$/, '') + '-' + room.number)
  return search
    .trim()
    .split(/\s+/)
    .every((token) => key.includes(normalize(token)) || code.includes(normalize(token)))
}
export function timeOptions(rooms) {
  const times = new Set(Array.from({ length: 64 }, (_, i) => 480 + 15 * i))
  for (const room of rooms)
    for (const [, start, end] of room.slots) {
      times.add(start)
      if (end < 1440) times.add(end)
    }
  return [...times].sort((a, b) => a - b).map(clock)
}
export const order = (a, b) => {
  const priority = (r) => (r.building.startsWith('공과대학') ? 0 : 1)
  return (
    priority(a) - priority(b) ||
    a.building.localeCompare(b.building, 'ko', { numeric: true }) ||
    a.number.localeCompare(b.number, 'ko', { numeric: true })
  )
}
