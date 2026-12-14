import express from 'express'
import { createApp } from '../server/app.js'
import { openDB } from '../server/db.js'
import { createUser } from '../server/auth.js'
const db = openDB(':memory:')
await createUser(db, { name: '운영자', password: process.env.TEST_ADMIN_PASSWORD }, 'admin')
const app = createApp(db, () => Date.parse('2026-12-14T13:15:00+09:00'))
app.use(express.static('dist'))
app.listen(4387, '127.0.0.1')
