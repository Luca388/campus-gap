export function check(condition, status, message) {
  if (!condition) throw Object.assign(new Error(message), { status, display: true })
}
export function id(value) {
  check(/^[1-9]\d*$/.test(value) && Number.isSafeInteger(+value), 400, '올바른 번호를 입력하세요.')
  return Number(value)
}
export function roomById(db, value) {
  const room = db
    .prepare(
      "SELECT * FROM rooms WHERE id=? AND EXISTS(SELECT 1 FROM slots WHERE room=rooms.id AND source='public')"
    )
    .get(id(value))
  check(room, 404, '강의실을 찾지 못했어요.')
  return room
}
