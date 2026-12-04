// Yerel veritabanına Online Ders'i denemek için bir öğretmen hesabı ekler (ya da şifresini yeniler).
// Kullanım:  node scripts/seed-teacher.js [kullanıcı-adı]
// Öğretmene örnek profil bilgisi, bir grup (demo hesabı varsa öğrenci olarak eklenir) ve haftalık 4 ders yazılır.
// Giriş bilgileri data/OGRETMEN-HESAP.txt dosyasına yazılır (data/ klasörü GitHub'a gönderilmez).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

if (process.env.TURSO_DATABASE_URL) { console.error('Bu betik yalnızca yerel veritabanı içindir (TURSO_DATABASE_URL tanımlı).'); process.exit(1); }
const { openDb } = require('../lib/db');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

function hashPassword(pw) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(`scrypt$${salt.toString('hex')}$${key.toString('hex')}`)));
  });
}
function makePassword() {
  const a = 'abcdefghjkmnpqrstuvwxyz', d = '23456789';
  let s = 'Ogretmen';
  for (let i = 0; i < 4; i++) s += a[crypto.randomInt(a.length)];
  for (let i = 0; i < 4; i++) s += d[crypto.randomInt(d.length)];
  return s;
}

(async () => {
  const db = await openDb({ dataDir: DATA_DIR });
  const username = (process.argv[2] || 'ogretmen').trim();
  if (!/^[a-zA-Z0-9._]{3,24}$/.test(username)) throw new Error('Kullanıcı adı 3–24 karakter olmalı (harf, rakam, nokta, alt çizgi).');
  const password = makePassword();
  const hash = await hashPassword(password);
  const now = Date.now();

  let user = await db.get('SELECT * FROM users WHERE username = ?', username);
  if (user) await db.run('UPDATE users SET pass_hash = ?, verified = 1 WHERE id = ?', hash, user.id);
  else {
    await db.run('INSERT INTO users (username, email, first_name, last_name, pass_hash, verified, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', username, username + '@example.com', 'Elif', 'Aydın', hash, now);
    user = await db.get('SELECT * FROM users WHERE username = ?', username);
  }
  await db.run('DELETE FROM sessions WHERE user_id = ?', user.id);
  const info = {
    title: 'Matematik öğretmeni', subjects: 'TYT-AYT Matematik, Geometri, LGS Matematik', exams: ['yks', 'lgs'],
    experience: '9 yıl', school: 'Örnek Anadolu Lisesi', city: 'İstanbul', hours: 'Hafta içi 18:00–22:00, cumartesi 10:00–16:00',
    bio: 'Konuyu önce sade bir örnekle kurar, sonra soru tipleriyle pekiştiririm. Her dersin sonunda kısa bir ödev ve bir sonraki dersin planını paylaşırım.',
    open: true,
  };
  await db.run('INSERT OR REPLACE INTO roles (user_id, role, info, updated_at) VALUES (?, ?, ?, ?)', user.id, 'teacher', JSON.stringify(info), now);

  // Örnek grup ve dersler (yalnızca öğretmenin hiç açık grubu yoksa)
  const has = await db.get('SELECT id FROM lesson_groups WHERE teacher_id = ? AND closed_at IS NULL', user.id);
  if (!has) {
    const g = await db.run('INSERT INTO lesson_groups (teacher_id, name, note, meet_url, private, created_at) VALUES (?, ?, ?, ?, 0, ?)', user.id, '12. Sınıf AYT Matematik', 'Her salı 19:00. Derse 5 dakika önce gir, defterin yanında olsun.', '', now);
    const demo = await db.get("SELECT id FROM users WHERE username = 'demo'");
    if (demo) await db.run('INSERT OR IGNORE INTO lesson_members (group_id, user_id, added_at) VALUES (?, ?, ?)', g.lastInsertRowid, demo.id, now);
    // İlk ders: yarın 19:00 (Türkiye saati), sonra 3 hafta her hafta
    const t = new Date(now + 3 * 3600e3 + 864e5).toISOString().slice(0, 10);
    const at = Date.parse(`${t}T19:00:00+03:00`);
    const topics = ['Türev: tanım ve kurallar', 'Türev: maksimum-minimum problemleri', 'İntegral: belirsiz integral', 'İntegral: alan hesabı'];
    for (let i = 0; i < 4; i++) await db.run('INSERT INTO lessons (group_id, starts_at, minutes, topic, meet_url, created_at) VALUES (?, ?, 60, ?, ?, ?)', g.lastInsertRowid, at + i * 7 * 864e5, topics[i], '', now);
  }

  const file = path.join(DATA_DIR, 'OGRETMEN-HESAP.txt');
  fs.writeFileSync(file, [
    'StudyHere – yerel öğretmen hesabı (Online Ders)',
    '',
    `Kullanıcı adı: ${username}`,
    `Şifre: ${password}`,
    '',
    'Bu hesapla Online Ders › Öğretmen panelim açılır: grup kurar, öğrencileri kullanıcı adıyla eklersin,',
    'Google Meet’i açıp bağlantıyı gruba ya da derse yapıştırırsın, ders planlar ve özel ders taleplerini yanıtlarsın.',
    'Demo hesabı (demo) örnek gruba öğrenci olarak eklendi. Betiği tekrar çalıştırmak şifreyi yeniler:',
    '  node scripts/seed-teacher.js',
    '',
  ].join('\n'));
  console.log(`Öğretmen hesabı hazır: @${username}. Giriş bilgileri: ${file}`);
})().catch(e => { console.error(e.message || e); process.exit(1); });
