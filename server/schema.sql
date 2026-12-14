PRAGMA foreign_keys=ON;
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL COLLATE NOCASE,
  password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','admin'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY, school TEXT NOT NULL, campus TEXT NOT NULL,
  building TEXT NOT NULL, number TEXT NOT NULL,
  UNIQUE(school, campus, building, number)
);
CREATE TABLE IF NOT EXISTS slots (
  id INTEGER PRIMARY KEY, room INTEGER NOT NULL REFERENCES rooms,
  day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 7),
  start INTEGER NOT NULL, end INTEGER NOT NULL CHECK(480 <= start AND start < end AND end <= 1440),
  source TEXT NOT NULL DEFAULT 'public' CHECK(source IN ('public','manual')),
  uncertain INTEGER NOT NULL DEFAULT 0 CHECK(uncertain IN (0,1)),
  UNIQUE(room, day, start)
);
CREATE TABLE IF NOT EXISTS favorites (
  user INTEGER NOT NULL REFERENCES users, room INTEGER NOT NULL REFERENCES rooms,
  PRIMARY KEY(user, room)
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, user INTEGER NOT NULL REFERENCES users, room INTEGER NOT NULL REFERENCES rooms,
  kind TEXT NOT NULL CHECK(kind IN ('busy','locked','empty')),
  note TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected','withdrawn','expired','replaced')),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS one_request ON reports(user,room) WHERE state='pending';
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON reports(room) WHERE state='approved';
CREATE INDEX IF NOT EXISTS by_expiry ON reports(expires);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, report INTEGER NOT NULL REFERENCES reports,
  actor INTEGER REFERENCES users, action TEXT NOT NULL, time INTEGER NOT NULL
);
