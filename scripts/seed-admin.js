// Yerel veritabanına yalnızca yönetim paneli olan bir yönetici hesabı ekler (ya da şifresini yeniler).
// Kullanım:  node scripts/seed-admin.js [kullanıcı-adı]
// Giriş bilgileri data/YONETICI-HESAP.txt dosyasına yazılır (data/ klasörü GitHub'a gönderilmez).
// Canlı sitede yönetici için ADMIN_USERNAMES ortam değişkenini kullan.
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
  let s = 'Yonetim';
  for (let i = 0; i < 4; i++) s += a[crypto.randomInt(a.length)];
  for (let i = 0; i < 4; i++) s += d[crypto.randomInt(d.length)];
  return s;
}

(async () => {
  const db = await openDb({ dataDir: DATA_DIR });
  const username = (process.argv[2] || 'admin').trim();
  if (!/^[a-zA-Z0-9._]{3,24}$/.test(username)) throw new Error('Kullanıcı adı 3–24 karakter olmalı (harf, rakam, nokta, alt çizgi).');
  const password = makePassword();
  const hash = await hashPassword(password);
  const now = Date.now();

  let user = await db.get('SELECT * FROM users WHERE username = ?', username);
  if (user) {
    await db.run('UPDATE users SET pass_hash = ?, verified = 1 WHERE id = ?', hash, user.id);
  } else {
    await db.run('INSERT INTO users (username, email, first_name, last_name, pass_hash, verified, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', username, username + '@example.com', 'StudyHere', 'Yönetici', hash, now);
    user = await db.get('SELECT * FROM users WHERE username = ?', username);
  }
  await db.run('DELETE FROM sessions WHERE user_id = ?', user.id);
  // Rol: yönetici. Bu hesapta yalnızca Yönetim paneli görünür; kullanıcı atamaları oradan yapılır.
  await db.run('INSERT OR REPLACE INTO roles (user_id, role, info, updated_at) VALUES (?, ?, ?, ?)', user.id, 'admin', '{}', now);

  const file = path.join(DATA_DIR, 'YONETICI-HESAP.txt');
  fs.writeFileSync(file, [
    'StudyHere – yerel yönetici hesabı (yalnızca Yönetim paneli)',
    '',
    `Kullanıcı adı: ${username}`,
    `Şifre: ${password}`,
    '',
    'Bu hesapla girişte yalnızca Yönetim paneli açılır: paket başvurularını onaylar, rol verir (uzman danışman,',
    'derece öğrencisi), paket tanımlar ve öğrencileri koçlara atarsın. Şifreyi panelin altındaki karttan değiştirebilirsin.',
    'Hesap yalnızca bu bilgisayardaki veritabanında (data/yks.db) var. Betiği tekrar çalıştırmak şifreyi yeniler:',
    '  node scripts/seed-admin.js',
    '',
  ].join('\n'));
  console.log(`Yönetici hesabı hazır: @${username}. Giriş bilgileri: ${file}`);
})().catch(e => { console.error(e.message || e); process.exit(1); });
