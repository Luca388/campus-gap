import { useEffect, useState, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Search, RotateCcw, CircleHelp } from 'lucide-react'
import { schools, kst, toMinute, sourceFor, inTerm } from '../shared/time'
import { api, describe, matches, order, timeOptions } from './model'
import { Header, Pages } from './Navigation'
import { Hero, Filters, Categories, Sort } from './Search'
import { Card, Detail } from './Room'
import { Dialog, Auth, ReportForm, ReportList, Sources } from './Dialogs'
import 'pretendard/dist/web/variable/pretendardvariable.css'
import './style.css'
import './mobile.css'

const defaults = {
  q: '',
  time: '',
  date: '',
  duration: '',
  type: 'all',
  sort: 'building',
  building: '',
}
const size = 12

function App() {
  const [{ school, campus }, changeCampus] = useState(() => {
    // 이전 버전은 전북대·대구교대의 캠퍼스 이름만 저장했다.
    const { school, campus } = localStorage
    const id = school || (campus === '대구' ? 'dnue' : 'jbnu')
    if (Object.hasOwn(schools, id) && schools[id].campuses.includes(campus))
      return { school: id, campus }
    return { school: 'jbnu', campus: schools.jbnu.campuses[0] }
  })
  const [data, update] = useState({ rooms: [], now: Date.now(), user: null })
  const { rooms, now, user } = data
  const [tab, select] = useState('home')
  const [filters, filter] = useState(defaults)
  const [modal, show] = useState(null)
  const [page, go] = useState(0)
  const [reports, setReports] = useState([])
  const [error, fail] = useState('')
  const [toast, say] = useState('')
  const [revision, refresh] = useState(0)
  const [loaded, ready] = useState(false)
  const [connection, connectionError] = useState(false)
  const inFlight = useRef(false)
  const isReports = tab === 'mine' || tab === 'review'
  const admin = user?.role === 'admin'
  const set = (patch) => {
    filter((current) => ({ ...current, ...patch }))
    go(0)
  }
  const reset = () => set(defaults)
  const close = () => {
    show(null)
    fail('')
  }
  const auth = () => show({ type: 'auth' })
  const navigate = (target) => {
    if (target !== 'home' && !user) {
      auth()
      return
    }
    if (target !== tab) setReports([])
    else refresh((n) => n + 1)
    select(target)
    reset()
    close()
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const timer = setTimeout(() => say(''), 3300)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    let cancelled = false,
      timeout
    async function load() {
      try {
        const result = await api('/rooms?' + new URLSearchParams({ school, campus }))
        if (cancelled) return
        if ((!result.user && tab !== 'home') || (tab === 'review' && result.user?.role !== 'admin')) {
          navigate('home')
          say('다시 로그인해주세요.')
        } else if (isReports && result.user) {
          const entries = await api('/reports' + (tab === 'review' ? '?review=1' : ''))
          if (cancelled) return
          setReports(entries)
        }
        update({ ...result, rooms: result.rooms.sort(order) })
        ready(true)
        connectionError(false)
      } catch (e) {
        if (!cancelled) connectionError(true)
      }
      if (!cancelled) timeout = setTimeout(load, Math.min(30000, 61000 - (Date.now() % 60000)))
    }
    load()
    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [school, campus, revision, tab])
  async function run(path, method, body, message, dismiss = true) {
    if (inFlight.current) return
    inFlight.current = true
    try {
      const result = await api(path, method, body)
      if (dismiss) close()
      fail('')
      if (path === '/logout') {
        update({ ...data, user: null, rooms: rooms.map((r) => ({ ...r, saved: 0 })) })
        navigate('home')
      } else if (['/login', '/register'].includes(path)) update({ ...data, user: result })
      say(message)
      refresh((n) => n + 1)
    } catch (e) {
      if (modal) fail(e.message)
      else say(e.message)
      refresh((n) => n + 1)
    } finally {
      inFlight.current = false
    }
  }
  const { date: today, minute: current } = kst(now)
  const date = filters.date || today
  const minute = filters.time ? toMinute(filters.time) : current
  const times = useMemo(() => timeOptions(rooms), [rooms])
  const all = useMemo(
    () => rooms.map((r) => describe(r, date, minute, now)),
    [rooms, date, minute, now]
  )
  const buildings = [...new Set(rooms.map((r) => r.building))]
  const rows = all.filter(
    (r) =>
      (tab !== 'saved' || r.saved) &&
      (!filters.building || filters.building === r.building) &&
      matches(r, filters.q) &&
      (!filters.duration || r.gap >= Number(filters.duration))
  )
  const results = rows.filter((r) => filters.type === 'all' || filters.type === r.state)
  if (filters.sort === 'name')
    results.sort((a, b) => a.building.localeCompare(b.building, 'ko', { numeric: true }))
  if (filters.sort === 'free')
    results.sort((a, b) => Number(b.state === 'free') - Number(a.state === 'free'))
  if (filters.sort === 'long') results.sort((a, b) => b.gap - a.gap)
  const pages = Math.ceil(results.length / size)
  const index = Math.max(0, Math.min(page, pages - 1))
  const selected = all.find((r) => r.id === modal?.id)
  const save = (r) =>
    user
      ? run(
          '/rooms/' + r.id + '/favorite',
          'PUT',
          { saved: !r.saved },
          r.saved ? '즐겨찾기에서 제거했어요.' : '즐겨찾기에 추가했어요.',
          false
        )
      : auth()
  const info = () => show({ type: 'info' })
  const move = (n) => {
    go(n)
    document.getElementById('results')?.scrollIntoView()
  }
  return (
    <>
      <Header
        {...{ navigate, admin, tab, user, school, campus, run, auth }}
        switchTo={(school, campus) => {
          localStorage.school = school
          localStorage.campus = campus
          changeCampus({ school, campus })
          update((old) => ({ ...old, rooms: [] }))
          reset()
          ready(false)
          close()
          if (isReports) select('home')
        }}
      />
      <main className="wrap">
        {connection && (
          <div role="alert" className="notice">
            서버에 연결하지 못했어요. 최신 상태가 아닐 수 있어요.{' '}
            <button onClick={() => refresh((n) => n + 1)}>다시 시도</button>
          </div>
        )}
        {isReports ? (
          <ReportList
            review={tab === 'review'}
            items={reports}
            run={run}
            edit={(r) => show({ type: 'report', edit: r })}
          />
        ) : (
          <>
            {tab === 'home' ? (
              <Hero {...{ filters, set, now, school, info }} />
            ) : (
              <section className="saved">
                <h1>즐겨찾기</h1>
                <p>
                  {schools[school].name} {campus}캠퍼스에서 저장한 강의실이에요.
                </p>
              </section>
            )}
            <Filters {...{ buildings, filters, set, reset, date, times, now }} />
            {!inTerm(school, date) && (
              <div className="notice">
                {schools[school].term} 시간표 범위 밖이에요. 조회 가능한 기간은{' '}
                {schools[school].start} ~ {schools[school].end}예요.{' '}
                <button
                  onClick={() =>
                    set({ date: schools[school].end, time: '13:00', type: 'all', duration: '' })
                  }
                >
                  학기 마지막 날 보기
                </button>
              </div>
            )}
            <Categories {...{ rows, filters, set, reset }} />
            <div className="legend">
              <span>{sourceFor(school, campus).updated} 시간표 기준 · 시험·보강은 현장 확인</span>
              <button onClick={info} aria-label="시간표 안내">
                <CircleHelp size={15} />
              </button>
              <div className="keys">
                <i />
                공강
                <i />
                수업
                <i className="check" />
                확인 필요
                <i />
                조회 시각
              </div>
              <div className="compact">
                <Sort {...{ filters, set }} />
              </div>
            </div>
            {!loaded ? (
              <div className="empty">{connection ? '연결 대기 중' : '시간표를 불러오고 있어요.'}</div>
            ) : results.length ? (
              <section className="grid" aria-label="강의실 목록">
                {results.slice(index * size, (index + 1) * size).map((r) => (
                  <Card
                    key={r.id}
                    room={r}
                    {...{ minute, save }}
                    open={() => show({ type: 'detail', id: r.id })}
                  />
                ))}
              </section>
            ) : (
              <div className="empty">
                <Search />
                {tab === 'saved' && !rooms.some((r) => r.saved)
                  ? '이 캠퍼스에 저장한 강의실이 없어요.'
                  : '조건에 맞는 강의실이 없어요.'}
                <button onClick={reset}>
                  <RotateCcw size={16} />
                  필터 초기화
                </button>
              </div>
            )}
            {pages > 1 && <Pages {...{ index, pages, move }} />}
          </>
        )}
      </main>
      <footer className="wrap">
        <b>공강찾기</b> 비공식 시간표 검색 서비스 <button onClick={info}>데이터 출처</button>
      </footer>
      {modal && (
        <Dialog
          title={
            { auth: '계정', report: '현장 제보', info: '시간표 안내', detail: '강의실 상세' }[
              modal.type
            ]
          }
          close={close}
        >
          {modal.type === 'auth' && <Auth run={run} />}
          {modal.type === 'info' && <Sources {...{ school, campus }} />}
          {modal.type === 'detail' && selected && (
            <Detail
              room={selected}
              {...{ date, minute, admin, save, run, now }}
              report={() => (user ? show({ type: 'report', id: selected.id }) : auth())}
            />
          )}
          {modal.type === 'report' && (
            <ReportForm room={modal.edit || selected} edit={modal.edit} run={run} />
          )}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
