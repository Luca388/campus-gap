import { useRef } from 'react'
import {
  CalendarDays,
  Building2,
  ChevronDown,
  Clock3,
  RotateCcw,
  Search,
  Timer,
  X,
  CircleHelp,
  ArrowDownWideNarrow,
} from 'lucide-react'
import { dateLabel, labels } from './model'
import { clock, kst, schools } from '../shared/time'

const firstDay = Object.values(schools)
  .map((s) => s.start)
  .sort()[0]
const lastDay = Object.values(schools)
  .map((s) => s.end)
  .sort()
  .at(-1)

function Picker({ icon: Icon, children, label, value, onChange, className = '' }) {
  return (
    <label className={'picker ' + className}>
      <Icon size={17} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}
export function Hero({ filters, set, now, school, info }) {
  const ref = useRef(null)
  return (
    <section className="hero">
      <div className="heroContent">
        <div className="eyebrow">
          <span className="pulse" /> {dateLabel(kst(now).date)} · {clock(kst(now).minute)} 기준
        </div>
        <h1>빈 강의실 찾기</h1>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            ref.current.blur()
            document.getElementById('results').scrollIntoView({ behavior: 'smooth' })
          }}
        >
          <Search size={21} />
          <input
            ref={ref}
            aria-label="건물명 또는 호실 검색"
            placeholder="건물명 또는 호실을 검색하세요"
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
          />
          {filters.q && (
            <button
              type="button"
              className="icon"
              aria-label="검색 지우기"
              onClick={() => set({ q: '' })}
            >
              <X size={17} />
            </button>
          )}
          <button className="primary">검색</button>
        </form>
      </div>
      <button className="source" onClick={info}>
        <CircleHelp size={14} /> {schools[school].name} · {schools[school].term}
      </button>
    </section>
  )
}
export function Filters({ buildings, filters, set, reset, date, now, times }) {
  const live = kst(now)
  return (
    <section id="results" className="filters">
      <Picker
        label="건물 선택"
        className="build"
        icon={Building2}
        value={filters.building}
        onChange={(building) => set({ building })}
      >
        <option value="">전체 건물</option>
        {buildings.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </Picker>
      <label className="picker date">
        <CalendarDays size={17} />
        <span>
          {date === live.date ? '오늘 · ' : ''}
          {dateLabel(date)}
        </span>
        <ChevronDown size={15} />
        <input
          aria-label="조회 날짜"
          type="date"
          min={firstDay}
          max={lastDay}
          value={date}
          onClick={(e) => {
            try {
              e.target.showPicker()
            } catch {}
          }}
          onChange={(e) => {
            if (e.target.validity.valid) set({ date: e.target.value })
          }}
        />
      </label>
      <Picker label="조회 시각" icon={Clock3} value={filters.time} onChange={(time) => set({ time })}>
        <option value="">
          {date === live.date ? '현재 시간' : '같은 시각'} · {clock(live.minute)}
        </option>
        {times.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </Picker>
      <Picker
        label="공강 길이"
        icon={Timer}
        value={filters.duration}
        onChange={(duration) => set({ duration, type: duration ? 'free' : 'all' })}
      >
        <option value="">공강 길이</option>
        {[30, 60, 90, 120, 180].map((n) => (
          <option value={n} key={n}>
            {n % 60 ? n + '분' : n / 60 + '시간'} 이상
          </option>
        ))}
      </Picker>
      <button className="reset desktop" onClick={reset}>
        <RotateCcw size={15} />
        초기화
      </button>
    </section>
  )
}
export function Categories({ rows, filters, set, reset }) {
  return (
    <div className="categories">
      <div className="chips">
        {Object.entries(labels).map(([key, name]) => {
          const count = key === 'all' ? rows.length : rows.filter((r) => r.state === key).length
          if (['unknown', 'blocked'].includes(key) && !count && filters.type !== key) return null
          return (
            <button
              className={'chip ' + key}
              key={key}
              aria-pressed={filters.type === key}
              onClick={() => set({ type: key, duration: key === 'free' ? filters.duration : '' })}
            >
              {key !== 'all' && <i className="dot" />}
              {name} <b>{count}</b>
            </button>
          )
        })}
      </div>
      <button className="reset compact" onClick={reset}>
        <RotateCcw size={15} />
        초기화
      </button>
      <div className="desktop">
        <Sort {...{ filters, set }} />
      </div>
    </div>
  )
}
export function Sort({ filters, set }) {
  return (
    <Picker
      icon={ArrowDownWideNarrow}
      label="정렬"
      className="sort"
      value={filters.sort}
      onChange={(sort) => set({ sort })}
    >
      <option value="building">기본순</option>
      <option value="name">건물명순</option>
      <option value="free">공강 우선</option>
      <option value="long">긴 공강순</option>
    </Picker>
  )
}
