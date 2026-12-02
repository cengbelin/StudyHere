// Program üreticisini tarayıcısız çalıştırıp özet yazar: node scripts/check-plan.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ctx = { window: {}, console };
vm.createContext(ctx);
for (const f of ['data.js', 'plan.js', 'charts.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx, { filename: f });
const Y = ctx.window.YKS;
const plan = Y.generate({}, { weakTopics: ['Türev 3: ekstremum'] });
console.log('Gün sayısı:', plan.days.length, '·', plan.start, '→', plan.ayt);
for (const p of plan.phases) {
  const days = plan.days.filter(d => d.phase === p.n);
  const st = Y.emptyProgress();
  const stats = days.map(d => Y.dayStats(d, st, 1.25));
  const avg = k => Math.round(stats.reduce((a, s) => a + s[k], 0) / (stats.length || 1));
  console.log(`Faz ${p.n} ${p.name}: ${p.from} → ${p.to} · ${days.length} gün · ort. soru hedefi ${avg('target')} · ort. tahmini ${Math.round(avg('estMin') / 6) / 10} sa`);
}
const genel = plan.days.flatMap(d => Y.planTasks(d)).filter(t => t.kind === 'deneme' && t.exam);
console.log('Genel deneme:', genel.length, '(TYT', genel.filter(t => t.exam === 'TYT').length, '/ AYT', genel.filter(t => t.exam === 'AYT').length, ')');
const brans = plan.days.flatMap(d => Y.planTasks(d)).filter(t => t.kind === 'deneme' && !t.exam);
console.log('Branş deneme:', brans.length);
// tüm videolar dağıtıldı mı
const vids = new Set(plan.days.flatMap(d => Y.planTasks(d)).filter(t => t.kind === 'video' && !t.opt).map(t => t.key));
const want = Object.values(Y.QUEUES).flat().filter(x => x[0] && !x[4]).length;
console.log('Dağıtılan video:', vids.size, '/', want);
// devretme testi: ilk iki gün hiçbir şey yapılmadı
const st = Y.emptyProgress();
const moved = Y.processCarry(plan, st, Y.date.addDays(plan.start, 2));
const to = Object.entries(st.extra).map(([d, a]) => `${d}:${a.length}`).join(' ');
console.log('Devretme testi (2 gün boş):', moved, 'görev taşındı →', to);
const ids = new Set();
let dup = 0;
for (const d of plan.days) for (const t of Y.planTasks(d)) { if (ids.has(t.key)) dup++; ids.add(t.key); }
console.log('Tekrarlanan görev anahtarı:', dup);
const sample = plan.days[plan.byDate['2027-03-03']];
console.log('Örnek gün', sample.date, sample.phaseName, sample.blocks.filter(b => !b.brk).map(b => b.title + (b.topic ? ' [' + b.topic + ']' : '')).join(' | '));
const may = plan.days[plan.byDate['2027-05-04']];
console.log('Örnek gün', may.date, may.tag, may.blocks.filter(b => !b.brk).map(b => b.title).join(' | '));
