'use strict';
// Hata defterim: kullanıcının yanlış yaptığı soruların fotoğrafı, neden yanlış yaptığı ve notları (post-it).
// Fotoğraflar listeyle gelmez; /api/mistakes/:id/image adresinden, sürümlü adresle önbelleğe alınarak yüklenir.
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/;
const MAX_IMG = 700000;   // data URL uzunluğu (~500 KB)
const MAX_ITEMS = 500;    // kullanıcı başına soru
const MAX_NOTES = 8;      // soru başına post-it
const SUBJECTS = new Set(['mat', 'geo', 'fiz', 'kim', 'bio', 'tur', 'edb', 'tar', 'cog', 'fel', 'din', 'dil', 'fen', 'ink', 'ing', 'vat', 'gun', 'gen']);
const REASONS = new Set(['bilgi', 'islem', 'dikkat', 'sure', 'yorum', 'celdirici']);
const COLORS = new Set(['sari', 'pembe', 'mavi', 'yesil']);
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '');

function notesIn(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MAX_NOTES).map((n, i) => ({
    id: str(n && n.id, 16).replace(/[^a-z0-9]/gi, '') || (Date.now().toString(36) + i),
    text: str(n && n.text, 500),
    color: COLORS.has(n && n.color) ? n.color : 'sari',
  })).filter(n => n.text);
}
function imageIn(v) {
  if (typeof v !== 'string' || !v) return '';
  if (v.length > MAX_IMG || !IMG_RE.test(v)) throw Object.assign(new Error('Fotoğraf çok büyük ya da desteklenmiyor (JPEG, PNG, WebP).'), { status: 400 });
  return v;
}

module.exports = function mistakes(ctx) {
  const { getDb, send, limited, now } = ctx;
  const db = () => getDb();
  const COLS = 'id, subject, topic, source, reason, why, notes, learned, img_at, created_at, updated_at, length(image) > 0 AS has_image';
  const pub = r => {
    let notes = [];
    try { notes = notesIn(JSON.parse(r.notes || '[]')); } catch (e) {}
    return {
      id: r.id, subject: r.subject, topic: r.topic, source: r.source, reason: r.reason, why: r.why, notes,
      learned: !!r.learned, img: Number(r.has_image) ? `/api/mistakes/${r.id}/image?v=${r.img_at}` : '',
      createdAt: r.created_at, updatedAt: r.updated_at,
    };
  };
  const own = (id, userId) => db().get(`SELECT ${COLS} FROM mistakes WHERE id = ? AND user_id = ?`, id, userId);
  const fail = (res, e) => send(res, e.status || 400, { error: e.message });

  const routes = {
    'GET /api/mistakes': async (req, res, body, user) => {
      const rows = await db().all(`SELECT ${COLS} FROM mistakes WHERE user_id = ? ORDER BY id DESC`, user.id);
      send(res, 200, { items: rows.map(pub) });
    },
    'POST /api/mistakes': async (req, res, body, user) => {
      if (limited('mistake:' + user.id, 60, 10 * 60e3)) return send(res, 429, { error: 'Çok hızlı ekliyorsun. Birkaç dakika sonra tekrar dene.' });
      let image;
      try { image = imageIn(body.image); } catch (e) { return fail(res, e); }
      const subject = SUBJECTS.has(body.subject) ? body.subject : 'gen';
      const topic = str(body.topic, 90), why = str(body.why, 1000), notes = notesIn(body.notes);
      if (!image && !topic && !why && !notes.length) return send(res, 400, { error: 'Sorunun fotoğrafını ekle ya da en azından konusunu yaz.' });
      const n = await db().get('SELECT COUNT(*) AS n FROM mistakes WHERE user_id = ?', user.id);
      if (Number(n && n.n) >= MAX_ITEMS) return send(res, 409, { error: `Hata defterin dolu (en fazla ${MAX_ITEMS} soru). Öğrendiğin soruları silerek yer açabilirsin.` });
      const t = now();
      const info = await db().run('INSERT INTO mistakes (user_id, subject, topic, source, reason, why, notes, image, img_at, learned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)',
        user.id, subject, topic, str(body.source, 90), REASONS.has(body.reason) ? body.reason : '', why, JSON.stringify(notes), image, image ? t : 0, t, t);
      const row = info.lastInsertRowid ? await own(info.lastInsertRowid, user.id) : await db().get(`SELECT ${COLS} FROM mistakes WHERE user_id = ? ORDER BY id DESC`, user.id);
      send(res, 200, { item: pub(row) });
    },
  };

  const dyn = [
    ['PATCH', /^\/api\/mistakes\/(\d+)$/, async (req, res, body, user, m) => {
      const id = Number(m[1]);
      const cur = await own(id, user.id);
      if (!cur) return send(res, 404, { error: 'Soru bulunamadı.' });
      if (limited('mistakeup:' + user.id, 240, 10 * 60e3)) return send(res, 429, { error: 'Çok sık kaydediyorsun. Biraz bekle.' });
      const sets = [], args = [];
      const put = (col, v) => { sets.push(col + ' = ?'); args.push(v); };
      if ('subject' in body) put('subject', SUBJECTS.has(body.subject) ? body.subject : 'gen');
      if ('topic' in body) put('topic', str(body.topic, 90));
      if ('source' in body) put('source', str(body.source, 90));
      if ('reason' in body) put('reason', REASONS.has(body.reason) ? body.reason : '');
      if ('why' in body) put('why', str(body.why, 1000));
      if ('notes' in body) put('notes', JSON.stringify(notesIn(body.notes)));
      if ('learned' in body) put('learned', body.learned ? 1 : 0);
      if ('image' in body) {
        let image;
        try { image = imageIn(body.image); } catch (e) { return fail(res, e); }
        put('image', image); put('img_at', image ? now() : 0);
      }
      if (!sets.length) return send(res, 200, { item: pub(cur) });
      put('updated_at', now());
      await db().run(`UPDATE mistakes SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`, ...args, id, user.id);
      send(res, 200, { item: pub(await own(id, user.id)) });
    }],
    ['DELETE', /^\/api\/mistakes\/(\d+)$/, async (req, res, body, user, m) => {
      await db().run('DELETE FROM mistakes WHERE id = ? AND user_id = ?', Number(m[1]), user.id);
      send(res, 200, { ok: true });
    }],
    ['GET', /^\/api\/mistakes\/(\d+)\/image$/, async (req, res, body, user, m) => {
      const r = await db().get('SELECT image FROM mistakes WHERE id = ? AND user_id = ?', Number(m[1]), user.id);
      const mm = r && IMG_RE.exec(r.image || '');
      if (!mm) return send(res, 404, { error: 'Fotoğraf yok.' });
      const buf = Buffer.from(mm[2], 'base64');
      res.writeHead(200, { 'Content-Type': 'image/' + mm[1], 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=31536000, immutable' });
      res.end(buf);
    }],
  ];
  return { routes, dyn };
};
