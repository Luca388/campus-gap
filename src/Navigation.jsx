import {
  Bookmark,
  Search,
  MapPin,
  ChevronDown,
  ClipboardCheck,
  MessageSquareText,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react'
import { schools } from '../shared/time'
const tabs = {
  home: ['강의실 찾기', Search],
  saved: ['즐겨찾기', Bookmark],
  mine: ['내 제보', MessageSquareText],
  review: ['제보 검토', ClipboardCheck],
}
export const campuses = Object.values(schools).flatMap((s) => s.campuses)

export function Header({ navigate, admin, tab, user, school, campus, run, auth, switchTo }) {
  return (
    <header>
      <div className="wrap top">
        <button className="logo" onClick={() => navigate('home')}>
          <img src="/logo.svg" alt="" />
          공강찾기
        </button>
        <nav>
          {Object.entries(tabs).map(
            ([key, [name, Icon]]) =>
              (key !== 'review' || admin) && (
                <button
                  aria-current={tab === key ? 'page' : undefined}
                  key={key}
                  onClick={() => navigate(key)}
                >
                  <Icon size={17} />
                  {name}
                </button>
              )
          )}
        </nav>
        <div className="account">
          <label className="campus">
            <MapPin size={17} />
            <span>
              {schools[school].name} <em>{campus}</em>
            </span>
            <ChevronDown size={15} />
            <select
              aria-label="학교 및 캠퍼스 선택"
              value={campus}
              onChange={(e) => {
                if (e.target.value === campus) return
                switchTo(e.target.value)
              }}
            >
              {Object.values(schools).map((s) => (
                <optgroup label={s.name} key={s.name}>
                  {s.campuses.map((c) => (
                    <option key={c} value={c}>
                      {s.name} · {c}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {user ? (
            <button
              className="profile"
              title="로그아웃"
              aria-label="로그아웃"
              onClick={() => run('/logout', 'POST', {}, '로그아웃했어요.')}
            >
              <span>{user.name}</span>
              <LogOut size={16} />
            </button>
          ) : (
            <button className="primary login" onClick={auth}>
              로그인
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
export function Pages({ index, pages, move }) {
  return (
    <div className="pagination">
      <button aria-label="이전 페이지" disabled={!index} onClick={() => move(index - 1)}>
        <ChevronLeft size={18} />
      </button>
      {Array.from(
        { length: Math.min(5, pages) },
        (_, i) => Math.max(0, Math.min(index - 2, pages - 5)) + i
      ).map((n) => (
        <button key={n} aria-current={n === index ? 'page' : undefined} onClick={() => move(n)}>
          {n + 1}
        </button>
      ))}
      <button aria-label="다음 페이지" disabled={index + 1 === pages} onClick={() => move(index + 1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
