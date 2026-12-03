'use strict';
// Çalışma odası: aynı dersi ve konuyu çalışan en fazla 5 kişi (sen + 4 kişi) eşleşir, sohbet eder, soru paylaşır.
const CATALOG = require('../public/js/catalog.js');
const MAX = 5;
const ONLINE_MS = 90e3;       // son 90 sn içinde bağlanan çevrimiçi sayılır
const STALE_MS = 10 * 60e3;   // 10 dk sessiz kalan odadan çıkmış sayılır, yeri boşalır
const SUBJ_KEYS = new Set(Object.keys(CATALOG.SUBJECTS));
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '');
const keyOf = t => t.toLocaleLowerCase('tr').replace(/[^a-z0-9çğıöşü]+/g, ' ').trim();

module.exports = function rooms(ctx) {
  const { getDb, send, limited, now } = ctx;
  const db = () => getDb();
  const activeSql = 'left_at IS NULL AND last_seen > ?';

  async function activeCount(roomId) {
    const r = await db().get(`SELECT COUNT(*) AS n FROM room_members WHERE room_id = ? AND ${activeSql}`, roomId, now() - STALE_MS);
    return Number(r && r.n) || 0;
  }
  const sys = (roomId, userId, text) => db().run("INSERT INTO room_messages (room_id, user_id, kind, body, created_at) VALUES (?, ?, 'system', ?, ?)", roomId, userId, text, now());
  const shortName = u => u ? `${u.first_name} ${(u.last_name || '').slice(0, 1)}.`.trim() : 'Biri';
  async function leaveAll(user, exceptId) {
    const rows = await db().all('SELECT room_id FROM room_members WHERE user_id = ? AND left_at IS NULL', user.id);
    for (const r of rows) {
      if (r.room_id === exceptId) continue;
      await db().run('UPDATE room_members SET left_at = ? WHERE room_id = ? AND user_id = ?', now(), r.room_id, user.id);
      await sys(r.room_id, user.id, `${shortName(user)} odadan ayrıldı.`);
    }
  }
  async function membership(roomId, userId) {
    const m = await db().get('SELECT * FROM room_members WHERE room_id = ? AND user_id = ?', roomId, userId);
    return m && !m.left_at && m.last_seen > now() - STALE_MS ? m : null;
  }
  async function state(roomId, user, after) {
    const room = await db().get('SELECT * FROM rooms WHERE id = ?', roomId);
    await db().run('UPDATE room_members SET last_seen = ? WHERE room_id = ? AND user_id = ?', now(), roomId, user.id);
    const mem = await db().all(`SELECT m.user_id, m.joined_at, m.last_seen, u.first_name, u.last_name FROM room_members m JOIN users u ON u.id = m.user_id WHERE m.room_id = ? AND m.${activeSql} ORDER BY m.joined_at`, roomId, now() - STALE_MS);
    const names = Object.fromEntries(mem.map(m => [m.user_id, m]));
    const msgs = after > 0
      ? await db().all('SELECT * FROM room_messages WHERE room_id = ? AND id > ? ORDER BY id LIMIT 200', roomId, after)
      : (await db().all('SELECT * FROM room_messages WHERE room_id = ? ORDER BY id DESC LIMIT 80', roomId)).reverse();
    const missing = [...new Set(msgs.map(m => m.user_id).filter(id => !names[id]))];
    for (const id of missing) { const u = await db().get('SELECT id AS user_id, first_name, last_name FROM users WHERE id = ?', id); if (u) names[id] = u; }
    const solved = await db().all("SELECT id FROM room_messages WHERE room_id = ? AND solved = 1 AND kind = 'question'", roomId);
    const removed = after > 0 ? await db().all("SELECT id FROM room_messages WHERE room_id = ? AND kind = 'removed' AND id <= ?", roomId, after) : [];
    return {
      room: { id: room.id, subject: room.subject, topic: room.topic, createdAt: room.created_at, max: MAX },
      members: mem.map(m => ({ id: m.user_id, name: shortName(m), me: m.user_id === user.id, online: m.last_seen > now() - ONLINE_MS, joinedAt: m.joined_at })),
      messages: msgs.map(m => ({ id: m.id, kind: m.kind, body: m.body, image: m.image, replyTo: m.reply_to, solved: !!m.solved, at: m.created_at, user: { id: m.user_id, name: shortName(names[m.user_id]), me: m.user_id === user.id } })),
      solved: solved.map(r => r.id), removed: removed.map(r => r.id),
    };
  }
  const roomId = m => Number(m[1]);

  const routes = {
    'POST /api/rooms/join': async (req, res, body, user) => {
      if (limited('roomjoin:' + user.id, 20, 10 * 60e3)) return send(res, 429, { error: 'Çok sık oda değiştirdin. Birkaç dakika sonra tekrar dene.' });
      const subject = String(body.subject || ''), topic = str(body.topic, 90);
      let room = null;
      if (body.roomId) {
        room = await db().get('SELECT * FROM rooms WHERE id = ? AND closed_at IS NULL', Number(body.roomId) || 0);
        if (!room) return send(res, 404, { error: 'Oda kapanmış.' });
        if (!(await membership(room.id, user.id)) && (await activeCount(room.id)) >= MAX) return send(res, 409, { error: 'Oda doldu. Başka bir odaya geç.' });
      } else {
        if (!SUBJ_KEYS.has(subject)) return send(res, 400, { error: 'Bir ders seç.' });
        if (topic.length < 2) return send(res, 400, { error: 'Bir konu seç ya da yaz.' });
        const tk = keyOf(topic);
        const cands = await db().all('SELECT * FROM rooms WHERE subject = ? AND topic_key = ? AND closed_at IS NULL AND created_at > ? ORDER BY id DESC LIMIT 20', subject, tk, now() - 7 * 864e5);
        let best = null, bestN = -1;
        for (const r of cands) {
          const n = await activeCount(r.id);
          if (await membership(r.id, user.id)) { best = r; break; }
          if (n < MAX && n > bestN) { best = r; bestN = n; }
        }
        room = best;
        if (!room) {
          const info = await db().run('INSERT INTO rooms (subject, topic, topic_key, created_at) VALUES (?, ?, ?, ?)', subject, topic, tk, now());
          room = await db().get('SELECT * FROM rooms WHERE id = ?', info.lastInsertRowid || 0) || await db().get('SELECT * FROM rooms WHERE subject = ? AND topic_key = ? ORDER BY id DESC', subject, tk);
        }
      }
      await leaveAll(user, room.id);
      const already = await membership(room.id, user.id);
      await db().run('INSERT OR REPLACE INTO room_members (room_id, user_id, joined_at, last_seen, left_at) VALUES (?, ?, ?, ?, NULL)', room.id, user.id, already ? already.joined_at : now(), now());
      if (!already) await sys(room.id, user.id, `${shortName(user)} odaya katıldı.`);
      send(res, 200, await state(room.id, user, 0));
    },
    'GET /api/rooms/current': async (req, res, body, user) => {
      const m = await db().get(`SELECT room_id FROM room_members WHERE user_id = ? AND ${activeSql} ORDER BY joined_at DESC`, user.id, now() - STALE_MS);
      if (!m) return send(res, 200, { room: null });
      send(res, 200, await state(m.room_id, user, 0));
    },
    'GET /api/rooms/open': async (req, res, body, user, m, query) => {
      const subject = String(query.get('subject') || '');
      const rows = await db().all(`SELECT r.id, r.subject, r.topic, COUNT(m.user_id) AS n FROM rooms r JOIN room_members m ON m.room_id = r.id AND m.left_at IS NULL AND m.last_seen > ?
        WHERE r.closed_at IS NULL ${SUBJ_KEYS.has(subject) ? 'AND r.subject = ?' : ''} GROUP BY r.id HAVING n > 0 AND n < ? ORDER BY n DESC, r.id DESC LIMIT 30`,
        ...[now() - STALE_MS].concat(SUBJ_KEYS.has(subject) ? [subject] : [], [MAX]));
      send(res, 200, { rooms: rows.map(r => ({ id: r.id, subject: r.subject, topic: r.topic, members: Number(r.n), max: MAX })) });
    },
  };

  const dyn = [
    ['GET', /^\/api\/rooms\/(\d+)$/, async (req, res, body, user, m, query) => {
      const id = roomId(m);
      if (!(await membership(id, user.id))) return send(res, 410, { error: 'Bu odada değilsin. Yeniden eşleş.' });
      send(res, 200, await state(id, user, Number(query.get('after')) || 0));
    }],
    ['POST', /^\/api\/rooms\/(\d+)\/messages$/, async (req, res, body, user, m) => {
      const id = roomId(m);
      if (!(await membership(id, user.id))) return send(res, 410, { error: 'Bu odada değilsin. Yeniden eşleş.' });
      if (limited('roommsg:' + user.id, 20, 60e3)) return send(res, 429, { error: 'Biraz yavaş: dakikada en fazla 20 mesaj.' });
      const text = str(body.text, 1000);
      const image = typeof body.image === 'string' && body.image ? body.image : '';
      if (image && (image.length > 480000 || !IMG_RE.test(image))) return send(res, 400, { error: 'Fotoğraf çok büyük ya da desteklenmiyor (JPEG, PNG, WebP).' });
      if (!text && !image) return send(res, 400, { error: 'Mesaj boş.' });
      if (image && limited('roomimg:' + user.id, 15, 10 * 60e3)) return send(res, 429, { error: 'Çok fazla fotoğraf gönderdin. Biraz bekle.' });
      const kind = body.kind === 'question' ? 'question' : 'text';
      let replyTo = Number(body.replyTo) || null;
      if (replyTo && !(await db().get('SELECT id FROM room_messages WHERE id = ? AND room_id = ?', replyTo, id))) replyTo = null;
      await db().run('INSERT INTO room_messages (room_id, user_id, kind, body, image, reply_to, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', id, user.id, kind, text, image, replyTo, now());
      send(res, 200, await state(id, user, Number(body.after) || 0));
    }],
    ['POST', /^\/api\/rooms\/(\d+)\/solve$/, async (req, res, body, user, m) => {
      const id = roomId(m);
      if (!(await membership(id, user.id))) return send(res, 410, { error: 'Bu odada değilsin.' });
      const msg = await db().get("SELECT * FROM room_messages WHERE id = ? AND room_id = ? AND kind = 'question'", Number(body.messageId) || 0, id);
      if (!msg) return send(res, 404, { error: 'Soru bulunamadı.' });
      if (msg.user_id !== user.id) return send(res, 403, { error: 'Soruyu yalnızca soran kişi çözüldü olarak işaretleyebilir.' });
      await db().run('UPDATE room_messages SET solved = ? WHERE id = ?', body.solved === false ? 0 : 1, msg.id);
      if (body.solved !== false) await sys(id, user.id, `${shortName(user)} sorusunun çözüldüğünü işaretledi. Teşekkürler!`);
      send(res, 200, await state(id, user, Number(body.after) || 0));
    }],
    ['POST', /^\/api\/rooms\/(\d+)\/leave$/, async (req, res, body, user, m) => {
      const id = roomId(m);
      if (await membership(id, user.id)) {
        await db().run('UPDATE room_members SET left_at = ? WHERE room_id = ? AND user_id = ?', now(), id, user.id);
        await sys(id, user.id, `${shortName(user)} odadan ayrıldı.`);
      }
      send(res, 200, { ok: true });
    }],
    ['POST', /^\/api\/rooms\/(\d+)\/report$/, async (req, res, body, user, m) => {
      const id = roomId(m);
      if (!(await db().get('SELECT room_id FROM room_members WHERE room_id = ? AND user_id = ?', id, user.id))) return send(res, 403, { error: 'Bu odada değilsin.' });
      if (limited('roomrep:' + user.id, 10, 3600e3)) return send(res, 429, { error: 'Çok fazla bildirim.' });
      const msgId = Number(body.messageId) || null;
      if (msgId && !(await db().get('SELECT id FROM room_messages WHERE id = ? AND room_id = ?', msgId, id))) return send(res, 404, { error: 'Mesaj bulunamadı.' });
      await db().run('INSERT INTO room_reports (room_id, message_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?, ?)', id, msgId, user.id, str(body.reason, 300), now());
      send(res, 200, { ok: true });
    }],
  ];
  return { routes, dyn };
};
