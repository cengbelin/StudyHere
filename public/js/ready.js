/* StudyHere hazır programları: YKS (TYT + AYT Sayısal, Eşit Ağırlık, Sözel, Dil), LGS, YDS, ALES ve KPSS için basit günlük düzen.
   Her program "ders izleri" (tracks) üretir; konular sınava kadar günlere dağıtılır, haftalık görünümde konu adları görünür. */
(function () {
  'use strict';
  const Y = window.YKS;
  const { addDays, diffDays } = Y.date;
  const names = k => (Y.TOPICS[k] || []).map(t => t.name);
  const LISTS_FOR = { fiz: ['fiz'], kim: ['tytkim', 'aytkim'], bio: ['tytbio', 'aytbio'], tytfen: ['tytkim', 'tytbio'] };
  const listsOf = k => LISTS_FOR[k] || ((Y.TOPICS[k] || [])[0] || {}).lists || null;
  const mix = (...arrs) => { const out = [], idx = arrs.map(() => 0); let left = arrs.reduce((a, x) => a + x.length, 0); while (left) arrs.forEach((a, i) => { if (idx[i] < a.length) { out.push(a[idx[i]++]); left--; } }); return out; };

  // Yeni konu listeleri (AYT sözel, eşit ağırlık ve YDT)
  const TOPICS = {
    tytmat: names('tytmat'), aytmat: names('aytmat'), geo: names('geo'), tur: names('tur'),
    tytfiz: names('tytfiz'), aytfiz: names('aytfiz'), tytkim: names('tytkim'), aytkim: names('aytkim'), tytbio: names('tytbio'), aytbio: names('aytbio'),
    sos: names('sos').map(n => n.replace(/^([^–]+?) – (.+)$/, '$2 ($1)')),
    edb: ['Güzel Sanatlar ve Edebiyat', 'Şiir Bilgisi: nazım birimi, ölçü, uyak, redif', 'Söz Sanatları', 'Olay Çevresinde Oluşan Metinler (hikâye, roman, tiyatro)', 'Öğretici Metinler (makale, deneme, fıkra, sohbet)', 'İslamiyet Öncesi Türk Edebiyatı', 'Geçiş Dönemi Eserleri', 'Halk Edebiyatı', 'Divan Edebiyatı: nazım şekilleri', 'Divan Edebiyatı: şairler ve eserler', 'Tanzimat Edebiyatı 1. Dönem', 'Tanzimat Edebiyatı 2. Dönem', 'Servet-i Fünun ve Fecr-i Ati', 'Millî Edebiyat', 'Cumhuriyet Dönemi Şiiri', 'Cumhuriyet Dönemi Roman ve Hikâye', 'Cumhuriyet Dönemi Tiyatro', 'Edebî Akımlar', 'Dünya Edebiyatı'],
    tar1: ['Tarih Bilimi', 'Uygarlığın Doğuşu ve İlk Uygarlıklar', 'İlk Türk Devletleri', 'İslam Tarihi ve Uygarlığı', 'Türk-İslam Devletleri', 'Türkiye Tarihi (Selçuklu)', 'Beylikten Devlete Osmanlı', 'Dünya Gücü Osmanlı', 'Arayış Yılları (XVII. yüzyıl)', 'Avrupa ve Osmanlı (XVIII. yüzyıl)', 'En Uzun Yüzyıl (1800–1922)', '1881’den 1919’a Mustafa Kemal', 'Millî Mücadele’nin Hazırlık Dönemi', 'Kurtuluş Savaşı’nda Cepheler', 'Türk İnkılabı', 'Atatürkçülük ve Atatürk İlkeleri', 'Atatürk Dönemi Türk Dış Politikası'],
    tar2: ['XX. Yüzyıl Başlarında Dünya', 'II. Dünya Savaşı', 'Soğuk Savaş Dönemi', 'Yumuşama Dönemi ve Sonrası', 'Küreselleşen Dünya', 'Türklerde Devlet Teşkilatı', 'Türklerde Toplum Yapısı', 'Türklerde Hukuk', 'Türklerde Ekonomi', 'Türklerde Eğitim', 'Türklerde Sanat'],
    cog1: ['Ekosistemlerin İşleyişi', 'Nüfus Politikaları', 'Türkiye’de Nüfus ve Yerleşme', 'Ekonomik Faaliyetler ve Doğal Kaynaklar', 'Türkiye’de Tarım ve Hayvancılık', 'Madenler ve Enerji Kaynakları', 'Türkiye’de Sanayi', 'Ulaşım, Ticaret ve Turizm', 'Bölgesel Kalkınma Projeleri', 'Küresel Ortam: Bölgeler ve Ülkeler', 'Çevre ve Toplum'],
    cog2: ['Biyoçeşitlilik', 'Ekosistem ve Madde Döngüleri', 'Şehirlerin Fonksiyonları', 'Türkiye’nin İşlevsel Bölgeleri', 'Kültür Bölgeleri ve Türk Kültürü', 'Jeopolitik Konum', 'Ülkeler Arası Etkileşim', 'Doğal Kaynaklar ve Çevre Sorunları', 'Küresel ve Bölgesel Örgütler'],
    fel2: ['Psikoloji Bilimini Tanıyalım', 'Psikolojinin Temel Süreçleri', 'Öğrenme, Bellek, Düşünme', 'Ruh Sağlığının Temelleri', 'Sosyolojiye Giriş', 'Birey ve Toplum', 'Toplumsal Yapı ve Değişme', 'Toplumsal Kurumlar', 'Mantığa Giriş', 'Klasik Mantık', 'Mantık ve Dil', 'Sembolik Mantık', '20. Yüzyıl Felsefesi'],
    din: ['Dünya ve Ahiret', 'Kur’an’a Göre Hz. Muhammed', 'Kur’an’da Bazı Kavramlar', 'İnançla İlgili Meseleler', 'Yahudilik ve Hristiyanlık', 'İslam ve Bilim', 'Anadolu’da İslam', 'İslam Düşüncesinde Tasavvufi Yorumlar', 'Güncel Dinî Meseleler', 'Hint ve Çin Dinleri'],
    ydt: ['Tenses', 'Modals', 'Passive Voice', 'If Clauses ve Wish', 'Noun Clauses', 'Relative Clauses', 'Adverbial Clauses', 'Gerunds ve Infinitives', 'Conjunctions ve Transitions', 'Prepositions', 'Phrasal Verbs', 'Vocabulary: sıfat ve zarflar', 'Vocabulary: isim ve fiiller', 'Cloze Test', 'Sentence Completion', 'Çeviri: İngilizce → Türkçe', 'Çeviri: Türkçe → İngilizce', 'Reading Comprehension', 'Dialogue Completion', 'Paragraph Completion', 'Irrelevant Sentence', 'Restatement'],
  };
  // LGS (8. sınıf), ALES ve KPSS GY-GK konuları
  Object.assign(TOPICS, {
    lgstur: ['Fiilimsiler', 'Cümlenin Ögeleri', 'Sözcükte Anlam', 'Cümlede Anlam', 'Paragrafta Anlam', 'Söz Sanatları', 'Yazım Kuralları', 'Noktalama İşaretleri', 'Metin Türleri', 'Cümle Türleri', 'Fiilde Çatı', 'Anlatım Bozuklukları', 'Sözel Mantık ve Görsel Okuma'],
    lgsmat: ['Çarpanlar ve Katlar', 'Üslü İfadeler', 'Kareköklü İfadeler', 'Veri Analizi', 'Basit Olayların Olma Olasılığı', 'Cebirsel İfadeler ve Özdeşlikler', 'Doğrusal Denklemler', 'Eşitsizlikler', 'Üçgenler', 'Eşlik ve Benzerlik', 'Dönüşüm Geometrisi', 'Geometrik Cisimler'],
    lgsfen: ['Mevsimler ve İklim', 'DNA ve Genetik Kod', 'Basınç', 'Madde ve Endüstri', 'Basit Makineler', 'Enerji Dönüşümleri ve Çevre Bilimi', 'Elektrik Yükleri ve Elektrik Enerjisi'],
    lgsink: ['Bir Kahraman Doğuyor', 'Millî Uyanış: Bağımsızlık Yolunda Atılan Adımlar', 'Millî Bir Destan: Ya İstiklal Ya Ölüm!', 'Atatürkçülük ve Çağdaşlaşan Türkiye', 'Demokratikleşme Çabaları', 'Atatürk Dönemi Türk Dış Politikası', 'Atatürk’ün Ölümü ve Sonrası'],
    lgsdin: ['Kader İnancı', 'Zekât ve Sadaka', 'Din ve Hayat', 'Hz. Muhammed’in Örnekliği', 'Kur’an-ı Kerim ve Özellikleri'],
    lgsing: ['Friendship', 'Teen Life', 'In the Kitchen', 'On the Phone', 'The Internet', 'Adventures', 'Tourism', 'Chores', 'Science', 'Natural Forces'],
    alessay: ['Temel Kavramlar ve Sayılar', 'Sayı Basamakları', 'Bölme ve Bölünebilme', 'EBOB-EKOK', 'Rasyonel ve Ondalık Sayılar', 'Basit Eşitsizlikler ve Mutlak Değer', 'Üslü ve Köklü Sayılar', 'Çarpanlara Ayırma', 'Oran-Orantı', 'Denklem Çözme', 'Sayı ve Kesir Problemleri', 'Yaş ve İşçi Problemleri', 'Yüzde, Kâr-Zarar ve Faiz', 'Karışım Problemleri', 'Hareket Problemleri', 'Kümeler', 'Fonksiyonlar', 'Permütasyon, Kombinasyon ve Olasılık', 'Sayısal Mantık', 'Tablo ve Grafik Yorumlama'],
    alesgeo: ['Doğruda ve Üçgende Açılar', 'Üçgende Alan ve Benzerlik', 'Dik Üçgen ve Pisagor', 'Çokgenler ve Dörtgenler', 'Çember ve Daire', 'Analitik Geometri', 'Katı Cisimler'],
    alessoz: ['Sözcükte Anlam', 'Cümlede Anlam', 'Paragraf: Ana Düşünce ve Konu', 'Paragraf: Yardımcı Düşünce', 'Paragraf Tamamlama ve Akış', 'Cümle Sıralama', 'Okuduğunu Anlama', 'Sözel Mantık'],
    kpsstur: ['Sözcükte Anlam', 'Cümlede Anlam', 'Paragraf', 'Ses Bilgisi', 'Yapı Bilgisi', 'Sözcük Türleri', 'Cümlenin Ögeleri', 'Cümle Türleri', 'Yazım Kuralları', 'Noktalama İşaretleri', 'Anlatım Bozuklukları', 'Sözel Mantık'],
    kpssmat: ['Temel Kavramlar', 'Sayı Basamakları', 'Bölme ve Bölünebilme', 'EBOB-EKOK', 'Rasyonel Sayılar', 'Üslü ve Köklü Sayılar', 'Çarpanlara Ayırma', 'Oran-Orantı', 'Denklemler', 'Sayı, Kesir ve Yaş Problemleri', 'İşçi ve Hareket Problemleri', 'Yüzde, Kâr-Zarar ve Karışım', 'Kümeler ve Fonksiyonlar', 'Permütasyon, Kombinasyon ve Olasılık', 'Sayısal Mantık', 'Geometri: Açılar ve Üçgenler', 'Geometri: Dörtgenler ve Çember', 'Analitik Geometri'],
    kpsstar: ['İslamiyet Öncesi Türk Tarihi', 'İlk Türk-İslam Devletleri', 'Osmanlı Devleti Kuruluş ve Yükselme', 'Osmanlı Duraklama, Gerileme ve Dağılma', 'Osmanlı Kültür ve Medeniyeti', 'XX. Yüzyıl Başlarında Osmanlı Devleti', 'Millî Mücadele’nin Hazırlık Dönemi', 'Kurtuluş Savaşı ve Antlaşmalar', 'Atatürk İlke ve İnkılapları', 'Atatürk Dönemi İç ve Dış Politika', 'Çağdaş Türk ve Dünya Tarihi'],
    kpsscog: ['Türkiye’nin Coğrafi Konumu', 'Yer Şekilleri', 'İklim ve Bitki Örtüsü', 'Nüfus ve Yerleşme', 'Tarım ve Hayvancılık', 'Madenler ve Enerji Kaynakları', 'Sanayi', 'Ulaşım, Ticaret ve Turizm', 'Bölgesel Coğrafya ve Çevre'],
    kpssvat: ['Hukukun Temel Kavramları', 'Devlet Biçimleri ve Demokrasi', 'Anayasa Hukuku ve 1982 Anayasası', 'Temel Hak ve Özgürlükler', 'Yasama', 'Yürütme', 'Yargı', 'İdare Hukuku'],
  });
  TOPICS.tytfen = mix(TOPICS.tytfiz, TOPICS.tytkim, TOPICS.tytbio);
  TOPICS.fiz = TOPICS.tytfiz.concat(TOPICS.aytfiz);
  TOPICS.kim = TOPICS.tytkim.concat(TOPICS.aytkim);
  TOPICS.bio = TOPICS.tytbio.concat(TOPICS.aytbio);

  // [kimlik, ders, başlık, konu listesi, günler, saat, dakika, soru, hoca, liste]
  const PAR = ['par', 'par', 'Paragraf', null, [1, 2, 3, 4, 5, 6], '16:30', 25, 20, 'Aker Kartal', null, 'Günlük paragraf: 20 soru, süre tutarak'];
  const PROGRAMS = {
    say: {
      exam: 'yks', name: 'TYT + AYT Sayısal', short: 'Sayısal', field: 'Sayısal', color: 'mat',
      desc: 'Matematik ağırlıklı; fizik, kimya ve biyoloji haftada ikişer gün. Her gün paragraf, pazar TYT denemesi.',
      tracks: [PAR,
        ['tm', 'mat', 'TYT Matematik', 'tytmat', [1, 3, 5], '17:00', 60, 25, 'Eyüp Boncuk (3D)'],
        ['am', 'mat', 'AYT Matematik', 'aytmat', [2, 4, 6], '17:00', 60, 20, 'Eyüp Boncuk (3D)'],
        ['ge', 'geo', 'Geometri', 'geo', [1, 4], '18:15', 45, 15, 'Kenan Kara ile Geometri'],
        ['fz', 'fiz', 'Fizik', 'fiz', [2, 5], '18:15', 50, 15, 'Özcan Aykın'],
        ['bi', 'bio', 'Biyoloji', 'bio', [3, 6], '18:15', 45, 15, 'Dr. Biyoloji'],
        ['ki', 'kim', 'Kimya', 'kim', [1, 4], '19:15', 45, 15, 'Görkem Şahin'],
        ['tu', 'tur', 'Türkçe', 'tur', [2, 5], '19:15', 40, 20, 'Aker Kartal'],
        ['ss', 'tar', 'TYT Sosyal', 'sos', [3, 6], '19:15', 35, 15, 'Sosyal Hocam']],
      exams: [['TYT', 0, '10:15', 0], ['AYT', 6, '10:15', 120]],
    },
    ea: {
      exam: 'yks', name: 'TYT + AYT Eşit Ağırlık', short: 'Eşit Ağırlık', field: 'Eşit Ağırlık', color: 'tyt',
      desc: 'Matematik, edebiyat, Tarih-1 ve Coğrafya-1 dengeli; TYT fen ve sosyal de haftada bir-iki gün.',
      tracks: [PAR,
        ['tm', 'mat', 'TYT Matematik', 'tytmat', [1, 3, 5], '17:00', 60, 25, 'Eyüp Boncuk (3D)'],
        ['am', 'mat', 'AYT Matematik', 'aytmat', [2, 4, 6], '17:00', 60, 20, 'Eyüp Boncuk (3D)'],
        ['ed', 'edb', 'Edebiyat', 'edb', [1, 4], '18:15', 50, 20, 'Tonguç Akademi'],
        ['ge', 'geo', 'Geometri', 'geo', [2, 5], '18:15', 45, 15, 'Kenan Kara ile Geometri'],
        ['t1', 'tar', 'Tarih-1', 'tar1', [3, 6], '18:15', 45, 15, 'KR Akademi – Burak Ünsur'],
        ['c1', 'cog', 'Coğrafya-1', 'cog1', [1, 4], '19:15', 40, 15, 'Yavuz Tuna'],
        ['tu', 'tur', 'Türkçe', 'tur', [2, 5], '19:15', 40, 20, 'Aker Kartal'],
        ['tf', 'gen', 'TYT Fen', 'tytfen', [3], '19:15', 40, 15, 'Tonguç Akademi'],
        ['ss', 'tar', 'TYT Sosyal', 'sos', [6], '19:15', 35, 15, 'Sosyal Hocam']],
      exams: [['TYT', 0, '10:15', 0], ['AYT', 6, '10:15', 120]],
    },
    soz: {
      exam: 'yks', name: 'TYT + AYT Sözel', short: 'Sözel', field: 'Sözel', color: 'sos',
      desc: 'Edebiyat, Tarih-1/2, Coğrafya-1/2, felsefe grubu ve din; TYT matematik haftada üç gün.',
      tracks: [PAR,
        ['tm', 'mat', 'TYT Matematik', 'tytmat', [1, 3, 5], '17:00', 55, 20, 'Eyüp Boncuk (3D)'],
        ['ed', 'edb', 'Edebiyat', 'edb', [2, 4, 6], '17:00', 55, 20, 'Tonguç Akademi'],
        ['t1', 'tar', 'Tarih-1', 'tar1', [1, 4], '18:15', 45, 15, 'KR Akademi – Burak Ünsur'],
        ['c1', 'cog', 'Coğrafya-1', 'cog1', [2, 5], '18:15', 45, 15, 'Yavuz Tuna'],
        ['fg', 'fel', 'Felsefe grubu', 'fel2', [3, 6], '18:15', 40, 15, 'Sosyal Hocam'],
        ['tu', 'tur', 'Türkçe', 'tur', [1, 4], '19:15', 40, 20, 'Aker Kartal'],
        ['t2', 'tar', 'Tarih-2', 'tar2', [2], '19:15', 40, 15, 'Sadettin Akyayla (Benim Hocam)'],
        ['dn', 'din', 'Din Kültürü', 'din', [3], '19:15', 35, 15, 'Sosyal Hocam'],
        ['c2', 'cog', 'Coğrafya-2', 'cog2', [5], '19:15', 40, 15, 'Bayram Meral (Benim Hocam)'],
        ['tf', 'gen', 'TYT Fen', 'tytfen', [6], '19:15', 40, 15, 'Tonguç Akademi']],
      exams: [['TYT', 0, '10:15', 0], ['AYT', 6, '10:15', 120]],
    },
    dil: {
      exam: 'yks', name: 'TYT + YDT Dil', short: 'Dil', field: 'Dil', color: 'geo',
      desc: 'Her gün YDT konu ve soru, kelime çalışması; TYT Türkçe, matematik ve sosyal dönüşümlü.',
      tracks: [PAR,
        ['yd', 'dil', 'YDT İngilizce', 'ydt', [1, 2, 3, 4, 5, 6], '17:00', 60, 30, 'Benim Hocam'],
        ['ke', 'dil', 'Kelime çalışması', null, [1, 2, 3, 4, 5, 6], '18:15', 30, 0, '', null, 'Günlük kelime: 30 yeni kelime + tekrar'],
        ['tm', 'mat', 'TYT Matematik', 'tytmat', [1, 3, 5], '19:00', 50, 20, 'Eyüp Boncuk (3D)'],
        ['tu', 'tur', 'Türkçe', 'tur', [2, 4], '19:00', 40, 20, 'Aker Kartal'],
        ['ss', 'tar', 'TYT Sosyal', 'sos', [6], '19:00', 35, 15, 'Sosyal Hocam']],
      exams: [['TYT', 0, '10:15', 0], ['BRANS', 6, '10:15', 120, 'YDT denemesi', 80, 180]],
    },
    lgs: {
      exam: 'lgs', name: 'LGS Hazırlık', short: 'LGS', color: 'mat',
      desc: 'Okuldan sonra yaklaşık 2,5 saat: her gün matematik ve paragraf, Türkçe ile fen dönüşümlü; inkılap, din ve İngilizce haftada ikişer gün. Pazar LGS denemesi.',
      tracks: [['par', 'par', 'Paragraf ve okuma', null, [1, 2, 3, 4, 5, 6], '16:30', 20, 15, '', null, 'Günlük 15 paragraf sorusu, süre tutarak'],
        ['ma', 'mat', 'LGS Matematik', 'lgsmat', [1, 2, 3, 4, 5, 6], '17:00', 50, 20, ''],
        ['tu', 'tur', 'LGS Türkçe', 'lgstur', [1, 3, 5], '18:00', 40, 20, ''],
        ['fe', 'fen', 'LGS Fen Bilimleri', 'lgsfen', [2, 4, 6], '18:00', 45, 20, ''],
        ['in', 'ink', 'T.C. İnkılap Tarihi', 'lgsink', [1, 4], '19:00', 30, 10, ''],
        ['dn', 'din', 'Din Kültürü', 'lgsdin', [2, 5], '19:00', 25, 10, ''],
        ['en', 'ing', 'LGS İngilizce', 'lgsing', [3, 6], '19:00', 30, 10, '']],
      exams: [['LGS', 0, '09:30', 0]],
    },
    yds: {
      exam: 'yds', name: 'YDS Hazırlık', short: 'YDS', color: 'geo',
      desc: 'Her gün kelime, dilbilgisi ve okuma: konu anlatımı + soru, akşam süre tutarak okuma parçası. Pazar YDS denemesi.',
      tracks: [['ke', 'dil', 'Kelime çalışması', null, [1, 2, 3, 4, 5, 6], '17:00', 30, 0, '', null, 'Günlük 30 yeni kelime + tekrar (phrasal verb dahil)'],
        ['gr', 'dil', 'YDS Dilbilgisi ve soru tipleri', 'ydt', [1, 2, 3, 4, 5, 6], '17:45', 50, 25, ''],
        ['ok', 'dil', 'Okuma parçası', null, [1, 2, 3, 4, 5, 6], '19:00', 40, 10, '', null, 'Günde 2 okuma parçası, süre tutarak']],
      exams: [['YDS', 0, '10:15', 0]],
    },
    ales: {
      exam: 'ales', name: 'ALES Hazırlık', short: 'ALES', color: 'mat',
      desc: 'Her gün sayısal konu + soru; sözel ve geometri dönüşümlü. İşten ya da dersten sonra yaklaşık 2 saat. Pazar ALES denemesi.',
      tracks: [['sy', 'mat', 'ALES Sayısal', 'alessay', [1, 2, 3, 4, 5, 6], '18:00', 60, 25, ''],
        ['sz', 'tur', 'ALES Sözel', 'alessoz', [1, 3, 5], '19:15', 40, 20, ''],
        ['ge', 'geo', 'ALES Geometri', 'alesgeo', [2, 4, 6], '19:15', 40, 15, '']],
      exams: [['ALES', 0, '10:15', 0]],
    },
    kpss: {
      exam: 'kpss', name: 'KPSS GY-GK Hazırlık', short: 'KPSS', color: 'sos',
      desc: 'Genel Yetenek (Türkçe, matematik) ve Genel Kültür (tarih, coğrafya, vatandaşlık) dengeli; her gün paragraf, cumartesi güncel bilgiler. Pazar KPSS denemesi.',
      tracks: [['par', 'par', 'Paragraf', null, [1, 2, 3, 4, 5, 6], '17:30', 25, 15, '', null, 'Günlük 15 paragraf sorusu, süre tutarak'],
        ['tu', 'tur', 'KPSS Türkçe', 'kpsstur', [1, 3, 5], '18:00', 50, 20, ''],
        ['ma', 'mat', 'KPSS Matematik', 'kpssmat', [2, 4, 6], '18:00', 50, 20, ''],
        ['ta', 'tar', 'KPSS Tarih', 'kpsstar', [1, 3, 5], '19:15', 45, 20, ''],
        ['co', 'cog', 'KPSS Coğrafya', 'kpsscog', [2, 4], '19:15', 40, 15, ''],
        ['va', 'vat', 'KPSS Vatandaşlık', 'kpssvat', [6], '19:15', 35, 15, ''],
        ['gu', 'gun', 'Güncel bilgiler', null, [6], '20:00', 20, 0, '', null, 'Haftanın güncel gelişmelerini not al']],
      exams: [['KPSS', 0, '10:15', 0]],
    },
  };

  // Programı oluştur: konu izleri sınavdan 4 hafta önce biter, son 4 hafta genel tekrar.
  function build(key, opts) {
    const P = PROGRAMS[key];
    if (!P) return null;
    const from = opts.from;
    const exam = opts.examDate || Y.DEFAULTS.examDate;
    const lastStudy = addDays(exam, -1);
    const long = diffDays(from, lastStudy) > 70;
    const konuEnd = long ? addDays(exam, -29) : lastStudy;
    const tracks = P.tracks.map(([id, subject, title, topicsKey, weekdays, time, minutes, questions, teacher, lists, note]) => ({
      id: 'r' + key + id, ready: key, subject, title, time, minutes, weekdays, questions, teacher: teacher || '',
      from, to: topicsKey ? konuEnd : lastStudy, source: questions ? 'Kitaplığından ya da soru bankası' : '',
      topics: topicsKey ? (TOPICS[topicsKey] || []).map(name => ({ name })) : [],
      lists: lists !== undefined ? lists : (topicsKey ? listsOf(topicsKey) : null), note: note || '',
    }));
    if (long) tracks.push({ id: 'r' + key + 'gt', ready: key, subject: 'gen', title: 'Genel tekrar', time: '17:00', minutes: 150, weekdays: [1, 2, 3, 4, 5, 6], questions: 60,
      teacher: '', from: addDays(exam, -28), to: lastStudy, source: 'Çıkmış sorular ve karma testler', topics: [], lists: null,
      note: 'Karma tekrar: yanlış defteri, eksik konular ve zamanlı testler' });
    const KIND_DEF = { TYT: ['TYT genel deneme', 120, 165], AYT: ['AYT genel deneme', 80, 180], LGS: ['LGS denemesi', 90, 155], YDS: ['YDS denemesi', 80, 180], ALES: ['ALES denemesi', 100, 150], KPSS: ['KPSS GY-GK denemesi', 120, 130] };
    const exams = P.exams.map(([kind, weekday, time, daysBefore, title, qn, min], i) => {
      const f = daysBefore ? addDays(exam, -daysBefore) : from;
      const d = KIND_DEF[kind] || [];
      return { id: 'r' + key + 'x' + i, ready: key, kind, title: title || d[0], weekday, time, from: f < from ? from : f, to: lastStudy, questions: qn || d[1], minutes: min || d[2], source: '' };
    }).filter(x => x.from <= x.to);
    return { name: P.name, tracks, exams };
  }
  // Programa uygula: önceki hazır program izleri çıkar, kullanıcının kendi dersleri (kitap, video, yapay zekâ) kalır.
  function apply(program, key, opts) {
    const b = build(key, opts);
    if (!b) return program;
    program.tracks = program.tracks.filter(t => !t.ready).concat(b.tracks);
    program.exams = program.exams.filter(x => !x.ready).concat(b.exams);
    program.ready = key; program.name = b.name;
    if (!program.start || program.start > opts.from) program.start = opts.from;
    return program;
  }
  function remove(program) {
    program.tracks = program.tracks.filter(t => !t.ready);
    program.exams = program.exams.filter(x => !x.ready);
    program.ready = ''; if (!program.tracks.length) program.name = '';
    return program;
  }
  const FIELD_KEY = { 'Sayısal': 'say', 'Eşit Ağırlık': 'ea', 'Sözel': 'soz', 'Dil': 'dil' };
  // Profile uygun hazır program: YKS'de alana göre, diğer sınavlarda sınavın kendi programı
  const recommend = profile => { const k = Y.examKind(profile); return k === 'yks' ? (FIELD_KEY[(profile || {}).field] || 'say') : k; };
  const forExam = kind => Object.keys(PROGRAMS).filter(k => PROGRAMS[k].exam === kind);
  window.STUDY_READY = { PROGRAMS, TOPICS, build, apply, remove, FIELD_KEY, recommend, forExam };
})();
