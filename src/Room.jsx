import { useState } from 'react'
import {
  Bookmark,
  ChevronRight,
  Clock3,
  MessageSquarePlus,
  CalendarPlus,
  Trash2,
  Plus,
  Check,
} from 'lucide-react'
import { clock, toMinute, weekday } from '../shared/time'
import { days, labels, dateLabel } from './model'

export function Timeline({ room, minute }) {
  const start = minute >= 1200 ? 720 : minute < 540 ? 480 : 540
  const times = Array.from({ length: 24 }, (_, i) => start + i * 30)
  return (
    <div className="timeline" aria-label="시간표">
      <div className="track">
        {times.map((t) => (
          <span
            key={t}
            className={room.known ? '' : 'unknown'}
            title={clock(t) + ' ~ ' + clock(t + 30)}
          >
            {room.intervals.map(([, s, e, flag]) => {
              const left = Math.max(t, s)
              const right = Math.min(t + 30, e)
              if (left >= right) return null
              return (
                <b
                  key={s}
                  className={flag === 'check' ? 'check' : 'class'}
                  style={{
                    left: ((left - t) / 30) * 100 + '%',
                    width: ((right - left) / 30) * 100 + '%',
                  }}
                />
              )
            })}
          </span>
        ))}
        {minute >= start && <i style={{ left: ((minute - start) / 720) * 100 + '%' }} />}
      </div>
      <div className="ticks">
        {[0, 3, 6, 9, 12].map((n) => (
          <span key={n}>{String(start / 60 + n).padStart(2, '0')}:00</span>
        ))}
      </div>
    </div>
  )
}
function Save({ room, save }) {
  return (
    <button
      className="icon save"
      aria-pressed={!!room.saved}
      aria-label={room.number + '호 즐겨찾기'}
      onClick={() => save(room)}
    >
      <Bookmark size={21} fill={room.saved ? 'currentColor' : 'none'} />
    </button>
  )
}
function Status({ room }) {
  return (
    <span className={'status ' + room.state}>
      <i className="dot" />
      {labels[room.state]}
    </span>
  )
}
export function Card({ room, minute, save, open }) {
  return (
    <article className="card">
      <div className="row">
        <div className="building">{room.building}</div>
        <Save room={room} save={save} />
      </div>
      <div className="roomTitle">
        <h3>
          <button onClick={open}>{room.number}호</button>
        </h3>
        <Status room={room} />
      </div>
      <div className="summary">
        <Clock3 size={15} />
        {room.summary}
        {room.live === 'empty' && <b>공강 제보</b>}
        <ChevronRight size={17} />
      </div>
      <Timeline room={room} minute={minute} />
    </article>
  )
}
export function Detail({ room, minute, date, save, report, admin, now, run }) {
  const [day, setDay] = useState(weekday(date))
  const slots = room.slots.filter(([d]) => day === d)
  return (
    <>
      <div className="building">
        {room.campus}캠퍼스 · {room.building}
      </div>
      <div className="roomTitle">
        <h2>{room.number}호</h2>
        <Status room={room} />
        <Save room={room} save={save} />
      </div>
      <p className="when">
        {dateLabel(date)} {clock(minute)} · {room.summary}
      </p>
      <Timeline room={room} minute={minute} />
      <h4>정규 수업 시간</h4>
      <div className="week">
        {days
          .trim()
          .split('')
          .map((d, i) => (
            <button key={d} aria-pressed={day === i + 1} onClick={() => setDay(i + 1)}>
              {d}
            </button>
          ))}
      </div>
      <div className="periods">
        {slots.length
          ? slots.map(([, s, e, id]) => (
              <span key={s} className={id === 'check' ? 'check' : ''}>
                {clock(s)} – {clock(e)}
                {id === 'check' && ' · 확인 필요'}
                {Number.isInteger(id) && ' · 추가'}
                {Number.isInteger(id) && admin && (
                  <button
                    className="icon"
                    aria-label="추가 일정 삭제"
                    onClick={() => run('/slots/' + id, 'DELETE', {}, '일정을 삭제했어요.', false)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </span>
            ))
          : '등록된 수업이 없어요.'}
      </div>
      {admin && <AddSlots day={day} room={room} run={run} />}
      <div className="notice">
        {slots.some((slot) => slot[3] === 'check') && '배정이 불확실한 시간은 공강에서 제외해요. '}
        시험·보강·대관이나 출입 제한은 현장 공지를 확인해 주세요.
      </div>
      <button className="primary wide" onClick={report}>
        <MessageSquarePlus size={18} />
        지금 현장 상태 제보하기
      </button>
    </>
  )
}
function AddSlots({ day, room, run }) {
  const [rows, setRows] = useState([['09:00', '10:00']])
  const values = Array.from({ length: 33 }, (_, i) => clock(480 + i * 30))
  return (
    <details>
      <summary>
        <CalendarPlus size={17} /> 매주 {days[day]}요일 수업 추가
      </summary>
      {rows.map((row, i) => (
        <div className="row" key={i}>
          {row.map((v, j) => (
            <select
              key={j}
              value={v}
              aria-label={j ? '종료 시각' : '시작 시각'}
              onChange={(e) =>
                setRows(
                  rows.map((x, k) => (k === i ? x.map((y, l) => (l === j ? e.target.value : y)) : x))
                )
              }
            >
              {values.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          ))}
          <button
            className="icon"
            aria-label="행 삭제"
            disabled={rows.length === 1}
            onClick={() => setRows(rows.filter((_, k) => k !== i))}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      <div className="row">
        <button onClick={() => setRows([...rows, ['09:00', '10:00']])}>
          <Plus size={16} />행 추가
        </button>
        <button
          className="primary"
          onClick={() =>
            run(
              '/rooms/' + room.id + '/slots',
              'POST',
              { slots: rows.map((row) => [day, ...row.map(toMinute)]) },
              '일정을 등록했어요.',
              false
            )
          }
        >
          <Check size={16} />
          일괄 등록
        </button>
      </div>
    </details>
  )
}
