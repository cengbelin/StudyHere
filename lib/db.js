'use strict';
// Veritabanı katmanı: TURSO_DATABASE_URL verilirse Turso (libSQL, HTTP), yoksa yerel SQLite dosyası (node:sqlite).
// Her iki durumda da aynı async arayüz: get / all / run.
const path = require('node:path');
const fs = require('node:fs');

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    pass_hash TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS codes (
    user_id INTEGER NOT NULL,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    sent_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, purpose))`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS user_data (
    user_id INTEGER NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, key))`,
  'CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)',
  `CREATE TABLE IF NOT EXISTS system (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL)`,
  // StudyHere+: roller (öğrenci / uzman danışman / derece öğrencisi), paket başvuruları ve abonelikler
  `CREATE TABLE IF NOT EXISTS roles (
    user_id INTEGER PRIMARY KEY,
    role TEXT NOT NULL,
    info TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    package TEXT NOT NULL,
    coach_id INTEGER,
    wish_coach_id INTEGER,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    started_at INTEGER,
    ends_at INTEGER,
    updated_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS subs_user ON subscriptions(user_id, status)',
  'CREATE INDEX IF NOT EXISTS subs_coach ON subscriptions(coach_id, status)',
  // Çalışma odası
  `CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL,
    topic TEXT NOT NULL,
    topic_key TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    closed_at INTEGER)`,
  'CREATE INDEX IF NOT EXISTS rooms_topic ON rooms(subject, topic_key, closed_at)',
  `CREATE TABLE IF NOT EXISTS room_members (
    room_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    joined_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    left_at INTEGER,
    PRIMARY KEY (room_id, user_id))`,
  'CREATE INDEX IF NOT EXISTS room_members_user ON room_members(user_id, left_at)',
  `CREATE TABLE IF NOT EXISTS room_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    reply_to INTEGER,
    solved INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS room_messages_room ON room_messages(room_id, id)',
  `CREATE TABLE IF NOT EXISTS room_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL,
    message_id INTEGER,
    reporter_id INTEGER NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL)`,
  // Online Ders: öğretmen grupları, üyeler, Google Meet bağlantılı dersler, özel ders talepleri
  `CREATE TABLE IF NOT EXISTS lesson_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    meet_url TEXT NOT NULL DEFAULT '',
    private INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    closed_at INTEGER)`,
  'CREATE INDEX IF NOT EXISTS lesson_groups_teacher ON lesson_groups(teacher_id, closed_at)',
  `CREATE TABLE IF NOT EXISTS lesson_members (
    group_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    added_at INTEGER NOT NULL,
    PRIMARY KEY (group_id, user_id))`,
  'CREATE INDEX IF NOT EXISTS lesson_members_user ON lesson_members(user_id)',
  `CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    starts_at INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    topic TEXT NOT NULL DEFAULT '',
    meet_url TEXT NOT NULL DEFAULT '',
    cancelled INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS lessons_group ON lessons(group_id, starts_at)',
  `CREATE TABLE IF NOT EXISTS lesson_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    teacher_id INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    group_id INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS lesson_requests_teacher ON lesson_requests(teacher_id, status)',
  // Hata defterim: yanlış yapılan sorular (fotoğraf, neden, post-it notlar)
  `CREATE TABLE IF NOT EXISTS mistakes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    why TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '[]',
    image TEXT NOT NULL DEFAULT '',
    img_at INTEGER NOT NULL DEFAULT 0,
    learned INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS mistakes_user ON mistakes(user_id, id)',
];
// Var olan tablolara sonradan eklenen sütunlar (zaten varsa hata yok sayılır)
const MIGRATIONS = [
  "ALTER TABLE subscriptions ADD COLUMN period TEXT NOT NULL DEFAULT ''",
];

function openLocal(dir) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'yks.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  for (const s of SCHEMA) db.exec(s);
  for (const s of MIGRATIONS) { try { db.exec(s); } catch (e) { if (!/duplicate column/i.test(e.message)) throw e; } }
  const cache = new Map();
  const st = sql => { if (!cache.has(sql)) cache.set(sql, db.prepare(sql)); return cache.get(sql); };
  return {
    kind: 'sqlite',
    async get(sql, ...a) { return st(sql).get(...a) || null; },
    async all(sql, ...a) { return st(sql).all(...a); },
    async run(sql, ...a) { const r = st(sql).run(...a); return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) }; },
  };
}

// Turso HTTP (Hrana v2 pipeline) istemcisi
function openTurso(url, token) {
  const endpoint = url.replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '') + '/v2/pipeline';
  const arg = v => {
    if (v === null || v === undefined) return { type: 'null' };
    if (typeof v === 'number') return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
    if (typeof v === 'bigint') return { type: 'integer', value: v.toString() };
    return { type: 'text', value: String(v) };
  };
  const val = c => {
    if (!c || c.type === 'null') return null;
    if (c.type === 'integer') return Number(c.value);
    if (c.type === 'float') return Number(c.value);
    if (c.type === 'blob') return Buffer.from(c.base64 || '', 'base64');
    return c.value;
  };
  async function execMany(stmts) {
    const body = { requests: stmts.map(([sql, args]) => ({ type: 'execute', stmt: { sql, args: (args || []).map(arg) } })).concat([{ type: 'close' }]) };
    let res;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        res = await fetch(endpoint, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (res.status >= 500 && attempt < 2) { await new Promise(r => setTimeout(r, 300 * (attempt + 1))); continue; }
        break;
      } catch (e) {
        if (attempt === 2) throw new Error('Turso bağlantı hatası: ' + e.message);
        await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
      }
    }
    const text = await res.text();
    if (!res.ok) throw new Error(`Turso HTTP ${res.status}: ${text.slice(0, 300)}`);
    const json = JSON.parse(text);
    return json.results.slice(0, stmts.length).map(r => {
      if (r.type !== 'ok') throw new Error('Turso sorgu hatası: ' + ((r.error && r.error.message) || JSON.stringify(r).slice(0, 200)));
      const out = r.response.result;
      const cols = out.cols.map(c => c.name);
      return {
        rows: out.rows.map(row => Object.fromEntries(row.map((c, i) => [cols[i], val(c)]))),
        changes: Number(out.affected_row_count || 0),
        lastInsertRowid: out.last_insert_rowid == null ? null : Number(out.last_insert_rowid),
      };
    });
  }
  return {
    kind: 'turso',
    async init() {
      await execMany(SCHEMA.map(s => [s]));
      for (const s of MIGRATIONS) { try { await execMany([[s]]); } catch (e) { if (!/duplicate column/i.test(e.message)) throw e; } }
    },
    async get(sql, ...a) { const [r] = await execMany([[sql, a]]); return r.rows[0] || null; },
    async all(sql, ...a) { const [r] = await execMany([[sql, a]]); return r.rows; },
    async run(sql, ...a) { const [r] = await execMany([[sql, a]]); return { changes: r.changes, lastInsertRowid: r.lastInsertRowid }; },
  };
}

async function openDb({ dataDir }) {
  const url = process.env.TURSO_DATABASE_URL, token = process.env.TURSO_AUTH_TOKEN;
  if (url) {
    if (!token) throw new Error('TURSO_DATABASE_URL var ama TURSO_AUTH_TOKEN eksik.');
    const db = openTurso(url, token);
    await db.init();
    return db;
  }
  return openLocal(dataDir);
}

module.exports = { openDb };
