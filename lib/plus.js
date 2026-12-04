'use strict';
// StudyHere+: paketler, koç (uzman danışman / derece öğrencisi) erişimi ve yönetim paneli uç noktaları.
const PACKAGES = { counselor: 'Uzman danışman', mentor: 'Derece öğrencisi', ai: 'Yapay zekâ asistanı' };
const COACH_ROLES = new Set(['counselor', 'mentor']);
const ROLES = new Set(['student', 'counselor', 'mentor', 'teacher']);
const str = (v, max) => (typeof v === 'string' ? v.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '');

module.exports = function plus(ctx) {
  const { getDb, send, limited, now, isAdmin, DATA_KEYS } = ctx;
  const db = () => getDb();

  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
  async function roleOf(userId) {
    const r = await db().get('SELECT role, info FROM roles WHERE user_id = ?', userId);
    return r ? { role: r.role, info: parse(r.info, {}) } : { role: 'student', info: {} };
  }
  const live = s => s && s.status === 'active' && (!s.ends_at || s.ends_at > now());
  async function liveSub(userId) {
    const rows = await db().all("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY id DESC", userId);
    return rows.find(live) || null;
  }
  const pendingReq = userId => db().get("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'pending' ORDER BY id DESC", userId);
  async function avatarOf(userId) {
    const r = await db().get("SELECT value FROM user_data WHERE user_id = ? AND key = 'profile'", userId);
    const p = parse(r && r.value, {});
    return typeof p.avatar === 'string' && p.avatar.startsWith('data:image/') && p.avatar.length < 200000 ? p.avatar : '';
  }
  async function coachPublic(userId, withCount) {
    const u = await db().get('SELECT id, username, first_name, last_name FROM users WHERE id = ?', userId);
    if (!u) return null;
    const { role, info } = await roleOf(userId);
    if (!COACH_ROLES.has(role)) return null;
    const out = {
      username: u.username, firstName: u.first_name, lastName: u.last_name, role, avatar: await avatarOf(userId),
      title: str(info.title, 80), bio: str(info.bio, 1200), university: str(info.university, 100), department: str(info.department, 100),
      rank: str(info.rank, 60), subjects: str(info.subjects, 200), experience: str(info.experience, 60), city: str(info.city, 60), open: info.open !== false,
    };
    if (withCount) { const c = await db().get("SELECT COUNT(*) AS n FROM subscriptions WHERE coach_id = ? AND status = 'active' AND (ends_at IS NULL OR ends_at > ?)", userId, now()); out.students = Number(c && c.n) || 0; }
    return out;
  }
  const subOut = async s => s && ({ id: s.id, package: s.package, label: PACKAGES[s.package] || s.package, status: s.status, period: s.period || '', startedAt: s.started_at, endsAt: s.ends_at, createdAt: s.created_at, note: s.note, coach: s.coach_id ? await coachPublic(s.coach_id) : null, wish: s.wish_coach_id ? await coachPublic(s.wish_coach_id) : null });

  // /api/me için ek bilgiler
  async function meExtras(user, req) {
    const [{ role, info }, sub, admin] = await Promise.all([roleOf(user.id), liveSub(user.id), isAdmin(req)]);
    const touch = await db().get("SELECT value FROM user_data WHERE user_id = ? AND key = 'coach_touch'", user.id);
    return {
      role, coachInfo: COACH_ROLES.has(role) ? info : null,
      sub: await subOut(sub),
      aiAllowed: admin || COACH_ROLES.has(role) || !!(sub && sub.package === 'ai'),
      coachTouch: sub && sub.coach_id ? parse(touch && touch.value, null) : null,
    };
  }
  async function aiAllowed(user, req) {
    if (await isAdmin(req)) return true;
    const { role } = await roleOf(user.id);
    if (COACH_ROLES.has(role)) return true;
    const sub = await liveSub(user.id);
    return !!(sub && sub.package === 'ai');
  }
  // Koç bu öğrenciye erişebilir mi? (aktif paket + atanmış koç ya da yönetici)
  async function canAccess(coach, studentId, req) {
    if (await isAdmin(req)) return true;
    const rows = await db().all("SELECT * FROM subscriptions WHERE user_id = ? AND coach_id = ? AND status = 'active'", studentId, coach.id);
    return rows.some(live);
  }
  async function userData(userId) {
    const data = {};
    for (const row of await db().all('SELECT key, value FROM user_data WHERE user_id = ?', userId)) { if (DATA_KEYS.has(row.key)) data[row.key] = parse(row.value, null); }
    return data;
  }
  const userByName = n => db().get('SELECT * FROM users WHERE username = ? AND verified = 1', String(n || '').trim());
  const pubUser = u => ({ id: u.id, username: u.username, firstName: u.first_name, lastName: u.last_name, email: u.email });

  const routes = {
    'GET /api/plus': async (req, res, body, user) => {
      const [{ role }, sub, reqRow] = await Promise.all([roleOf(user.id), liveSub(user.id), pendingReq(user.id)]);
      const coachRows = await db().all("SELECT user_id FROM roles WHERE role IN ('counselor', 'mentor')");
      const coaches = (await Promise.all(coachRows.map(r => coachPublic(r.user_id, true)))).filter(c => c && c.open);
      const hist = await db().all('SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT 10', user.id);
      send(res, 200, { role, sub: await subOut(sub), request: await subOut(reqRow), coaches, history: await Promise.all(hist.map(subOut)) });
    },
    'POST /api/plus/request': async (req, res, body, user) => {
      if (limited('plusreq:' + user.id, 10, 3600e3)) return send(res, 429, { error: 'Çok fazla başvuru. Biraz sonra tekrar dene.' });
      const pkg = String(body.package || '');
      if (!PACKAGES[pkg]) return send(res, 400, { error: 'Bilinmeyen paket.' });
      const sub = await liveSub(user.id);
      if (sub && sub.package === pkg) return send(res, 409, { error: 'Bu paket zaten aktif.' });
      let wish = null;
      if (body.coach && pkg !== 'ai') {
        const cu = await userByName(body.coach);
        const cr = cu && await roleOf(cu.id);
        if (!cu || cr.role !== pkg) return send(res, 400, { error: 'Seçtiğin koç bu pakette yer almıyor.' });
        wish = cu.id;
      }
      const note = str(body.note, 600);
      const period = body.period === 'yearly' ? 'yearly' : 'monthly'; // şimdilik ödeme alınmıyor; seçilen dönem kaydedilir
      const existing = await pendingReq(user.id);
      if (existing) await db().run('UPDATE subscriptions SET package = ?, wish_coach_id = ?, note = ?, period = ?, updated_at = ? WHERE id = ?', pkg, wish, note, period, now(), existing.id);
      else await db().run("INSERT INTO subscriptions (user_id, package, coach_id, wish_coach_id, status, note, period, created_at, updated_at) VALUES (?, ?, NULL, ?, 'pending', ?, ?, ?, ?)", user.id, pkg, wish, note, period, now(), now());
      send(res, 200, { ok: true, request: await subOut(await pendingReq(user.id)) });
    },
    'POST /api/plus/cancel': async (req, res, body, user) => {
      const s = await db().get('SELECT * FROM subscriptions WHERE id = ? AND user_id = ?', Number(body.id) || 0, user.id);
      if (!s || (s.status !== 'pending' && s.status !== 'active')) return send(res, 404, { error: 'Paket bulunamadı.' });
      await db().run("UPDATE subscriptions SET status = 'cancelled', ends_at = COALESCE(CASE WHEN status = 'active' THEN ? END, ends_at), updated_at = ? WHERE id = ?", now(), now(), s.id);
      send(res, 200, { ok: true });
    },

    // ---- koç ----
    'GET /api/coach/students': async (req, res, body, user) => {
      const { role } = await roleOf(user.id);
      if (!COACH_ROLES.has(role) && !(await isAdmin(req))) return send(res, 403, { error: 'Bu sayfa danışman ve derece öğrencisi hesapları içindir.' });
      const subs = (await db().all("SELECT * FROM subscriptions WHERE coach_id = ? AND status = 'active' ORDER BY started_at DESC", user.id)).filter(live);
      const students = [];
      for (const s of subs) {
        const u = await db().get('SELECT * FROM users WHERE id = ?', s.user_id);
        if (!u) continue;
        const rows = await db().all("SELECT key, value, updated_at FROM user_data WHERE user_id = ? AND key IN ('profile', 'progress', 'exams')", u.id);
        const by = Object.fromEntries(rows.map(r => [r.key, r]));
        const p = parse(by.profile && by.profile.value, {});
        const ex = parse(by.exams && by.exams.value, {});
        students.push({
          id: u.id, username: u.username, firstName: u.first_name, lastName: u.last_name, package: s.package, startedAt: s.started_at, endsAt: s.ends_at, note: s.note,
          field: str(p.field, 30), grade: str(p.grade, 30), school: str(p.school, 80), city: str(p.city, 40), university: str(p.university, 80), department: str(p.department, 80),
          avatar: typeof p.avatar === 'string' && p.avatar.length < 200000 ? p.avatar : '',
          lastActive: Math.max(0, ...rows.map(r => Number(r.updated_at) || 0)),
          exams: { tyt: Array.isArray(ex.tyt) ? ex.tyt.length : 0, ayt: Array.isArray(ex.ayt) ? ex.ayt.length : 0 },
        });
      }
      send(res, 200, { students, me: await coachPublic(user.id, true) });
    },
    'PUT /api/coach/profile': async (req, res, body, user) => {
      const r = await roleOf(user.id);
      if (!COACH_ROLES.has(r.role)) return send(res, 403, { error: 'Yalnızca danışman ve derece öğrencisi hesapları.' });
      const info = { title: str(body.title, 80), bio: str(body.bio, 1200), university: str(body.university, 100), department: str(body.department, 100), rank: str(body.rank, 60), subjects: str(body.subjects, 200), experience: str(body.experience, 60), city: str(body.city, 60), open: body.open !== false };
      await db().run('UPDATE roles SET info = ?, updated_at = ? WHERE user_id = ?', JSON.stringify(info), now(), user.id);
      send(res, 200, { ok: true, me: await coachPublic(user.id, true) });
    },
  };

  const dyn = [
    ['GET', /^\/api\/coach\/students\/(\d+)$/, async (req, res, body, user, m) => {
      const id = Number(m[1]);
      if (!(await canAccess(user, id, req))) return send(res, 403, { error: 'Bu öğrencinin hesabına erişim yetkin yok.' });
      const u = await db().get('SELECT * FROM users WHERE id = ?', id);
      if (!u) return send(res, 404, { error: 'Öğrenci bulunamadı.' });
      send(res, 200, { student: pubUser(u), data: await userData(id) });
    }],
    ['PUT', /^\/api\/coach\/students\/(\d+)\/data\/([a-z]+)$/, async (req, res, body, user, m) => {
      const id = Number(m[1]), key = m[2];
      if (!DATA_KEYS.has(key)) return send(res, 400, { error: 'Bilinmeyen veri.' });
      if (!(await canAccess(user, id, req))) return send(res, 403, { error: 'Bu öğrencinin hesabına erişim yetkin yok.' });
      await db().run('INSERT OR REPLACE INTO user_data (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)', id, key, JSON.stringify(body.value ?? null), now());
      if (key !== 'progress') {
        const prev = parse((await db().get("SELECT value FROM user_data WHERE user_id = ? AND key = 'coach_touch'", id) || {}).value, null);
        const keys = prev && prev.byId === user.id && now() - prev.at < 3 * 3600e3 ? [...new Set(prev.keys.concat(key))] : [key];
        await db().run("INSERT OR REPLACE INTO user_data (user_id, key, value, updated_at) VALUES (?, 'coach_touch', ?, ?)", id, JSON.stringify({ at: now(), byId: user.id, by: user.first_name + ' ' + user.last_name, keys }), now());
      }
      send(res, 200, { ok: true, savedAt: now() });
    }],
    ['GET', /^\/api\/coaches\/([a-zA-Z0-9_.]{3,24})$/, async (req, res, body, user, m) => {
      const u = await userByName(m[1]);
      const c = u && await coachPublic(u.id, true);
      if (!c) return send(res, 404, { error: 'Koç bulunamadı.' });
      send(res, 200, { coach: c, mine: u.id === user.id });
    }],
  ];

  // ---- yönetim ----
  const adminOnly = h => async (req, res, body, user, m) => {
    if (!(await isAdmin(req))) return send(res, 403, { error: 'Yalnızca site yöneticisi.' });
    return h(req, res, body, user, m);
  };
  async function grant(userId, pkg, coachUsername, months, note) {
    let coachId = null;
    if (pkg !== 'ai') {
      const cu = await userByName(coachUsername);
      const cr = cu && await roleOf(cu.id);
      if (!cu || cr.role !== pkg) return { error: `Bu paket için ${PACKAGES[pkg].toLocaleLowerCase('tr')} rolündeki bir hesap seçmelisin.` };
      if (cu.id === userId) return { error: 'Koç kendi kendine atanamaz.' };
      coachId = cu.id;
    }
    const m = Math.max(0, Math.min(24, Number(months) || 0));
    const ends = m ? now() + m * 30 * 864e5 : null;
    // Kullanıcının diğer aktif paketleri kapanır: aynı anda tek paket
    await db().run("UPDATE subscriptions SET status = 'ended', ends_at = ?, updated_at = ? WHERE user_id = ? AND status = 'active'", now(), now(), userId);
    return { coachId, ends, m };
  }
  routes['GET /api/admin/overview'] = adminOnly(async (req, res) => {
    const users = await db().all('SELECT id, username, first_name, last_name, email, verified, created_at FROM users ORDER BY id DESC LIMIT 500');
    const byId = Object.fromEntries(users.map(u => [u.id, u]));
    const who = id => { const u = byId[id]; return u ? { id: u.id, username: u.username, name: u.first_name + ' ' + u.last_name } : { id, username: '?', name: 'Silinmiş kullanıcı' }; };
    const roleRows = await db().all('SELECT user_id, role FROM roles');
    const roles = Object.fromEntries(roleRows.map(r => [r.user_id, r.role]));
    const subs = await db().all("SELECT * FROM subscriptions WHERE status IN ('pending', 'active') ORDER BY id DESC LIMIT 300");
    const reports = await db().all("SELECT * FROM room_reports WHERE status = 'open' ORDER BY id DESC LIMIT 100");
    const reportOut = [];
    for (const r of reports) {
      const msg = r.message_id ? await db().get('SELECT id, user_id, kind, body, image, created_at FROM room_messages WHERE id = ?', r.message_id) : null;
      const room = await db().get('SELECT subject, topic FROM rooms WHERE id = ?', r.room_id);
      reportOut.push({ id: r.id, roomId: r.room_id, room, reason: r.reason, createdAt: r.created_at, reporter: who(r.reporter_id), message: msg && { id: msg.id, kind: msg.kind, body: msg.body, image: msg.image, author: who(msg.user_id), createdAt: msg.created_at } });
    }
    send(res, 200, {
      counts: { users: users.filter(u => u.verified).length, pending: subs.filter(s => s.status === 'pending').length, active: subs.filter(live).length, reports: reports.length },
      requests: subs.filter(s => s.status === 'pending').map(s => ({ id: s.id, package: s.package, period: s.period || '', note: s.note, createdAt: s.created_at, user: who(s.user_id), wish: s.wish_coach_id ? who(s.wish_coach_id) : null })),
      subs: subs.filter(live).map(s => ({ id: s.id, package: s.package, period: s.period || '', startedAt: s.started_at, endsAt: s.ends_at, user: who(s.user_id), coach: s.coach_id ? who(s.coach_id) : null })),
      coaches: roleRows.filter(r => COACH_ROLES.has(r.role)).map(r => Object.assign(who(r.user_id), { role: r.role, students: subs.filter(s => live(s) && s.coach_id === r.user_id).length })),
      users: users.filter(u => u.verified).slice(0, 200).map(u => ({ id: u.id, username: u.username, name: u.first_name + ' ' + u.last_name, role: roles[u.id] || 'student', createdAt: u.created_at })),
      reports: reportOut,
    });
  });
  routes['POST /api/admin/role'] = adminOnly(async (req, res, body) => {
    const u = await userByName(body.username);
    if (!u) return send(res, 404, { error: 'Kullanıcı bulunamadı.' });
    const role = String(body.role || '');
    if (!ROLES.has(role)) return send(res, 400, { error: 'Geçersiz rol.' });
    if ((await roleOf(u.id)).role === 'admin') return send(res, 400, { error: 'Yönetici hesabının rolü buradan değiştirilemez.' });
    if (role === 'student') await db().run('DELETE FROM roles WHERE user_id = ?', u.id);
    else {
      const cur = await roleOf(u.id);
      await db().run('INSERT OR REPLACE INTO roles (user_id, role, info, updated_at) VALUES (?, ?, ?, ?)', u.id, role, JSON.stringify(cur.info || {}), now());
    }
    send(res, 200, { ok: true });
  });
  routes['POST /api/admin/request'] = adminOnly(async (req, res, body) => {
    const s = await db().get("SELECT * FROM subscriptions WHERE id = ? AND status = 'pending'", Number(body.id) || 0);
    if (!s) return send(res, 404, { error: 'Başvuru bulunamadı.' });
    if (body.action === 'reject') { await db().run("UPDATE subscriptions SET status = 'rejected', updated_at = ? WHERE id = ?", now(), s.id); return send(res, 200, { ok: true }); }
    const wish = s.wish_coach_id && await db().get('SELECT username FROM users WHERE id = ?', s.wish_coach_id);
    const g = await grant(s.user_id, s.package, body.coach || (wish && wish.username), body.months);
    if (g.error) return send(res, 400, { error: g.error });
    await db().run("UPDATE subscriptions SET status = 'active', coach_id = ?, started_at = ?, ends_at = ?, updated_at = ? WHERE id = ?", g.coachId, now(), g.ends, now(), s.id);
    send(res, 200, { ok: true });
  });
  routes['POST /api/admin/grant'] = adminOnly(async (req, res, body) => {
    const u = await userByName(body.username);
    if (!u) return send(res, 404, { error: 'Kullanıcı bulunamadı.' });
    if (!PACKAGES[body.package]) return send(res, 400, { error: 'Bilinmeyen paket.' });
    const g = await grant(u.id, body.package, body.coach, body.months);
    if (g.error) return send(res, 400, { error: g.error });
    await db().run("INSERT INTO subscriptions (user_id, package, coach_id, status, note, period, created_at, started_at, ends_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)", u.id, body.package, g.coachId, 'Yönetici tarafından tanımlandı', Number(body.months) >= 12 ? 'yearly' : Number(body.months) > 0 ? 'monthly' : '', now(), now(), g.ends, now());
    send(res, 200, { ok: true });
  });
  routes['POST /api/admin/sub'] = adminOnly(async (req, res, body) => {
    const s = await db().get("SELECT * FROM subscriptions WHERE id = ? AND status = 'active'", Number(body.id) || 0);
    if (!s) return send(res, 404, { error: 'Paket bulunamadı.' });
    if (body.action === 'end') await db().run("UPDATE subscriptions SET status = 'ended', ends_at = ?, updated_at = ? WHERE id = ?", now(), now(), s.id);
    else if (body.action === 'coach') {
      const cu = await userByName(body.coach); const cr = cu && await roleOf(cu.id);
      if (!cu || cr.role !== s.package) return send(res, 400, { error: 'Bu paket için uygun rolde bir hesap seç.' });
      await db().run('UPDATE subscriptions SET coach_id = ?, updated_at = ? WHERE id = ?', cu.id, now(), s.id);
    } else return send(res, 400, { error: 'Geçersiz işlem.' });
    send(res, 200, { ok: true });
  });
  routes['POST /api/admin/report'] = adminOnly(async (req, res, body) => {
    const r = await db().get('SELECT * FROM room_reports WHERE id = ?', Number(body.id) || 0);
    if (!r) return send(res, 404, { error: 'Bildirim bulunamadı.' });
    if (body.action === 'remove' && r.message_id) await db().run("UPDATE room_messages SET kind = 'removed', body = '', image = '' WHERE id = ?", r.message_id);
    await db().run("UPDATE room_reports SET status = 'closed' WHERE id = ? OR (message_id IS NOT NULL AND message_id = ?)", r.id, r.message_id);
    send(res, 200, { ok: true });
  });

  return { routes, dyn, meExtras, aiAllowed, roleOf };
};
