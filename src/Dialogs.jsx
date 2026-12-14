import { useEffect, useRef, useState } from 'react'
import { X, ExternalLink, LockKeyhole, Users, DoorOpen, Inbox, Check } from 'lucide-react'
import { kinds, states, schools, sourceFor, kst, clock } from '../shared/time'
import { dateLabel } from './model'

export function Dialog({ children, close, title }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <button aria-label="닫기" className="icon close" onClick={close}>
          <X size={22} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export function Auth({ run }) {
  const [signup, setSignup] = useState(false)
  return (
    <form
      className="auth"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          signup ? '/register' : '/login',
          'POST',
          Object.fromEntries(new FormData(e.target)),
          signup ? '가입을 완료했어요.' : '로그인했어요.'
        )
      }}
    >
      <img width="44" src="/logo.svg" alt="공강찾기" />
      <h2>{signup ? '회원가입' : '로그인'}</h2>
      <p>
        {signup
          ? '공강찾기에서 사용할 아이디를 만들어주세요.'
          : '즐겨찾기와 현장 제보를 이용할 수 있어요.'}
      </p>
      <label>
        아이디
        <input
          name="name"
          required
          minLength={2}
          maxLength={20}
          autoComplete="username"
          placeholder="한글, 영문, 숫자, 밑줄 2~20자"
        />
      </label>
      <label>
        비밀번호
        <input
          name="password"
          required
          type="password"
          minLength={8}
          maxLength={128}
          autoComplete={signup ? 'new-password' : 'current-password'}
          placeholder="8자 이상"
        />
      </label>
      <button className="primary wide">{signup ? '가입하고 시작하기' : '로그인'}</button>
      <button type="button" className="link" onClick={() => setSignup(!signup)}>
        {signup ? '로그인으로 돌아가기' : '회원가입'}
      </button>
    </form>
  )
}
export function ReportForm({ room, edit, run }) {
  const [kind, setKind] = useState(edit?.kind || 'busy')
  const icons = { busy: Users, locked: LockKeyhole, empty: DoorOpen }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const note = e.target.elements.note.value
        run(
          edit ? '/reports/' + edit.id : '/rooms/' + room.id + '/reports',
          edit ? 'PATCH' : 'POST',
          { kind, note, version: edit?.version },
          edit ? '제보를 수정했어요.' : '제보를 접수했어요. 내 제보에서 확인하세요.'
        )
      }}
    >
      <h2>{edit ? '제보 수정' : '현장 상태 제보'}</h2>
      <p>
        {schools[room.school].name} {room.campus} · {room.building} {room.number}호 · 지금 현장 기준
      </p>
      <div className="choices">
        {Object.entries(kinds).map(([id, name]) => {
          const Icon = icons[id]
          return (
            <button type="button" aria-pressed={kind === id} key={id} onClick={() => setKind(id)}>
              <Icon size={22} />
              {name}
            </button>
          )
        })}
      </div>
      <label>
        추가 설명 (선택)
        <textarea
          placeholder="현장 상황을 간단히 적어주세요. 개인정보는 제외해주세요."
          name="note"
          defaultValue={edit?.note}
          maxLength={160}
        />
      </label>
      <div className="notice">
        관리자 검토 후 상태만 공개돼요. 제보는 처음 접수한 시점부터 60분 동안 유효해요. 수업 중이거나
        배정을 확인해야 하는 시간에는 ‘비어 있음’으로 제보할 수 없어요.
      </div>
      <button className="primary wide">{edit ? '수정 완료' : '제보 보내기'}</button>
    </form>
  )
}
export function ReportList({ review, items, edit, run }) {
  return (
    <section className="reports">
      <h1>{review ? '제보 검토' : '내 제보'}</h1>
      <p>
        {review
          ? '현장 상태를 확인한 뒤 승인하거나 반려하세요.'
          : '모든 캠퍼스의 제보 내역이에요. 검토 대기 중인 제보만 수정하거나 취소할 수 있어요.'}
      </p>
      {items.map((r) => {
        const pending = r.state === 'pending'
        const route = '/reports/' + r.id
        const decide = (state) =>
          run(route + '/review', 'POST', { version: r.version, state }, states[state] + '했어요.')
        return (
          <article key={r.id}>
            <div className="row">
              <span className="building">
                {schools[r.school].name} · {r.campus} · {r.building} {r.number}호
              </span>
              <span className={'badge ' + r.state}>{states[r.state]}</span>
            </div>
            <h3>{kinds[r.kind]}</h3>
            {r.note && <p>{r.note}</p>}
            <div className="row">
              <small>
                {review ? r.name + ' · ' : ''}
                {dateLabel(kst(r.created).date)} {clock(kst(r.created).minute)} 접수
                {pending || r.state === 'approved'
                  ? ' · ' + clock(kst(r.expires).minute) + ' 만료'
                  : ''}
              </small>
              {pending && (
                <div className="actions">
                  {review ? (
                    <>
                      <button onClick={() => decide('rejected')}>반려</button>
                      <button className="primary" onClick={() => decide('approved')}>
                        <Check size={16} />
                        승인
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() =>
                          run(route, 'DELETE', { version: r.version }, '제보를 취소했어요.')
                        }
                      >
                        제보 취소
                      </button>
                      <button className="primary" onClick={() => edit(r)}>
                        수정
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </article>
        )
      })}
      {!items.length && (
        <div className="empty">
          <Inbox />
          {review ? '검토할 제보가 없어요.' : '아직 제보한 내역이 없어요.'}
        </div>
      )}
    </section>
  )
}
export function Sources({ school, campus }) {
  const s = schools[school]
  const edition = sourceFor(school, campus)
  return (
    <>
      <h2>시간표 안내</h2>
      <h4>
        {s.name} {campus}캠퍼스 · {s.term}
      </h4>
      <p>
        {edition.updated} 기준 공개 자료예요. {s.start.replaceAll('-', '.')}부터{' '}
        {s.end.replaceAll('-', '.')}까지 정규 시간표를 표시해요.
      </p>
      <p>{s.coverage}</p>
      <p>
        여러 강의실 중 어느 곳에서 수업하는지 불분명하면 ‘확인 필요’로 표시하고 공강에서 제외해요.
      </p>
      <p>
        공강은 등록된 수업이 없는 시간이에요. 시간표 변경, 시험, 대관, 공휴일과 실습실 출입 제한은
        별도로 확인하세요. 승인된 현장 제보는 현재 시각에만 반영해요.
      </p>
      <a className="primary wide" target="_blank" rel="noreferrer" href={edition.source}>
        학교 자료 열기 <ExternalLink size={16} />
      </a>
    </>
  )
}
