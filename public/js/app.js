/* YKS 2027 Ajandası — arayüz */
(function () {
  'use strict';
  const Y = window.YKS, CH = window.YKSCharts, dt = Y.date;
  const root = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r2 = n => Math.round(n * 100) / 100;
  const fmtMin = m => { m = Math.round(m); if (m < 60) return m + ' dk'; const h = Math.floor(m / 60), r = m % 60; return h + ' sa' + (r ? ' ' + String(r).padStart(2, '0') + ' dk' : ''); };
  const mmss = m => m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':00' : m + ' dk';
  const sign = v => (v > 0 ? '+' : '') + r2(v);
  const SUBJ_LABEL = { mat: 'Matematik', geo: 'Geometri', fiz: 'Fizik', kim: 'Kimya', bio: 'Biyoloji', tur: 'Türkçe', sos: 'Sosyal', mix: 'Karma', deneme: 'Deneme', custom: 'Kendi' };
  const SUBJ_CLS = { mat: 'mat', geo: 'geo', fiz: 'fiz', kim: 'kim', bio: 'bio', tur: 'tyt', sos: 'sos', mix: 'rut', deneme: 'den', custom: 'den' };

  const S = { user: null, progress: null, profile: null, settings: null, exams: null, plan: null, today: dt.todayISO(), mailConfigured: false, auth: {}, view: null };

  // ---------- sunucu ----------
  async function api(method, url, body) {
    const r = await fetch(url, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'yks-ajanda' }, body: body ? JSON.stringify(body) : undefined });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || 'Bağlantı hatası'), { status: r.status, data: j });
    return j;
  }
  const timers = {}, pending = new Set();
  function save(key) {
    pending.add(key);
    clearTimeout(timers[key]);
    setSave('Kaydediliyor…');
    timers[key] = setTimeout(() => push(key), 700);
  }
  async function push(key) {
    pending.delete(key);
    try { await api('PUT', '/api/data/' + key, { value: S[key] }); if (!pending.size) setSave('Kaydedildi'); }
    catch (e) { setSave('Kaydedilemedi', true); if (e.status === 401) { toast('Oturum sona erdi, tekrar giriş yap.'); setTimeout(() => location.reload(), 1500); } }
  }
  function flushAll() {
    for (const key of [...pending]) {
      clearTimeout(timers[key]); pending.delete(key);
      try { fetch('/api/data/' + key, { method: 'PUT', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'yks-ajanda' }, body: JSON.stringify({ value: S[key] }) }); } catch (e) {}
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll(); });
  window.addEventListener('pagehide', flushAll);
  function setSave(t, err) { const el = document.getElementById('saveState'); if (el) { el.textContent = t; el.classList.toggle('err', !!err); } }
  let toastT;
  function toast(text) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text; el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200);
  }

  const defaultProfile = () => ({ university: '', department: '', targetRank: 100000, why: '', strengths: '', weakTopics: [], quotes: [], journal: [], targetNets: { tyt: 90, amat: 25, fiz: 8, kim: 9, bio: 9 } });

  // ---------- açılış ----------
  async function boot() {
    try { onLogin(await api('GET', '/api/me')); }
    catch (e) { if (e.status === 401) renderAuth('login'); else root.innerHTML = `<div class="wrap"><p class="msg err">Sunucuya ulaşılamadı: ${esc(e.message)}</p></div>`; }
  }
  function onLogin(me) {
    S.user = me.user; S.mailConfigured = me.mailConfigured;
    const d = me.data || {};
    S.progress = Y.normalizeProgress(d.progress);
    S.profile = Object.assign(defaultProfile(), d.profile || {});
    S.profile.targetNets = Object.assign(defaultProfile().targetNets, S.profile.targetNets || {});
    S.settings = Object.assign({}, Y.DEFAULTS, d.settings || {});
    if (!d.settings) {
      const t = dt.todayISO();
      if (t > Y.DEFAULTS.startDate && t < Y.DEFAULTS.examDate) S.settings.startDate = t;
      save('settings');
    }
    S.exams = Object.assign({ tyt: [], ayt: [] }, d.exams || {});
    rebuild(true);
    renderShell();
    route(true);
  }
  function rebuild(silent) {
    S.plan = Y.generate(S.settings, S.profile);
    const moved = Y.processCarry(S.plan, S.progress, S.today);
    if (moved) { save('progress'); if (!silent || moved) toast(`${moved} tamamlanmamış görev sonraki günlere dağıtıldı.`); }
  }
  setInterval(() => {
    const t = dt.todayISO();
    if (t !== S.today && S.plan) { S.today = t; rebuild(); renderShell(); rerender(); }
  }, 60000);

  const planDay = d => { const i = S.plan.byDate[d]; return i === undefined ? null : S.plan.days[i]; };
  const clampDay = d => d < S.plan.start ? S.plan.start : d > S.plan.ayt ? S.plan.ayt : d;
  const speed = () => Number(S.settings.speed) || 1.25;

  // ---------- kabuk ----------
  function renderShell() {
    const left = dt.diffDays(S.today, S.plan.exam);
    root.innerHTML = `
      <header class="top"><div class="top-in">
        <a class="logo" href="#bugun">YKS<span>27</span></a>
        <nav class="nav" aria-label="Ana menü">
          <a href="#bugun" data-nav="bugun">Bugün</a><a href="#hafta" data-nav="hafta">Haftalık</a><a href="#ay" data-nav="ay">Aylık</a>
          <a href="#tyt" data-nav="tyt">TYT Denemeleri</a><a href="#ayt" data-nav="ayt">AYT Denemeleri</a><a href="#profil" data-nav="profil">Profilim</a>
        </nav>
        <div class="top-r"><span class="count">${left > 0 ? `TYT’ye <b>${left}</b> gün` : left === 0 ? '<b>Bugün TYT!</b>' : 'Sınav geride'}</span><span class="save" id="saveState" aria-live="polite"></span></div>
      </div></header>
      <main class="wrap" id="view"></main>`;
  }
  function route(scrollTop) {
    const [p, a, b] = location.hash.replace(/^#/, '').split('/');
    let nav = 'bugun';
    if (p === 'gun' && /^\d{4}-\d{2}-\d{2}$/.test(a || '')) S.view = { name: 'day', date: a };
    else if (p === 'hafta') { nav = 'hafta'; S.view = { name: 'week', date: a }; }
    else if (p === 'ay') { nav = 'ay'; S.view = { name: 'month', ym: a }; }
    else if (p === 'tyt' || p === 'ayt') { nav = p; S.view = { name: 'exams', type: p, newDate: a === 'yeni' ? b : null, editId: a === 'duzenle' ? b : null }; }
    else if (p === 'profil') { nav = 'profil'; S.view = { name: 'profile' }; }
    else S.view = { name: 'day', date: S.today };
    document.querySelectorAll('[data-nav]').forEach(x => { if (x.dataset.nav === nav) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    renderView();
    if (scrollTop) window.scrollTo(0, 0);
  }
  function renderView() {
    const v = S.view, el = document.getElementById('view');
    if (!el) return;
    if (v.name === 'day') el.innerHTML = viewDay(v.date);
    else if (v.name === 'week') el.innerHTML = viewWeek(v.date);
    else if (v.name === 'month') el.innerHTML = viewMonth(v.ym);
    else if (v.name === 'exams') el.innerHTML = viewExams(v.type, v.newDate, v.editId);
    else if (v.name === 'profile') el.innerHTML = viewProfile();
    if (v.name === 'exams') {
      const f = el.querySelector('form[data-form="exam"]');
      if (f) { updateExamNets(f); if (v.newDate || v.editId) f.closest('.card').scrollIntoView({ block: 'start' }); }
    }
    document.title = ({ day: 'Günlük', week: 'Haftalık', month: 'Aylık', exams: v.type === 'tyt' ? 'TYT Denemeleri' : 'AYT Denemeleri', profile: 'Profilim' }[v.name]) + ' · YKS 2027 Ajandası';
  }
  function rerender() { const y = window.scrollY; renderView(); window.scrollTo(0, y); }
  window.addEventListener('hashchange', () => { if (S.plan) route(true); });

  // ---------- ortak hesaplar ----------
  const topicName = t => t.split(' – ')[0].replace(/\s+\d+$/, '').replace(/\s*\(kitaptan\)$/, '');
  function quoteFor(d) {
    const list = Y.QUOTES.concat(S.profile.quotes || []);
    return list[Math.abs(dt.diffDays('2026-01-01', d)) % list.length];
  }
  function statsOf(d) { const day = planDay(d); return day ? Y.dayStats(day, S.progress, speed()) : null; }
  function bySubject(day) {
    const out = {};
    for (const t of Y.dayTasks(day, S.progress)) {
      const n = Y.solvedOf(t, S.progress);
      if (!n) continue;
      const k = t.kind === 'deneme' ? 'deneme' : t.kind === 'custom' ? 'custom' : (SUBJ_LABEL[t.subj] ? t.subj : 'mix');
      out[k] = (out[k] || 0) + n;
    }
    return out;
  }
  function weekTopics(days) {
    const groups = {};
    for (const day of days) for (const b of day.blocks) {
      if (b.brk || !b.tasks) continue;
      const add = name => { (groups[b.cls] = groups[b.cls] || new Set()).add(name); };
      if (b.topic && b.tasks.some(t => t.kind === 'task' && /^k:/.test(t.key))) add(b.topic);
      for (const t of b.tasks) if ((t.kind === 'video' || t.kind === 'book') && !t.opt) add(topicName(t.title));
    }
    return Object.entries(groups).map(([cls, set]) => ({ cls, names: [...set] }));
  }

  // ---------- GÜNLÜK ----------
  function taskRow(t, d) {
    const st = S.progress;
    const done = Y.isComplete(t, st);
    const movedTo = st.carried[t.key];
    const away = movedTo && movedTo !== 'yok' && !done;
    const cls = [done ? 'done' : '', t.kind === 'soru' ? 'soru' : '', away ? 'away' : ''].join(' ');
    let title = t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.title)}</a>` : `<span>${t.kind === 'book' ? '<span class="badge">KİTAP</span>' : ''}${esc(t.title)}</span>`;
    if (away) title += `<span class="moved">→ ${dt.fmtShort(movedTo)} gününe taşındı</span>`;
    let sub = t.sub ? esc(t.sub) : '';
    if (t.from) sub = `${dt.fmtShort(t.from)} gününden devretti${sub ? ' · ' + sub : ''}`;
    let right = '';
    const hasCount = t.kind === 'soru' || (t.kind === 'custom' && t.target);
    if (hasCount) {
      const v = st.counts[t.key];
      right = `<input class="cnt" type="number" inputmode="numeric" min="0" max="9999" data-count="${esc(t.key)}" value="${v == null ? '' : esc(v)}" placeholder="0" aria-label="${esc(t.title)}: çözülen soru"><span>/ ${t.target}</span>`;
    } else if (t.kind === 'deneme') {
      right = `<span>${t.target} soru · ${t.min} dk</span>${t.exam ? `<a class="go" href="#${t.exam.toLowerCase()}/yeni/${d}">Net gir</a>` : ''}`;
    } else if (t.kind === 'video') right = `<span>${mmss(t.min)}</span>`;
    else if (t.min) right = `<span>${t.min} dk</span>`;
    const isCustom = t.kind === 'custom' && !t.parent;
    const rm = isCustom ? `<button class="x" type="button" data-del="${esc(t.key)}" data-date="${d}" title="Görevi sil" aria-label="Görevi sil">×</button>` : `<button class="x" type="button" data-hide="${esc(t.key)}" title="Bu görevi programdan kaldır" aria-label="Görevi kaldır">×</button>`;
    return `<li class="${cls}"><input type="checkbox" data-done="${esc(t.key)}" ${done ? 'checked' : ''} aria-label="${esc(t.title)} tamamlandı">
      <span class="t">${title}${sub ? `<span class="sub">${sub}</span>` : ''}</span><span class="r">${right}${rm}</span></li>`;
  }
  const estOf = tasks => tasks.reduce((a, t) => a + (t.kind === 'video' ? t.min / speed() : t.kind === 'soru' ? (t.target || 0) * (t.perQ || 1.5) : (t.min || 0)), 0);
  const row = (time, inner) => `<div class="row"><div class="time">${esc(time)}</div>${inner}</div>`;
  function blockHTML(b, day) {
    const st = S.progress;
    if (b.brk) return row(b.time, `<div class="brk">${esc(b.title)}</div>`);
    const tasks = b.tasks.filter(t => !st.hidden[t.key]);
    const main = tasks.filter(t => !t.opt), opt = tasks.filter(t => t.opt);
    const lvl = b.lvl || b.tag;
    let h = `<div class="block c-${b.cls}"><header><h3>${esc(b.title)}</h3>${lvl ? `<span class="lvl">${esc(lvl)}</span>` : ''}${main.length ? `<span class="est">≈ ${fmtMin(estOf(main))}</span>` : ''}${b.topic ? `<span class="topic">${esc(b.topic)}</span>` : ''}</header>`;
    if (b.weekTopics) {
      const wk = S.plan.days.filter(x => x.w === day.w && x.date < day.date);
      h += weekTopics(wk).map(g => `<div class="wk c-${g.cls}">${g.names.slice(0, 14).map(n => `<span>${esc(n)}</span>`).join('')}</div>`).join('');
    }
    if (b.note) h += `<div class="note">${esc(b.note)}</div>`;
    if (main.length) h += `<ul class="tasks">${main.map(t => taskRow(t, day.date)).join('')}</ul>`;
    if (opt.length) h += `<details class="opt"><summary>Ek videolar (isteğe bağlı) · ${opt.length} video · ${fmtMin(opt.reduce((a, t) => a + t.min, 0))}</summary><ul class="tasks">${opt.map(t => taskRow(t, day.date)).join('')}</ul></details>`;
    return row(b.time, h + '</div>');
  }
  function viewDay(dIn) {
    const d = clampDay(dIn || S.today);
    const day = planDay(d);
    const st = S.progress;
    const i = S.plan.byDate[d];
    const prev = S.plan.days[i - 1], next = S.plan.days[i + 1];
    const s = Y.dayStats(day, st, speed());
    const left = dt.diffDays(d, S.plan.exam);
    const extra = st.extra[d] || [];
    const carried = extra.filter(t => t.parent && !st.hidden[t.key]);
    const custom = extra.filter(t => !t.parent && t.kind === 'custom');
    const hidden = Y.dayTasks({ date: d, blocks: day.blocks }, { ...st, hidden: {} }).filter(t => st.hidden[t.key]);
    const subj = bySubject(day);
    const isPastOrToday = d <= S.today;
    let h = `
      <div class="day-head">
        <div><h1 class="wd">${Y.WD[dt.dow(d)]}</h1><div class="dt">${dt.fmtDate(d)}${d === S.today ? ' · bugün' : ''}</div></div>
        <div class="day-nav">
          ${prev ? `<a class="icon-btn" style="display:grid;place-items:center;text-decoration:none" href="#gun/${prev.date}" aria-label="Önceki gün">←</a>` : '<button class="icon-btn" type="button" disabled aria-label="Önceki gün yok">←</button>'}
          ${next ? `<a class="icon-btn" style="display:grid;place-items:center;text-decoration:none" href="#gun/${next.date}" aria-label="Sonraki gün">→</a>` : '<button class="icon-btn" type="button" disabled aria-label="Sonraki gün yok">→</button>'}
          <a class="btn sm" href="#gun/${clampDay(S.today)}">Bugün</a>
          <input type="date" data-goto value="${d}" min="${S.plan.start}" max="${S.plan.ayt}" aria-label="Tarihe git">
        </div>
        <div class="chips">
          <span class="chip ph${day.phase}"><b>${esc(day.phaseName)}</b></span>
          <span class="chip"><b>${day.w}.</b> hafta</span>
          ${day.tag ? `<span class="chip"><b>${esc(day.tag)}</b></span>` : ''}
          ${left > 0 ? `<span class="chip">TYT’ye <b>${left}</b> gün</span>` : ''}
          ${st.closed[d] ? '<span class="chip"><b>Gün kapatıldı</b></span>' : ''}
        </div>
      </div>
      <p class="quote">“${esc(quoteFor(d))}”</p>
      <div class="daystats">
        <div class="tile c-mat"><small>Çözülen soru</small><b><span data-live="solved">${s.solved}</span> <span class="muted" style="font-size:15px">/ ${s.target}</span></b><div class="meter"><i data-live="solvedBar" style="width:${s.target ? Math.min(100, s.solved / s.target * 100) : 0}%"></i></div></div>
        <div class="tile c-kim"><small>Tamamlanan görev</small><b><span data-live="done">${s.done}</span> <span class="muted" style="font-size:15px">/ ${s.total}</span></b><div class="meter"><i data-live="doneBar" style="width:${Math.round(s.pct * 100)}%"></i></div></div>
        <div class="tile"><small>Video (${speed()}x)</small><b>${s.videos ? fmtMin(s.videoMin / speed()) : '—'}</b><span class="d muted">${s.videosDone}/${s.videos} izlendi</span></div>
        <div class="tile"><small>Tahmini çalışma</small><b>${fmtMin(s.estMin)}</b><span class="d muted">bloklar + sorular</span></div>
      </div>
      <div class="timeline">`;
    if (carried.length) {
      h += row('Devreden', `<div class="block carry"><header><h3>Devreden görevler</h3><span class="est">${carried.length} görev</span><span class="topic">Önceki günlerden kalanlar bugüne eklendi. Bitiremezsen tekrar sonraki günlere geçer (soru açığı yalnızca bir kez devreder).</span></header><ul class="tasks">${carried.map(t => taskRow(t, d)).join('')}</ul></div>`);
    }
    for (const b of day.blocks) h += blockHTML(b, day);
    h += row('+', `<div class="block custom"><header><h3>Kendi görevlerim</h3><span class="topic">Programa eklemek istediğin her şey: ek test, okul ödevi, tekrar. Soru hedefi yazarsan günün toplamına eklenir.</span></header>
      ${custom.length ? `<ul class="tasks">${custom.map(t => taskRow(t, d)).join('')}</ul>` : ''}
      <form class="add-form" data-form="custom" data-date="${d}">
        <input class="inp" name="title" maxlength="140" placeholder="Görev (ör. Limit fasikülü 3. test)" aria-label="Görev adı" required>
        <input class="inp" name="target" type="number" min="0" max="999" placeholder="Soru hedefi" aria-label="Soru hedefi">
        <button class="btn primary" type="submit">Ekle</button>
      </form></div>`);
    h += `</div>
      <div class="dayend">
        <div class="card">
          <h3>Günün toplamı</h3>
          <div class="total-big"><span data-live="solved2">${s.solved}</span> <small>soru · hedef ${s.target}</small></div>
          <div class="by-subj" data-live="subj">${subjChips(subj)}</div>
          <p class="muted" style="margin:10px 0 0;font-size:13px">Soru kutularına sayı yazdıkça toplam kendiliğinden güncellenir. Genel ve branş denemeleri işaretlenince soru sayıları toplama eklenir.</p>
        </div>
        <div class="card">
          <h3>Gün notu</h3>
          <div class="field"><textarea data-note="${d}" maxlength="3000" placeholder="Bugün neyi iyi yaptın, nerede zorlandın?" aria-label="Gün notu">${esc(st.notes[d] || '')}</textarea></div>
          ${isPastOrToday && !st.closed[d] && d <= S.plan.lastStudy ? `<div class="form-actions"><button class="btn" type="button" data-act="close-day" data-date="${d}">Günü kapat, kalanları sonraki günlere dağıt</button></div>` : ''}
          ${hidden.length ? `<details class="hidden-list"><summary>Kaldırılan görevler (${hidden.length})</summary><ul class="tasks">${hidden.map(t => `<li><span></span><span class="t">${esc(t.title)}</span><span class="r"><button class="btn sm" type="button" data-unhide="${esc(t.key)}">Geri al</button></span></li>`).join('')}</ul></details>` : ''}
        </div>
      </div>`;
    return h;
  }
  const subjChips = subj => Object.keys(subj).length ? Object.entries(subj).map(([k, n]) => `<span class="c-${SUBJ_CLS[k] || 'rut'}">${esc(SUBJ_LABEL[k] || k)}: <b>${n}</b></span>`).join('') : '<span class="muted" style="background:none;padding:0">Henüz soru girilmedi.</span>';
  function updateLive() {
    if (!S.view || S.view.name !== 'day') return;
    const d = clampDay(S.view.date || S.today), day = planDay(d);
    const s = Y.dayStats(day, S.progress, speed());
    const set = (k, v) => document.querySelectorAll(`[data-live="${k}"]`).forEach(el => { el.textContent = v; });
    set('solved', s.solved); set('solved2', s.solved); set('done', s.done);
    const sb = document.querySelector('[data-live="solvedBar"]'); if (sb) sb.style.width = (s.target ? Math.min(100, s.solved / s.target * 100) : 0) + '%';
    const db = document.querySelector('[data-live="doneBar"]'); if (db) db.style.width = Math.round(s.pct * 100) + '%';
    const sj = document.querySelector('[data-live="subj"]'); if (sj) sj.innerHTML = subjChips(bySubject(day));
  }

  // ---------- HAFTALIK ----------
  function viewWeek(arg) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(arg || '') ? arg : clampDay(S.today);
    const mon = dt.mondayOf(base);
    const dates = Array.from({ length: 7 }, (_, i) => dt.addDays(mon, i));
    const st = S.progress;
    const agg = Y.completeBaseSet(st);
    let solved = 0, target = 0, done = 0, total = 0, vids = 0, vidsDone = 0, genelP = 0, genelD = 0, gap = 0;
    const bars = [];
    const cols = dates.map(d => {
      const day = planDay(d);
      if (!day) { bars.push({ label: Y.WD[dt.dow(d)].slice(0, 3), value: 0 }); return `<div class="wday" style="cursor:default;opacity:.5"><div class="h"><b>${Y.WD[dt.dow(d)]}</b><span>${dt.fmtShort(d)}</span></div><div class="q">Program dışı</div></div>`; }
      const s = Y.dayStats(day, st, speed());
      const sa = Y.dayStats(day, st, speed(), agg);
      solved += sa.solved; target += sa.target; done += sa.done; total += sa.total; vids += sa.videos; vidsDone += sa.videosDone;
      if (d < S.today || st.closed[d]) gap += Math.max(0, sa.target - sa.solved);
      bars.push({ label: Y.WD[dt.dow(d)].slice(0, 3), value: s.solved, target: s.target, title: dt.fmtShort(d), current: d === S.today });
      for (const t of Y.planTasks(day)) if (t.kind === 'deneme' && t.exam && !st.hidden[t.key]) { genelP++; if (Y.isComplete(t, st) || agg.has(t.key)) genelD++; }
      const items = day.blocks.filter(b => !b.brk && b.tasks && b.tasks.some(t => Y.countable(t) && !st.hidden[t.key])).map(b => {
        const ts = b.tasks.filter(t => Y.countable(t) && !st.hidden[t.key]);
        const dn = ts.filter(t => Y.isComplete(t, st)).length;
        return `<li class="c-${b.cls} ${dn === ts.length ? 'ok' : ''}"><i></i><span>${esc(b.title)}</span><em>${dn}/${ts.length}</em></li>`;
      });
      const ex = (st.extra[d] || []).filter(t => !st.hidden[t.key]);
      if (ex.length) { const dn = ex.filter(t => Y.isComplete(t, st)).length; items.unshift(`<li class="c-den ${dn === ex.length ? 'ok' : ''}"><i></i><span>Devreden + kendi</span><em>${dn}/${ex.length}</em></li>`); }
      return `<button type="button" class="wday ${d === S.today ? 'today' : ''}" data-goday="${d}">
        <div class="h"><b>${Y.WD[dt.dow(d)]}</b><span>${dt.fmtShort(d)}</span></div>
        ${day.tag ? `<span class="chip" style="justify-self:start">${esc(day.tag)}</span>` : ''}
        <div class="meter c-kim"><i style="width:${Math.round(s.pct * 100)}%"></i></div>
        <div class="q">${s.solved} / ${s.target} soru · %${Math.round(s.pct * 100)}</div>
        <ul>${items.join('')}</ul></button>`;
    });
    const inPlan = dates.map(planDay).filter(Boolean);
    const topics = weekTopics(inPlan);
    const prevMon = dt.addDays(mon, -7), nextMon = dt.addDays(mon, 7);
    const phase = inPlan[0] ? inPlan[0].phaseName : '';
    return `
      <div class="page-head">
        <div><h1 class="page-title">${dt.fmtShort(mon)} – ${dt.fmtDate(dates[6])}</h1><div class="sub">${inPlan[0] ? `${inPlan[0].w}. hafta · ${esc(phase)}` : 'Program dışı hafta'}</div></div>
        <div class="day-nav"><a class="icon-btn" style="display:grid;place-items:center;text-decoration:none" href="#hafta/${prevMon}" aria-label="Önceki hafta">←</a><a class="icon-btn" style="display:grid;place-items:center;text-decoration:none" href="#hafta/${nextMon}" aria-label="Sonraki hafta">→</a><a class="btn sm" href="#hafta">Bu hafta</a></div>
      </div>
      <div class="tiles">
        <div class="tile c-mat"><small>Haftalık soru</small><b>${solved}</b><span class="d muted">hedef ${target}</span><div class="meter"><i style="width:${target ? Math.min(100, solved / target * 100) : 0}%"></i></div></div>
        <div class="tile c-kim"><small>Görevler</small><b>%${total ? Math.round(done / total * 100) : 0}</b><span class="d muted">${done}/${total} tamam</span></div>
        <div class="tile"><small>Video</small><b>${vidsDone}/${vids}</b><span class="d muted">izlenen / planlanan</span></div>
        <div class="tile"><small>Genel deneme</small><b>${genelD}/${genelP}</b><span class="d muted">çözülen / planlanan</span></div>
        <div class="tile"><small>Soru açığı</small><b class="${gap ? 'down' : 'up'}">${gap}</b><span class="d muted">geçen günlerde</span></div>
      </div>
      <div class="card" style="margin-bottom:14px"><h3>Günlük soru (hedef kesikli)</h3>${CH.bars({ bars })}</div>
      <div class="week">${cols.join('')}</div>
      <div class="card" style="margin-top:14px"><h3>Bu haftanın konuları</h3>${topics.length ? topics.map(g => `<div class="wk c-${g.cls}" style="padding:0 0 8px">${g.names.map(n => `<span>${esc(n)}</span>`).join('')}</div>`).join('') : '<p class="empty">Bu hafta konu ataması yok.</p>'}</div>`;
  }

  // ---------- AYLIK ----------
  function viewMonth(arg) {
    const ym = /^\d{4}-\d{2}$/.test(arg || '') ? arg : clampDay(S.today).slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const first = `${ym}-01`;
    const nd = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (dt.dow(first) + 6) % 7;
    const st = S.progress;
    const agg = Y.completeBaseSet(st);
    let cells = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(x => `<div class="dow">${x.toUpperCase()}</div>`).join('');
    for (let i = 0; i < lead; i++) cells += '<div class="mcell out" aria-hidden="true"></div>';
    let solved = 0, target = 0, done = 0, total = 0, genelP = 0, genelD = 0, best = null, elapsed = 0;
    const bars = [];
    for (let k = 1; k <= nd; k++) {
      const d = `${ym}-${String(k).padStart(2, '0')}`;
      const day = planDay(d);
      if (!day) { cells += `<div class="mcell off"><div class="n">${k}</div></div>`; continue; }
      const s = Y.dayStats(day, st, speed());
      const sa = Y.dayStats(day, st, speed(), agg);
      solved += sa.solved; target += sa.target;
      if (d <= S.today) { done += sa.done; total += sa.total; elapsed++; }
      if (!best || s.solved > best.n) best = { d, n: s.solved };
      for (const t of Y.planTasks(day)) if (t.kind === 'deneme' && t.exam && !st.hidden[t.key]) { genelP++; if (Y.isComplete(t, st) || agg.has(t.key)) genelD++; }
      bars.push({ label: String(k), value: s.solved, target: s.target, title: dt.fmtShort(d), current: d === S.today });
      const tagL = /TYT Den|TYT Sın/.test(day.tag) ? 'TYT' : /AYT Den|AYT Sın/.test(day.tag) ? 'AYT' : day.tag === 'Branş' ? 'BR' : day.tag === 'Son prova' ? 'SP' : '';
      cells += `<button type="button" class="mcell p${day.phase} ${d === S.today ? 'today' : ''}" data-goday="${d}" aria-label="${dt.fmtDate(d)}, ${s.solved} soru, yüzde ${Math.round(s.pct * 100)}">
        <span class="n">${k}${tagL ? `<em>${tagL}</em>` : ''}</span>
        <span class="s">${s.solved ? s.solved + ' soru' : (d < S.today ? '0 soru' : s.target + ' hedef')}</span>
        <span class="meter c-kim"><i style="width:${Math.round(s.pct * 100)}%"></i></span></button>`;
    }
    const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const hasPrev = prev >= S.plan.start.slice(0, 7), hasNext = next <= S.plan.ayt.slice(0, 7);
    const totalDays = dt.diffDays(S.plan.start, S.plan.ayt) + 1;
    const phaseBar = S.plan.phases.map(p => `<div class="p${p.n}" style="flex:${dt.diffDays(p.from, p.to) + 1} 1 0"><b>${esc(p.name)}</b><span>${dt.fmtShort(p.from)} – ${dt.fmtShort(p.to)}</span></div>`).join('');
    return `
      <div class="page-head">
        <div><h1 class="page-title">${Y.MONTHS[m - 1]} ${y}</h1><div class="sub">${totalDays} günlük programın aylık görünümü</div></div>
        <div class="day-nav">${hasPrev ? `<a class="icon-btn" style="display:grid;place-items:center;text-decoration:none" href="#ay/${prev}" aria-label="Önceki ay">←</a>` : ''}${hasNext ? `<a class="icon-btn" style="display:grid;place-items:center;text-decoration:none" href="#ay/${next}" aria-label="Sonraki ay">→</a>` : ''}<a class="btn sm" href="#ay">Bu ay</a></div>
      </div>
      <div class="tiles">
        <div class="tile c-mat"><small>Aylık soru</small><b>${solved}</b><span class="d muted">hedef ${target}</span><div class="meter"><i style="width:${target ? Math.min(100, solved / target * 100) : 0}%"></i></div></div>
        <div class="tile"><small>Günlük ortalama</small><b>${elapsed ? Math.round(solved / elapsed) : 0}</b><span class="d muted">geçen ${elapsed} gün</span></div>
        <div class="tile c-kim"><small>Tamamlanma</small><b>%${total ? Math.round(done / total * 100) : 0}</b><span class="d muted">geçen günlerde</span></div>
        <div class="tile"><small>Genel deneme</small><b>${genelD}/${genelP}</b><span class="d muted">çözülen / planlanan</span></div>
        <div class="tile"><small>En iyi gün</small><b>${best && best.n ? best.n : '—'}</b><span class="d muted">${best && best.n ? dt.fmtShort(best.d) : 'henüz yok'}</span></div>
      </div>
      <div class="card" style="margin-bottom:14px"><div class="mcal">${cells}</div>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">Üst renk şeridi programın evresini gösterir. TYT / AYT: genel deneme, BR: branş denemesi günü, SP: son prova.</p></div>
      <div class="card" style="margin-bottom:14px"><h3>Günlük soru sayısı</h3>${CH.bars({ bars })}</div>
      <div class="card"><h3>Sınava kadar program evreleri</h3><div class="phasebar">${phaseBar}</div></div>`;
  }

  // ---------- DENEMELER ----------
  const EXAM = {
    tyt: { title: 'TYT Denemeleri', total: 120,
      sections: [['tr', 'Türkçe', 40], ['tar', 'Tarih', 5], ['cog', 'Coğrafya', 5], ['fel', 'Felsefe', 5], ['din', 'Din Kültürü', 5], ['mat', 'Matematik', 30], ['geo', 'Geometri', 10], ['fiz', 'Fizik', 7], ['kim', 'Kimya', 7], ['bio', 'Biyoloji', 6]],
      groups: [['Türkçe', ['tr'], 40, 'tyt'], ['Sosyal', ['tar', 'cog', 'fel', 'din'], 20, 'sos'], ['Temel Matematik', ['mat', 'geo'], 40, 'mat'], ['Fen', ['fiz', 'kim', 'bio'], 20, 'kim']] },
    ayt: { title: 'AYT Denemeleri · Sayısal', total: 80,
      sections: [['mat', 'Matematik', 30], ['geo', 'Geometri', 10], ['fiz', 'Fizik', 14], ['kim', 'Kimya', 13], ['bio', 'Biyoloji', 13]],
      groups: [['Matematik', ['mat', 'geo'], 40, 'mat', 'amat'], ['Fizik', ['fiz'], 14, 'fiz', 'fiz'], ['Kimya', ['kim'], 13, 'kim', 'kim'], ['Biyoloji', ['bio'], 13, 'bio', 'bio']] },
  };
  const ERR = [['bilgi', 'Bilgi eksikliği'], ['islem', 'İşlem hatası'], ['dikkat', 'Dikkat / okuma'], ['sure', 'Süre yetmedi']];
  const netOf = (rec, keys) => keys.reduce((a, k) => { const v = (rec.s || {})[k] || [0, 0]; return a + (Number(v[0]) || 0) - (Number(v[1]) || 0) / 4; }, 0);
  const totalNet = (type, rec) => netOf(rec, EXAM[type].sections.map(s => s[0]));
  function targetFor(type) { const t = S.profile.targetNets; return type === 'tyt' ? Number(t.tyt) || 0 : (Number(t.amat) || 0) + (Number(t.fiz) || 0) + (Number(t.kim) || 0) + (Number(t.bio) || 0); }
  function viewExams(type, newDate, editId) {
    const cfg = EXAM[type];
    const recs = (S.exams[type] || []).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
    const nets = recs.map(r => totalNet(type, r));
    const last = nets[nets.length - 1], prev = nets[nets.length - 2];
    const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const target = targetFor(type);
    const delta = last != null && prev != null ? last - prev : null;
    const pts = recs.map((r, i) => ({ label: dt.fmtShort(r.date), value: nets[i], title: `${dt.fmtShort(r.date)} ${r.name || ''}` }));
    const minis = cfg.groups.map(([name, keys, q, cls, tkey]) => {
      const vals = recs.map(r => netOf(r, keys));
      const lv = vals[vals.length - 1], pv = vals[vals.length - 2];
      const d = lv != null && pv != null ? lv - pv : null;
      const tgt = tkey ? Number(S.profile.targetNets[tkey]) || null : null;
      return `<div class="card mini c-${cls}"><h4>${name}<span class="${d == null ? 'flat' : d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${lv != null ? r2(lv) + ' / ' + q : '—'}${d != null ? ' · ' + sign(d) : ''}</span></h4>
        ${CH.line({ points: recs.map((r, i) => ({ label: dt.fmtShort(r.date), value: vals[i] })), max: q, target: tgt, height: 170 })}</div>`;
    }).join('');
    const lastN = recs.slice(-5);
    const errSum = Object.fromEntries(ERR.map(([k]) => [k, lastN.reduce((a, r) => a + (Number((r.err || {})[k]) || 0), 0)]));
    const errMax = Math.max(1, ...Object.values(errSum));
    const groupRatios = cfg.groups.map(([name, keys, q]) => ({ name, r: recs.length ? avg(recs.slice(-3).map(r => netOf(r, keys))) / q : 0 })).sort((a, b) => a.r - b.r);
    const editing = editId ? recs.find(r => String(r.id) === String(editId)) : null;
    const f = editing || { date: newDate || clampDay(S.today), name: '', minutes: type === 'tyt' ? 165 : 180, s: {}, err: {}, notes: '' };
    const formRows = cfg.sections.map(([k, n, q]) => {
      const v = (f.s || {})[k] || ['', ''];
      return `<div class="sec-row"><span>${n}</span><input type="number" min="0" max="${q}" name="d_${k}" value="${esc(v[0])}" aria-label="${n} doğru" data-exam-in><input type="number" min="0" max="${q}" name="y_${k}" value="${esc(v[1])}" aria-label="${n} yanlış" data-exam-in><span class="net" data-net="${k}">0</span><span class="q">${q} soru</span></div>`;
    }).join('');
    const table = recs.slice().reverse().map((r, idx, arr) => {
      const i = recs.length - 1 - idx;
      const d = i > 0 ? nets[i] - nets[i - 1] : null;
      return `<tr><td>${dt.fmtShort(r.date)}</td><td>${esc(r.name || '—')}</td>${cfg.groups.map(([, keys]) => `<td>${r2(netOf(r, keys))}</td>`).join('')}<td class="tot">${r2(nets[i])}</td><td class="${d == null ? 'flat' : d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${d == null ? '—' : sign(d)}</td>
        <td><a class="btn sm" href="#${type}/duzenle/${esc(r.id)}">Düzenle</a> <button class="btn sm danger" type="button" data-exam-del="${esc(r.id)}" data-type="${type}">Sil</button></td></tr>`;
    }).join('');
    return `
      <div class="page-head"><div><h1 class="page-title">${cfg.title}</h1><div class="sub">${recs.length} deneme · netler doğru − yanlış/4 ile hesaplanır</div></div>
        <div class="day-nav"><a class="btn ${type === 'tyt' ? 'primary' : ''}" href="#tyt">TYT</a><a class="btn ${type === 'ayt' ? 'primary' : ''}" href="#ayt">AYT</a></div></div>
      <div class="tiles">
        <div class="tile"><small>Son deneme</small><b>${last != null ? r2(last) : '—'}</b><span class="d ${delta == null ? 'flat' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}">${delta == null ? (nets.length ? 'ilk denemen' : 'ilk denemeni gir') : (delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '') + sign(delta) + ' net'}</span></div>
        <div class="tile"><small>Son 3 ortalama</small><b>${nets.length ? r2(avg(nets.slice(-3))) : '—'}</b><span class="d muted">genel ort. ${nets.length ? r2(avg(nets)) : '—'}</span></div>
        <div class="tile"><small>En yüksek</small><b>${nets.length ? r2(Math.max(...nets)) : '—'}</b><span class="d muted">/ ${cfg.total} soru</span></div>
        <div class="tile c-kim"><small>Hedef</small><b>${target}</b><span class="d ${last != null && last >= target ? 'up' : 'muted'}">${last != null ? (last >= target ? 'hedefe ulaştın' : r2(target - last) + ' net kaldı') : 'Profilim’den değiştir'}</span></div>
      </div>
      <div class="card" style="margin-bottom:14px"><h3>Toplam net</h3>${CH.line({ points: pts, target, max: null })}</div>
      <div class="minis" style="margin-bottom:14px">${minis}</div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h3>Net kaybı nedenleri</h3><p class="hint">Son ${lastN.length || 0} denemede girdiğin hata türleri</p>
          ${lastN.length ? `<div class="errbars">${ERR.map(([k, n]) => `<div><span>${n}</span><span class="meter c-${k === 'bilgi' ? 'bio' : k === 'islem' ? 'fiz' : k === 'dikkat' ? 'tyt' : 'geo'}"><i style="width:${errSum[k] / errMax * 100}%"></i></span><b class="mono">${errSum[k]}</b></div>`).join('')}</div>` : '<p class="empty">Deneme ekledikçe burada görünür.</p>'}</div>
        <div class="card"><h3>Analiz</h3>${recs.length ? `<ul class="analysis">
          <li>En zayıf bölüm (son 3 ortalama): <b>${esc(groupRatios[0].name)}</b>, doğruluk oranı %${Math.round(groupRatios[0].r * 100)}.</li>
          <li>En güçlü bölüm: <b>${esc(groupRatios[groupRatios.length - 1].name)}</b>, %${Math.round(groupRatios[groupRatios.length - 1].r * 100)}.</li>
          ${nets.length >= 2 ? `<li>İlk denemenden bu yana <b>${sign(last - nets[0])}</b> net ${last - nets[0] >= 0 ? 'artış' : 'düşüş'}.</li>` : ''}
          ${Object.values(errSum).some(Boolean) ? `<li>En çok net kaybettiren: <b>${esc(ERR.find(([k]) => errSum[k] === Math.max(...Object.values(errSum)))[1])}</b>.</li>` : ''}
        </ul>` : '<p class="empty">İlk denemeni ekle; zayıf ve güçlü bölümlerin burada çıkacak.</p>'}</div>
      </div>
      <div class="card exam-form" id="examForm" style="margin-bottom:14px">
        <h3>${editing ? 'Denemeyi düzenle' : 'Deneme ekle'}</h3>
        <form data-form="exam" data-type="${type}" data-id="${editing ? esc(editing.id) : ''}">
          <div class="form-grid" style="margin-bottom:10px">
            <div class="field"><label for="ex-date">Tarih</label><input id="ex-date" type="date" name="date" value="${esc(f.date)}" required></div>
            <div class="field"><label for="ex-name">Yayın / deneme adı</label><input id="ex-name" name="name" maxlength="80" value="${esc(f.name)}" placeholder="ör. 3D TYT-5"></div>
            <div class="field"><label for="ex-min">Süre (dk)</label><input id="ex-min" type="number" name="minutes" min="1" max="300" value="${esc(f.minutes)}"></div>
          </div>
          <div class="sec-row head"><span>Bölüm</span><span style="text-align:right">Doğru</span><span style="text-align:right">Yanlış</span><span style="text-align:right">Net</span><span class="q">Soru</span></div>
          ${formRows}
          <div class="total"><span>Toplam net</span><span class="mono" data-net="total">0</span></div>
          <h4 style="margin:14px 0 6px;font:700 15px var(--f-display)">Yanlış ve boşların nedeni (soru sayısı)</h4>
          <div class="form-grid">${ERR.map(([k, n]) => `<div class="field"><label for="er-${k}">${n}</label><input id="er-${k}" type="number" min="0" max="200" name="e_${k}" value="${esc((f.err || {})[k] || '')}"></div>`).join('')}</div>
          <div class="field" style="margin-top:10px"><label for="ex-notes">Yanlış yaptığım konular / notlar</label><textarea id="ex-notes" name="notes" maxlength="3000" placeholder="ör. Türev max-min, Kimyasal denge, paragraf süre">${esc(f.notes || '')}</textarea></div>
          <div class="form-actions"><button class="btn primary" type="submit">${editing ? 'Değişiklikleri kaydet' : 'Denemeyi kaydet'}</button>${editing ? `<a class="btn" href="#${type}">Vazgeç</a>` : ''}<span class="msg" data-msg hidden></span></div>
        </form>
      </div>
      <div class="card"><h3>Tüm denemeler</h3>${recs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tarih</th><th>Yayın</th>${cfg.groups.map(g => `<th>${g[0]}</th>`).join('')}<th>Toplam</th><th>Değişim</th><th></th></tr></thead><tbody>${table}</tbody></table></div>` : '<p class="empty">Henüz deneme yok.</p>'}</div>`;
  }
  function updateExamNets(form) {
    const type = form.dataset.type, cfg = EXAM[type];
    let tot = 0;
    for (const [k] of cfg.sections) {
      const d = Number(form.elements['d_' + k].value) || 0, y = Number(form.elements['y_' + k].value) || 0;
      const n = d - y / 4; tot += n;
      const el = form.querySelector(`[data-net="${k}"]`); if (el) el.textContent = r2(n);
    }
    const t = form.querySelector('[data-net="total"]'); if (t) t.textContent = r2(tot);
  }

  // ---------- PROFİL ----------
  function analysis() {
    const st = S.progress;
    const past = S.plan.days.filter(d => d.date <= S.today);
    const daily = past.map(d => ({ d: d.date, s: Y.dayStats(d, st, speed()) }));
    const totalSolved = daily.reduce((a, x) => a + x.s.solved, 0);
    const last7 = daily.slice(-7).reduce((a, x) => a + x.s.solved, 0);
    const target7 = daily.slice(-7).reduce((a, x) => a + x.s.target, 0);
    const best = daily.reduce((b, x) => (x.s.solved > (b ? b.s.solved : -1) ? x : b), null);
    let streak = 0;
    for (let i = daily.length - 1; i >= 0; i--) {
      const ok = daily[i].s.solved >= 30 || daily[i].s.pct >= 0.4;
      if (ok) streak++; else if (i === daily.length - 1) continue; else break;
    }
    const base = Y.doneBaseSet(st);
    let vTotal = 0, vDone = 0;
    for (const d of S.plan.days) if (d.phase === 1) for (const b of d.blocks) if (b.tasks) for (const t of b.tasks) if ((t.kind === 'video' || t.kind === 'book') && !t.opt) { vTotal++; if (base.has(t.key)) vDone++; }
    let carriedOpen = 0;
    for (const arr of Object.values(st.extra)) for (const t of arr) if (t.parent && !Y.isComplete(t, st) && !st.carried[t.key] && (t.kind === 'video' || t.kind === 'book')) carriedOpen++;
    const ex = type => { const recs = (S.exams[type] || []).slice().sort((a, b) => a.date.localeCompare(b.date)); const nets = recs.map(r => totalNet(type, r)); return { n: nets.length, last: nets[nets.length - 1], avg3: nets.length ? nets.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, nets.length) : null, recs }; };
    const tyt = ex('tyt'), ayt = ex('ayt');
    const tips = [];
    if (!tyt.n && !ayt.n) tips.push('Henüz deneme girmedin. İlk denemenden sonra zayıf bölümlerin otomatik çıkacak.');
    if (tyt.n) { const t = targetFor('tyt'); tips.push(tyt.avg3 >= t ? `TYT son 3 ortalaman (${r2(tyt.avg3)}) hedefinin üstünde. Hedefini yükseltmeyi düşün.` : `TYT son 3 ortalaman ${r2(tyt.avg3)}, hedefin ${t}. Aradaki ${r2(t - tyt.avg3)} netin en ucuz kaynağı genelde paragraf ve problemdir: sabah rutinini atlama.`); }
    if (ayt.n) {
      const am = ayt.recs.slice(-3).map(r => netOf(r, ['mat', 'geo'])); const amAvg = am.reduce((a, b) => a + b, 0) / am.length; const tg = Number(S.profile.targetNets.amat) || 0;
      tips.push(amAvg >= tg ? `AYT Matematik ortalaman (${r2(amAvg)}) hedefte. Sıralamayı en çok matematik taşır; bu tempoyu koru.` : `AYT Matematik ortalaman ${r2(amAvg)}, hedefin ${tg}. En düşük konularını “Zayıf konularım” listesine ekle; deneme kampında programına eklenir.`);
      const fen = ['fiz', 'kim', 'bio'].map(k => ({ k, v: ayt.recs.slice(-3).reduce((a, r) => a + netOf(r, [k]), 0) / Math.min(3, ayt.n), t: Number(S.profile.targetNets[k]) || 0 })).sort((a, b) => (a.v - a.t) - (b.v - b.t));
      if (fen[0].v < fen[0].t) tips.push(`Fen’de hedefe en uzak ders ${SUBJ_LABEL[fen[0].k]} (${r2(fen[0].v)} / ${fen[0].t}).`);
    }
    if (target7 && last7 < target7 * 0.7) tips.push(`Son 7 günde ${last7} soru çözdün, hedef ${target7}. Hedefin %70’inin altındasın; önce akşam matematiği ve rutini tamamla.`);
    if (carriedOpen > 8) tips.push(`Devreden ${carriedOpen} video var. Pazar günlerinin devreden kapasitesi daha yüksek; o günleri telafi için kullan.`);
    if (streak >= 3) tips.push(`${streak} gündür aralıksız çalışıyorsun. Zinciri kırma.`);
    return { totalSolved, last7, target7, best, streak, vTotal, vDone, avg: past.length ? Math.round(totalSolved / past.length) : 0, tyt, ayt, tips };
  }
  function viewProfile() {
    const p = S.profile, u = S.user, a = analysis();
    const left = dt.diffDays(S.today, S.plan.exam);
    const allTopics = [...new Set(Object.values(Y.TOPICS).flat().map(t => t.name))];
    const s = S.settings;
    return `
      <div class="hero"><div><h1>Merhaba ${esc(u.firstName)}</h1><p>${p.university || p.department ? esc([p.university, p.department].filter(Boolean).join(' · ')) + ' · ' : ''}hedef sayısal sıralama: ${Number(p.targetRank || 0).toLocaleString('tr-TR')}</p><p style="margin-top:10px">“${esc(quoteFor(S.today))}”</p></div>
        <div class="big">${Math.max(0, left)}<small>gün kaldı · TYT ${dt.fmtShort(S.plan.exam)}</small></div></div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h2>Kişisel bilgiler</h2>
          <form data-form="profile" class="stack">
            <div class="form-grid">
              <div class="field"><label for="pf-fn">Ad</label><input id="pf-fn" name="firstName" value="${esc(u.firstName)}" maxlength="50" required></div>
              <div class="field"><label for="pf-ln">Soyad</label><input id="pf-ln" name="lastName" value="${esc(u.lastName)}" maxlength="50" required></div>
            </div>
            <div class="form-grid">
              <div class="field"><label>Kullanıcı adı</label><input value="${esc(u.username)}" disabled></div>
              <div class="field"><label>E-posta</label><input value="${esc(u.email)}" disabled><span class="muted" style="font-size:12px">✓ doğrulandı</span></div>
            </div>
            <div class="form-grid">
              <div class="field"><label for="pf-uni">Hedef üniversite</label><input id="pf-uni" name="university" value="${esc(p.university)}" maxlength="100" placeholder="ör. Ege Üniversitesi"></div>
              <div class="field"><label for="pf-dep">Hedef bölüm</label><input id="pf-dep" name="department" value="${esc(p.department)}" maxlength="100" placeholder="ör. Bilgisayar Mühendisliği"></div>
            </div>
            <div class="field"><label for="pf-rank">Hedef sayısal sıralama</label><input id="pf-rank" type="number" name="targetRank" min="1" max="3000000" value="${esc(p.targetRank)}"></div>
            <div class="field"><label for="pf-why">Bu hedef benim için neden önemli?</label><textarea id="pf-why" name="why" maxlength="2000" placeholder="Zor günlerde bunu okuyacaksın.">${esc(p.why)}</textarea></div>
            <div class="form-actions"><button class="btn primary" type="submit">Kaydet</button><span class="msg" data-msg hidden></span></div>
          </form></div>
        <div class="stack">
          <div class="card"><h2>Hedef netler</h2><p class="hint">Grafiklerdeki hedef çizgileri bunlardan çizilir. 100 bin sayısal için başlangıç önerisi; her yıl ÖSYM puan-sıralama tablolarına göre güncelle. Matematik neti sıralamayı en çok etkiler.</p>
            <form data-form="targets"><div class="form-grid">
              ${[['tyt', 'TYT toplam', 120], ['amat', 'AYT Matematik', 40], ['fiz', 'AYT Fizik', 14], ['kim', 'AYT Kimya', 13], ['bio', 'AYT Biyoloji', 13]].map(([k, n, q]) => `<div class="field"><label for="tg-${k}">${n} (/${q})</label><input id="tg-${k}" type="number" step="0.25" min="0" max="${q}" name="${k}" value="${esc(p.targetNets[k])}"></div>`).join('')}
            </div><div class="form-actions"><button class="btn primary" type="submit">Hedefleri kaydet</button><span class="muted">AYT toplam: <b>${targetFor('ayt')}</b></span><span class="msg" data-msg hidden></span></div></form></div>
          <div class="card"><h2>Kişisel analiz</h2>
            <div class="kv">
              <div><small>Toplam soru</small><b>${a.totalSolved.toLocaleString('tr-TR')}</b></div>
              <div><small>Son 7 gün</small><b>${a.last7}</b></div>
              <div><small>Günlük ortalama</small><b>${a.avg}</b></div>
              <div><small>Seri</small><b>${a.streak} gün</b></div>
              <div><small>Konu videoları</small><b>%${a.vTotal ? Math.round(a.vDone / a.vTotal * 100) : 0}</b></div>
              <div><small>En iyi gün</small><b>${a.best && a.best.s.solved ? a.best.s.solved : '—'}</b></div>
              <div><small>TYT son / ort.</small><b>${a.tyt.n ? r2(a.tyt.last) + ' / ' + r2(a.tyt.avg3) : '—'}</b></div>
              <div><small>AYT son / ort.</small><b>${a.ayt.n ? r2(a.ayt.last) + ' / ' + r2(a.ayt.avg3) : '—'}</b></div>
            </div>
            <ul class="analysis">${a.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
        </div>
      </div>
      <div class="grid3" style="margin-bottom:14px">
        <div class="card"><h2>Zayıf konularım</h2><p class="hint">1 Mayıs’tan sonra deneme kampında her gün bu konulardan çalışma eklenir.</p>
          <div class="tags">${(p.weakTopics || []).map((t, i) => `<span>${esc(t)}<button class="x" type="button" data-weak-del="${i}" aria-label="${esc(t)} sil">×</button></span>`).join('') || '<span class="muted" style="border:0;background:none;padding:0">Henüz konu yok.</span>'}</div>
          <form data-form="weak" class="inline-add"><input class="inp" name="topic" list="topicList" maxlength="80" placeholder="ör. Türev 3: ekstremum" aria-label="Zayıf konu" required><button class="btn primary" type="submit">Ekle</button></form>
          <datalist id="topicList">${allTopics.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
        <div class="card"><h2>Güçlü yönlerim</h2><p class="hint">Kendine hatırlat: nerede iyisin, ne işe yarıyor?</p>
          <div class="field"><textarea data-pf="strengths" maxlength="2000" placeholder="ör. Problemlerde hızlıyım, biyolojide kavramları iyi biliyorum." aria-label="Güçlü yönlerim">${esc(p.strengths)}</textarea></div></div>
        <div class="card"><h2>Motivasyon sözlerim</h2><p class="hint">Eklediğin sözler günlük sayfada ve burada sırayla görünür.</p>
          <div class="journal">${(p.quotes || []).map((q, i) => `<article><header><span>Senin sözün</span><button class="x" type="button" data-quote-del="${i}" aria-label="Sözü sil">×</button></header>${esc(q)}</article>`).join('')}</div>
          <form data-form="quote" class="inline-add" style="margin-top:10px"><input class="inp" name="quote" maxlength="200" placeholder="Seni motive eden bir söz" aria-label="Motivasyon sözü" required><button class="btn primary" type="submit">Ekle</button></form></div>
      </div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h2>Haftalık değerlendirme günlüğüm</h2><p class="hint">Her pazar 3 cümle: ne iyi gitti, ne aksadı, gelecek hafta neyi değiştireceğim?</p>
          <form data-form="journal" class="stack"><div class="field"><textarea name="text" maxlength="3000" placeholder="Bu hafta..." aria-label="Değerlendirme" required></textarea></div><div><button class="btn primary" type="submit">Günlüğe ekle</button></div></form>
          <div class="journal">${(p.journal || []).slice().reverse().map((j, i) => `<article><header><span>${dt.fmtDate(j.date)}</span><button class="x" type="button" data-journal-del="${p.journal.length - 1 - i}" aria-label="Kaydı sil">×</button></header>${esc(j.text)}</article>`).join('')}</div></div>
        <div class="stack">
          <div class="card"><h2>Program ayarları</h2><p class="hint">Tarihleri değiştirirsen videolar ve konular yeni aralığa yeniden dağıtılır; işaretlediğin videolar korunur.</p>
            <form data-form="settings"><div class="form-grid">
              <div class="field"><label for="st-start">Başlangıç</label><input id="st-start" type="date" name="startDate" value="${esc(s.startDate)}" required></div>
              <div class="field"><label for="st-konu">Konu kampı bitişi</label><input id="st-konu" type="date" name="konuEnd" value="${esc(s.konuEnd)}" required></div>
              <div class="field"><label for="st-pek">Pekiştirme bitişi</label><input id="st-pek" type="date" name="pekEnd" value="${esc(s.pekEnd)}" required></div>
              <div class="field"><label for="st-exam">TYT sınav günü</label><input id="st-exam" type="date" name="examDate" value="${esc(s.examDate)}" required></div>
              <div class="field"><label for="st-int">Soru yoğunluğu</label><select id="st-int" name="intensity">${[['derece', 'Derece (tam hedef)'], ['yogun', 'Yoğun (%85)'], ['normal', 'Normal (%70)']].map(([v, n]) => `<option value="${v}" ${s.intensity === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
              <div class="field"><label for="st-speed">Video hızı</label><select id="st-speed" name="speed">${[1, 1.25, 1.5, 1.75, 2].map(v => `<option value="${v}" ${Number(s.speed) === v ? 'selected' : ''}>${v}x</option>`).join('')}</select></div>
            </div><div class="form-actions"><button class="btn primary" type="submit">Programı güncelle</button><span class="msg" data-msg hidden></span></div></form></div>
          <div class="card"><h2>Hesap</h2>
            <form data-form="password"><div class="form-grid">
              <div class="field"><label for="pw-c">Mevcut şifre</label><input id="pw-c" type="password" name="current" autocomplete="current-password" required></div>
              <div class="field"><label for="pw-n">Yeni şifre</label><input id="pw-n" type="password" name="next" autocomplete="new-password" minlength="8" required></div>
            </div><div class="form-actions"><button class="btn" type="submit">Şifreyi değiştir</button><button class="btn danger" type="button" data-act="logout">Çıkış yap</button><span class="msg" data-msg hidden></span></div></form></div>
        </div>
      </div>`;
  }

  // ---------- GİRİŞ / KAYIT ----------
  function renderAuth(mode, info) {
    S.auth = Object.assign(S.auth, info || {});
    const left = dt.diffDays(dt.todayISO(), Y.DEFAULTS.examDate);
    const brand = `<section class="auth-brand"><span class="exam">TYT 19 Haziran 2027 · ${Math.max(0, left)} gün</span><h1>YKS 2027 Ajandası</h1>
      <p>Sınav gününe kadar her gün ne izleyeceğin, kaç soru çözeceğin ve hangi denemeye gireceğin hazır. Sen işaretle, gerisini program takip etsin.</p>
      <ul><li>Günlük, haftalık ve aylık program</li><li>Bitmeyen görevler otomatik olarak sonraki günlere geçer</li><li>Soru sayacı ve gün sonu toplamı</li><li>TYT ve AYT deneme net grafikleri</li></ul></section>`;
    let form = '';
    if (mode === 'login') form = `<form class="auth-card" data-form="login"><h2>Giriş yap</h2>
        <div class="field"><label for="lg-u">Kullanıcı adı</label><input id="lg-u" name="username" autocomplete="username" required value="${esc(S.auth.username || '')}"></div>
        <div class="field"><label for="lg-p">Şifre</label><input id="lg-p" type="password" name="password" autocomplete="current-password" required></div>
        <button class="btn primary" type="submit">Giriş yap</button><p class="msg" data-msg hidden></p>
        <p class="switch">Hesabın yok mu? <button type="button" data-auth="register">Kayıt ol</button> · <button type="button" data-auth="forgot">Şifremi unuttum</button></p></form>`;
    else if (mode === 'register') form = `<form class="auth-card" data-form="register"><h2>Kayıt ol</h2>
        <div class="form-grid"><div class="field"><label for="rg-f">Ad</label><input id="rg-f" name="firstName" autocomplete="given-name" maxlength="50" required></div><div class="field"><label for="rg-l">Soyad</label><input id="rg-l" name="lastName" autocomplete="family-name" maxlength="50" required></div></div>
        <div class="field"><label for="rg-u">Kullanıcı adı</label><input id="rg-u" name="username" autocomplete="username" pattern="[a-zA-Z0-9_.]{3,24}" title="3–24 karakter: harf, rakam, nokta, alt çizgi" required></div>
        <div class="field"><label for="rg-e">E-posta</label><input id="rg-e" type="email" name="email" autocomplete="email" required></div>
        <div class="form-grid"><div class="field"><label for="rg-p">Şifre</label><input id="rg-p" type="password" name="password" autocomplete="new-password" minlength="8" required></div><div class="field"><label for="rg-p2">Şifre tekrar</label><input id="rg-p2" type="password" name="password2" autocomplete="new-password" minlength="8" required></div></div>
        <p class="muted" style="margin:0;font-size:13px">Şifre en az 8 karakter, en az bir harf ve bir rakam. Kayıttan sonra e-postana 6 haneli doğrulama kodu gelir.</p>
        <button class="btn primary" type="submit">Kayıt ol ve kod gönder</button><p class="msg" data-msg hidden></p>
        <p class="switch">Zaten hesabın var mı? <button type="button" data-auth="login">Giriş yap</button></p></form>`;
    else if (mode === 'verify') form = `<form class="auth-card" data-form="verify"><h2>E-postanı doğrula</h2>
        <p style="margin:0"><b>${esc(S.auth.emailMasked || 'e-posta adresine')}</b> adresine 6 haneli bir kod gönderdik. Kod 15 dakika geçerli.</p>
        ${S.auth.mailSent === false ? '<p class="msg">Sunucuda e-posta ayarı yapılmamış: kod, sunucunun çalıştığı konsol penceresine yazıldı. Gerçek e-posta için .env dosyasını doldur (README).</p>' : ''}
        <div class="field"><label for="vf-c">Doğrulama kodu</label><input id="vf-c" class="code-input" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="\\d{6}" maxlength="6" required></div>
        <button class="btn primary" type="submit">Doğrula ve giriş yap</button><p class="msg" data-msg hidden></p>
        <p class="switch"><button type="button" data-act="resend">Kodu tekrar gönder</button> · <button type="button" data-auth="login">Giriş ekranı</button></p></form>`;
    else if (mode === 'forgot') form = `<form class="auth-card" data-form="forgot"><h2>Şifremi unuttum</h2>
        <p style="margin:0" class="muted">Kullanıcı adını yaz; hesabının e-postasına sıfırlama kodu gönderelim.</p>
        <div class="field"><label for="fg-u">Kullanıcı adı</label><input id="fg-u" name="username" autocomplete="username" required value="${esc(S.auth.username || '')}"></div>
        <button class="btn primary" type="submit">Kod gönder</button><p class="msg" data-msg hidden></p>
        <p class="switch"><button type="button" data-auth="login">Giriş ekranı</button></p></form>`;
    else if (mode === 'reset') form = `<form class="auth-card" data-form="reset"><h2>Yeni şifre belirle</h2>
        <p style="margin:0" class="muted">E-postana gelen kodu ve yeni şifreni yaz.</p>
        ${S.auth.mailSent === false ? '<p class="msg">Sunucuda e-posta ayarı yok: kod sunucu konsoluna yazıldı.</p>' : ''}
        <div class="field"><label for="rs-c">Kod</label><input id="rs-c" class="code-input" name="code" inputmode="numeric" maxlength="6" required></div>
        <div class="field"><label for="rs-p">Yeni şifre</label><input id="rs-p" type="password" name="password" autocomplete="new-password" minlength="8" required></div>
        <button class="btn primary" type="submit">Şifreyi değiştir</button><p class="msg" data-msg hidden></p>
        <p class="switch"><button type="button" data-auth="login">Giriş ekranı</button></p></form>`;
    root.innerHTML = `<div class="auth">${brand}<section class="auth-form">${form}</section></div>`;
    document.title = 'Giriş · YKS 2027 Ajandası';
    const first = root.querySelector('.auth-card input:not([disabled])'); if (first) first.focus();
  }
  function showMsg(form, text, kind) { const el = form.querySelector('[data-msg]'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.className = 'msg' + (kind ? ' ' + kind : ''); }

  // ---------- olaylar ----------
  const confirmState = {};
  function twoStep(btn, key, label) {
    if (confirmState[key] && Date.now() - confirmState[key] < 4000) { delete confirmState[key]; return true; }
    confirmState[key] = Date.now();
    const old = btn.textContent; btn.textContent = label || 'Emin misin? Tekrar tıkla';
    setTimeout(() => { if (btn.isConnected) btn.textContent = old; }, 4000);
    return false;
  }
  function findTask(key) {
    const cur = S.view && S.view.name === 'day' ? planDay(clampDay(S.view.date || S.today)) : null;
    if (cur) for (const t of Y.dayTasks(cur, { ...S.progress, hidden: {} })) if (t.key === key) return { t, day: cur };
    for (const day of S.plan.days) {
      for (const t of Y.dayTasks(day, { ...S.progress, hidden: {} })) if (t.key === key) return { t, day };
    }
    return null;
  }
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.done != null) {
      const key = el.dataset.done, st = S.progress, f = findTask(key);
      if (el.checked) {
        st.done[key] = 1;
        if (f && (f.t.kind === 'soru' || (f.t.kind === 'custom' && f.t.target)) && !(Number(st.counts[key]) > 0)) st.counts[key] = f.t.target;
      } else {
        delete st.done[key];
        if (f && f.t.target && Number(st.counts[key]) >= f.t.target) delete st.counts[key];
      }
      save('progress'); rerender();
    } else if (el.matches('[data-goto]') && el.value) {
      location.hash = '#gun/' + el.value;
    }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.count != null) {
      const v = el.value === '' ? null : Math.max(0, Math.min(9999, Math.floor(Number(el.value) || 0)));
      if (v == null) delete S.progress.counts[el.dataset.count]; else S.progress.counts[el.dataset.count] = v;
      // satırın tik durumunu yerinde güncelle (odak kaybolmasın)
      const li = el.closest('li'), f = findTask(el.dataset.count);
      if (li && f) {
        const c = Y.isComplete(f.t, S.progress);
        li.classList.toggle('done', c);
        const cb = li.querySelector('input[type="checkbox"]'); if (cb) cb.checked = c;
      }
      save('progress'); updateLive();
    } else if (el.dataset.note != null) {
      const v = el.value.trim(); if (v) S.progress.notes[el.dataset.note] = el.value; else delete S.progress.notes[el.dataset.note];
      save('progress');
    } else if (el.dataset.pf) {
      S.profile[el.dataset.pf] = el.value; save('profile');
    } else if (el.matches('[data-exam-in]')) {
      updateExamNets(el.form);
    }
  });
  document.addEventListener('click', async e => {
    const t = e.target.closest('button, [data-goday]');
    if (!t) return;
    const st = S.progress;
    if (t.dataset.goday) { location.hash = '#gun/' + t.dataset.goday; return; }
    if (t.dataset.auth) { renderAuth(t.dataset.auth); return; }
    if (t.dataset.hide) { st.hidden[t.dataset.hide] = 1; save('progress'); rerender(); toast('Görev kaldırıldı. Gün sonundaki listeden geri alabilirsin.'); return; }
    if (t.dataset.unhide) { delete st.hidden[t.dataset.unhide]; save('progress'); rerender(); return; }
    if (t.dataset.del) {
      const arr = st.extra[t.dataset.date] || [];
      st.extra[t.dataset.date] = arr.filter(x => x.key !== t.dataset.del);
      delete st.done[t.dataset.del]; delete st.counts[t.dataset.del];
      save('progress'); rerender(); return;
    }
    if (t.dataset.weakDel != null) { S.profile.weakTopics.splice(Number(t.dataset.weakDel), 1); save('profile'); rebuild(); rerender(); return; }
    if (t.dataset.quoteDel != null) { S.profile.quotes.splice(Number(t.dataset.quoteDel), 1); save('profile'); rerender(); return; }
    if (t.dataset.journalDel != null) { if (!twoStep(t, 'j' + t.dataset.journalDel, 'Sil?')) return; S.profile.journal.splice(Number(t.dataset.journalDel), 1); save('profile'); rerender(); return; }
    if (t.dataset.examDel) {
      if (!twoStep(t, 'e' + t.dataset.examDel, 'Emin misin?')) return;
      S.exams[t.dataset.type] = (S.exams[t.dataset.type] || []).filter(r => String(r.id) !== t.dataset.examDel);
      save('exams'); rerender(); toast('Deneme silindi.'); return;
    }
    const act = t.dataset.act;
    if (act === 'close-day') {
      if (!twoStep(t, 'close' + t.dataset.date, 'Emin misin? Kalan görevler sonraki günlere taşınacak')) return;
      st.closed[t.dataset.date] = 1;
      const moved = Y.processCarry(S.plan, st, S.today);
      save('progress'); rerender(); toast(moved ? `${moved} görev sonraki günlere dağıtıldı.` : 'Gün kapatıldı. Kalan görev yok, tebrikler!');
    } else if (act === 'logout') {
      flushAll();
      try { await api('POST', '/api/auth/logout'); } catch (err) {}
      location.hash = ''; location.reload();
    } else if (act === 'resend') {
      t.disabled = true;
      const form = t.closest('form');
      try { const r = await api('POST', '/api/auth/resend', { username: S.auth.username }); S.auth.mailSent = r.mailSent; showMsg(form, 'Yeni kod gönderildi.', 'ok'); }
      catch (err) { showMsg(form, err.message, 'err'); }
      setTimeout(() => { if (t.isConnected) t.disabled = false; }, 60000);
    }
  });

  document.addEventListener('submit', async e => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const fd = Object.fromEntries(new FormData(form).entries());
    const btn = form.querySelector('button[type="submit"]');
    const busy = v => { if (btn) btn.disabled = v; };
    showMsg(form, '');
    try {
      if (kind === 'login') {
        busy(true);
        const r = await api('POST', '/api/auth/login', { username: fd.username, password: fd.password });
        if (r.needVerify) { renderAuth('verify', { username: r.username, emailMasked: r.emailMasked, mailSent: r.mailSent }); return; }
        location.hash = location.hash || '#bugun'; boot();
      } else if (kind === 'register') {
        if (fd.password !== fd.password2) return showMsg(form, 'Şifreler aynı değil.', 'err');
        busy(true);
        const r = await api('POST', '/api/auth/register', fd);
        renderAuth('verify', { username: r.username, emailMasked: r.emailMasked, mailSent: r.mailSent });
      } else if (kind === 'verify') {
        busy(true);
        await api('POST', '/api/auth/verify', { username: S.auth.username, code: fd.code });
        location.hash = '#profil'; boot(); toast('Hesabın doğrulandı. Profilini doldurarak başla!');
      } else if (kind === 'forgot') {
        busy(true);
        const r = await api('POST', '/api/auth/forgot', { username: fd.username });
        renderAuth('reset', { username: fd.username, mailSent: r.mailSent });
      } else if (kind === 'reset') {
        busy(true);
        await api('POST', '/api/auth/reset', { username: S.auth.username, code: fd.code, password: fd.password });
        renderAuth('login'); showMsg(root.querySelector('form'), 'Şifren değişti. Yeni şifrenle giriş yap.', 'ok');
      } else if (kind === 'custom') {
        const title = (fd.title || '').trim(); if (!title) return;
        const d = form.dataset.date, target = Math.max(0, Math.min(999, Number(fd.target) || 0));
        (S.progress.extra[d] = S.progress.extra[d] || []).push({ key: 'c:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'custom', title, target, sub: 'Kendi görevin', carry: true, subj: 'custom' });
        save('progress'); rerender();
        const nf = document.querySelector(`form[data-form="custom"] input[name="title"]`); if (nf) nf.focus();
      } else if (kind === 'exam') {
        const type = form.dataset.type, cfg = EXAM[type];
        const rec = { id: form.dataset.id || Date.now().toString(36), date: fd.date, name: (fd.name || '').trim(), minutes: Number(fd.minutes) || null, s: {}, err: {}, notes: fd.notes || '' };
        for (const [k, n, q] of cfg.sections) {
          const d = Math.max(0, Math.floor(Number(fd['d_' + k]) || 0)), y = Math.max(0, Math.floor(Number(fd['y_' + k]) || 0));
          if (d + y > q) return showMsg(form, `${n}: doğru + yanlış ${q} soruyu geçemez.`, 'err');
          rec.s[k] = [d, y];
        }
        for (const [k] of ERR) rec.err[k] = Math.max(0, Math.floor(Number(fd['e_' + k]) || 0));
        const list = S.exams[type] = (S.exams[type] || []).filter(r => String(r.id) !== String(rec.id));
        list.push(rec);
        save('exams');
        const key = `d:${rec.date}:${type}`;
        if (planDay(rec.date) && Y.planTasks(planDay(rec.date)).some(t => t.key === key)) { S.progress.done[key] = 1; save('progress'); }
        toast(`Deneme kaydedildi: ${r2(totalNet(type, rec))} net.`);
        if (form.dataset.id) location.hash = '#' + type; else rerender();
      } else if (kind === 'profile') {
        busy(true);
        if (fd.firstName !== S.user.firstName || fd.lastName !== S.user.lastName) { const r = await api('PATCH', '/api/me', { firstName: fd.firstName, lastName: fd.lastName }); S.user = r.user; }
        Object.assign(S.profile, { university: fd.university.trim(), department: fd.department.trim(), targetRank: Number(fd.targetRank) || 100000, why: fd.why });
        save('profile'); rerender(); toast('Profil kaydedildi.');
      } else if (kind === 'targets') {
        for (const k of ['tyt', 'amat', 'fiz', 'kim', 'bio']) S.profile.targetNets[k] = Math.max(0, Number(fd[k]) || 0);
        save('profile'); rerender(); toast('Hedef netler kaydedildi.');
      } else if (kind === 'weak') {
        const v = (fd.topic || '').trim(); if (!v) return;
        if (!S.profile.weakTopics.includes(v)) S.profile.weakTopics.push(v);
        save('profile'); rebuild(); rerender();
      } else if (kind === 'quote') {
        const v = (fd.quote || '').trim(); if (!v) return;
        S.profile.quotes.push(v); save('profile'); rerender();
      } else if (kind === 'journal') {
        const v = (fd.text || '').trim(); if (!v) return;
        S.profile.journal.push({ date: S.today, text: v }); save('profile'); rerender();
      } else if (kind === 'settings') {
        const n = { startDate: fd.startDate, konuEnd: fd.konuEnd, pekEnd: fd.pekEnd, examDate: fd.examDate, intensity: fd.intensity, speed: Number(fd.speed) };
        if (!(n.startDate < n.konuEnd && n.konuEnd < n.pekEnd && n.pekEnd < n.examDate)) return showMsg(form, 'Tarihler sırayla olmalı: başlangıç < konu kampı bitişi < pekiştirme bitişi < sınav.', 'err');
        if (dt.diffDays(n.pekEnd, n.examDate) < 8) return showMsg(form, 'Pekiştirme, sınavdan en az 8 gün önce bitmeli (son hafta + deneme kampı için).', 'err');
        Object.assign(S.settings, n); save('settings'); rebuild(); renderShell(); route(); toast('Program yeni ayarlara göre güncellendi.');
      } else if (kind === 'password') {
        busy(true);
        await api('POST', '/api/auth/password', { current: fd.current, next: fd.next });
        form.reset(); showMsg(form, 'Şifren değişti.', 'ok');
      }
    } catch (err) {
      showMsg(form, err.message, 'err');
    } finally { busy(false); }
  });

  // Klavye: gün görünümünde ← →
  document.addEventListener('keydown', e => {
    if (!S.view || S.view.name !== 'day' || e.target.closest('input, textarea, select') || e.altKey || e.ctrlKey || e.metaKey) return;
    const d = clampDay(S.view.date || S.today), i = S.plan.byDate[d];
    if (e.key === 'ArrowLeft' && S.plan.days[i - 1]) location.hash = '#gun/' + S.plan.days[i - 1].date;
    if (e.key === 'ArrowRight' && S.plan.days[i + 1]) location.hash = '#gun/' + S.plan.days[i + 1].date;
  });

  boot();
})();
