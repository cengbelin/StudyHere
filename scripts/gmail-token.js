// Bu bilgisayarda /admin/eposta ile bağlanan Gmail hesabını canlı siteye taşımak için gereken değerleri yazar.
// Kullanım (proje klasöründe):  node scripts/gmail-token.js
// Çıkan iki satırı Render panelinde Environment bölümüne gizli değişken olarak ekle. Kimseyle paylaşma.
'use strict';
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
let row;
try {
  const db = new DatabaseSync(path.join(DATA_DIR, 'yks.db'), { readOnly: true });
  row = db.prepare('SELECT value FROM system WHERE key = ?').get('gmail');
} catch (e) {
  console.error('Yerel veritabanı okunamadı:', e.message);
  process.exit(1);
}
if (!row) {
  console.error('Bu bilgisayarda bağlı bir Gmail hesabı yok. Önce http://localhost:3000/admin/eposta sayfasından "Google ile bağlan" de.');
  process.exit(1);
}
const g = JSON.parse(row.value);
console.log('Aşağıdaki iki satırı Render → Environment bölümüne ekle (GİZLİ, kimseyle paylaşma):\n');
console.log(`GMAIL_REFRESH_TOKEN=${g.refreshToken}`);
console.log(`GMAIL_SENDER=${g.email || ''}`);
console.log('\nGOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET de aynı değerlerle Render\'da tanımlı olmalı.');
