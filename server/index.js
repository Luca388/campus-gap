import express from 'express'
import { createApp } from './app.js'
import { openDB } from './db.js'
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4173)
const db = openDB()
const dev = process.argv.includes('--dev')
const app = createApp(db, Date.now, dev)
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      middlewareMode: true,
      fs: { deny: ['**/.env*', '**/.git/**', '**/*.sqlite*', '**/*.pem', '**/.local/**'] },
    },
  })
  app.use(vite.middlewares)
} else app.use(express.static('dist'))
const server = app.listen(port, host, (error) => {
  if (error) throw error
  console.log('공강찾기 http://' + host + ':' + server.address().port)
})
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () =>
    server.close(() => {
      db.close()
      process.exit(0)
    })
  )
