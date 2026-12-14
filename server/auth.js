import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { rateLimit } from 'express-rate-limit'
import { check } from './errors.js'

const hash = promisify(scrypt)
const digest = (token) => createHash('sha256').update(token).digest('hex')
const lifetime = 7 * 24 * 3600 * 1000
function credentials({ name, password }) {
  check(
    typeof name === 'string' && /^[가-힣a-zA-Z0-9_]{2,20}$/.test(name),
    400,
    '아이디는 한글, 영문, 숫자, 밑줄 2~20자로 입력하세요.'
  )
  check(
    typeof password === 'string' && password.length >= 8 && password.length <= 128 && password.trim(),
    400,
    '비밀번호는 8~128자로 입력하세요.'
  )
}

export async function createUser(db, body, role = 'student') {
  credentials(body)
  const salt = randomBytes(16).toString('hex')
  const key = await hash(body.password, salt, 64)
  const row = db
    .prepare(
      'INSERT INTO users(name,password,role) VALUES (?,?,?) ON CONFLICT(name) DO NOTHING RETURNING id,name,role'
    )
    .get(body.name, salt + ':' + key.toString('hex'), role)
  check(row, 409, '이미 사용 중인 아이디예요.')
  return row
}

export function member(req, res, next) {
  check(req.user, 401, '로그인이 필요해요.')
  next()
}
export function admin(req, res, next) {
  check(req.user?.role === 'admin', 403, '관리자만 처리할 수 있어요.')
  next()
}

export function auth(api, db) {
  const options = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
  }
  api.use((req, res, next) => {
    const token = /(?:^|;\s*)campus=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1]
    if (token) {
      req.token = digest(token)
      req.user = db
        .prepare(
          'SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON s.user=u.id WHERE s.token=? AND s.expires>?'
        )
        .get(req.token, req.now)
    }
    next()
  })
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    message: { error: '잠시 후 다시 시도해주세요.' },
  })
  function signIn(req, res, user) {
    const token = randomBytes(32).toString('hex')
    db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(req.now, req.token || '')
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), user.id, req.now + lifetime)
    res.cookie('campus', token, { ...options, maxAge: lifetime }).json(user)
  }
  api.post('/register', limit, async (req, res) => signIn(req, res, await createUser(db, req.body)))
  api.post('/login', limit, async (req, res) => {
    credentials(req.body)
    const user = db.prepare('SELECT * FROM users WHERE name=?').get(req.body.name)
    const [salt, expected] = user?.password.split(':') || ['missing', '']
    const key = await hash(req.body.password, salt, 64)
    check(
      user && timingSafeEqual(key, Buffer.from(expected, 'hex')),
      401,
      '아이디와 비밀번호를 확인해주세요.'
    )
    signIn(req, res, { id: user.id, name: user.name, role: user.role })
  })
  api.post('/logout', (req, res) => {
    if (req.token) db.prepare('DELETE FROM sessions WHERE token=?').run(req.token)
    res.clearCookie('campus', options).json(null)
  })
}
