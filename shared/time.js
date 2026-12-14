import schools from './schools.json' with { type: 'json' }
export { schools }
export function sourceFor(school, campus) {
  const entry = schools[school]
  return entry.editions?.find((item) => item.campuses.includes(campus)) ?? entry
}
export const kinds = { busy: '사용 중', locked: '잠김', empty: '비어 있음' }
export const states = {
  pending: '검토 대기',
  approved: '승인',
  rejected: '반려',
  withdrawn: '취소',
  expired: '만료',
  replaced: '새 제보로 대체',
}
export function kst(ms) {
  const d = new Date(ms + 9 * 3600000)
  return {
    date: d.toISOString().slice(0, 10),
    minute: d.getUTCHours() * 60 + d.getUTCMinutes(),
    day: d.getUTCDay() || 7,
  }
}
export function clock(minute) {
  return [Math.floor(minute / 60), minute % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
export function toMinute(time) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}
export function weekday(date) {
  return new Date(date + 'T00:00:00Z').getUTCDay() || 7
}
export function inTerm(school, date) {
  return date >= schools[school].start && date <= schools[school].end
}
