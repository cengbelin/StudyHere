// Yerel veritabanına örnek verilerle dolu bir demo hesabı ekler (ya da yeniler).
// Kullanım:  node scripts/seed-demo.js
// Giriş bilgileri data/DEMO-HESAP.txt dosyasına yazılır (data/ klasörü GitHub'a gönderilmez).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

if (process.env.TURSO_DATABASE_URL) { console.error('Bu betik yalnızca yerel veritabanı içindir (TURSO_DATABASE_URL tanımlı).'); process.exit(1); }
const { openDb } = require('../lib/db');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

// Program mantığını tarayıcı dosyalarından yükle
const ctx = { window: {}, console };
vm.createContext(ctx);
for (const f of ['data.js', 'catalog.js', 'plan.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx, { filename: f });
const Y = ctx.window.YKS;

// Tekrarlanabilir rastgelelik
let seed = 20270619;
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function hashPassword(pw) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(`scrypt$${salt.toString('hex')}$${key.toString('hex')}`)));
  });
}
function makePassword() {
  const a = 'abcdefghjkmnpqrstuvwxyz', d = '23456789';
  let s = 'Demo';
  for (let i = 0; i < 4; i++) s += a[crypto.randomInt(a.length)];
  for (let i = 0; i < 4; i++) s += d[crypto.randomInt(d.length)];
  return s;
}

(async () => {
  const db = await openDb({ dataDir: DATA_DIR });
  const today = Y.date.todayISO();
  const username = 'demo';
  const password = makePassword();

  // Kullanıcı (doğrulanmış)
  let user = await db.get('SELECT * FROM users WHERE username = ?', username);
  const hash = await hashPassword(password);
  if (user) {
    await db.run('UPDATE users SET pass_hash = ?, verified = 1, first_name = ?, last_name = ? WHERE id = ?', hash, 'Demo', 'Öğrenci', user.id);
  } else {
    await db.run('INSERT INTO users (username, email, first_name, last_name, pass_hash, verified, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', username, 'demo@example.com', 'Demo', 'Öğrenci', hash, Date.now());
    user = await db.get('SELECT * FROM users WHERE username = ?', username);
  }
  await db.run('DELETE FROM sessions WHERE user_id = ?', user.id);

  // Ayarlar: hazır program iki hafta önce başlamış gibi
  const startDate = Y.date.addDays(today, -17);
  const settings = Object.assign({}, Y.DEFAULTS, { startDate, speed: 1.25 });

  const profile = {
    exam: 'yks', school: 'Örnek Anadolu Lisesi', grade: '12. sınıf', field: 'Sayısal', city: 'İzmir',
    university: 'Ege Üniversitesi', department: 'Bilgisayar Mühendisliği', targetRank: 100000,
    dailyHours: '8', schoolHours: 'Hafta içi 08:20–15:30', restDay: '', resources: '345, Bilgi Sarmal, 3D, Orijinal, Eyüp B',
    favTeachers: 'Eyüp Boncuk, Özcan Aykın, Görkem Şahin',
    why: 'Bilgisayar mühendisi olup kendi yazılım şirketimi kurmak istiyorum. Ailemin ilk mühendisi olacağım.',
    strengths: 'Problemlerde hızlıyım, biyolojide kavramları iyi biliyorum, düzenli çalışabiliyorum.',
    weakTopics: ['Türev 3: ekstremum, maksimum-minimum, grafik', 'Kimyasal Denge', 'Paragraf: akış, oluşturma'],
    quotes: ['Bir gün değil, her gün.'],
    journal: [
      { date: Y.date.addDays(today, -10), text: 'İyi giden: matematik videolarını aksatmadım.\nAksayan: kimya sorularını yarım bıraktım.\nGelecek hafta: kimyayı öğleden önceye alacağım.' },
      { date: Y.date.addDays(today, -3), text: 'TYT netim 4 arttı. Paragraf süresi hâlâ uzun; her sabah 20 paragrafı süre tutarak çözeceğim.' },
    ],
    avatar: '',
    targetNets: { tyt: 90, amat: 25, fiz: 8, kim: 9, bio: 9, ayt: 50 },
  };

  const program = {
    v: 2, name: 'YKS 2027 Sayısal + Türev ekstra', start: startDate, template: { enabled: true }, restWeekdays: [],
    tracks: [{
      id: 'demo01', subject: 'mat', title: 'Türev ekstra (Ajanda AI)', time: '21:45', minutes: 45, weekdays: [6],
      from: today, to: '2027-02-27', questions: 20, source: 'Orijinal AYT', teacher: 'Rehber Matematik', lists: null,
      topics: ['Türev tanımı', 'Türev alma kuralları', 'Türevin geometrik yorumu', 'Artan-azalan fonksiyonlar', 'Ekstremum noktaları', 'Maksimum-minimum problemleri'].map(name => ({ name, sessions: 2 })),
      note: 'Zayıf konu: türev',
    }],
    exams: [], oneoffs: {},
  };

  // İlerleme: geçmiş günlerin çoğu tamam, birkaç eksik (devretmeyi göstermek için)
  const plan = Y.buildPlan(program, settings, profile, today);
  const st = Y.emptyProgress();
  const notes = ['Matematikte akış iyiydi.', 'Kimyada zorlandım, yarın tekrar.', 'Paragraf hızım arttı.', 'Deneme analizi uzun sürdü ama faydalı.'];
  for (const day of plan.days) {
    if (day.date >= today) break;
    for (const t of Y.planTasks(day)) {
      if (t.opt) continue;
      const r = rnd();
      if (t.kind === 'soru') {
        const f = 0.9 + r * 0.3;
        st.counts[t.key] = Math.max(0, Math.round(t.target * f));
      } else if (t.kind === 'deneme') {
        st.done[t.key] = 1;
      } else if (r < 0.93) st.done[t.key] = 1;
    }
    if (rnd() < 0.35) st.notes[day.date] = notes[Math.floor(rnd() * notes.length)];
  }
  // Bugün: sabah rutini yapılmış
  const td = plan.days[plan.byDate[today]];
  if (td) for (const t of Y.planTasks(td)) if (/:rut:/.test(t.key)) st.counts[t.key] = t.target;
  Y.processCarry(plan, st, today);

  // Deneme sonuçları (netler yükselen bir eğilimde)
  const tytSundays = plan.days.filter(d => d.date < today && Y.planTasks(d).some(t => t.key === `d:${d.date}:tyt`)).map(d => d.date);
  const tytDates = [Y.date.addDays(startDate, -21), Y.date.addDays(startDate, -14), Y.date.addDays(startDate, -7), ...tytSundays];
  const T = (tr, tar, cog, fel, din, mat, geo, fiz, kim, bio) => ({ tr, tar, cog, fel, din, mat, geo, fiz, kim, bio });
  const tytSets = [
    T([27, 9], [3, 1], [2, 2], [3, 1], [4, 1], [15, 6], [4, 3], [3, 2], [3, 2], [3, 1]),
    T([29, 7], [3, 1], [3, 1], [3, 1], [4, 0], [17, 5], [5, 2], [3, 2], [4, 1], [4, 1]),
    T([30, 7], [4, 1], [3, 1], [3, 1], [4, 1], [18, 5], [5, 3], [4, 2], [4, 2], [4, 1]),
    T([31, 6], [4, 0], [3, 1], [4, 1], [5, 0], [20, 4], [6, 2], [4, 1], [4, 2], [4, 1]),
    T([33, 5], [4, 1], [4, 1], [4, 0], [5, 0], [21, 4], [6, 2], [5, 1], [5, 1], [5, 1]),
  ];
  const pubs = ['3D TYT-1', '345 TYT-2', 'Bilgi Sarmal TYT-1', '3D TYT-2', '345 TYT-3'];
  const tyt = tytDates.slice(0, tytSets.length).map((date, i) => ({
    id: 'demo-tyt-' + i, date, name: pubs[i], minutes: 165, s: tytSets[i],
    err: { bilgi: 9 - i, islem: 6 - Math.min(i, 3), dikkat: 5 - Math.min(i, 2), sure: 4 - Math.min(i, 3) },
    notes: ['Paragraf süre yetmedi', 'Problemler iyi, geometri zayıf', 'Kimya mol hesabı', 'Fonksiyon grafikleri', 'Türkçe dil bilgisi iyi'][i],
  }));
  const A = (mat, geo, fiz, kim, bio) => ({ mat, geo, fiz, kim, bio });
  const ayt = [
    { d: -24, s: A([10, 6], [3, 3], [3, 4], [4, 3], [6, 3]), n: '3D AYT-1' },
    { d: -16, s: A([12, 5], [4, 2], [4, 3], [4, 3], [7, 2]), n: '345 AYT-1' },
    { d: -9, s: A([13, 5], [4, 3], [5, 3], [5, 2], [7, 2]), n: 'Bilgi Sarmal AYT-1' },
    { d: -2, s: A([15, 4], [5, 2], [5, 3], [6, 2], [8, 2]), n: '3D AYT-2' },
  ].map((x, i) => ({ id: 'demo-ayt-' + i, date: Y.date.addDays(today, x.d), name: x.n, minutes: 180, field: 'Sayısal', s: x.s,
    err: { bilgi: 12 - i * 2, islem: 5 - i, dikkat: 3, sure: 4 - i }, notes: ['Türev max-min', 'Kimyasal denge', 'Atışlar', 'İntegral alan'][i] }));
  for (const r of tyt) if (st.done[`d:${r.date}:tyt`] === undefined && plan.byDate[r.date] !== undefined) st.done[`d:${r.date}:tyt`] = 1;

  const chat = [
    { role: 'user', text: 'Türevde çok zorlanıyorum, programa ekstra türev çalışması ekler misin?', at: Date.now() - 86400e3 },
    { role: 'assistant', text: 'Tabii. Cumartesi akşamları 21:45’e 45 dakikalık **Türev ekstra** oturumu ekledim:\n- Hoca: Rehber Matematik\n- Her oturumda 20 soru (Orijinal AYT)\n- Konular sırayla: tanım, kurallar, geometrik yorum, artan-azalan, ekstremum, maksimum-minimum\nZorlandığın yerde bana yazabilirsin.', at: Date.now() - 86400e3 + 30e3, changed: true },
  ];

  const put = (k, v) => db.run('INSERT OR REPLACE INTO user_data (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)', user.id, k, JSON.stringify(v), Date.now());
  await put('settings', settings);
  await put('profile', profile);
  await put('program', program);
  await put('progress', st);
  await put('exams', { tyt, ayt });
  await put('chat', chat);
  await put('ai_usage', { date: today, n: 0 });

  const file = path.join(DATA_DIR, 'DEMO-HESAP.txt');
  fs.writeFileSync(file, [
    'YKS 2027 Ajandası – yerel demo hesabı',
    '',
    `Kullanıcı adı: ${username}`,
    `Şifre: ${password}`,
    '',
    'Bu hesap yalnızca bu bilgisayardaki veritabanında (data/yks.db) var; canlı siteye gitmez.',
    'Betiği her çalıştırdığında şifre ve örnek veriler yenilenir: node scripts/seed-demo.js',
    '',
  ].join('\n'));
  const solved = Object.values(st.counts).reduce((a, b) => a + (Number(b) || 0), 0);
  console.log(`Demo hesabı hazır. Başlangıç ${startDate}, ${Object.keys(st.done).length} tamamlanmış görev, ${solved} soru, ${tyt.length} TYT + ${ayt.length} AYT deneme.`);
  console.log('Giriş bilgileri: ' + file);
})().catch(e => { console.error(e); process.exit(1); });
