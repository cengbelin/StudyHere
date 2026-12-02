/* Ders bazında YouTube hoca/kanal kataloğu. Hem tarayıcı (window.YKS_CATALOG) hem sunucu (require) kullanır.
   Kaynak: 2027 YKS kanal önerisi listeleri (osymli.com, bilgenc.com) + kullanıcının kendi oynatma listeleri.
   "lists" alanı olan hocalar için site, konunun tam videosuna bağlantı verir; diğerleri için YouTube araması açılır. */
(function (root) {
  'use strict';
  const SUBJECTS = {
    mat: 'Matematik', geo: 'Geometri', fiz: 'Fizik', kim: 'Kimya', bio: 'Biyoloji', tur: 'Türkçe', par: 'Paragraf', pro: 'Problemler',
    edb: 'Edebiyat', tar: 'Tarih', cog: 'Coğrafya', fel: 'Felsefe', din: 'Din Kültürü', dil: 'Yabancı Dil', gen: 'Genel / Karma',
  };
  const TEACHERS = [
    { name: 'Eyüp Boncuk (3D)', subjects: ['mat', 'pro'], lists: ['tytmat', 'aytmat'], note: 'TYT ve AYT matematik, konu + ÖSYM + beceri soruları' },
    { name: 'Rehber Matematik', subjects: ['mat', 'geo', 'pro'] },
    { name: 'Şenol Hoca', subjects: ['mat', 'geo'] },
    { name: 'Şifreli Matematik', subjects: ['mat'] },
    { name: 'Hocalara Geldik', subjects: ['mat', 'geo', 'fiz', 'kim', 'bio', 'tur', 'tar'] },
    { name: 'Atlas Akademi', subjects: ['mat', 'geo', 'kim', 'tar'] },
    { name: 'Benim Hocam – İlyas Güneş', subjects: ['mat'] },
    { name: 'MatAkademi', subjects: ['mat'] },
    { name: 'Kenan Kara ile Geometri', subjects: ['geo'], lists: ['geo'], note: 'TYT-AYT geometri, haftalık güncel kamp' },
    { name: 'Farklı Ders', subjects: ['geo'] },
    { name: 'Özcan Aykın', subjects: ['fiz'], lists: ['fiz'], note: '88 Günde AYT Fizik Kampı' },
    { name: 'Ertan Sinan Şahin', subjects: ['fiz'] },
    { name: 'Umut Öncül', subjects: ['fiz'] },
    { name: 'Kolay Fizik', subjects: ['fiz'] },
    { name: 'Fizikle Barış', subjects: ['fiz'] },
    { name: 'VİP Fizik', subjects: ['fiz'] },
    { name: 'Görkem Şahin (Benim Hocam)', subjects: ['kim'], lists: ['tytkim', 'aytkim'], note: 'TYT ve AYT kimya ders notlu anlatım' },
    { name: 'Kimya Özel', subjects: ['kim'] },
    { name: 'Kimya Adası', subjects: ['kim'] },
    { name: 'Bizim Hocalar Kimya', subjects: ['kim'] },
    { name: 'Dr. Biyoloji', subjects: ['bio'], lists: ['tytbio', 'aytbio'], note: 'TYT ve AYT biyoloji kampı + checkpoint' },
    { name: 'Senin Biyolojin', subjects: ['bio'] },
    { name: 'Selin Hoca', subjects: ['bio'] },
    { name: 'FUNDAmentals Biyoloji', subjects: ['bio'] },
    { name: 'Bekir Avşar', subjects: ['bio'] },
    { name: 'Aker Kartal', subjects: ['tur', 'par'], lists: ['tur'], note: 'TYT Türkçe dil bilgisi + anlam' },
    { name: 'Rüştü Hoca ile Türkçe', subjects: ['tur', 'par'] },
    { name: 'Kadir Gümüş (Benim Hocam)', subjects: ['tur', 'par'] },
    { name: 'Fulya Hoca', subjects: ['tur'] },
    { name: 'Önder Hoca', subjects: ['tur'] },
    { name: 'KR Akademi – Burak Ünsur', subjects: ['tar'] },
    { name: 'Sadettin Akyayla (Benim Hocam)', subjects: ['tar'] },
    { name: 'Selami Yalçın', subjects: ['tar'] },
    { name: 'Yavuz Tuna', subjects: ['cog'] },
    { name: 'Bayram Meral (Benim Hocam)', subjects: ['cog'] },
    { name: 'Coğrafyanın Konuları', subjects: ['cog'] },
    { name: 'Sosyal Hocam', subjects: ['cog', 'tar', 'fel', 'din'] },
    { name: 'Tonguç Akademi', subjects: ['mat', 'fiz', 'kim', 'bio', 'tur', 'edb', 'tar', 'cog', 'fel', 'din'] },
    { name: 'Benim Hocam', subjects: ['mat', 'fiz', 'kim', 'bio', 'tur', 'edb', 'tar', 'cog', 'fel', 'din', 'dil'] },
  ];
  const C = { SUBJECTS, TEACHERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  else root.YKS_CATALOG = C;
})(typeof window !== 'undefined' ? window : this);
