export const schools = {
  jbnu: {
    name: '전북대학교',
    campuses: ['전주', '익산', '남원', '고창', '새만금'],
    source: 'https://jump.jbnu.ac.kr/link?div=sucrPlan',
    updated: '2026.12.14',
    end: '2026-12-22',
  },
  dnue: {
    name: '대구교육대학교',
    campuses: ['대구'],
    source:
      'https://dnue.ac.kr/kor/CMS/Board/Board.do?board_seq=18603&mCode=MN226&mgr_seq=30&mode=view',
    updated: '2026.08.10',
    end: '2026-12-21',
  },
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
  return date >= '2026-09-01' && date <= schools[school].end
}
