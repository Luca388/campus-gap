import {
  Bookmark,
  Search,
  MapPin,
  GraduationCap,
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
function SchoolPicker({ school, campus, switchTo }) {
  const { name, campuses } = schools[school]
  return (
    <div className="schoolPicker" role="group" aria-label="대학과 캠퍼스">
      <label className="campus">
        <GraduationCap size={18} />
        <span>{name}</span>
        <ChevronDown size={14} />
        <select
          aria-label="대학교 선택"
          value={school}
          onChange={(e) => {
            const id = e.target.value
            switchTo(id, schools[id].campuses[0])
          }}
        >
          {Object.entries(schools).map(([id, item]) => (
            <option key={id} value={id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label className="campus">
        <MapPin size={15} />
        <span>{campus}</span>
        {campuses.length > 1 && <ChevronDown size={14} />}
        <select
          aria-label="캠퍼스 선택"
          value={campus}
          disabled={campuses.length === 1}
          onChange={(e) => switchTo(school, e.target.value)}
        >
          {campuses.map((value) => (
            <option key={value} value={value}>
              {value}캠퍼스
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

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
          <SchoolPicker {...{ school, campus, switchTo }} />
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
