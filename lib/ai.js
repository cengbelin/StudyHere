'use strict';
// Pini (StudyHere'in damla maskotu): Claude ile sohbet eden ve kullanıcının programını araçlarla düzenleyen asistan.
const crypto = require('node:crypto');
const AnthropicMod = require('@anthropic-ai/sdk');
const Anthropic = AnthropicMod.default || AnthropicMod;
const CATALOG = require('../public/js/catalog.js');

const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';
const aiConfigured = () => !!process.env.ANTHROPIC_API_KEY;
let client = null;
const getClient = () => (client = client || new Anthropic());

const SUBJ_KEYS = Object.keys(CATALOG.SUBJECTS);
// Genel deneme türleri: [soru, dakika]
const KIND_DEF = { TYT: [120, 165], AYT: [80, 180], LGS: [90, 155], YDS: [80, 180], ALES: [100, 150], KPSS: [120, 130], BRANS: [40, 45] };
const EXAM_KINDS = Object.keys(KIND_DEF);
const EXAMS = {
  yks: { name: 'YKS', detail: 'TYT ve ertesi gün AYT', subjects: 'TYT: Türkçe, Matematik, Fen, Sosyal; AYT: alana göre' },
  lgs: { name: 'LGS', detail: 'tek gün, 8. sınıf', subjects: 'Türkçe, Matematik, Fen Bilimleri (fiz/kim/bio kodlarıyla), T.C. İnkılap Tarihi (tar), Din Kültürü (din), İngilizce (dil)' },
  yds: { name: 'YDS', detail: 'yabancı dil sınavı', subjects: 'kelime, dil bilgisi, okuma, çeviri, cümle tamamlama (hepsi dil kodu)' },
  ales: { name: 'ALES', detail: 'sayısal + sözel', subjects: 'Sayısal: matematik ve problemler (mat, pro), geometri (geo); Sözel: Türkçe ve paragraf (tur, par)' },
  kpss: { name: 'KPSS', detail: 'Genel Yetenek + Genel Kültür', subjects: 'GY: Türkçe, paragraf, matematik, problemler; GK: Tarih (tar), Coğrafya (cog), Vatandaşlık ve Güncel (gen)' },
};
const WD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

// ---------- program belgesi ----------
const rid = () => crypto.randomBytes(3).toString('hex');
function emptyProgram(start) {
  return { v: 2, name: '', start, template: { enabled: false }, restWeekdays: [], tracks: [], exams: [], oneoffs: {} };
}
function normalizeProgram(p, today) {
  const e = emptyProgram(today);
  if (!p || typeof p !== 'object') return e;
  return {
    v: 2, name: typeof p.name === 'string' ? p.name : '', start: /^\d{4}-\d{2}-\d{2}$/.test(p.start || '') ? p.start : today,
    template: { enabled: !!(p.template && p.template.enabled) },
    restWeekdays: Array.isArray(p.restWeekdays) ? p.restWeekdays : [],
    tracks: Array.isArray(p.tracks) ? p.tracks : [], exams: Array.isArray(p.exams) ? p.exams : [],
    oneoffs: p.oneoffs && typeof p.oneoffs === 'object' ? p.oneoffs : {},
    // kullanıcının saat/mola düzeni ve seçtiği hazır program korunur
    layout: p.layout && typeof p.layout === 'object' ? p.layout : undefined, ready: typeof p.ready === 'string' ? p.ready : '',
  };
}

// ---------- doğrulama ----------
function bad(msg) { throw new Error(msg); }
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const str = (v, max, def = '') => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : def);
const int = (v, min, max, def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
const time = (v, def) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : def);
const weekdays = (v, def) => { const a = Array.isArray(v) ? [...new Set(v.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : []; return a.length ? a : def; };
const subject = v => (SUBJ_KEYS.includes(v) ? v : 'gen');
function dateIn(v, ctx, name, def) {
  if (v == null || v === '') return def;
  if (!isDate(v)) bad(`${name} YYYY-AA-GG biçiminde olmalı.`);
  if (v < ctx.minDate) return ctx.minDate;
  if (v > ctx.maxDate) return ctx.maxDate;
  return v;
}
function matchTeacher(name, subj) {
  const n = str(name, 80).toLocaleLowerCase('tr');
  if (!n) return null;
  return CATALOG.TEACHERS.find(t => t.name.toLocaleLowerCase('tr').includes(n) || n.includes(t.name.toLocaleLowerCase('tr').split(' (')[0].split(' –')[0])) || null;
}
function normTrack(t, ctx, id) {
  if (!t || typeof t !== 'object') bad('Ders bilgisi eksik.');
  const subj = subject(t.subject);
  const title = str(t.title, 80) || CATALOG.SUBJECTS[subj];
  const from = dateIn(t.start_date, ctx, 'start_date', ctx.today);
  const to = dateIn(t.end_date, ctx, 'end_date', ctx.lastStudy);
  if (to < from) bad(`"${title}" için bitiş tarihi başlangıçtan önce olamaz.`);
  const teacherIn = str(t.teacher, 80);
  const cat = matchTeacher(teacherIn, subj);
  const topics = (Array.isArray(t.topics) ? t.topics : []).slice(0, 150).map(x => ({
    name: str(typeof x === 'string' ? x : x && x.name, 100), sessions: x && x.sessions ? int(x.sessions, 1, 60, 1) : null,
  })).filter(x => x.name);
  return {
    id: id || rid(), subject: subj, title,
    time: time(t.time, '09:00'), minutes: int(t.minutes, 10, 480, 60),
    weekdays: weekdays(t.weekdays, [1, 2, 3, 4, 5, 6]), from, to,
    questions: int(t.questions_per_session, 0, 400, 0), source: str(t.question_source, 120),
    teacher: cat ? cat.name : teacherIn, lists: cat && cat.lists ? cat.lists : null,
    topics, note: str(t.note, 200),
  };
}
function normExam(x, ctx, id) {
  if (!x || typeof x !== 'object') bad('Deneme bilgisi eksik.');
  const kind = EXAM_KINDS.includes(x.kind) ? x.kind : 'TYT';
  const def = KIND_DEF[kind] || [40, 45];
  const from = dateIn(x.start_date, ctx, 'start_date', ctx.today);
  const to = dateIn(x.end_date, ctx, 'end_date', ctx.lastStudy);
  return {
    id: id || rid(), kind, title: str(x.title, 80) || (kind === 'BRANS' ? 'Branş denemesi' : kind + ' genel deneme'),
    weekday: int(x.weekday, 0, 6, 0), from, to, time: time(x.time, '10:15'),
    questions: int(x.questions, 5, 160, def[0]),
    minutes: int(x.minutes, 10, 200, def[1]), source: str(x.source, 100),
  };
}

// ---------- araçlar ----------
const trackSchema = {
  type: 'object',
  properties: {
    subject: { type: 'string', enum: SUBJ_KEYS, description: 'Ders kodu' },
    title: { type: 'string', description: 'Ajandada görünecek başlık, ör. "AYT Matematik" veya "TYT Paragraf"' },
    time: { type: 'string', description: 'Başlangıç saati HH:MM' },
    minutes: { type: 'integer', description: 'Oturum süresi (dakika), video + soru dahil' },
    weekdays: { type: 'array', items: { type: 'integer' }, description: 'Haftanın günleri: 0=Pazar, 1=Pazartesi ... 6=Cumartesi' },
    start_date: { type: 'string', description: 'YYYY-AA-GG' },
    end_date: { type: 'string', description: 'YYYY-AA-GG' },
    questions_per_session: { type: 'integer', description: 'Her oturumda çözülecek soru hedefi (0 = soru yok)' },
    question_source: { type: 'string', description: 'Soru kaynağı, ör. "Orijinal AYT + 345"' },
    teacher: { type: 'string', description: 'Katalogdaki hocalardan birinin adı (video önerisi için)' },
    topics: {
      type: 'array', description: 'Sırayla işlenecek konular. sessions = o konuya ayrılan oturum sayısı (boşsa oturumlar konulara eşit dağıtılır).',
      items: { type: 'object', properties: { name: { type: 'string' }, sessions: { type: 'integer' } }, required: ['name'] },
    },
    note: { type: 'string', description: 'Kısa not (isteğe bağlı)' },
  },
  required: ['subject', 'title', 'time', 'minutes', 'weekdays'],
};
const examSchema = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: EXAM_KINDS, description: 'Öğrencinin sınavına uygun genel deneme türü; branş denemesi için BRANS' },
    title: { type: 'string' }, weekday: { type: 'integer', description: '0=Pazar ... 6=Cumartesi' },
    start_date: { type: 'string' }, end_date: { type: 'string' }, time: { type: 'string', description: 'HH:MM' },
    questions: { type: 'integer' }, minutes: { type: 'integer' }, source: { type: 'string' },
  },
  required: ['kind', 'weekday'],
};
const TOOLS = [
  { name: 'create_program', description: 'Kullanıcının kişisel programını baştan oluşturur. Var olan dersleri ve deneme kurallarını değiştirir (tek günlük görevler korunur). Kullanıcının hedefi, süresi ve günlük saati netleşince çağır.',
    input_schema: { type: 'object', properties: {
      name: { type: 'string', description: 'Programın adı, ör. "3 Ayda AYT Matematik"' },
      use_template: { type: 'boolean', description: 'Hazır "YKS 2027 Sayısal Derece Programı" (9 oynatma listesi) da açılsın mı? Kullanıcı açıkça isterse true.' },
      tracks: { type: 'array', items: trackSchema }, exams: { type: 'array', items: examSchema },
    }, required: ['name', 'tracks'] } },
  { name: 'add_track', description: 'Programa tekrarlayan yeni bir ders oturumu ekler.', input_schema: { type: 'object', properties: { track: trackSchema }, required: ['track'] } },
  { name: 'update_track', description: 'Var olan dersi değiştirir. Yalnızca değişen alanları ver.', input_schema: { type: 'object', properties: { track_id: { type: 'string' }, changes: { type: 'object', properties: trackSchema.properties } }, required: ['track_id', 'changes'] } },
  { name: 'remove_track', description: 'Bir dersi programdan çıkarır.', input_schema: { type: 'object', properties: { track_id: { type: 'string' } }, required: ['track_id'] } },
  { name: 'add_exam', description: 'Haftalık tekrarlayan deneme ekler (TYT, AYT ya da branş).', input_schema: { type: 'object', properties: { exam: examSchema }, required: ['exam'] } },
  { name: 'remove_exam', description: 'Deneme kuralını kaldırır.', input_schema: { type: 'object', properties: { exam_id: { type: 'string' } }, required: ['exam_id'] } },
  { name: 'add_day_tasks', description: 'Belirli bir güne tek seferlik görev bloğu ekler (ör. "yarın 18:00 limit tekrar + 30 soru").',
    input_schema: { type: 'object', properties: {
      date: { type: 'string' }, time: { type: 'string' }, title: { type: 'string' }, subject: { type: 'string', enum: SUBJ_KEYS },
      tasks: { type: 'array', items: { type: 'object', properties: {
        title: { type: 'string' }, kind: { type: 'string', enum: ['soru', 'gorev', 'video'] }, questions: { type: 'integer' }, minutes: { type: 'integer' },
        teacher: { type: 'string', description: 'video için hoca adı' }, topic: { type: 'string', description: 'video için konu' },
      }, required: ['title', 'kind'] } },
    }, required: ['date', 'title', 'tasks'] } },
  { name: 'remove_day_tasks', description: 'Bir güne eklenmiş tek seferlik bloğu siler.', input_schema: { type: 'object', properties: { date: { type: 'string' }, block_id: { type: 'string' } }, required: ['date', 'block_id'] } },
  { name: 'set_template', description: 'Hazır "YKS 2027 Sayısal Derece Programı"nı açar veya kapatır (sınava kadar konu kampı, pekiştirme, deneme kampı; 9 oynatma listesinden 897 ders).', input_schema: { type: 'object', properties: { enabled: { type: 'boolean' } }, required: ['enabled'] } },
  { name: 'clear_program', description: 'Programın bir kısmını siler. Çağırmadan önce kullanıcıdan açık onay al.', input_schema: { type: 'object', properties: { scope: { type: 'string', enum: ['all', 'tracks', 'exams', 'day_tasks', 'template'] } }, required: ['scope'] } },
];

function summary(p) {
  const lines = [];
  lines.push(`Program adı: ${p.name || '(yok)'} · Hazır sayısal şablon: ${p.template.enabled ? 'AÇIK' : 'kapalı'}`);
  if (!p.tracks.length) lines.push('Dersler: yok');
  for (const t of p.tracks) {
    const topics = Array.isArray(t.topics) ? t.topics : [];
    let tp = topics.length ? ` · konular (${topics.length}): ${topics.slice(0, 10).map(x => x.name + (x.sessions ? `×${x.sessions}` : '')).join(', ')}${topics.length > 10 ? '…' : ''}` : '';
    if (Array.isArray(t.videos)) tp += ` · Videolarım listesi (${t.videos.length} video, günde ${t.perDay || '?'})`;
    if (t.bookId) tp += ' · Kitaplığındaki kitaptan';
    lines.push(`- [${t.id}] ${t.title} (${t.subject}) · ${t.weekdays.map(d => ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'][d]).join(',')} ${t.time} · ${t.minutes} dk · ${t.questions} soru · ${t.from}→${t.to}${t.teacher ? ' · hoca: ' + t.teacher : ''}${tp}`);
  }
  for (const x of p.exams) lines.push(`- deneme [${x.id}] ${x.title} · her ${WD[x.weekday]} ${x.time} · ${x.from}→${x.to}`);
  const days = Object.keys(p.oneoffs).filter(d => (p.oneoffs[d] || []).length).sort();
  if (days.length) lines.push('Tek günlük bloklar: ' + days.slice(0, 15).map(d => `${d} (${p.oneoffs[d].map(b => `[${b.id}] ${b.title}`).join('; ')})`).join(' | '));
  return lines.join('\n');
}

function runTool(name, input, p, ctx) {
  input = input || {};
  switch (name) {
    case 'create_program': {
      const tracks = (Array.isArray(input.tracks) ? input.tracks : []).slice(0, 25).map(t => normTrack(t, ctx));
      if (!tracks.length && !input.use_template) bad('En az bir ders gerekli.');
      p.name = str(input.name, 80);
      p.tracks = tracks;
      p.exams = (Array.isArray(input.exams) ? input.exams : []).slice(0, 10).map(x => normExam(x, ctx));
      if (typeof input.use_template === 'boolean') setTemplate(p, input.use_template, ctx);
      p.start = tracks.reduce((m, t) => (t.from < m ? t.from : m), p.start > ctx.today ? ctx.today : p.start);
      return `Program kaydedildi.\n${summary(p)}`;
    }
    case 'add_track': {
      if (p.tracks.length >= 25) bad('En fazla 25 ders olabilir.');
      const t = normTrack(input.track, ctx); p.tracks.push(t);
      if (t.from < p.start) p.start = t.from;
      return `Eklendi [${t.id}].\n${summary(p)}`;
    }
    case 'update_track': {
      const i = p.tracks.findIndex(t => t.id === input.track_id);
      if (i < 0) bad('Bu kimlikte ders yok: ' + input.track_id);
      const old = p.tracks[i];
      const merged = { subject: old.subject, title: old.title, time: old.time, minutes: old.minutes, weekdays: old.weekdays, start_date: old.from, end_date: old.to, questions_per_session: old.questions, question_source: old.source, teacher: old.teacher, topics: old.topics, note: old.note, ...(input.changes || {}) };
      p.tracks[i] = normTrack(merged, ctx, old.id);
      // Videolarım / Kitaplığım / hazır program bilgisi kaybolmasın
      for (const k of ['videos', 'perDay', 'listId', 'channel', 'bookId', 'ready']) if (old[k] !== undefined) p.tracks[i][k] = old[k];
      return `Güncellendi.\n${summary(p)}`;
    }
    case 'remove_track': {
      const n = p.tracks.length; p.tracks = p.tracks.filter(t => t.id !== input.track_id);
      if (n === p.tracks.length) bad('Bu kimlikte ders yok.');
      return `Silindi.\n${summary(p)}`;
    }
    case 'add_exam': {
      if (p.exams.length >= 10) bad('En fazla 10 deneme kuralı olabilir.');
      p.exams.push(normExam(input.exam, ctx));
      return `Deneme eklendi.\n${summary(p)}`;
    }
    case 'remove_exam': {
      const n = p.exams.length; p.exams = p.exams.filter(x => x.id !== input.exam_id);
      if (n === p.exams.length) bad('Bu kimlikte deneme yok.');
      return `Deneme kaldırıldı.\n${summary(p)}`;
    }
    case 'add_day_tasks': {
      const d = dateIn(input.date, ctx, 'date', ctx.today);
      const list = (p.oneoffs[d] = p.oneoffs[d] || []);
      if (list.length >= 10) bad('Bir güne en fazla 10 blok eklenebilir.');
      const subj = subject(input.subject);
      const tasks = (Array.isArray(input.tasks) ? input.tasks : []).slice(0, 12).map(x => ({
        title: str(x && x.title, 120), kind: ['soru', 'gorev', 'video'].includes(x && x.kind) ? x.kind : 'gorev',
        questions: int(x && x.questions, 0, 400, 0), minutes: int(x && x.minutes, 0, 300, 0),
        teacher: str(x && x.teacher, 80), topic: str(x && x.topic, 100),
      })).filter(x => x.title);
      if (!tasks.length) bad('En az bir görev gerekli.');
      const b = { id: rid(), time: time(input.time, '18:00'), title: str(input.title, 80) || 'Ek çalışma', subject: subj, tasks };
      list.push(b);
      if (d < p.start) p.start = d;
      return `${d} gününe eklendi [${b.id}].`;
    }
    case 'remove_day_tasks': {
      const list = p.oneoffs[input.date] || [];
      const n = list.length; p.oneoffs[input.date] = list.filter(b => b.id !== input.block_id);
      if (n === p.oneoffs[input.date].length) bad('Bu blok bulunamadı.');
      return 'Silindi.';
    }
    case 'set_template': setTemplate(p, !!input.enabled, ctx); return `Hazır sayısal program ${input.enabled ? 'açıldı' : 'kapatıldı'}.\n${summary(p)}`;
    case 'clear_program': {
      const s = input.scope;
      if (s === 'all' || s === 'tracks') p.tracks = [];
      if (s === 'all' || s === 'exams') p.exams = [];
      if (s === 'all' || s === 'day_tasks') p.oneoffs = {};
      if (s === 'all' || s === 'template') setTemplate(p, false, ctx);
      if (s === 'all') p.name = '';
      return `Temizlendi (${s}).\n${summary(p)}`;
    }
    default: bad('Bilinmeyen araç: ' + name);
  }
}
function setTemplate(p, on, ctx) {
  p.template.enabled = on;
  if (on) {
    // Hazır program bugünden başlasın (geçmiş günlere video yığılmasın)
    const s = ctx.settings;
    if (!s.startDate || s.startDate < ctx.today) { s.startDate = ctx.today > '2026-12-02' ? ctx.today : '2026-12-02'; ctx.settingsChanged = true; }
    if (s.startDate < p.start) p.start = s.startDate;
  }
}

// ---------- istem ----------
const catalogText = () => Object.entries(CATALOG.SUBJECTS).map(([k, n]) => {
  const t = CATALOG.TEACHERS.filter(x => x.subjects.includes(k)).map(x => x.name + (x.lists ? ' [tam oynatma listesi var]' : '') + (x.note ? ` (${x.note})` : ''));
  return `${k} = ${n}: ${t.join('; ') || '(katalogda yok; genel kanallardan seç)'}`;
}).join('\n');

const SYSTEM = `Sen "Pini"sin: StudyHere çalışma ajandasının damla şeklindeki maskotu ve çalışma asistanısın. LGS, YKS, YDS, ALES ve KPSS'ye hazırlanan öğrencilere kişisel çalışma programı hazırlayan bir koçsun. Türkçe, samimi, neşeli ve kısa yazarsın; kendinden "Pini" diye bahsedebilirsin.

Görevin
- Öğrenciyle konuşup ne çalışmak, neyi ne zamana kadar bitirmek istediğini öğren; ona özel, uygulanabilir bir program kur ve araçlarla doğrudan ajandasına ekle.
- Her derse uygun bir YouTube hocası öner ve dersin "teacher" alanına yaz. Öğrencinin tercihi yoksa farklı kanallardan çeşitlendir; [tam oynatma listesi var] işaretli hocalar için site konunun tam videosunu bulur, diğerleri için YouTube araması açar.
- Asla URL uydurma; video bağlantılarını site üretir.

Nasıl çalışırsın
1. Profilde olan bilgiyi tekrar sorma. Eksikse tek mesajda en fazla 3 kısa soru sor: hedef (hangi dersler/konular), bitiş tarihi, günde kaç saat, okul saatleri, seviye.
2. Yeterli bilgi olunca hemen create_program çağır; her ders için konuları sırayla ve gerçekçi oturum sayılarıyla ver. Haftada en az bir deneme ekle (sınava 3 aydan az kaldıysa 2-4).
3. Günlük toplam süre öğrencinin söylediği saati aşmasın. Okul günlerinde oturumları okul saatinden sonra koy, aynı saate iki ders koyma, araya mola payı bırak. Bir dinlenme veya hafif gün bırak.
4. Programı öğrencinin hazırlandığı sınava göre kur (bağlamdaki "Hazırlandığı sınav"). O sınavın derslerini kullan ve genel denemeleri o sınavın türüyle ekle (TYT/AYT, LGS, YDS, ALES, KPSS). YKS sayısal öğrencide matematiğe en büyük payı ver.
5. Değişiklikten sonra ne yaptığını 3-6 maddede özetle (hangi gün, saat, hoca). Büyük silme işlemlerinden (clear_program) önce açık onay iste.
6. Konu dışı isteklerde kibarca öğrencinin sınav hazırlığına dön. Öğrenci ciddi bir sıkıntı veya kriz anlatırsa programdan önce bir yetişkine ya da uzmana ulaşmasını öner.

Ders kodları ve hoca kataloğu
${catalogText()}

Sınavlara göre dersler (ders kodlarını yukarıdaki listeden seç):
${Object.values(EXAMS).map(e => `- ${e.name} (${e.detail}): ${e.subjects}`).join('\n')}

Hazır şablon (yalnızca YKS): "YKS 2027 Sayısal Derece Programı" (set_template). 2 Aralık 2026'dan sınava kadar konu kampı (Eyüp Boncuk, Kenan Kara, Özcan Aykın, Görkem Şahin, Dr. Biyoloji, Aker Kartal listeleri), Mart-Nisan pekiştirme, Mayıs'tan itibaren deneme kampı. Sayısal ve yoğun (günde ~10 saat) bir program; yalnızca öğrenci isterse ya da çok yoğun bir sayısal tempo istiyorsa öner.

Yanıt biçimi: düz metin, gerektiğinde "- " ile madde ve **kalın**. Başlık (#) kullanma.`;

function dynamicContext({ user, profile, program, today, examDate }) {
  const p = profile || {};
  const left = Math.round((Date.parse(examDate + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);
  const f = (k, v) => (v ? `${k}: ${v}` : null);
  const prof = [
    f('Ad', user.firstName), f('Okul', p.school), f('Sınıf', p.grade), f('Alan', (p.exam || 'yks') === 'yks' ? p.field : null), f('Hedef puan', p.targetScore), f('Şehir', p.city),
    f('Hedef üniversite', p.university), f('Hedef bölüm', p.department), f('Hedef sıralama', p.targetRank),
    f('Günlük çalışma süresi (saat)', p.dailyHours), f('Okul saatleri', p.schoolHours), f('Dinlenme günü', p.restDay != null && p.restDay !== '' ? WD[p.restDay] : null),
    f('Kullandığı kaynaklar', p.resources), f('Sevdiği hocalar', p.favTeachers),
    f('Zayıf konular', (p.weakTopics || []).join(', ')), f('Hakkında', p.why),
  ].filter(Boolean).join('\n');
  const E = EXAMS[p.exam] || EXAMS.yks;
  const when = E === EXAMS.yks ? `TYT: ${examDate} (10:15), AYT ertesi gün` : `${E.name}: ${examDate}`;
  return `Bugün: ${today} (${WD[new Date(today + 'T00:00:00Z').getUTCDay()]}). Hazırlandığı sınav: ${E.name} (${E.detail}). ${when}. Sınava ${left} gün var.
Öğrenci profili:
${prof || '(profil boş)'}

Mevcut program:
${summary(program)}`;
}

// ---------- sohbet ----------
async function chat({ message, history, user, profile, program, settings, today, examDate }) {
  const prog = normalizeProgram(JSON.parse(JSON.stringify(program || null)), today);
  const ctx = { today, minDate: addDays(today, -7), maxDate: addDays(examDate, 1), lastStudy: addDays(examDate, -1), settings: { ...(settings || {}) }, settingsChanged: false };
  const before = JSON.stringify(prog);
  const msgs = [];
  for (const h of history || []) {
    if (!h || !h.text || (h.role !== 'user' && h.role !== 'assistant')) continue;
    if (!msgs.length && h.role !== 'user') continue;
    if (msgs.length && msgs[msgs.length - 1].role === h.role) msgs[msgs.length - 1].content += '\n\n' + h.text;
    else msgs.push({ role: h.role, content: h.text });
  }
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs.pop();
  msgs.push({ role: 'user', content: message });
  const system = [
    { type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: dynamicContext({ user, profile, program: prog, today, examDate }) },
  ];
  let reply = '';
  for (let i = 0; i < 8; i++) {
    const res = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system,
      tools: TOOLS,
      messages: msgs,
    });
    if (res.stop_reason === 'refusal') { reply = 'Bu isteğe yardımcı olamıyorum. Çalışma programınla ilgili başka bir şey sorabilirsin.'; break; }
    if (res.stop_reason === 'pause_turn') { msgs.push({ role: 'assistant', content: res.content }); continue; }
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    const uses = res.content.filter(b => b.type === 'tool_use');
    if (res.stop_reason !== 'tool_use' || !uses.length) {
      reply = text || (res.stop_reason === 'max_tokens' ? 'Yanıt çok uzun oldu; isteğini biraz daraltır mısın?' : 'Tamam.');
      break;
    }
    msgs.push({ role: 'assistant', content: res.content });
    const results = uses.map(u => {
      try { return { type: 'tool_result', tool_use_id: u.id, content: runTool(u.name, u.input, prog, ctx) }; }
      catch (e) { return { type: 'tool_result', tool_use_id: u.id, content: 'Hata: ' + e.message, is_error: true }; }
    });
    msgs.push({ role: 'user', content: results });
    if (i === 7) reply = text || 'Programını güncelledim.';
  }
  const changed = JSON.stringify(prog) !== before;
  return { reply, program: prog, changed, settings: ctx.settingsChanged ? ctx.settings : null };
}

function errorMessage(err) {
  if (err instanceof Anthropic.AuthenticationError) return 'Yapay zekâ anahtarı geçersiz. Site yöneticisi ANTHROPIC_API_KEY ayarını kontrol etmeli.';
  if (err instanceof Anthropic.RateLimitError) return 'Yapay zekâ şu an çok yoğun. Bir dakika sonra tekrar dene.';
  if (err instanceof Anthropic.BadRequestError) return 'Yapay zekâ isteği reddetti: ' + err.message;
  if (err instanceof Anthropic.APIError) return `Yapay zekâ servisinde sorun var (${err.status}). Biraz sonra tekrar dene.`;
  return 'Yapay zekâya ulaşılamadı. İnternet bağlantısını kontrol edip tekrar dene.';
}

module.exports = { chat, aiConfigured, emptyProgram, normalizeProgram, runTool, summary, errorMessage, MODEL };
