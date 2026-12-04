/* StudyHere program üretici ve ilerleme (devretme) mantığı. Saf fonksiyonlar; DOM yok. */
(function () {
  'use strict';
  const D = window.YKS_DATA;
  const LISTS = D.lists;

  // ---------- tarih ----------
  const pad = n => String(n).padStart(2, '0');
  const toUTC = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const addDays = (s, n) => iso(toUTC(s) + n * 864e5);
  const dow = s => new Date(toUTC(s)).getUTCDay();
  const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
  const mondayOf = s => addDays(s, -((dow(s) + 6) % 7));
  const todayISO = () => { const n = new Date(); return n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()); };
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const WD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const WD3 = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const fmtDate = s => { const d = new Date(toUTC(s)); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const fmtShort = s => { const d = new Date(toUTC(s)); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()].slice(0, 3); };

  const DEFAULTS = { startDate: '2026-12-02', konuEnd: '2027-02-28', pekEnd: '2027-04-30', examDate: '2027-06-19', intensity: 'derece', speed: 1.25 };
  const INTENSITY = { derece: 1, yogun: 0.85, normal: 0.7 };

  // ---------- hazırlanılan sınavlar ----------
  // Tarihler: ÖSYM 2027 takvimi ve MEB 2027 sınav takvimi (Aralık 2026 itibarıyla). Kullanıcı Program ayarlarından değiştirebilir.
  const EXAMS = {
    yks: { name: 'YKS', full: 'Yükseköğretim Kurumları Sınavı', dat: 'YKS’ye', types: ['tyt', 'ayt'], two: true,
      sessions: [{ date: '2027-06-19', time: '10:15', label: 'TYT' }] },
    lgs: { name: 'LGS', full: 'Liselere Geçiş Sistemi', dat: 'LGS’ye', types: ['lgs'],
      sessions: [{ date: '2027-06-13', time: '09:30', label: 'LGS' }] },
    yds: { name: 'YDS', full: 'Yabancı Dil Bilgisi Seviye Tespit Sınavı', dat: 'YDS’ye', types: ['yds'],
      sessions: [{ date: '2027-03-28', time: '10:15', label: 'YDS/1' }, { date: '2027-11-21', time: '10:15', label: 'YDS/2' }] },
    ales: { name: 'ALES', full: 'Akademik Personel ve Lisansüstü Eğitimi Giriş Sınavı', dat: 'ALES’e', types: ['ales'],
      sessions: [{ date: '2027-04-18', time: '10:15', label: 'ALES/1' }, { date: '2027-07-11', time: '10:15', label: 'ALES/2' }, { date: '2027-11-28', time: '10:15', label: 'ALES/3' }] },
    kpss: { name: 'KPSS', full: 'Kamu Personeli Seçme Sınavı (GY-GK)', dat: 'KPSS’ye', types: ['kpss'],
      sessions: [{ date: '2027-09-12', time: '10:15', label: 'KPSS GY-GK' }] },
  };
  const examKind = p => (p && EXAMS[p.exam]) ? p.exam : 'yks';
  // Bugünden sonraki ilk oturum (hepsi geçtiyse sonuncusu)
  const nextSession = (kind, today) => { const ss = (EXAMS[kind] || EXAMS.yks).sessions; return ss.find(x => x.date > (today || todayISO())) || ss[ss.length - 1]; };
  const sessionOf = (kind, date) => (EXAMS[kind] || EXAMS.yks).sessions.find(x => x.date === date) || null;
  const ROT = ['345', 'Bilgi Sarmal', '3D'];

  // ---------- TYT Sosyal konuları (kitaptan) ----------
  const SOSYAL = {
    Tarih: ['Tarih ve Zaman', 'İnsanlığın İlk Dönemleri ve İlk Çağ Uygarlıkları', 'Orta Çağda Dünya', 'İlk ve Orta Çağlarda Türk Dünyası', 'İslam Medeniyetinin Doğuşu', 'Türklerin İslamiyet\'i Kabulü ve İlk Türk-İslam Devletleri', 'Yerleşme ve Devletleşme Sürecinde Selçuklu Türkiyesi', 'Beylikten Devlete Osmanlı (1300–1453)', 'Dünya Gücü Osmanlı (1453–1595)', 'Değişen Dünya Dengeleri ve Osmanlı (1595–1774)', 'Uluslararası İlişkilerde Denge Stratejisi (1774–1914)', 'XX. Yüzyıl Başlarında Osmanlı Devleti ve Dünya', 'Millî Mücadele', 'Atatürkçülük ve Türk İnkılabı'],
    Coğrafya: ['Doğa ve İnsan', 'Dünya\'nın Şekli ve Hareketleri', 'Coğrafi Konum', 'Harita Bilgisi', 'Atmosfer ve Sıcaklık', 'Basınç, Rüzgârlar, Nem ve Yağış', 'İklim Tipleri ve Türkiye\'nin İklimi', 'İç ve Dış Kuvvetler', 'Su, Toprak ve Bitki Örtüsü', 'Nüfus ve Yerleşme', 'Göç ve Ekonomik Faaliyetler', 'Bölgeler ve Uluslararası Ulaşım', 'Doğal Afetler ve Çevre'],
    Felsefe: ['Felsefeyi Tanıma', 'Bilgi Felsefesi', 'Varlık Felsefesi', 'Ahlak Felsefesi', 'Sanat ve Din Felsefesi', 'Siyaset ve Bilim Felsefesi', 'Felsefe Tarihi: MÖ 6. yy – MS 15. yy', 'Felsefe Tarihi: 15. yy – 20. yy'],
    'Din Kültürü': ['Bilgi ve İnanç', 'Din ve İslam', 'İslam ve İbadet', 'Ahlak ve Değerler', 'Hz. Muhammed ve Gençlik', 'Din, Kültür ve Medeniyet'],
  };
  // ders ders sırayla karıştır: Tarih, Coğrafya, Felsefe, Din, Tarih...
  const sosQueue = (() => {
    const keys = Object.keys(SOSYAL), idx = Object.fromEntries(keys.map(k => [k, 0])), out = [];
    let left = keys.reduce((a, k) => a + SOSYAL[k].length, 0);
    while (left) for (const k of keys) if (idx[k] < SOSYAL[k].length) { out.push(['', 'book-sos', `${k} – ${SOSYAL[k][idx[k]++]}`, 35, 0]); left--; }
    return out;
  })();
  LISTS['book-sos'] = { id: '', name: 'TYT Sosyal', teacher: 'Kitaptan' };
  LISTS['book-tfz'] = { id: '', name: 'TYT Fizik', teacher: 'Kitaptan' };
  LISTS['book-geo'] = { id: '', name: 'Geometri', teacher: 'Kitaptan' };

  const QUEUES = Object.assign({}, D.queues, { sos: sosQueue });

  // ---------- konu rotasyonları (pekiştirme ve deneme kampı) ----------
  const T = (name, find, lists) => ({ name, find, lists });
  const TOPICS = {
    tytmat: [['Temel Kavramlar ve Sayı Kümeleri', 'Temel Kavramlar'], ['Tek-Çift, Pozitif-Negatif, Ardışık Sayılar', 'Tek-Çift'], ['Faktöriyel ve Asal Sayılar', 'Faktöriyel'], ['Sayı Basamakları', 'Sayı Basamakları'], ['Bölme ve Bölünebilme', 'Bölme'], ['Asal Çarpanlar, EBOB-EKOK', 'Asal Çarpanlara'], ['Rasyonel ve Ondalıklı Sayılar', 'Rasyonel'], ['Birinci Dereceden Denklemler', 'Birinci Dereceden'], ['Basit Eşitsizlikler', 'Basit Eşitsizlikler'], ['Mutlak Değer', 'Mutlak Değer'], ['Üslü Sayılar', 'Üslü Sayılar'], ['Köklü Sayılar', 'Köklü Sayılar'], ['Çarpanlara Ayırma', 'Çarpanlara Ayırma'], ['Oran-Orantı ve Ortalama', 'Oran-Orantı'], ['Sayı ve Kesir Problemleri', 'Sayı Problemleri'], ['Yaş ve İşçi Problemleri', 'Yaş Problemleri'], ['Hız Problemleri', 'Hız Problemleri'], ['Yüzde, Kâr-Zarar Problemleri', 'Yüzde Problemleri'], ['Karışım Problemleri', 'Karışım'], ['Grafik Problemleri ve Veri', 'Grafik Problemleri'], ['Kümeler ve Kartezyen Çarpım', 'Kümeler'], ['Fonksiyonlar 1: tanım, değer, çeşitler', 'Fonksiyon Tanımı'], ['Fonksiyonlar 2: ters, bileşke, grafik', 'Fonksiyonun Tersi'], ['Sayma ve Permütasyon', 'Sayma'], ['Kombinasyon ve Binom', 'Kombinasyon'], ['Olasılık', 'Olasılık'], ['Mantık', 'Mantık'], ['Polinomlar (TYT)', 'Polinom'], ['2. Dereceden Denklemler', '2. Dereceden'], ['Karmaşık Sayılar', 'Karmaşık']].map(([n, f]) => T(n, f, ['tytmat'])),
    aytmat: [['Polinomlar', 'Polinomlar 1'], ['Polinomlarda Bölme', 'Polinomlarda Bölme'], ['İkinci Dereceden Denklemler', 'İkinci Dereceden'], ['Parabol', 'Parabol'], ['2. Derece Eşitsizlikler', '2. Derece Eşitsizlikler'], ['Fonksiyon Uygulamaları', 'Fonksiyon Uygulamaları'], ['Trigonometri 1: birim çember, özdeşlikler', 'Trigonometri – Yönlü'], ['Trigonometri 2: indirgeme, teoremler, grafik', 'Trigonometri – İndirgeme'], ['Trigonometri 3: toplam-fark, yarım açı, denklemler', 'Trigonometri – Toplam'], ['Logaritma', 'Logaritma'], ['Diziler', 'Diziler'], ['Limit ve Süreklilik', 'Limit'], ['Türev 1: tanım ve kurallar', 'Türev – Tanım'], ['Türev 2: geometrik yorum, artan-azalan', 'Türev – Geometrik'], ['Türev 3: ekstremum, maksimum-minimum, grafik', 'Türev – Ekstremum'], ['İntegral 1: belirsiz integral', 'İntegral – Diferansiyel'], ['İntegral 2: belirli integral ve alan', 'İntegral – Belirli'], ['Koşullu Olasılık', 'Koşullu Olasılık'], ['Permütasyon, Kombinasyon, Binom (AYT)', 'Permütasyon']].map(([n, f]) => T(n, f, ['aytmat', 'tytmat'])),
    geo: [['Doğruda ve Üçgende Açılar', 'Üçgende Açı'], ['Ek Çizimler', 'Ek Çizimler'], ['Dik Üçgen, Pisagor, Öklid', 'Pisagor'], ['Özel Açılı Üçgenler', 'Özel Açılı'], ['İkizkenar ve Eşkenar Üçgen', 'İkizkenar'], ['Açıortay ve Kenarortay', 'Açıortay'], ['Eşlik ve Benzerlik', 'Üçgende Eşlik'], ['Üçgende Alan', 'Üçgende Alan'], ['Açı-Kenar Bağıntıları ve Merkezler', 'Açı-Kenar'], ['Çokgenler ve Dörtgenler', 'Dörtgenler'], ['Paralelkenar, Eşkenar Dörtgen, Deltoid', 'Paralelkenar'], ['Dikdörtgen ve Kare', 'Dikdörtgen'], ['Yamuk', 'Yamuk'], ['Çemberde Açı', 'Çemberde Açı'], ['Çemberde Uzunluk', 'Çemberde Uzunluk'], ['Dairede Alan', 'Dairede Alan'], ['Noktanın Analitiği', 'Noktanın Analitiği'], ['Doğrunun Analitiği', 'Doğrunun Analitiği'], ['Dönüşüm Geometrisi', 'Dönüşümler'], ['Çemberin Analitiği', 'Çemberin Analitiği'], ['Katı Cisimler', 'Katı Cisimler']].map(([n, f]) => T(n, f, ['geo', 'book-geo'])),
    aytfiz: [['Vektörler', 'Vektörler'], ['Bağıl Hareket', 'Bağıl'], ['Newton\'ın Hareket Yasaları', 'Newton'], ['Sabit İvmeli Hareket', 'Sabit İvmeli'], ['Atışlar', 'Atışlar'], ['Enerji ve Hareket', 'Enerji ve Hareket'], ['İtme ve Momentum', 'İtme'], ['Tork ve Denge', 'Tork'], ['Kütle ve Ağırlık Merkezi', 'Kütle ve Ağırlık'], ['Basit Makineler', 'Basit Makineler'], ['Düzgün Çembersel Hareket', 'Düzgün Çembersel'], ['Dönme ve Açısal Momentum', 'Dönme'], ['Kütle Çekim ve Kepler', 'Kütle Çekim'], ['Basit Harmonik Hareket', 'Basit Harmonik'], ['Dalga Mekaniği', 'Dalga Mekaniği'], ['Elektrik Alan ve Potansiyel', 'Elektrik Alan'], ['Düzgün Elektrik Alan ve Sığaçlar', 'Düzgün Elektrik'], ['Manyetizma', 'Manyetizma'], ['İndüksiyon', 'İndüksiyon'], ['Alternatif Akım ve Transformatör', 'Alternatif Akım'], ['Elektromanyetik Dalgalar ve Siyah Cisim', 'Elektromanyetik'], ['Atom Modelleri', 'Atom Modelleri'], ['Büyük Patlama ve Radyoaktivite', 'Büyük Patlama'], ['Özel Görelilik', 'Özel Görelilik'], ['Fotoelektrik, Compton, De Broglie', 'Fotoelektrik'], ['Modern Fizik Uygulamaları', 'Modern Fizik']].map(([n, f]) => T(n, f, ['fiz'])),
    tytfiz: D.queues.tfz.map(x => T(x[2], x[2], ['book-tfz'])),
    aytkim: [['Modern Atom Teorisi', 'Modern Atom'], ['Gazlar', 'Gazlar'], ['Sıvı Çözeltiler ve Çözünürlük', 'Sıvı Çözeltiler'], ['Tepkimelerde Enerji', 'Tepkimelerde Enerji'], ['Tepkime Hızları', 'Tepkime Hızları'], ['Kimyasal Denge', 'Kimyasal Denge'], ['Sulu Çözelti Dengeleri', 'Sulu Çözelti'], ['Kimya ve Elektrik', 'Kimya ve Elektrik'], ['Karbon Kimyasına Giriş', 'Organik Kimya – Karbon'], ['Organik Bileşikler', 'Organik Kimya – Alkanlar']].map(([n, f]) => T(n, f, ['aytkim'])),
    tytkim: [['Kimya Bilimi', 'Simyadan'], ['Atom ve Periyodik Sistem', 'Atom Modelleri'], ['Kimyasal Türler Arası Etkileşimler', 'Kimyasal Türler'], ['Maddenin Halleri', 'Maddenin Halleri'], ['Kimyanın Temel Kanunları ve Mol', 'Kimyanın Temel'], ['Kimyasal Tepkimeler ve Hesaplamalar', 'Kimyasal Tepkime'], ['Karışımlar', 'Karışımlar'], ['Asitler, Bazlar ve Tuzlar', 'Asitler'], ['Kimya Her Yerde', 'Kimya Her Yerde']].map(([n, f]) => T(n, f, ['tytkim'])),
    aytbio: [['Sinir Sistemi', 'Sinir'], ['Endokrin Sistem', 'Endokrin'], ['Duyu Organları', 'Duyu'], ['Destek ve Hareket Sistemi', 'Destek'], ['Sindirim Sistemi', 'Sindirim'], ['Dolaşım ve Bağışıklık', 'Dolaşım'], ['Solunum Sistemi', 'Solunum'], ['Boşaltım Sistemi', 'Boşaltım'], ['Üreme Sistemi ve Gelişim', 'Üreme Sistemi'], ['Komünite ve Popülasyon Ekolojisi', 'Komünite'], ['Genden Proteine', 'Genden'], ['Biyoteknoloji', 'Biyoteknoloji'], ['Fotosentez ve Kemosentez', 'Canlılarda Enerji – Kemosentez'], ['Hücresel Solunum', 'Canlılarda Enerji – Fermantasyon'], ['Bitki Biyolojisi', 'Bitki Biyolojisi'], ['Canlılar ve Çevre', 'Canlılar ve Çevre']].map(([n, f]) => T(n, f, ['aytbio'])),
    tytbio: [['Canlıların Ortak Özellikleri', 'Canlıların Ortak'], ['İnorganik ve Organik Bileşikler', 'İnorganik'], ['Enzimler, Vitaminler, Nükleik Asitler, ATP', 'Enzimler'], ['Hücre ve Organeller', 'Hücre Organelleri'], ['Hücre Zarı ve Madde Geçişleri', 'Hücre Zarında'], ['Sınıflandırma ve Canlı Âlemleri', 'Canlıların Sınıflandırılması'], ['Mitoz ve Mayoz', 'Hücre Bölünmeleri'], ['Üreme', 'Üreme'], ['Kalıtım', 'Kalıtım'], ['Ekoloji ve Çevre Sorunları', 'Ekoloji']].map(([n, f]) => T(n, f, ['tytbio'])),
    tur: [['Sözcükte Anlam', 'Sözcükte Anlam'], ['Cümlede Anlam', 'Cümlede Anlam'], ['Paragraf: ana ve yardımcı düşünce', 'Paragrafta Anlam – Ana'], ['Paragraf: anlatım biçimleri', 'Paragrafta Anlam – Anlatım Biçimleri'], ['Paragraf: akış, oluşturma', 'Paragrafta Anlam – Akışı'], ['Ses Bilgisi', 'Ses Bilgisi'], ['Yazım Kuralları', 'Yazım'], ['Noktalama İşaretleri', 'Noktalama'], ['Sözcükte Yapı', 'Sözcükte Yapı'], ['Sözcük Türleri: isim, zamir, sıfat', 'Sözcük Türleri – İsim'], ['Sözcük Türleri: zarf, edat, bağlaç', 'Sözcük Türleri – Zarf'], ['Fiiller, Ek Fiil, Fiilimsi, Çatı', 'Fiiller'], ['Cümlenin Ögeleri ve Cümle Türleri', 'Cümlenin Ögeleri'], ['Anlatım Bozukluğu', 'Anlatım Bozukluğu']].map(([n, f]) => T(n, f, ['tur'])),
    sos: sosQueue.map(x => T(x[2], x[2], ['book-sos'])),
  };
  const QUEUE_OF_LIST = { tytmat: 'mat', aytmat: 'mat', geo: 'geo', 'book-geo': 'geo', fiz: 'fiz', tytkim: 'kim', aytkim: 'kim', tytbio: 'bio', aytbio: 'bio', tur: 'tur', 'book-tfz': 'tfz', 'book-sos': 'sos' };
  function topicVideo(tp) {
    for (const l of tp.lists) {
      const qn = QUEUE_OF_LIST[l];
      const hit = (QUEUES[qn] || []).find(x => x[1] === l && x[2].startsWith(tp.find));
      if (hit && hit[0]) return `https://www.youtube.com/watch?v=${hit[0]}&list=${LISTS[l].id}`;
    }
    return null;
  }

  // ---------- görev yapıcılar ----------
  const SUBJ = {
    mat: { name: 'Matematik', cls: 'mat' }, geo: { name: 'Geometri', cls: 'geo' }, fiz: { name: 'Fizik', cls: 'fiz' }, kim: { name: 'Kimya', cls: 'kim' },
    bio: { name: 'Biyoloji', cls: 'bio' }, tur: { name: 'Türkçe', cls: 'tyt' }, tfz: { name: 'TYT Fizik', cls: 'fiz' }, sos: { name: 'TYT Sosyal', cls: 'sos' },
  };
  function videoTask(x, subj) {
    const book = !x[0];
    const L = LISTS[x[1]];
    let sub = L.name + ' · ' + L.teacher;
    if (book) sub = x[1] === 'book-tfz' ? 'Kitaptan: Aromat / Ertan Sinan Şahin TYT konu özeti + testler' : x[1] === 'book-sos' ? 'Kitaptan: 345 / Bilgi Sarmal / 3D TYT Sosyal konu özeti' : 'Video henüz yok · kitaptan çalış';
    return { key: book ? 'b:' + x[1] + ':' + x[2] : 'v:' + x[0], kind: book ? 'book' : 'video', title: x[2], min: x[3], opt: !!x[4], subj, list: x[1], sub, carry: true,
      url: book ? null : `https://www.youtube.com/watch?v=${x[0]}&list=${L.id}` };
  }

  function generate(settingsIn, profileIn) {
    const s = Object.assign({}, DEFAULTS, settingsIn || {});
    const profile = profileIn || {};
    const mult = INTENSITY[s.intensity] || 1;
    const exam = s.examDate, ayt = addDays(exam, 1);
    const finalStart = addDays(exam, -6);
    const lastStudy = addDays(exam, -1);
    const start = s.startDate;
    const weakList = (profile.weakTopics || []).filter(Boolean);
    const w0 = mondayOf(start);
    const weekOf = d => Math.floor(diffDays(w0, d) / 7) + 1;
    const rot = d => ROT[(weekOf(d) - 1) % 3];

    const soru = (d, b, i, title, target, src, o = {}) => ({ key: `s:${d}:${b}:${i}`, kind: 'soru', title, target: Math.max(5, Math.round(target * (o.fixed ? 1 : mult) / 5) * 5), sub: src, carry: o.carry !== false, perQ: o.perQ || 1.5, subj: o.subj || b });
    const den = (d, code, title, n, min, src, exam) => ({ key: `d:${d}:${code}`, kind: 'deneme', title, target: n, min, sub: src, exam: exam || null, carry: true });
    const task = (d, code, title, min, sub, o = {}) => ({ key: `k:${d}:${code}`, kind: 'task', title, min, sub, url: o.url || null, carry: o.carry !== false });
    const B = (key, time, title, cls, tasks, extra) => Object.assign({ key, time, title, cls, tasks }, extra || {});
    const BRK = (time, title) => ({ brk: true, time, title });

    const days = [];
    const phases = [];
    const addPhase = (n, name, from, to) => { if (from <= to) phases.push({ n, name, from, to }); };
    const konuEnd = s.konuEnd < start ? addDays(start, -1) : s.konuEnd;
    const pekEnd = s.pekEnd < addDays(konuEnd, 1) ? konuEnd : (s.pekEnd >= finalStart ? addDays(finalStart, -1) : s.pekEnd);
    addPhase(1, 'Konu Kampı', start, konuEnd < finalStart ? konuEnd : addDays(finalStart, -1));
    addPhase(2, 'Pekiştirme', addDays(konuEnd, 1) > start ? addDays(konuEnd, 1) : start, pekEnd);
    addPhase(3, 'Deneme Kampı', addDays(pekEnd, 1) > start ? addDays(pekEnd, 1) : start, addDays(finalStart, -1));
    addPhase(4, 'Son Hafta', finalStart > start ? finalStart : start, lastStudy);
    addPhase(5, 'Sınav', exam, ayt);
    const phaseOf = d => (phases.find(p => d >= p.from && d <= p.to) || { n: 0, name: '' });

    // --- Faz 1: video kuyruklarını konu günlerine dağıt ---
    const p1 = phases.find(p => p.n === 1);
    const content = [];
    if (p1) for (let d = p1.from; d <= p1.to; d = addDays(d, 1)) if (dow(d) !== 0) content.push(d);
    const dist = {}; // date -> subj -> tasks
    content.forEach(d => { dist[d] = {}; });
    const N = content.length;
    if (N) for (const [subj, q] of Object.entries(QUEUES)) {
      const main = q.filter(x => !x[4]);
      const total = main.reduce((a, x) => a + x[3], 0);
      let p = 0, assigned = 0, lastK = 0;
      const dayOfIdx = new Map();
      content.forEach((d, k) => {
        const target = total * (k + 1) / N;
        const list = dist[d][subj] = [];
        while (p < main.length && (k === N - 1 || assigned + main[p][3] / 2 <= target)) {
          list.push(videoTask(main[p], subj)); dayOfIdx.set(main[p], k); assigned += main[p][3]; p++;
        }
      });
      for (const x of q) { // isteğe bağlı videolar ait oldukları konunun gününe
        if (!x[4]) { lastK = dayOfIdx.get(x) ?? lastK; continue; }
        if (subj === 'bio') continue;
        dist[content[lastK]][subj].push(videoTask(x, subj));
      }
    }

    // --- konu rotasyon sayaçları (Faz 2–3) ---
    const ctr = {};
    const nextTopic = name => { const L = TOPICS[name]; const i = (ctr[name] = (ctr[name] || 0) + 1) - 1; return L[i % L.length]; };
    const FEN = ['fiz', 'kim', 'bio'];
    let fenI = 0, tfenI = 0, weakI = 0, sunI = 0;
    const topicBlock = (d, key, time, title, cls, tp, n, src, o = {}) => B(key, time, title, cls, [
      task(d, key, 'Konu tekrarı: ' + tp.name, o.min || 25, 'Özet + formül/kavram defteri; takıldığın yerde videoya dön', { url: topicVideo(tp) }),
      soru(d, key, 0, 'Soru çözümü', n, src, { perQ: o.perQ, subj: o.subj }),
    ], { topic: tp.name, tag: o.tag });
    const fenTopic = (sj, lvl) => nextTopic((lvl === 'tyt' ? 'tyt' : 'ayt') + sj);
    const fenSrc = (sj, lvl, r) => ({ fiz: `Aromat / Ertan Sinan Şahin ${lvl.toUpperCase()} + ${r}`, kim: `Aydın / Çap Plus ${lvl.toUpperCase()} + ${r}`, bio: `Dr. Biyoloji ${lvl.toUpperCase()} + ${r}` }[sj]);
    const weak = () => {
      if (weakList.length) return { name: weakList[weakI++ % weakList.length], fromProfile: true };
      const t = nextTopic(weakI++ % 2 ? 'aytmat' : 'tytmat'); return { name: t.name, url: topicVideo(t) };
    };
    const routine = (d, r) => B('rut', '07:45', 'Sabah rutini', 'rut', [
      soru(d, 'rut', 0, 'Paragraf', 20, `${r} Paragraf`, { carry: false, perQ: 1.3, fixed: true, subj: 'tur' }),
      soru(d, 'rut', 1, 'Problem', 15, 'Orijinal TYT Problemler', { carry: false, perQ: 2, fixed: true, subj: 'mat' }),
    ], { topic: 'Her gün, hiç atlamadan: paragraf hızı ve problem refleksi' });
    const endBlock = (time) => B('end', time, 'Gün sonu', 'rut', [], { note: 'Yanlış defterini güncelle, bugünün başlıklarını yaz, yarının ilk görevine bak. Bitiremediklerin gece yarısı (ya da “Günü kapat” deyince) sonraki günlere dağıtılır.' });
    const pub = (kind, i) => (['3D', '345', 'Bilgi Sarmal', 'Türkiye geneli kurumsal deneme'])[i % 4] + ' ' + kind;
    let tytN = 0, aytN = 0;
    const genel = (d, which, time) => {
      const isT = which === 'TYT';
      const n = isT ? tytN++ : aytN++;
      return B('genel', time || '10:15', `${which} Genel Deneme`, 'den', [
        den(d, which.toLowerCase(), `${which} genel deneme`, isT ? 120 : 80, isT ? 165 : 180, `${pub(which, n)} · sınav saatinde, tek oturum${isT ? '' : ' · sayısal: Mat 40 + Fen 40'}`, which),
      ], { tag: which, topic: 'Optik form kullan; süre tut; bitince netlerini “' + which + ' Denemeler” sayfasına gir.' });
    };
    const analiz = (d, time) => B('analiz', time, 'Deneme analizi', 'den', [
      task(d, 'analiz', 'Yanlış ve boşları konu konu ayır', 60, 'Her yanlışın türünü (bilgi, işlem, dikkat, süre) not et; konusunu yanlış defterine yaz'),
      soru(d, 'analiz', 0, 'Yanlış yapılan konulardan telafi sorusu', 30, 'İlgili konunun soru bankasından', { subj: 'mix' }),
    ]);

    for (let d = start; d <= ayt; d = addDays(d, 1)) {
      const ph = phaseOf(d);
      const wd = dow(d);
      const r = rot(d);
      const day = { date: d, phase: ph.n, phaseName: ph.name, sunday: wd === 0, w: weekOf(d), blocks: [], tag: '' };

      if (ph.n === 1 && wd !== 0) {
        const x = dist[d] || {};
        const ayt = list => list.some(t => /^ayt/.test(t.list));
        const vb = (key, time, cls, subj, n, src, perQ) => {
          const list = x[subj] || [];
          return B(key, time, SUBJ[subj].name, cls, [...list, soru(d, key, 0, 'Soru çözümü', n, src, { perQ, subj })], { lvl: list.length ? (ayt(list) ? (list.some(t => /^tyt/.test(t.list)) ? 'TYT → AYT' : 'AYT') : 'TYT') : '' });
        };
        const matAyt = ayt(x.mat || []);
        day.blocks = [
          routine(d, r),
          vb('mat', '08:30', 'mat', 'mat', 45, matAyt ? `Orijinal AYT + Eyüp B AYT konu testleri + ${r}` : `Eyüp B TYT konu testleri + Orijinal TYT + ${r}`, 1.6),
          vb('geo', '10:45', 'geo', 'geo', 20, `Eyüp B / Orijinal Geometri + ${r}`, 2),
          BRK('12:15', 'Öğle arası'),
          vb('fiz', '13:15', 'fiz', 'fiz', 25, `Aromat AYT + Ertan Sinan Şahin AYT + ${r}`, 1.6),
          vb('kim', '15:00', 'kim', 'kim', 25, `Aydın / Çap Plus ${ayt(x.kim || []) ? 'AYT' : 'TYT'} + ${r}`, 1.5),
          vb('bio', '16:45', 'bio', 'bio', 20, `Dr. Biyoloji ${ayt(x.bio || []) ? 'AYT' : 'TYT'} + ${r}`, 1.1),
          BRK('18:00', 'Akşam molası'),
          B('tyt', '19:00', 'TYT Tekrar', 'tyt', [
            ...(x.tur || []), ...(x.tfz || []), ...(x.sos || []),
            soru(d, 'tyt', 0, 'Türkçe soru', 20, `${r} TYT Türkçe`, { perQ: 1.2, subj: 'tur' }),
            ...((x.tfz || []).length ? [soru(d, 'tyt', 1, 'TYT Fizik soru', 20, 'Aromat / Ertan Sinan Şahin TYT', { perQ: 1.6, subj: 'fiz' })] : []),
            ...((x.sos || []).length ? [soru(d, 'tyt', 2, 'TYT Sosyal soru', 15, `${r} TYT Sosyal`, { perQ: 0.8, subj: 'sos' })] : []),
          ], { lvl: 'TYT' }),
          B('mat2', '20:40', 'Akşam matematiği', 'mat', [soru(d, 'mat2', 0, 'Karışık TYT + AYT matematik (geçmiş konular)', 25, 'Orijinal / Eyüp B karma testler', { carry: false, perQ: 1.6, subj: 'mat' })], { topic: 'Unutmamak için geçmiş konulardan karışık soru' }),
          endBlock('21:30'),
        ];
      } else if (ph.n === 1 && wd === 0) {
        const which = sunI < 4 ? 'TYT' : (sunI % 2 ? 'AYT' : 'TYT'); sunI++;
        day.tag = which + ' Deneme';
        day.blocks = [
          genel(d, which, '09:30'),
          BRK('12:30', 'Öğle arası'),
          analiz(d, '13:30'),
          B('hafta', '15:00', 'Haftalık tekrar', 'rut', [task(d, 'hafta', 'Bu haftanın konularını özetlerden tekrar et', 60, 'Haftalık görünümde haftanın konu listesi var'), soru(d, 'hafta', 0, 'Karma tekrar sorusu (her dersten 10)', 60, `${r} karma testler`, { subj: 'mix' })], { weekTopics: true }),
          B('matk', '17:30', 'Matematik karma', 'mat', [soru(d, 'matk', 0, 'TYT + AYT matematik karma', 40, 'Orijinal / Eyüp B', { perQ: 1.6, subj: 'mat' })]),
          B('sos', '20:00', 'TYT Sosyal', 'sos', [soru(d, 'sos', 0, 'Sosyal karma test', 25, `${r} TYT Sosyal`, { perQ: 0.8, subj: 'sos' })]),
          endBlock('21:00'),
        ];
      } else if (ph.n === 2 && wd >= 1 && wd <= 5) {
        const f1 = FEN[fenI % 3], f2 = FEN[(fenI + 1) % 3]; fenI += 2;
        const tf = FEN[tfenI++ % 3];
        const brans = [
          den(d, 'brans', 'TYT Matematik branş denemesi (40 soru)', 40, 50, 'Orijinal / Eyüp B / 3D branş'),
          den(d, 'brans', 'AYT Fizik + Kimya branş denemesi (27 soru)', 27, 50, 'Aromat / Aydın / Çap Plus branş'),
          den(d, 'brans', 'TYT Türkçe branş denemesi (40 soru)', 40, 40, `${r} branş`),
          den(d, 'brans', 'AYT Matematik branş denemesi (40 soru)', 40, 80, 'Orijinal / Eyüp B / 3D branş'),
          den(d, 'brans', 'TYT Fen + Sosyal branş (40 soru)', 40, 45, `${r} branş`),
        ][wd - 1];
        day.tag = 'Branş';
        day.blocks = [
          routine(d, r),
          topicBlock(d, 'tmat', '08:30', 'TYT Matematik', 'mat', nextTopic('tytmat'), 40, `Eyüp B / Orijinal TYT + ${r}`, { perQ: 1.6, subj: 'mat', tag: 'TYT' }),
          topicBlock(d, 'amat', '10:15', 'AYT Matematik', 'mat', nextTopic('aytmat'), 40, `Orijinal AYT + Eyüp B AYT + ${r}`, { perQ: 1.8, subj: 'mat', tag: 'AYT' }),
          BRK('12:00', 'Öğle arası'),
          topicBlock(d, 'geo', '13:00', 'Geometri', 'geo', nextTopic('geo'), 25, `Eyüp B / Orijinal Geometri + ${r}`, { perQ: 2, subj: 'geo' }),
          topicBlock(d, 'fen1', '14:15', 'AYT ' + SUBJ[f1].name, f1, fenTopic(f1, 'ayt'), 30, fenSrc(f1, 'ayt', r), { perQ: 1.6, subj: f1, tag: 'AYT' }),
          topicBlock(d, 'fen2', '15:45', 'AYT ' + SUBJ[f2].name, f2, fenTopic(f2, 'ayt'), 30, fenSrc(f2, 'ayt', r), { perQ: 1.6, subj: f2, tag: 'AYT' }),
          topicBlock(d, 'tfen', '17:00', 'TYT ' + SUBJ[tf].name, tf, fenTopic(tf, 'tyt'), 20, fenSrc(tf, 'tyt', r), { perQ: 1.4, subj: tf, tag: 'TYT', min: 15 }),
          BRK('18:00', 'Akşam molası'),
          topicBlock(d, 'tur', '19:15', 'Türkçe', 'tyt', nextTopic('tur'), 25, `${r} TYT Türkçe`, { perQ: 1.2, subj: 'tur', min: 15 }),
          topicBlock(d, 'sos', '20:00', 'TYT Sosyal', 'sos', nextTopic('sos'), 20, `${r} TYT Sosyal`, { perQ: 0.8, subj: 'sos', min: 20 }),
          B('brans', '20:45', 'Branş denemesi', 'den', [brans]),
          endBlock('21:45'),
        ];
      } else if (ph.n === 2 && wd === 6) {
        day.tag = 'TYT Deneme';
        day.blocks = [
          routine(d, r), genel(d, 'TYT'), BRK('13:00', 'Öğle arası'), analiz(d, '14:00'),
          topicBlock(d, 'amat', '15:30', 'AYT Matematik', 'mat', nextTopic('aytmat'), 40, `Orijinal AYT + ${r}`, { perQ: 1.8, subj: 'mat', tag: 'AYT' }),
          topicBlock(d, 'fen1', '17:15', 'AYT ' + SUBJ[FEN[fenI % 3]].name, FEN[fenI % 3], fenTopic(FEN[fenI % 3], 'ayt'), 30, fenSrc(FEN[fenI++ % 3], 'ayt', r), { perQ: 1.6, subj: FEN[(fenI - 1) % 3], tag: 'AYT' }),
          BRK('18:30', 'Akşam molası'),
          topicBlock(d, 'sos', '19:30', 'TYT Sosyal', 'sos', nextTopic('sos'), 20, `${r} TYT Sosyal`, { perQ: 0.8, subj: 'sos', min: 20 }),
          endBlock('21:00'),
        ];
      } else if (ph.n === 2 && wd === 0) {
        day.tag = 'AYT Deneme';
        day.blocks = [
          genel(d, 'AYT'), BRK('13:15', 'Öğle arası'), analiz(d, '14:15'),
          B('hafta', '15:45', 'Haftalık tekrar', 'rut', [task(d, 'hafta', 'Haftanın konularını tekrar et, yanlış defterini oku', 60, 'Haftalık görünümde konu listesi var'), soru(d, 'hafta', 0, 'Karma tekrar sorusu', 40, `${r} karma`, { subj: 'mix' })], { weekTopics: true }),
          B('matk', '18:00', 'TYT Matematik karma', 'mat', [soru(d, 'matk', 0, 'TYT matematik + problem karma', 40, 'Orijinal / Eyüp B', { perQ: 1.6, subj: 'mat' })]),
          topicBlock(d, 'tur', '20:00', 'Türkçe', 'tyt', nextTopic('tur'), 25, `${r} TYT Türkçe`, { perQ: 1.2, subj: 'tur', min: 15 }),
          endBlock('21:00'),
        ];
      } else if (ph.n === 3) {
        // Deneme kampı: Salı + Cumartesi TYT, Çarşamba + Pazar AYT, Pzt/Per branş, Cuma zayıf konu günü
        const z1 = weak(), z2 = weak();
        const weakBlock = (time, z, i) => B('zayif' + i, time, 'Zayıf konu', 'rut', [
          task(d, 'zayif' + i, 'Zayıf konu: ' + z.name, 45, z.fromProfile ? 'Profilindeki zayıf konular listesinden' : 'Profiline zayıf konularını yazarsan buraya onlar gelir', { url: z.url }),
          soru(d, 'zayif' + i, 0, 'Zayıf konu sorusu', 30, `${r} + branş soru bankası`, { subj: 'mix' }),
        ], { topic: z.name });
        const matA = (time, n) => topicBlock(d, 'amat', time, 'AYT Matematik', 'mat', nextTopic('aytmat'), n, `Orijinal AYT + Eyüp B + ${r}`, { perQ: 1.8, subj: 'mat', tag: 'AYT' });
        const matT = (time, n) => topicBlock(d, 'tmat', time, 'TYT Matematik', 'mat', nextTopic('tytmat'), n, `Orijinal TYT + Eyüp B + ${r}`, { perQ: 1.6, subj: 'mat', tag: 'TYT' });
        const fenB = (time, lvl, i = '') => { const f = FEN[fenI++ % 3]; return topicBlock(d, 'fen' + lvl + i, time, lvl.toUpperCase() + ' ' + SUBJ[f].name, f, fenTopic(f, lvl), 30, fenSrc(f, lvl, r), { perQ: 1.6, subj: f, tag: lvl.toUpperCase() }); };
        if (wd === 2 || wd === 6 || wd === 3 || wd === 0) {
          const which = wd === 2 || wd === 6 ? 'TYT' : 'AYT';
          day.tag = which + ' Deneme';
          day.blocks = [
            ...(wd === 0 ? [] : [routine(d, r)]),
            genel(d, which), BRK('13:30', 'Öğle arası'), analiz(d, '14:30'),
            which === 'TYT' ? matA('16:00', 40) : matT('16:00', 40),
            BRK('17:45', 'Mola'),
            which === 'TYT' ? fenB('18:15', 'ayt') : topicBlock(d, 'tur', '18:15', 'Türkçe', 'tyt', nextTopic('tur'), 25, `${r} TYT Türkçe`, { perQ: 1.2, subj: 'tur', min: 15 }),
            weakBlock('19:45', z1, 1),
            ...(wd === 0 ? [B('hafta', '20:45', 'Haftalık değerlendirme', 'rut', [task(d, 'hafta', 'Haftanın 4 denemesini karşılaştır, profil sayfasına not yaz', 30, 'Grafiklerde net değişimini kontrol et')])] : []),
            endBlock('21:30'),
          ];
        } else if (wd === 1 || wd === 4) {
          day.tag = 'Branş';
          day.blocks = [
            routine(d, r),
            B('brans1', '08:30', 'Matematik branş', 'den', [den(d, 'bm1', 'TYT Matematik branş denemesi (40)', 40, 50, 'Orijinal / Eyüp B / 3D'), den(d, 'bm2', 'AYT Matematik branş denemesi (40)', 40, 80, 'Orijinal / Eyüp B / 3D')]),
            B('bana', '11:15', 'Branş analizi', 'mat', [task(d, 'bana', 'Matematik yanlışlarını çöz ve not al', 45, 'Yanlışların konusunu zayıf konular listene ekle')]),
            BRK('12:15', 'Öğle arası'),
            B('brans2', '13:15', 'Fen branş', 'den', [wd === 1 ? den(d, 'bf', 'AYT Fizik branş (14) + Kimya branş (13)', 27, 50, 'Aromat / ESŞ / Aydın / Çap Plus') : den(d, 'bf', 'AYT Biyoloji (13) + TYT Fen (20) branş', 33, 55, 'Dr. Biyoloji / ' + r)]),
            topicBlock(d, 'geo', '14:30', 'Geometri', 'geo', nextTopic('geo'), 30, `Eyüp B / Orijinal Geometri + ${r}`, { perQ: 2, subj: 'geo' }),
            fenB('16:00', 'ayt'),
            BRK('17:30', 'Mola'),
            B('brans3', '18:00', 'TYT branş', 'den', [wd === 1 ? den(d, 'bt', 'TYT Türkçe branş denemesi (40)', 40, 40, `${r}`) : den(d, 'bt', 'TYT Sosyal branş denemesi (20)', 20, 20, `${r}`)]),
            weakBlock('19:00', z1, 1),
            weakBlock('20:15', z2, 2),
            endBlock('21:30'),
          ];
        } else { // Cuma: zayıf konu + soru bankası günü
          day.tag = 'Zayıf konu';
          day.blocks = [
            routine(d, r), matA('08:30', 50), matT('10:30', 40), BRK('12:15', 'Öğle arası'),
            topicBlock(d, 'geo', '13:15', 'Geometri', 'geo', nextTopic('geo'), 30, `Eyüp B / Orijinal Geometri + ${r}`, { perQ: 2, subj: 'geo' }),
            fenB('14:45', 'ayt', 1), fenB('16:15', 'ayt', 2), BRK('17:45', 'Mola'),
            weakBlock('18:30', z1, 1), weakBlock('19:45', z2, 2),
            topicBlock(d, 'sos', '20:45', 'TYT Sosyal', 'sos', nextTopic('sos'), 20, `${r} TYT Sosyal`, { perQ: 0.8, subj: 'sos', min: 15 }),
            endBlock('21:30'),
          ];
        }
      } else if (ph.n === 4) {
        const left = diffDays(d, exam);
        const light = (code, title, sub, min) => task(d, code, title, min, sub, { carry: false });
        if (left === 6 || left === 5) {
          const which = left === 6 ? 'TYT' : 'AYT';
          day.tag = 'Son prova';
          day.blocks = [genel(d, which), BRK('13:30', 'Öğle arası'), analiz(d, '14:30'), B('hafif', '16:30', 'Hafif tekrar', 'rut', [light('h1', 'Formül defteri ve yanlış defteri', 'Yeni konu yok; sadece kendi notların', 60)]), B('uyku', '22:30', 'Uyku düzeni', 'rut', [light('uy', '23:00’te yat, 07:30’da kalk', 'Sınav saatine vücudunu alıştır', 0)])];
        } else if (left >= 2) {
          day.tag = 'Hafif tekrar';
          const focus = { 4: ['Matematik + geometri formülleri', 'Türkçe: paragraf 20 + dil bilgisi özet'], 3: ['Fen: kavram ve formül kartları', 'Sosyal: tarih ve coğrafya özetleri'], 2: ['Yanlış defterinin tamamı', 'Kısa TYT karma (40 soru, süre tutmadan)'] }[left] || ['Genel tekrar', 'Paragraf'];
          day.blocks = [
            B('hafif1', '10:15', 'Sabah tekrarı', 'mat', [light('h1', focus[0], 'Sınav saatinde zihnini aç', 90), soru(d, 'hafif1', 0, 'Paragraf + problem', 30, 'Kolay-orta düzey', { carry: false, fixed: true, subj: 'mix' })]),
            BRK('12:30', 'Öğle arası'),
            B('hafif2', '14:00', 'Öğleden sonra', 'rut', [light('h2', focus[1], 'Yeni kaynak açma', 75)]),
            B('uyku', '22:30', 'Uyku düzeni', 'rut', [light('uy', '23:00’te yat, 07:30’da kalk', 'Telefonu erken bırak', 0)]),
          ];
        } else { // sınavdan önceki gün
          day.tag = 'Dinlenme';
          day.blocks = [
            B('hazir', '10:00', 'Sınav hazırlığı', 'rut', [light('h1', 'Sınav giriş belgesi ve kimlik hazır', 'Kurşun kalem değil; ÖSYM kalemi salonda verilir. Belgeni çıktı al.', 15), light('h2', 'Sınav binasının yolunu ve süresini kontrol et', 'Kapı kapanmadan en az 45 dk önce orada ol', 15)]),
            B('hafif', '15:00', 'Çok hafif tekrar', 'rut', [light('h3', 'Formül kartlarına 30 dk göz gezdir', 'Soru çözme; kendini yorma', 30)]),
            B('uyku', '22:00', 'Erken yat', 'rut', [light('uy', '22:30’da yat', 'Kafein ve ekran yok', 0)]),
          ];
        }
      } else if (ph.n === 5) {
        const isT = d === exam;
        day.tag = isT ? 'TYT Sınavı' : 'AYT Sınavı';
        day.blocks = [
          B('sinav', '10:15', isT ? 'TYT – YKS 1. oturum' : 'AYT – YKS 2. oturum', 'den', [task(d, 'sinav', isT ? 'TYT sınavı (165 dk)' : 'AYT sınavı (180 dk)', isT ? 165 : 180, 'Kolaydan zora git, işaretlemeyi bölüm sonlarında yap. Başarılar!', { carry: false })]),
          B('sonra', '16:00', isT ? 'Akşam' : 'Sınav bitti', 'rut', [task(d, 'sonra', isT ? 'AYT için sadece formül kartları, 22:30’da yat' : 'Cevap anahtarını bekle, kendini ödüllendir', 0, isT ? 'TYT’yi düşünme, yarına odaklan' : 'Sonuçlar ÖSYM takvimine göre açıklanır', { carry: false })]),
        ];
      }
      days.push(day);
    }
    // Biyoloji genel tekrar derlemeleri: konu kampının son iki pazarı
    const p1Sundays = days.filter(x => x.phase === 1 && x.sunday);
    const ex = D.extras;
    if (p1Sundays.length >= 2) {
      p1Sundays[p1Sundays.length - 2].blocks.splice(-1, 0, B('cp', '19:00', 'Biyoloji genel tekrar', 'bio', [videoTask(ex.cpTYT, 'bio')], { topic: 'İsteğe bağlı: Dr. Biyoloji TYT checkpoint derlemesi' }));
      p1Sundays[p1Sundays.length - 1].blocks.splice(-1, 0, B('cp', '19:00', 'Biyoloji genel tekrar', 'bio', [videoTask(ex.cpAYT, 'bio')], { topic: 'İsteğe bağlı: Dr. Biyoloji AYT checkpoint derlemesi' }));
    }
    const byDate = Object.fromEntries(days.map((x, i) => [x.date, i]));
    return { days, byDate, phases, settings: s, exam, ayt, lastStudy, start };
  }

  // ---------- ilerleme durumu ----------
  const emptyProgress = () => ({ v: 1, done: {}, counts: {}, carried: {}, extra: {}, hidden: {}, closed: {}, notes: {}, focus: {} });
  function normalizeProgress(p) {
    const e = emptyProgress();
    if (!p || typeof p !== 'object') return e;
    for (const k of Object.keys(e)) if (p[k] && typeof p[k] === 'object') e[k] = p[k];
    return e;
  }
  const planTasks = day => day.blocks.filter(b => !b.brk).flatMap(b => b.tasks);
  function dayTasks(day, st) {
    const base = planTasks(day).filter(t => !st.hidden[t.key]);
    const ex = (st.extra[day.date] || []).filter(t => !st.hidden[t.key]);
    return base.concat(ex);
  }
  const countable = t => t.kind !== 'info' && !t.opt;
  function isComplete(t, st) {
    if (st.done[t.key]) return true;
    if (t.parent && t.kind !== 'soru' && st.done[t.parent]) return true;
    if ((t.kind === 'soru' || (t.kind === 'custom' && t.target)) && t.target) return (Number(st.counts[t.key]) || 0) >= t.target;
    return false;
  }
  function solvedOf(t, st) {
    if (t.kind === 'soru' || t.kind === 'custom') return Number(st.counts[t.key]) || 0;
    if (t.kind === 'deneme') return st.done[t.key] ? (st.counts[t.key] != null && st.counts[t.key] !== '' ? Number(st.counts[t.key]) : t.target) : 0;
    return 0;
  }
  // agg verilirse (completeBaseSet), devreden kopyalar sayılmaz; asıl görev sonradan tamamlandıysa bitti sayılır.
  // Böylece haftalık/aylık toplamlarda her görev bir kez sayılır. Çözülen soru her zaman gerçek sayıdır.
  function dayStats(day, st, speed, agg) {
    const all = dayTasks(day, st).filter(countable);
    const tasks = agg ? all.filter(t => !t.parent) : all;
    let done = 0, solved = 0, target = 0, videoMin = 0, estMin = 0, videos = 0, videosDone = 0;
    for (const t of all) if (agg && t.parent) solved += solvedOf(t, st);
    for (const t of tasks) {
      const c = isComplete(t, st) || !!(agg && agg.has(t.key));
      if (c) done++;
      solved += solvedOf(t, st);
      if (t.kind === 'soru' || t.kind === 'deneme' || (t.kind === 'custom' && t.target)) target += t.target || 0;
      if (t.kind === 'video') { videoMin += t.min; videos++; if (c) videosDone++; estMin += t.min / speed; }
      else if (t.kind === 'book' || t.kind === 'task') estMin += t.min || 0;
      else if (t.kind === 'soru') estMin += (t.target || 0) * (t.perQ || 1.5);
      else if (t.kind === 'deneme') estMin += t.min || 0;
    }
    return { total: tasks.length, done, pct: tasks.length ? done / tasks.length : 0, solved, target, videoMin, estMin, videos, videosDone };
  }

  // Geçmiş günlerde (ya da kapatılan günde) kalan görevleri sonraki günlere taşı
  function processCarry(plan, st, today) {
    const lastDay = plan.lastStudy;
    const cap = d => (dow(d) === 0 ? 180 : 75);
    const load = {};
    for (const [d, arr] of Object.entries(st.extra)) load[d] = arr.filter(t => t.parent && (t.kind === 'video' || t.kind === 'book')).reduce((a, t) => a + (t.min || 0), 0);
    let moved = 0;
    const exists = d => plan.byDate[d] !== undefined;
    for (const day of plan.days) {
      const d = day.date;
      if (d > lastDay) break;
      if (!(d < today || st.closed[d])) continue;
      for (const t of dayTasks(day, st)) {
        if (t.kind === 'info' || t.opt || t.carry === false || st.carried[t.key] || isComplete(t, st)) continue;
        let to = d < today ? today : addDays(d, 1);
        while (st.closed[to] && to < lastDay) to = addDays(to, 1);
        if (to > lastDay || !exists(to)) continue;
        if (t.kind === 'video' || t.kind === 'book') {
          while (to < lastDay && (load[to] || 0) > 0 && (load[to] || 0) + (t.min || 0) > cap(to)) to = addDays(to, 1);
          load[to] = (load[to] || 0) + (t.min || 0);
        }
        const child = Object.assign({}, t, { key: t.key + '>' + to, parent: t.key, from: t.from || d });
        if (t.kind === 'soru' || (t.kind === 'custom' && t.target)) {
          const rest = (t.target || 0) - (Number(st.counts[t.key]) || 0);
          if (t.kind === 'soru' && rest < 5) { st.carried[t.key] = 'yok'; continue; }
          child.target = rest; child.carry = false; child.title = t.title.replace(/^Devreden: /, '');
        }
        (st.extra[to] = st.extra[to] || []).push(child);
        st.carried[t.key] = to;
        moved++;
      }
    }
    return moved;
  }

  // Video ilerlemesi: bir video herhangi bir günde (asıl ya da devredilen) işaretlendiyse izlenmiş sayılır
  function doneBaseSet(st) {
    const set = new Set();
    for (const k of Object.keys(st.done)) if (st.done[k]) set.add(k.split('>')[0]);
    return set;
  }
  function completeBaseSet(st) {
    const set = doneBaseSet(st);
    for (const arr of Object.values(st.extra)) for (const t of arr) if (t.parent && isComplete(t, st)) set.add(t.key.split('>')[0]);
    return set;
  }

  const MOTTOS = [
    "Bugün çözdüğün her soru, sınav günü tanıdık gelecek bir soru.",
    "Disiplin, motivasyon bittiğinde devreye giren şeydir.",
    "Netler bir günde artmaz; her gün biraz artar.",
    "Zor soru seni durdurmasın; işaretle, geç, sonra dön.",
    "Yorgunluk geçer, pişmanlık kalır. Bugünü tamamla.",
    "Matematik bir dil; ne kadar konuşursan o kadar akıcı olursun.",
    "Kendini dünkü hâlinle kıyasla, başkasıyla değil.",
    "Hedef büyükse plan küçük adımlardan oluşur. Sıradaki adım bu görev.",
    "Yanlış defterin, en iyi soru bankan.",
    "Deneme kötü geçtiyse veri topladın; iyi geçtiyse yöntem doğru.",
    "Odak 25 dakika, mola 5 dakika. Tekrar.",
    "Bugün ertelediğin soru, sınavda karşına çıkacak.",
    "Sıralama hayal değil; günlük çalışmanın ortalamasıdır.",
    "Başlamak için mükemmel olmak gerekmez; mükemmel olmak için başlamak gerekir.",
    "Her paragraf seni bir saniye daha hızlandırır.",
    "Az ama her gün, çok ama bazen’den daha güçlüdür.",
    "Telefon bekleyebilir. Hedefin bekleyemez.",
    "Geride kaldıysan plan seni yakalar: kalanlar yarına taşındı, devam et.",
    "Masaya oturmak işin yarısı. Diğer yarısı için kalemi al.",
    "Bir saat odak, üç saat dağınık çalışmadan iyidir.",
    "Bugünün görevi küçük görünebilir; haziranda büyük fark yaratır.",
    "Unuttuğun konu kaybolmaz, tekrar ettiğin gün geri gelir.",
    "Yavaş ilerlemek, hiç ilerlememekten hızlıdır.",
    "Başaramadığın soru, sana ne çalışacağını söyleyen sorudur.",
    "Kendine verdiğin sözü tut: bugünkü programı bitir.",
    "Konfor alanı güzel ama orada net artmıyor.",
    "Hata yapmaktan korkma; aynı hatayı tekrar yapmamaya çalış.",
    "Bugün yorulduğun kadar sınav günü rahat edeceksin.",
    "Sınav salonunda yalnız değilsin; bugünkü emeğin de yanında.",
    "Her bitirdiğin test, kendine attığın bir imza.",
    "Sadece bugünü kazan. Yarın da sadece yarını kazan.",
    "Plan yapmak düşünmektir; planı uygulamak başarmaktır.",
    "Kafan karışıksa yaz. Yazınca netleşir.",
    "Bir konuyu anlamadıysan bir kez daha oku, bir kez daha çöz, bir kez daha sor.",
    "Mola vermek pes etmek değil, şarj olmaktır.",
    "Erken uyu, erken kalk, zihnin sana teşekkür etsin.",
    "Su iç, nefes al, sonra sıradaki soruya geç.",
    "Bir arkadaşına bir soruyu anlatabiliyorsan, o konuyu gerçekten biliyorsun.",
    "Bugün bir konuyu bitir; yarın başka birini.",
    "En zor kısım başlamaktı, onu yaptın.",
    "Kimse seni senin kadar ileri taşıyamaz.",
    "Küçük alışkanlıklar büyük sonuçlar doğurur.",
    "Odaklandığın şey büyür.",
    "Bugün kendinle yarış; dünkü rekorunu geç.",
    "Bilgi paylaştıkça çoğalır. Çalışma odasında bir soruya yardım et.",
    "Sınav bir gün; hazırlık her gün.",
    "Her yanlış, bir sonraki doğrunun habercisi.",
    "Yorulduğunda dinlen, ama bırakma.",
    "Çalışmak yetenekten daha çok şey başarır.",
    "Bugün yaptığın tekrar, unutmanın önündeki duvardır.",
    "Hedefini her sabah bir kez daha hatırla.",
    "Zaman yönetimi aslında dikkat yönetimidir.",
    "Program seni yormak için değil, yolunu aydınlatmak için var.",
    "Gerçek ilerleme sessizdir; sonuç gelince herkes duyar.",
  ];
  // Atasözleri, Atatürk, düşünürler ve bilim insanlarından sözler (kaynağı belli olanlar; çeviriler Türkçe karşılıktır)
  const SAYINGS = [
    // Atasözleri
    ['Damlaya damlaya göl olur.', 'Atasözü'],
    ['Bilmemek ayıp değil, öğrenmemek ayıptır.', 'Atasözü'],
    ['Sabreden derviş muradına ermiş.', 'Atasözü'],
    ['Emek olmadan yemek olmaz.', 'Atasözü'],
    ['İşleyen demir pas tutmaz.', 'Atasözü'],
    ['Bugünün işini yarına bırakma.', 'Atasözü'],
    ['Az olsun, öz olsun.', 'Atasözü'],
    ['Akıl akıldan üstündür.', 'Atasözü'],
    ['Bin bilsen de bir bilene danış.', 'Atasözü'],
    ['Gülü seven dikenine katlanır.', 'Atasözü'],
    ['Erken kalkan yol alır.', 'Atasözü'],
    ['Sabır acıdır, meyvesi tatlıdır.', 'Atasözü'],
    ['Taşıma su ile değirmen dönmez.', 'Atasözü'],
    ['Bir elin nesi var, iki elin sesi var.', 'Atasözü'],
    ['Zahmetsiz rahmet olmaz.', 'Atasözü'],
    ['Başlamak, bitirmenin yarısıdır.', 'Atasözü'],
    ['Ne ekersen onu biçersin.', 'Atasözü'],
    ['Üzüm üzüme baka baka kararır.', 'Atasözü'],
    ['Bir lisan bir insan, iki lisan iki insan.', 'Atasözü'],
    ['Akıl yaşta değil, baştadır.', 'Atasözü'],
    ['Kervan yolda düzülür.', 'Atasözü'],
    ['Sona kalan dona kalır.', 'Atasözü'],
    ['Ağaç yaşken eğilir.', 'Atasözü'],
    ['Sakla samanı, gelir zamanı.', 'Atasözü'],
    // Mustafa Kemal Atatürk
    ['Hayatta en hakiki mürşit ilimdir.', 'Mustafa Kemal Atatürk'],
    ['Hiçbir şeye ihtiyacımız yok, yalnız bir şeye ihtiyacımız vardır: Çalışkan olmak!', 'Mustafa Kemal Atatürk'],
    ['Zafer, “Zafer benimdir.” diyebilenindir. Başarı ise “Başaracağım.” diye başlayarak sonunda “Başardım.” diyebilenindir.', 'Mustafa Kemal Atatürk'],
    ['Benim manevi mirasım ilim ve akıldır.', 'Mustafa Kemal Atatürk'],
    ['Gençler, cesaretimizi takviye ve idame eden sizsiniz.', 'Mustafa Kemal Atatürk'],
    ['Öğretmenler! Yeni nesil sizin eseriniz olacaktır.', 'Mustafa Kemal Atatürk'],
    ['Cumhuriyet sizden fikri hür, vicdanı hür, irfanı hür nesiller ister.', 'Mustafa Kemal Atatürk'],
    ['Eğitimdir ki bir milleti ya hür, bağımsız, şanlı, yüksek bir topluluk hâlinde yaşatır ya da esaret ve sefalete terk eder.', 'Mustafa Kemal Atatürk'],
    ['Sanatsız kalan bir milletin hayat damarlarından biri kopmuş olur.', 'Mustafa Kemal Atatürk'],
    ['Türk milletinin istidadı ve kesin kararı, medeniyet yolunda durmadan, yılmadan ilerlemektir.', 'Mustafa Kemal Atatürk'],
    // Düşünürler, yazarlar
    ['İlim ilim bilmektir, ilim kendin bilmektir.', 'Yunus Emre'],
    ['Gelin tanış olalım, işi kolay kılalım.', 'Yunus Emre'],
    ['Âtîyi karanlık görerek azmi bırakmak, alçak bir ölüm varsa, eminim, budur ancak.', 'Tevfik Fikret'],
    ['Eğitimin kökleri acı, meyveleri tatlıdır.', 'Aristoteles'],
    ['Bütün insanlar doğaları gereği bilmek ister.', 'Aristoteles'],
    ['Bir işin en önemli kısmı başlangıcıdır.', 'Platon'],
    ['Sorgulanmamış bir hayat yaşanmaya değmez.', 'Sokrates'],
    ['Öğrenip de düşünmemek boşunadır; düşünüp de öğrenmemek tehlikelidir.', 'Konfüçyüs'],
    ['Bildiğini bildiğini, bilmediğini bilmediğini bilmek: Gerçek bilgi budur.', 'Konfüçyüs'],
    ['Hata yapıp onu düzeltmemek, asıl hatadır.', 'Konfüçyüs'],
    ['Bin fersahlık yolculuk tek bir adımla başlar.', 'Lao Tzu'],
    ['Hiçbir büyük şey birdenbire oluşmaz.', 'Epiktetos'],
    ['Önce ne olmak istediğini kendine söyle, sonra yapman gerekeni yap.', 'Epiktetos'],
    ['İnsanlar öğretirken öğrenir.', 'Seneca'],
    ['Yaşamayı öğrenmek bütün bir ömür sürer.', 'Seneca'],
    ['Hayat bir oyun gibidir: Ne kadar uzun değil, ne kadar iyi oynandığı önemlidir.', 'Seneca'],
    ['Yolu kesen engel, yolun kendisi olur.', 'Marcus Aurelius'],
    ['Hayatımız, düşüncelerimizin eseridir.', 'Marcus Aurelius'],
    ['Zihin doldurulacak bir kap değil, tutuşturulacak bir ateştir.', 'Plutarkhos'],
    ['Su damlası taşı deler.', 'Ovidius'],
    ['Dolu bir kafadan çok, iyi düzenlenmiş bir kafa yeğdir.', 'Montaigne'],
    ['İyi bir zihne sahip olmak yetmez; asıl olan onu iyi kullanmaktır.', 'René Descartes'],
    ['Bilgi güçtür.', 'Francis Bacon'],
    ['Okumak insanı dolu, konuşmak hazırcevap, yazmak ise titiz yapar.', 'Francis Bacon'],
    ['Her mükemmel şey, nadir olduğu kadar zordur.', 'Baruch Spinoza'],
    ['Kendi aklını kullanma cesaretini göster!', 'Immanuel Kant'],
    ['Bilmek yetmez, uygulamak gerekir; istemek yetmez, yapmak gerekir.', 'Goethe'],
    ['Yaşamak için bir nedeni olan, hemen her nasıla katlanabilir.', 'Friedrich Nietzsche'],
    ['Eğitim, dünyayı değiştirmek için kullanabileceğiniz en güçlü silahtır.', 'Nelson Mandela'],
    // Bilim insanları
    ['Geometride kral yolu yoktur.', 'Öklid'],
    ['Bana bir dayanak noktası verin, dünyayı yerinden oynatayım.', 'Arşimet'],
    ['Doğa kitabı matematik diliyle yazılmıştır.', 'Galileo Galilei'],
    ['Daha uzağı görebildiysem, devlerin omuzlarında durduğum içindir.', 'Isaac Newton'],
    ['Demir kullanılmayınca paslanır; hareketsizlik de zihnin gücünü tüketir.', 'Leonardo da Vinci'],
    ['Şans, yalnızca hazırlıklı zihinlerden yanadır.', 'Louis Pasteur'],
    ['Dâhilik yüzde bir ilham, yüzde doksan dokuz terdir.', 'Thomas Edison'],
    ['Hayatta hiçbir şeyden korkulmamalı, yalnızca anlaşılmalı. Şimdi daha çok anlama zamanı; daha az korkmak için.', 'Marie Curie'],
    ['Bir şey için yetenekli olduğumuza ve ona ne pahasına olursa olsun ulaşılması gerektiğine inanmalıyız.', 'Marie Curie'],
    ['Hayal gücü bilgiden daha önemlidir.', 'Albert Einstein'],
    ['Önemli olan, soru sormayı bırakmamaktır.', 'Albert Einstein'],
    ['Uzman, çok dar bir alanda yapılabilecek bütün hataları yapmış kişidir.', 'Niels Bohr'],
    ['Yaratamadığım şeyi anlamam.', 'Richard Feynman'],
    ['İlk ilke kendini kandırmamaktır; kandırılması en kolay kişi de sensin.', 'Richard Feynman'],
    ['İyi bir fikre sahip olmanın en iyi yolu, çok sayıda fikre sahip olmaktır.', 'Linus Pauling'],
    ['Bilim ve gündelik hayat birbirinden ayrılamaz ve ayrılmamalıdır.', 'Rosalind Franklin'],
    ['Ayaklarına değil, yıldızlara bak.', 'Stephen Hawking'],
  ];
  // Motivasyon cümleleri ile alıntılar sırayla karışır; alıntının yazarı " — " ile ayrılır
  const QUOTES = [];
  for (let i = 0; i < Math.max(MOTTOS.length, SAYINGS.length); i++) {
    if (SAYINGS[i]) QUOTES.push(SAYINGS[i][0] + ' — ' + SAYINGS[i][1]);
    if (MOTTOS[i]) QUOTES.push(MOTTOS[i]);
  }

  // ---------- kişisel program (yapay zekâ + kullanıcı) ----------
  const SUBJ_CLASS = { mat: 'mat', pro: 'mat', geo: 'geo', fiz: 'fiz', kim: 'kim', bio: 'bio', tur: 'tyt', par: 'tyt', edb: 'tyt', tar: 'sos', cog: 'sos', fel: 'sos', din: 'sos', dil: 'geo', gen: 'rut', fen: 'kim', ink: 'sos', ing: 'geo', vat: 'sos', gun: 'sos' };
  const SUBJ_STAT = { mat: 'mat', pro: 'mat', geo: 'geo', fiz: 'fiz', kim: 'kim', bio: 'bio', tur: 'tur', par: 'tur', edb: 'tur', tar: 'sos', cog: 'sos', fel: 'sos', din: 'sos', dil: 'ing', gen: 'mix', fen: 'fen', ink: 'sos', ing: 'ing', vat: 'sos', gun: 'sos' };
  const norm = s => String(s || '').toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]+/g, ' ').trim();
  const ytSearch = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q.replace(/\s+/g, ' ').trim());
  function findKnown(lists, topic) {
    const t = norm(topic);
    if (!t) return null;
    for (const l of lists || []) {
      const q = QUEUES[QUEUE_OF_LIST[l]] || [];
      const hit = q.find(x => x[0] && x[1] === l && !x[4] && (norm(x[2]).startsWith(t) || norm(x[2]).includes(t))) || q.find(x => x[0] && x[1] === l && !x[4] && t.includes(norm(x[2].split(' – ')[0].replace(/\s+\d+$/, ''))));
      if (hit) return `https://www.youtube.com/watch?v=${hit[0]}&list=${LISTS[l].id}`;
    }
    return null;
  }
  // ---------- saat ve mola düzeni (kullanıcı düzenler) ----------
  // Kural kapsamı: 'all' (her gün), 'wd0'..'wd6' (haftanın o günü), 'YYYY-MM-DD' (yalnızca o gün). Öncelik: gün > haftanın günü > her gün.
  const blockId = b => (b.brk ? 'brk' : b.key) + '@' + (b.time || '');
  const okTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');
  const okScope = x => x === 'all' || /^wd[0-6]$/.test(x || '') || /^\d{4}-\d{2}-\d{2}$/.test(x || '');
  function normLayout(l) {
    const e = { rules: [], breaks: [] };
    if (!l || typeof l !== 'object') return e;
    e.rules = (Array.isArray(l.rules) ? l.rules : []).filter(r => r && okScope(r.scope) && typeof r.match === 'string').slice(-800)
      .map(r => ({ scope: r.scope, match: r.match.slice(0, 80), time: okTime(r.time) ? r.time : undefined, title: r.title ? String(r.title).slice(0, 60) : undefined, off: r.off ? true : undefined }));
    e.breaks = (Array.isArray(l.breaks) ? l.breaks : []).filter(b => b && okScope(b.scope) && okTime(b.time)).slice(-300)
      .map(b => ({ id: String(b.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 16) || Math.random().toString(36).slice(2, 8), scope: b.scope, time: b.time, title: String(b.title || 'Mola').slice(0, 60) }));
    return e;
  }
  function applyLayout(d, blocks, layout) {
    const wd = 'wd' + dow(d);
    const rules = layout.rules;
    const pick = id => rules.length ? (rules.find(r => r.scope === d && r.match === id) || rules.find(r => r.scope === wd && r.match === id) || rules.find(r => r.scope === 'all' && r.match === id)) : null;
    const out = [];
    for (const b of blocks) {
      const id = blockId(b), r = pick(id);
      if (r && r.off && b.brk) continue;
      out.push(Object.assign({}, b, { lid: id, time0: b.time, title0: b.title }, r && r.time ? { time: r.time } : null, r && r.title ? { title: r.title } : null));
    }
    for (const x of layout.breaks) if (x.scope === 'all' || x.scope === d || x.scope === wd) {
      const id = 'add' + x.id + '@', r = pick(id);
      if (r && r.off) continue;
      out.push({ brk: true, time: (r && r.time) || x.time, title: (r && r.title) || x.title, lid: id, addId: x.id, addScope: x.scope, time0: x.time, title0: x.title });
    }
    return out.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }

  // ---------- kitaplık: soru görevlerine kullanıcının kendi kitabını yaz ----------
  const hashStr = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  const topicShort = t => String(t || '').split(' – ')[0].split(': ')[0].replace(/\s+\d+$/, '').replace(/\s*\((kitaptan|\d+\/\d+)\)$/, '').trim();
  function bookify(days, library) {
    const books = ((library && library.books) || []).filter(b => b && b.title && b.inPlan !== false);
    if (!books.length) return;
    const by = {};
    for (const b of books) { const k = SUBJ_STAT[b.subject] || 'mix'; (by[k] = by[k] || []).push(b); }
    const LV = { mat: 'Matematik', geo: 'Geometri', fiz: 'Fizik', kim: 'Kimya', bio: 'Biyoloji', tur: 'Türkçe', sos: 'Sosyal' };
    for (const day of days) for (const blk of day.blocks) {
      if (blk.brk || !blk.tasks || !blk.tasks.some(t => t.kind === 'soru')) continue;
      const hay = (blk.tag || '') + ' ' + (blk.lvl || '') + ' ' + (blk.title || '');
      const lvl = /AYT/.test(hay) && !/TYT/.test(hay) ? 'AYT' : /TYT/.test(hay) && !/AYT/.test(hay) ? 'TYT' : '';
      const firstVid = blk.tasks.find(t => (t.kind === 'video' || t.kind === 'book') && !t.opt);
      const topic = topicShort(blk.topic && !blk.own ? blk.topic : firstVid ? firstVid.title : (blk.own ? blk.topic : ''));
      blk.tasks = blk.tasks.map((t, i) => {
        if (t.kind !== 'soru' || t.bookId) return t;
        let cand = by[t.subj] || [];
        if (!cand.length) return t;
        if (lvl) { const m = cand.filter(b => !b.level || b.level === 'Genel' || b.level === 'TYT-AYT' || b.level === lvl); if (!m.length) return t; cand = m; }
        const w = norm(t.title).split(' ')[0];
        if (w && w !== 'soru') { const m = cand.filter(b => norm(b.title).includes(w.slice(0, 6))); if (m.length) cand = m; else if (w === 'paragraf' || w === 'problem') return t; }
        const bk = cand[hashStr(day.date + (blk.key || '') + i) % cand.length];
        const generic = /^soru çözümü$/i.test(t.title);
        const title = (generic ? (topic ? topic + ' soruları' : (LV[t.subj] || 'Karma') + ' soruları') : t.title.replace(/^Devreden: /, '')) + ' — ' + bk.title;
        return Object.assign({}, t, { title, sub: 'Kitaplığından' + (bk.publisher ? ' · ' + bk.publisher : '') + (bk.kind ? ' · ' + bk.kind : ''), bookId: bk.id });
      });
    }
  }

  function normProgram(p, today) {
    const e = { v: 2, name: '', start: today, template: { enabled: false }, restWeekdays: [], tracks: [], exams: [], oneoffs: {}, layout: normLayout(null), ready: '' };
    if (!p || typeof p !== 'object') return e;
    return {
      v: 2, name: p.name || '', start: p.start || today, template: { enabled: !!(p.template && p.template.enabled) },
      restWeekdays: p.restWeekdays || [], tracks: Array.isArray(p.tracks) ? p.tracks : [], exams: Array.isArray(p.exams) ? p.exams : [],
      oneoffs: p.oneoffs && typeof p.oneoffs === 'object' ? p.oneoffs : {}, layout: normLayout(p.layout), ready: typeof p.ready === 'string' ? p.ready : '',
    };
  }
  function expandVideoTrack(t, occ, push) {
    const vids = (t.videos || []).filter(v => v && v.v);
    const N = occ.length, V = vids.length;
    if (!N || !V) return;
    const per = Math.max(1, Number(t.perDay) || Math.ceil(V / N));
    const chunks = occ.map(() => []);
    if (per * N >= V) vids.forEach((v, i) => chunks[Math.floor(i / per)].push(v));
    else vids.forEach((v, i) => chunks[Math.floor(i * N / V)].push(v));
    const cls = SUBJ_CLASS[t.subject] || 'rut';
    occ.forEach((d, k) => {
      if (!chunks[k].length) return;
      const tasks = chunks[k].map(v => ({ key: 'uv:' + t.id + ':' + v.v, kind: 'video', title: v.title || 'Video', min: Math.max(1, Number(v.min) || 15), subj: SUBJ_STAT[t.subject] || 'mix', sub: (t.channel || t.title) + ' · Videolarım', carry: true,
        url: 'https://www.youtube.com/watch?v=' + v.v + (t.listId ? '&list=' + t.listId : '') }));
      if (t.questions) tasks.push({ key: 's:' + d + ':tr-' + t.id + ':0', kind: 'soru', title: 'Videodan sonra soru çözümü', target: t.questions, sub: t.source || 'Konu testi', perQ: 1.5, subj: SUBJ_STAT[t.subject] || 'mix', carry: true });
      push(d, { key: 'tr-' + t.id, time: t.time, title: t.title, cls, tasks, lvl: 'Video', topic: [...new Set(chunks[k].map(v => topicShort(v.topic || v.title)))].slice(0, 4).join(' · '), own: true });
    });
  }
  function expandTrack(t, push, lastStudy) {
    const to = t.to > lastStudy ? lastStudy : t.to;
    const occ = [];
    for (let d = t.from; d <= to; d = addDays(d, 1)) if ((t.weekdays || []).includes(dow(d))) occ.push(d);
    if (t.videos) return expandVideoTrack(t, occ, push);
    const topics = t.topics || [];
    const N = occ.length, L = topics.length;
    const sess = occ.map(() => []);
    if (L && N) {
      if (topics.some(x => x.sessions)) {
        let k = 0;
        topics.forEach((tp, ti) => { const n = tp.sessions || 1; for (let j = 0; j < n && k < N; j++, k++) sess[k].push({ ti, j, n }); });
      } else {
        for (let k = 0; k < N; k++) {
          const a = Math.floor(k * L / N), b = Math.max(a + 1, Math.floor((k + 1) * L / N));
          for (let ti = a; ti < b && ti < L; ti++) sess[k].push({ ti });
        }
        // bir konu birden fazla oturuma yayıldıysa kaçıncı oturum olduğunu yaz
        const cnt = {}, seen = {};
        sess.forEach(s => s.forEach(x => { cnt[x.ti] = (cnt[x.ti] || 0) + 1; }));
        sess.forEach(s => s.forEach(x => { seen[x.ti] = (seen[x.ti] || 0) + 1; x.j = seen[x.ti] - 1; x.n = cnt[x.ti]; }));
      }
    }
    const cls = SUBJ_CLASS[t.subject] || 'rut';
    occ.forEach((d, k) => {
      const parts = sess[k];
      const tasks = [];
      const videoMin = t.questions ? Math.max(10, Math.round(t.minutes * 0.45)) : t.minutes;
      parts.forEach((x, i) => {
        const tp = topics[x.ti];
        const known = t.lists ? findKnown(t.lists, tp.name) : null;
        const part = x.n > 1 ? ` (${x.j + 1}/${x.n})` : '';
        if (t.bookId) { tasks.push({ key: `tk:${t.id}:${d}:${i}`, kind: 'task', title: `${tp.name}${part} — ${t.title}`, min: Math.round(videoMin / parts.length), carry: true, url: null, sub: 'Kitaplığından: konu özetini oku, konu testlerini sırayla çöz' }); return; }
        tasks.push({ key: `tk:${t.id}:${d}:${i}`, kind: 'task', title: tp.name + part, min: Math.round(videoMin / parts.length), carry: true,
          url: known || ytSearch(`${t.teacher || ''} ${t.title} ${tp.name}`),
          sub: known ? `Konu videosu · ${t.teacher}` : `YouTube’da ara${t.teacher ? ' · ' + t.teacher : ''}` });
      });
      if (!parts.length) tasks.push({ key: `tk:${t.id}:${d}:r`, kind: 'task', title: L ? 'Tekrar: geçmiş konulardan karma çalışma' : (t.note || `${t.title} çalışması`), min: videoMin, carry: false,
        url: !L && t.teacher ? ytSearch(`${t.teacher} ${t.title}`) : null, sub: L ? 'Yanlış defterini ve özetleri oku' : (t.teacher ? `Önerilen hoca: ${t.teacher}` : '') });
      if (t.questions) tasks.push({ key: `s:${d}:tr-${t.id}:0`, kind: 'soru', title: t.bookId && parts.length ? topics[parts[0].ti].name + ' soruları — ' + t.title : 'Soru çözümü', bookId: t.bookId || undefined, target: t.questions, sub: t.source || 'Soru bankası', perQ: Math.max(0.6, (t.minutes - videoMin) / t.questions), subj: SUBJ_STAT[t.subject] || 'mix', carry: true });
      push(d, { key: 'tr-' + t.id, time: t.time, title: t.title, cls, tasks, lvl: t.teacher || '', topic: parts.map(x => topics[x.ti].name).join(' · ') || (t.note || ''), own: true });
    });
  }
  function expandExam(x, push, lastStudy) {
    const to = x.to > lastStudy ? lastStudy : x.to;
    for (let d = x.from; d <= to; d = addDays(d, 1)) {
      if (dow(d) !== x.weekday) continue;
      const genel = x.kind !== 'BRANS';
      push(d, { key: 'ex-' + x.id, time: x.time, title: x.title, cls: 'den', tag: genel ? x.kind + ' Deneme' : 'Branş', lvl: genel ? x.kind : 'Branş', own: true,
        topic: genel ? `Sınav saatinde, süre tutarak çöz; bitince netlerini “${x.kind} Denemeler” sayfasına gir.` : '',
        tasks: [
          { key: genel ? `d:${d}:${x.kind.toLowerCase()}` : `d:${d}:br-${x.id}`, kind: 'deneme', title: x.title, target: x.questions, min: x.minutes, sub: x.source || 'Tek oturum, optik formla', exam: genel ? x.kind : null, carry: true },
          { key: `k:${d}:an-${x.id}`, kind: 'task', title: 'Deneme analizi: yanlış ve boşları konu konu ayır', min: genel ? 60 : 25, sub: 'Hata türünü (bilgi, işlem, dikkat, süre) not et', carry: false },
        ] });
    }
  }
  function oneoffBlock(d, b) {
    const subj = b.subject || 'gen';
    return { key: 'o-' + b.id, time: b.time || '18:00', title: b.title, cls: SUBJ_CLASS[subj] || 'rut', lvl: 'Ek', own: true,
      tasks: (b.tasks || []).map((x, i) => x.kind === 'soru'
        ? { key: `o:${b.id}:${i}`, kind: 'soru', title: x.title, target: x.questions || 10, perQ: 1.5, subj: SUBJ_STAT[subj] || 'mix', sub: 'Ek görev', carry: true }
        : { key: `o:${b.id}:${i}`, kind: 'task', title: x.title, min: x.minutes || 0, carry: true,
            url: x.kind === 'video' ? ytSearch(`${x.teacher || ''} ${x.topic || x.title}`) : null, sub: x.kind === 'video' ? `YouTube’da ara${x.teacher ? ' · ' + x.teacher : ''}` : 'Ek görev' }) };
  }
  function examDayBlocks(d, isT, kind) {
    if (kind && kind !== 'yks') {
      const E = EXAMS[kind], ses = sessionOf(kind, d);
      return [{ key: 'sinav', time: (ses && ses.time) || '10:15', title: (ses ? ses.label : E.name) + ' sınavı', cls: 'den', tasks: [{ key: `k:${d}:sinav`, kind: 'task', title: `${E.name} sınav günü`, min: 0, sub: 'Kimliğini ve sınav giriş belgeni unutma. Kolaydan zora git. Başarılar!', carry: false }] }];
    }
    return [
      { key: 'sinav', time: '10:15', title: isT ? 'TYT – YKS 1. oturum' : 'AYT – YKS 2. oturum', cls: 'den', tasks: [{ key: `k:${d}:sinav`, kind: 'task', title: isT ? 'TYT sınavı (165 dk)' : 'AYT sınavı (180 dk)', min: isT ? 165 : 180, sub: 'Kolaydan zora git, işaretlemeyi bölüm sonlarında yap. Başarılar!', carry: false }] },
    ];
  }
  function buildPlan(programIn, settingsIn, profileIn, today, library) {
    const s = Object.assign({}, DEFAULTS, settingsIn || {});
    const program = normProgram(programIn, today);
    const kind = examKind(profileIn), isY = kind === 'yks';
    const exam = s.examDate, ayt = isY ? addDays(exam, 1) : exam, lastStudy = addDays(exam, -1);
    const tpl = program.template.enabled && isY ? generate(s, profileIn) : null;
    let start = program.start && program.start < today ? program.start : today;
    if (tpl && tpl.start < start) start = tpl.start;
    for (const t of program.tracks) if (t.from && t.from < start) start = t.from;
    for (const d of Object.keys(program.oneoffs)) if ((program.oneoffs[d] || []).length && d < start) start = d;
    if (start > exam) start = exam;
    const own = {};
    const push = (d, b) => { (own[d] = own[d] || []).push(b); };
    for (const t of program.tracks) expandTrack(t, push, lastStudy);
    for (const x of program.exams) expandExam(x, push, lastStudy);
    for (const [d, list] of Object.entries(program.oneoffs)) for (const b of list || []) push(d, oneoffBlock(d, b));
    const w0 = mondayOf(start);
    const hasOwn = program.tracks.length > 0 || program.exams.length > 0;
    const days = [];
    for (let d = start; d <= ayt; d = addDays(d, 1)) {
      const td = tpl && tpl.byDate[d] !== undefined ? tpl.days[tpl.byDate[d]] : null;
      let blocks = td ? td.blocks.slice() : [];
      if (!td && (d === exam || d === ayt)) blocks = blocks.concat(examDayBlocks(d, d === exam, kind));
      const mine = own[d] || [];
      if (mine.length) {
        const keys = new Set(blocks.flatMap(b => (b.tasks || []).map(t => t.key)));
        for (const b of mine) for (const t of b.tasks) if (keys.has(t.key)) t.key += ':2';
        blocks = blocks.concat(mine).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      }
      const ph = td ? { n: td.phase, name: td.phaseName } : d >= exam ? { n: 5, name: 'Sınav' } : (hasOwn || mine.length) ? { n: 1, name: program.name || 'Kişisel program' } : { n: 0, name: 'Program boş' };
      const ownTag = (mine.find(b => b.tag) || {}).tag;
      blocks = applyLayout(d, blocks, program.layout);
      days.push({ date: d, phase: ph.n, phaseName: ph.name, sunday: dow(d) === 0, w: Math.floor(diffDays(w0, d) / 7) + 1, blocks, tag: td && td.tag ? td.tag : ownTag || (d === exam ? (isY ? 'TYT' : EXAMS[kind].name) + ' Sınavı' : d === ayt ? 'AYT Sınavı' : '') });
    }
    const phases = tpl ? tpl.phases : [{ n: 1, name: program.name || 'Kişisel program', from: start, to: lastStudy }, { n: 5, name: 'Sınav', from: exam, to: ayt }];
    bookify(days, library);
    const byDate = Object.fromEntries(days.map((x, i) => [x.date, i]));
    return { days, byDate, phases, settings: s, exam, ayt, lastStudy, start, template: !!tpl, program, kind, empty: !tpl && !hasOwn && !Object.values(program.oneoffs).some(l => (l || []).length) };
  }

  window.YKS = Object.assign(window.YKS || {}, {
    buildPlan, normProgram, normLayout, blockId, topicShort, hashStr, ytSearch, SUBJ_CLASS, SUBJ_STAT, findKnown,
    LISTS, QUEUES, TOPICS, SOSYAL, SUBJ, DEFAULTS, INTENSITY, QUOTES, SAYINGS, MONTHS, WD, WD3, EXAMS, examKind, nextSession, sessionOf,
    date: { pad, addDays, dow, diffDays, mondayOf, todayISO, fmtDate, fmtShort, toUTC },
    generate, emptyProgress, normalizeProgress, dayTasks, planTasks, isComplete, solvedOf, dayStats, processCarry, doneBaseSet, completeBaseSet, countable,
  });
})();
