// Kişisel program genişletme testi: node scripts/check-ai-plan.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {}, console };
vm.createContext(ctx);
for (const f of ['data.js', 'catalog.js', 'plan.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx, { filename: f });
const Y = ctx.window.YKS;
const ai = require('../lib/ai');
const today = '2026-12-02';
const settings = { examDate: '2027-06-19' };
const p = ai.emptyProgram(today);
const c = { today, minDate: '2026-11-25', maxDate: '2027-06-20', lastStudy: '2027-06-18', settings: { ...settings }, settingsChanged: false };
console.log(ai.runTool('create_program', {
  name: '3 Ayda AYT Matematik', tracks: [
    { subject: 'mat', title: 'AYT Matematik', time: '17:00', minutes: 120, weekdays: [1, 2, 3, 4, 5, 6], start_date: '2026-12-02', end_date: '2027-02-28', questions_per_session: 40, question_source: 'Orijinal AYT', teacher: 'Eyüp Boncuk',
      topics: [{ name: 'Polinomlar', sessions: 6 }, { name: 'Parabol', sessions: 5 }, { name: 'Trigonometri', sessions: 10 }, { name: 'Logaritma', sessions: 6 }, { name: 'Limit', sessions: 6 }, { name: 'Türev', sessions: 12 }, { name: 'İntegral', sessions: 10 }] },
    { subject: 'par', title: 'TYT Paragraf', time: '20:00', minutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6], questions_per_session: 20, teacher: 'Rüştü Hoca' },
    { subject: 'fiz', title: 'AYT Fizik', time: '19:00', minutes: 60, weekdays: [1, 3, 5], questions_per_session: 20, teacher: 'Umut Öncül', topics: ['Vektörler', 'Newton', 'Atışlar', 'Enerji'].map(name => ({ name })) },
  ], exams: [{ kind: 'TYT', weekday: 0, time: '10:15' }],
}, p, c).split('\n')[0]);
const plan = Y.buildPlan(p, settings, {}, today);
const d = plan.days[plan.byDate['2026-12-03']];
console.log('Gün sayısı', plan.days.length, '· boş mu', plan.empty, '· evre', d.phaseName);
for (const b of d.blocks) console.log(' ', b.time, b.title, '|', b.lvl, '|', b.tasks.map(t => t.title + (t.url ? (t.url.includes('watch?v=') ? ' [VİDEO]' : ' [ARAMA]') : '') + (t.target ? ' ' + t.target + ' soru' : '')).join(' ; '));
const sun = plan.days[plan.byDate['2026-12-06']];
console.log('Pazar:', sun.tag, sun.blocks.map(b => b.time + ' ' + b.title).join(' | '));
const empty = Y.buildPlan(ai.emptyProgram(today), settings, {}, today);
console.log('Boş program:', empty.empty, empty.days.length, 'gün · ilk gün blok', empty.days[0].blocks.length, '· sınav günü', empty.days[empty.byDate['2027-06-19']].blocks.map(b => b.title).join(','));
const both = Y.buildPlan({ ...p, template: { enabled: true } }, { ...settings, startDate: today }, {}, today);
const bd = both.days[both.byDate['2026-12-03']];
console.log('Şablon + AI:', bd.blocks.filter(b => !b.brk).map(b => b.time + ' ' + b.title).join(' | '));
const keys = new Set(); let dup = 0;
for (const day of both.days) for (const t of Y.planTasks(day)) { if (keys.has(t.key)) dup++; keys.add(t.key); }
console.log('Tekrarlanan anahtar:', dup);
