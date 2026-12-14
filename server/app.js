import express from 'express'
import helmet from 'helmet'
import { auth } from './auth.js'
import { rooms } from './rooms.js'
import { reports, expire } from './reports.js'
import { check } from './errors.js'

export function createApp(db, now = Date.now, dev = false) {
  const app = express()
  app.use(
    helmet({ contentSecurityPolicy: dev ? false : { directives: { upgradeInsecureRequests: null } } })
  )
  const api = express.Router()
  app.use('/api', api)
  api.use(express.json({ limit: '24kb' }))
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (!['GET', 'HEAD'].includes(req.method)) {
      check(
        req.is('application/json') &&
          req.get('X-Campus') === '1' &&
          req.body &&
          !Array.isArray(req.body),
        400,
        '요청 형식이 잘못됐어요.'
      )
    }
    req.now = now()
    expire(db, req.now)
    next()
  })
  auth(api, db)
  rooms(api, db)
  reports(api, db)
  api.use((req, res) => res.status(404).json({ error: '요청한 경로가 없어요.' }))
  api.use((err, req, res, next) => {
    if (err.display) return res.status(err.status).json({ error: err.message })
    if (err.status === 400 || err.status === 413)
      return res.status(err.status).json({ error: '입력 형식이나 크기를 확인하세요.' })
    console.error(err.message)
    res.status(500).json({ error: '처리에 실패했어요. 잠시 후 다시 시도하세요.' })
  })
  return app
}
