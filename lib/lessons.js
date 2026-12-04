'use strict';
// Online Ders: öğretmen profilleri, öğretmenin kurduğu öğrenci grupları, Google Meet bağlantılı dersler ve özel ders talepleri.
// Google Meet bağlantısını öğretmen kendi Google hesabıyla açar (meet.google.com/new) ve gruba ya da derse yapıştırır.
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '');
const EXAM_KEYS = ['lgs', 'yks', 'yds', 'ales', 'kpss'];
const MEET_RE = /^https:\/\/meet\.google\.com\/(?!new\b)[a-z0-9]{3,4}(-[a-z0-9]{3,4}){1,2}(\?[\w=&.-]*)?$/i;
const MAX_GROUPS = 40, MAX_MEMBERS = 60, MAX_LESSONS = 120;
const DAY = 864e5;

module.exports = function lessons(ctx) {
  const { getDb, send, limited, now, roleOf } = ctx;
  const db = () => getDb();
  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
  const meet = v => { const s = str(v, 200); return s && MEET_RE.test(s) ? s : ''; };
  const badMeet = v => !!str(v, 200) && !meet(v);
  const name = u => u ? `${u.first_name} ${u.last_name}` : 'Silinmiş kullanıcı';
  const userByName = n => db().get('SELECT * FROM users WHERE username = ? AND verified = 1', String(n || '').trim());
  const isTeacher = async id => (await roleOf(id)).role === 'teacher';

  async function avatarOf(userId) {
    const r = await db().get("SELECT value FROM user_data WHERE user_id = ? AND key = 'profile'", userId);
    const p = parse(r && r.value, {});
    return typeof p.avatar === 'string' && p.avatar.startsWith('data:image/') && p.avatar.length < 200000 ? p.avatar : '';
  }
  // Öğretmenin herkese açık profili; öğrenci sayısı = açık gruplarındaki farklı öğrenciler
  async function teacherPublic(userId) {
    const u = await db().get('SELECT id, username, first_name, last_name FROM users WHERE id = ?', userId);
    if (!u) return null;
    const { role, info } = await roleOf(userId);
    if (role !== 'teacher') return null;
    const s = await db().get('SELECT COUNT(DISTINCT m.user_id) AS n FROM lesson_members m JOIN lesson_groups g ON g.id = m.group_id WHERE g.teacher_id = ? AND g.closed_at IS NULL', userId);
    const g = await db().get('SELECT COUNT(*) AS n FROM lesson_groups WHERE teacher_id = ? AND closed_at IS NULL', userId);
    const l = await db().get('SELECT COUNT(*) AS n FROM lessons l JOIN lesson_groups g ON g.id = l.group_id WHERE g.teacher_id = ? AND l.cancelled = 0 AND l.starts_at < ?', userId, now());
    return {
      username: u.username, firstName: u.first_name, lastName: u.last_name, avatar: await avatarOf(userId),
      title: str(info.title, 80), bio: str(info.bio, 1500), subjects: str(info.subjects, 200),
      exams: Array.isArray(info.exams) ? info.exams.filter(x => EXAM_KEYS.includes(x)) : [],
      experience: str(info.experience, 60), school: str(info.school, 100), city: str(info.city, 60), hours: str(info.hours, 120),
      open: info.open !== false,
      students: Number(s && s.n) || 0, groups: Number(g && g.n) || 0, lessonsDone: Number(l && l.n) || 0,
    };
  }
  const lessonOut = (l, g, teacher) => ({ id: l.id, groupId: l.group_id, group: g ? g.name : '', private: !!(g && g.private), teacher, startsAt: l.starts_at, minutes: l.minutes, topic: l.topic, meetUrl: l.meet_url || (g && g.meet_url) || '' });
  const upcoming = groupId => db().all('SELECT * FROM lessons WHERE group_id = ? AND cancelled = 0 AND starts_at + minutes * 60000 > ? ORDER BY starts_at LIMIT 20', groupId, now());
  async function ownGroup(user, id) {
    const g = await db().get('SELECT * FROM lesson_groups WHERE id = ? AND closed_at IS NULL', Number(id) || 0);
    return g && g.teacher_id === user.id ? g : null;
  }
  async function members(groupId) {
    const rows = await db().all('SELECT u.id, u.username, u.first_name, u.last_name, m.added_at FROM lesson_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY u.first_name', groupId);
    return rows.map(r => ({ id: r.id, username: r.username, name: name(r), addedAt: r.added_at }));
  }

  const routes = {
    // Sayfanın tüm verisi: öğretmenler, öğrencinin grupları ve dersleri; öğretmense kendi panosu
    'GET /api/online': async (req, res, body, user) => {
      const tRows = await db().all("SELECT user_id FROM roles WHERE role = 'teacher'");
      const teachers = (await Promise.all(tRows.map(r => teacherPublic(r.user_id)))).filter(Boolean).sort((a, b) => b.students - a.students || a.firstName.localeCompare(b.firstName, 'tr'));
      const tCache = {};
      const tShort = async id => tCache[id] || (tCache[id] = await (async () => { const u = await db().get('SELECT username, first_name, last_name FROM users WHERE id = ?', id); return u ? { username: u.username, name: name(u) } : null; })());
      // Öğrenci tarafı
      const gRows = await db().all('SELECT g.* FROM lesson_groups g JOIN lesson_members m ON m.group_id = g.id WHERE m.user_id = ? AND g.closed_at IS NULL ORDER BY g.id DESC', user.id);
      const groups = [], lessonList = [];
      for (const g of gRows) {
        const t = await tShort(g.teacher_id);
        const c = await db().get('SELECT COUNT(*) AS n FROM lesson_members WHERE group_id = ?', g.id);
        groups.push({ id: g.id, name: g.name, note: g.note, private: !!g.private, meetUrl: g.meet_url, teacher: t, size: Number(c && c.n) || 0 });
        for (const l of await upcoming(g.id)) lessonList.push(lessonOut(l, g, t));
      }
      lessonList.sort((a, b) => a.startsAt - b.startsAt);
      const reqRows = await db().all('SELECT * FROM lesson_requests WHERE student_id = ? ORDER BY id DESC LIMIT 20', user.id);
      const requests = await Promise.all(reqRows.map(async r => ({ id: r.id, teacher: await tShort(r.teacher_id), note: r.note, status: r.status, createdAt: r.created_at })));
      const out = { role: (await roleOf(user.id)).role, teachers, groups, lessons: lessonList, requests };
      // Öğretmen tarafı
      if (out.role === 'teacher') {
        const own = await db().all('SELECT * FROM lesson_groups WHERE teacher_id = ? AND closed_at IS NULL ORDER BY id DESC', user.id);
        const mine = [];
        for (const g of own) mine.push({ id: g.id, name: g.name, note: g.note, private: !!g.private, meetUrl: g.meet_url, members: await members(g.id), lessons: (await upcoming(g.id)).map(l => lessonOut(l, g, null)) });
        const inc = await db().all("SELECT r.*, u.username, u.first_name, u.last_name FROM lesson_requests r JOIN users u ON u.id = r.student_id WHERE r.teacher_id = ? AND r.status = 'pending' ORDER BY r.id", user.id);
        const { info } = await roleOf(user.id);
        out.teach = { profile: await teacherPublic(user.id), info, groups: mine, requests: inc.map(r => ({ id: r.id, note: r.note, createdAt: r.created_at, student: { username: r.username, name: name(r) } })) };
      }
      send(res, 200, out);
    },
    'PUT /api/online/profile': async (req, res, body, user) => {
      if (!(await isTeacher(user.id))) return send(res, 403, { error: 'Yalnızca öğretmen hesapları.' });
      const exams = Array.isArray(body.exams) ? body.exams.filter(x => EXAM_KEYS.includes(x)) : [];
      const info = { title: str(body.title, 80), bio: str(body.bio, 1500), subjects: str(body.subjects, 200), exams, experience: str(body.experience, 60), school: str(body.school, 100), city: str(body.city, 60), hours: str(body.hours, 120), open: body.open !== false };
      await db().run('UPDATE roles SET info = ?, updated_at = ? WHERE user_id = ?', JSON.stringify(info), now(), user.id);
      send(res, 200, { ok: true, profile: await teacherPublic(user.id) });
    },
    'POST /api/online/group': async (req, res, body, user) => {
      if (!(await isTeacher(user.id))) return send(res, 403, { error: 'Grupları öğretmen hesapları kurar.' });
      const nm = str(body.name, 60);
      if (!nm) return send(res, 400, { error: 'Gruba bir ad ver.' });
      if (badMeet(body.meetUrl)) return send(res, 400, { error: 'Google Meet bağlantısı https://meet.google.com/abc-defg-hij biçiminde olmalı.' });
      if (body.id) {
        const g = await ownGroup(user, body.id);
        if (!g) return send(res, 404, { error: 'Grup bulunamadı.' });
        await db().run('UPDATE lesson_groups SET name = ?, note = ?, meet_url = ? WHERE id = ?', nm, str(body.note, 300), meet(body.meetUrl), g.id);
        return send(res, 200, { ok: true, id: g.id });
      }
      const c = await db().get('SELECT COUNT(*) AS n FROM lesson_groups WHERE teacher_id = ? AND closed_at IS NULL', user.id);
      if (Number(c && c.n) >= MAX_GROUPS) return send(res, 400, { error: `En fazla ${MAX_GROUPS} açık grubun olabilir.` });
      const r = await db().run('INSERT INTO lesson_groups (teacher_id, name, note, meet_url, private, created_at) VALUES (?, ?, ?, ?, ?, ?)', user.id, nm, str(body.note, 300), meet(body.meetUrl), body.private ? 1 : 0, now());
      send(res, 200, { ok: true, id: r.lastInsertRowid });
    },
    'POST /api/online/group/close': async (req, res, body, user) => {
      const g = await ownGroup(user, body.id);
      if (!g) return send(res, 404, { error: 'Grup bulunamadı.' });
      await db().run('UPDATE lesson_groups SET closed_at = ? WHERE id = ?', now(), g.id);
      send(res, 200, { ok: true });
    },
    'POST /api/online/member': async (req, res, body, user) => {
      const g = await ownGroup(user, body.groupId);
      if (!g) return send(res, 404, { error: 'Grup bulunamadı.' });
      const u = await userByName(body.username);
      if (!u) return send(res, 404, { error: 'Bu kullanıcı adıyla doğrulanmış bir hesap yok.' });
      if (u.id === user.id) return send(res, 400, { error: 'Kendini öğrenci olarak ekleyemezsin.' });
      if (body.action === 'remove') { await db().run('DELETE FROM lesson_members WHERE group_id = ? AND user_id = ?', g.id, u.id); return send(res, 200, { ok: true }); }
      const c = await db().get('SELECT COUNT(*) AS n FROM lesson_members WHERE group_id = ?', g.id);
      if (Number(c && c.n) >= MAX_MEMBERS) return send(res, 400, { error: `Bir grupta en fazla ${MAX_MEMBERS} öğrenci olabilir.` });
      await db().run('INSERT OR IGNORE INTO lesson_members (group_id, user_id, added_at) VALUES (?, ?, ?)', g.id, u.id, now());
      send(res, 200, { ok: true, member: { id: u.id, username: u.username, name: name(u) } });
    },
    'POST /api/online/lesson': async (req, res, body, user) => {
      const g = await ownGroup(user, body.groupId);
      if (!g) return send(res, 404, { error: 'Grup bulunamadı.' });
      const date = String(body.date || ''), time = String(body.time || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return send(res, 400, { error: 'Dersin tarihini ve saatini seç.' });
      const at = Date.parse(`${date}T${time}:00+03:00`);
      if (!Number.isFinite(at)) return send(res, 400, { error: 'Dersin tarihini ve saatini seç.' });
      if (at < now() - 15 * 60e3) return send(res, 400, { error: 'Bu saat geçti. Dersi ileri bir tarih ya da saate planla.' });
      if (at > now() + 366 * DAY) return send(res, 400, { error: 'Dersi en fazla bir yıl sonrasına planlayabilirsin.' });
      const minutes = Math.max(15, Math.min(240, Math.round(Number(body.minutes) || 60)));
      if (badMeet(body.meetUrl)) return send(res, 400, { error: 'Google Meet bağlantısı https://meet.google.com/abc-defg-hij biçiminde olmalı.' });
      const c = await db().get('SELECT COUNT(*) AS n FROM lessons WHERE group_id = ? AND cancelled = 0 AND starts_at > ?', g.id, now());
      if (Number(c && c.n) >= MAX_LESSONS) return send(res, 400, { error: 'Bu grupta çok fazla planlı ders var.' });
      const repeat = Math.max(1, Math.min(12, Number(body.repeat) || 1));
      for (let i = 0; i < repeat; i++) await db().run('INSERT INTO lessons (group_id, starts_at, minutes, topic, meet_url, created_at) VALUES (?, ?, ?, ?, ?, ?)', g.id, at + i * 7 * DAY, minutes, str(body.topic, 120), meet(body.meetUrl), now());
      send(res, 200, { ok: true });
    },
    'POST /api/online/lesson/cancel': async (req, res, body, user) => {
      const l = await db().get('SELECT * FROM lessons WHERE id = ?', Number(body.id) || 0);
      if (!l || !(await ownGroup(user, l.group_id))) return send(res, 404, { error: 'Ders bulunamadı.' });
      await db().run('UPDATE lessons SET cancelled = 1 WHERE id = ?', l.id);
      send(res, 200, { ok: true });
    },
    // Öğrenci: bir öğretmenden özel ders ister
    'POST /api/online/request': async (req, res, body, user) => {
      if (limited('lreq:' + user.id, 12, 3600e3)) return send(res, 429, { error: 'Çok fazla talep. Biraz sonra tekrar dene.' });
      const t = await userByName(body.teacher);
      const tp = t && await teacherPublic(t.id);
      if (!tp) return send(res, 404, { error: 'Öğretmen bulunamadı.' });
      if (t.id === user.id) return send(res, 400, { error: 'Kendinden ders isteyemezsin.' });
      if (!tp.open) return send(res, 400, { error: 'Bu öğretmen şu an yeni özel ders almıyor.' });
      const ex = await db().get("SELECT id FROM lesson_requests WHERE student_id = ? AND teacher_id = ? AND status = 'pending'", user.id, t.id);
      const note = str(body.note, 500);
      if (ex) await db().run('UPDATE lesson_requests SET note = ?, updated_at = ? WHERE id = ?', note, now(), ex.id);
      else await db().run("INSERT INTO lesson_requests (student_id, teacher_id, note, status, created_at, updated_at) VALUES (?, ?, ?, 'pending', ?, ?)", user.id, t.id, note, now(), now());
      send(res, 200, { ok: true });
    },
    'POST /api/online/request/cancel': async (req, res, body, user) => {
      const r = await db().get("SELECT * FROM lesson_requests WHERE id = ? AND student_id = ? AND status = 'pending'", Number(body.id) || 0, user.id);
      if (!r) return send(res, 404, { error: 'Talep bulunamadı.' });
      await db().run("UPDATE lesson_requests SET status = 'cancelled', updated_at = ? WHERE id = ?", now(), r.id);
      send(res, 200, { ok: true });
    },
    // Öğretmen: talebi kabul edince öğrenciyle özel bir grup açılır
    'POST /api/online/request/answer': async (req, res, body, user) => {
      const r = await db().get("SELECT * FROM lesson_requests WHERE id = ? AND teacher_id = ? AND status = 'pending'", Number(body.id) || 0, user.id);
      if (!r) return send(res, 404, { error: 'Talep bulunamadı.' });
      if (body.action !== 'accept') { await db().run("UPDATE lesson_requests SET status = 'declined', updated_at = ? WHERE id = ?", now(), r.id); return send(res, 200, { ok: true }); }
      const s = await db().get('SELECT first_name, last_name FROM users WHERE id = ?', r.student_id);
      const g = await db().run('INSERT INTO lesson_groups (teacher_id, name, note, meet_url, private, created_at) VALUES (?, ?, ?, ?, 1, ?)', user.id, 'Özel ders · ' + name(s), r.note ? r.note.slice(0, 300) : '', '', now());
      await db().run('INSERT OR IGNORE INTO lesson_members (group_id, user_id, added_at) VALUES (?, ?, ?)', g.lastInsertRowid, r.student_id, now());
      await db().run("UPDATE lesson_requests SET status = 'accepted', group_id = ?, updated_at = ? WHERE id = ?", g.lastInsertRowid, now(), r.id);
      send(res, 200, { ok: true, groupId: g.lastInsertRowid });
    },
  };
  const dyn = [
    ['GET', /^\/api\/teachers\/([a-zA-Z0-9_.]{3,24})$/, async (req, res, body, user, m) => {
      const u = await userByName(m[1]);
      const t = u && await teacherPublic(u.id);
      if (!t) return send(res, 404, { error: 'Öğretmen bulunamadı.' });
      const mineReq = await db().get("SELECT id, status FROM lesson_requests WHERE student_id = ? AND teacher_id = ? ORDER BY id DESC", user.id, u.id);
      const member = await db().get('SELECT 1 AS x FROM lesson_members m JOIN lesson_groups g ON g.id = m.group_id WHERE g.teacher_id = ? AND m.user_id = ? AND g.closed_at IS NULL', u.id, user.id);
      send(res, 200, { teacher: t, mine: u.id === user.id, request: mineReq || null, isStudent: !!member });
    }],
  ];
  return { routes, dyn };
};
