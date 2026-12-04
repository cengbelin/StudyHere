/* StudyHere — arayüz çekirdeği. Ek sayfalar (kaynaklar, odak, oda, plus) window.SH ile kaydolur. */
(function () {
  'use strict';
  const Y = window.YKS, CH = window.YKSCharts, CAT = window.YKS_CATALOG, dt = Y.date;
  const root = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r2 = n => Math.round(n * 100) / 100;
  const fmtMin = m => { m = Math.round(m); if (m < 60) return m + ' dk'; const h = Math.floor(m / 60), r = m % 60; return h + ' sa' + (r ? ' ' + String(r).padStart(2, '0') + ' dk' : ''); };
  const mmss = m => m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':00' : m + ' dk';
  const sign = v => (v > 0 ? '+' : '') + r2(v);
  const SUBJ_LABEL = { mat: 'Matematik', geo: 'Geometri', fiz: 'Fizik', kim: 'Kimya', bio: 'Biyoloji', tur: 'Türkçe', sos: 'Sosyal', fen: 'Fen Bilimleri', ing: 'İngilizce', mix: 'Karma', deneme: 'Deneme', custom: 'Kendi' };
  const SUBJ_CLS = { mat: 'mat', geo: 'geo', fiz: 'fiz', kim: 'kim', bio: 'bio', tur: 'tyt', sos: 'sos', fen: 'kim', ing: 'geo', mix: 'rut', deneme: 'den', custom: 'den' };
  const GRADES_BY = { yks: ['9. sınıf', '10. sınıf', '11. sınıf', '12. sınıf', 'Mezun'], lgs: ['7. sınıf', '8. sınıf'], yds: ['Lise', 'Üniversite', 'Mezun', 'Çalışıyorum'], ales: ['Üniversite son sınıf', 'Mezun', 'Yüksek lisans', 'Çalışıyorum'], kpss: ['Üniversite son sınıf', 'Mezun', 'Çalışıyorum'] };
  const GRADES = GRADES_BY.yks;
  const FIELDS = ['Sayısal', 'Eşit Ağırlık', 'Sözel', 'Dil'];
  const ICON = {
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    lib: '<svg viewBox="0 0 24 24"><path d="M3 4h4v16H3zM9 4h4v16H9z"/><path d="m15 5 3.8-1 3.7 15-3.8 1z"/></svg>',
    video: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="15" height="14" rx="2"/><path d="m17 10 5-3v10l-5-3"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/></svg>',
    crown: '<svg viewBox="0 0 24 24"><path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 12H5z"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/></svg>',
    paper: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
    day: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><circle cx="12" cy="15.5" r="2.2"/></svg>',
    week: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9.5h18M7.5 9.5V21M12 9.5V21M16.5 9.5V21"/></svg>',
    month: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 2v4M16 2v4M7 14h2M11 14h2M15 14h2M7 18h2M11 18h2"/></svg>',
    compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  };
  // Pini: StudyHere'in damla maskotu (logo, programdaki madde imleci ve yapay zekâ asistanı)
  const PINI = '<svg class="pini" viewBox="0 0 100 124" aria-hidden="true">'
    + '<path d="M25 72C18 78 14 84 12 92" stroke="#1f7cf0" stroke-width="5.5" stroke-linecap="round" fill="none"/>'
    + '<g class="pini-wave"><path d="M76 68C84 62 88 52 89 42" stroke="#1f7cf0" stroke-width="5.5" stroke-linecap="round" fill="none"/><circle cx="89.5" cy="38.5" r="4.6" fill="#1f7cf0"/></g>'
    + '<path d="M50 120C44 107 21 90 21 64C21 47 34 34 50 34C66 34 79 47 79 64C79 90 56 107 50 120Z" fill="#1f7cf0"/>'
    + '<path d="M29 58C30 48 37 41 46 39" stroke="#fff" stroke-opacity=".38" stroke-width="4" stroke-linecap="round" fill="none"/>'
    + '<rect x="37" y="6" width="26" height="25" rx="2" fill="#fff" stroke="#cdd7e5" stroke-width="1.4"/><path d="M42 13h16M42 18h16M42 23h11" stroke="#9aabc2" stroke-width="2.2" stroke-linecap="round"/>'
    + '<rect x="30" y="27" width="40" height="9" rx="3.5" fill="#0b1626"/>'
    + '<ellipse cx="40" cy="61" rx="8.6" ry="9.6" fill="#fff" stroke="#0b1626" stroke-width="1.6"/><ellipse cx="60" cy="61" rx="8.6" ry="9.6" fill="#fff" stroke="#0b1626" stroke-width="1.6"/>'
    + '<circle cx="42" cy="60" r="4.4" fill="#0b1626"/><circle cx="62" cy="60" r="4.4" fill="#0b1626"/><circle cx="43.6" cy="58.2" r="1.5" fill="#fff"/><circle cx="63.6" cy="58.2" r="1.5" fill="#fff"/>'
    + '<path d="M43 79Q50 85 57 79" stroke="#0b1626" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>';
  const LOGO = '<span class="logo-mark">' + PINI + '</span><span class="logo-w"><span class="w1">Study</span><span class="w2">Here</span></span>';
  const THEMES = [['beyaz', 'Gündüz modu', 'sun'], ['siyah', 'Gece modu', 'moon']];
  const themeBtn = (k, n, ic, cur, cls) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-theme-set="${k}" aria-pressed="${cur === k}"><span class="tm-ico tm-${ic}">${ICON[ic]}</span>${n}</button>`;
  const ROLE_LABEL = { student: 'Öğrenci', counselor: 'Uzman danışman', mentor: 'Derece öğrencisi', teacher: 'Öğretmen', admin: 'Yönetici' };
  const VIEWS = {}, profileCards = [];
  const BOT_SVG = PINI;

  const S = { piniKey: null, authExam: 'yks', user: null, progress: null, profile: null, settings: null, exams: null, program: null, library: null, plan: null, today: dt.todayISO(), mailConfigured: false, aiConfigured: false, aiAllowed: false, role: 'student', sub: null, coach: null, remote: null, own: null, layoutEdit: null, auth: {}, view: null, chat: { open: false, loaded: false, busy: false, msgs: [], left: null } };
  const normLibrary = l => ({ books: Array.isArray(l && l.books) ? l.books : [], videos: Array.isArray(l && l.videos) ? l.videos : [] });
  const dataUrl = key => (S.remote ? '/api/coach/students/' + encodeURIComponent(S.remote.id) + '/data/' : '/api/data/') + key;

  // ---------- sunucu ----------
  async function api(method, url, body) {
    const r = await fetch(url, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'yks-ajanda' }, body: body ? JSON.stringify(body) : undefined });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || 'Bağlantı hatası'), { status: r.status, data: j });
    return j;
  }
  const timers = {}, pending = new Set();
  function save(key) { pending.add(key); clearTimeout(timers[key]); setSave('Kaydediliyor…'); timers[key] = setTimeout(() => push(key), 700); }
  async function push(key) {
    pending.delete(key);
    try { await api('PUT', dataUrl(key), { value: S[key] }); if (!pending.size) setSave('Kaydedildi'); }
    catch (e) { setSave('Kaydedilemedi', true); if (e.status === 401) { toast('Oturum sona erdi, tekrar giriş yap.'); setTimeout(() => location.reload(), 1500); } }
  }
  function flushAll() {
    for (const key of [...pending]) {
      clearTimeout(timers[key]); pending.delete(key);
      try { fetch(dataUrl(key), { method: 'PUT', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'yks-ajanda' }, body: JSON.stringify({ value: S[key] }) }); } catch (e) {}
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
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3400);
  }

  const defaultProfile = () => ({ exam: 'yks', targetScore: '', school: '', grade: '', field: 'Sayısal', city: '', university: '', department: '', targetRank: 100000, dailyHours: '', schoolHours: '', restDay: '', resources: '', favTeachers: '', why: '', strengths: '', weakTopics: [], quotes: [], journal: [], avatar: '', targetNets: { tyt: 90, amat: 25, fiz: 8, kim: 9, bio: 9, ayt: 50, lgs: 70, yds: 60, ales: 70, kpss: 85 } });

  // ---------- açılış ----------
  async function boot() {
    try { onLogin(await api('GET', '/api/me')); }
    catch (e) { if (e.status === 401) renderAuth('login'); else root.innerHTML = `<div class="wrap"><p class="msg err">Sunucuya ulaşılamadı: ${esc(e.message)}</p></div>`; }
  }
  function onLogin(me) {
    S.user = me.user; S.mailConfigured = me.mailConfigured; S.aiConfigured = !!me.aiConfigured; S.isAdmin = !!me.isAdmin;
    S.aiAllowed = !!me.aiAllowed; S.role = me.role || 'student'; S.sub = me.sub || null; S.coach = me.coach || null; S.coachTouch = me.coachTouch || null; S.coachInfo = me.coachInfo || null;
    S.remote = null; S.own = null;
    applyData(me.data || {}, false);
    if (adminMode()) location.hash = '#yonetim';
    renderShell();
    route(true);
    if (S.welcome) { S.welcome = false; toast(`Pini: ${examDef().name} programını senin için kurdum! Saatleri ve dersleri dilediğin gibi değiştirebilirsin.`); }
  }
  function applyData(d, remote) {
    S.progress = Y.normalizeProgress(d.progress);
    S.library = normLibrary(d.library);
    S.profile = Object.assign(defaultProfile(), d.profile || {});
    if (!Y.EXAMS[S.profile.exam]) S.profile.exam = 'yks';
    S.profile.targetNets = Object.assign(defaultProfile().targetNets, S.profile.targetNets || {});
    S.settings = Object.assign({}, Y.DEFAULTS, d.settings || {});
    // Yeni hesap: geri sayım hazırlandığı sınavın ilk oturumuna kurulur
    if (!d.settings) S.settings.examDate = Y.nextSession(S.profile.exam, S.today).date;
    S.exams = Object.assign({ tyt: [], ayt: [], lgs: [], yds: [], ales: [], kpss: [] }, d.exams || {});
    if (d.program) S.program = Y.normProgram(d.program, S.today);
    else {
      // Eski hesaplar hazır programla devam eder; yeni hesaplara hazırlandığı sınava (YKS'de alanına) uygun hazır program kurulur
      S.program = Y.normProgram({ start: S.today, template: { enabled: !!d.settings && S.profile.exam === 'yks' } }, S.today);
      const R = window.STUDY_READY;
      if (!d.settings && !remote && !S.isAdmin && R) { R.apply(S.program, R.recommend(S.profile), { from: S.today, examDate: S.settings.examDate }); S.welcome = true; }
      save('program');
    }
    if (!d.settings) save('settings');
    rebuild(true, remote);
  }
  // Koç (danışman / derece öğrencisi) öğrencisinin hesabını açar: tüm sayfalar öğrencinin verisiyle çalışır, kayıtlar öğrenciye gider.
  function enterRemote(student, data) {
    flushAll();
    if (!S.remote) S.own = { user: S.user, progress: S.progress, profile: S.profile, settings: S.settings, exams: S.exams, program: S.program, library: S.library };
    S.remote = { id: student.id, name: student.firstName + ' ' + student.lastName, username: student.username };
    S.user = Object.assign({}, student);
    applyData(data || {}, true);
    S.chat.open = false;
    renderShell(); location.hash = '#bugun'; route(true);
    toast(S.remote.name + ' adlı öğrencinin programını açtın.');
  }
  function exitRemote() {
    if (!S.remote) return;
    flushAll();
    Object.assign(S, S.own); S.remote = null; S.own = null;
    rebuild(true); renderShell(); location.hash = '#ogrencilerim'; route(true);
  }
  function rebuild(silent, quiet) {
    S.plan = Y.buildPlan(S.program, S.settings, S.profile, S.today, S.library);
    const moved = Y.processCarry(S.plan, S.progress, S.today);
    if (moved) { save('progress'); if (!quiet) toast(`${moved} tamamlanmamış görev sonraki günlere dağıtıldı.`); }
    else if (!silent) { /* sessiz yeniden oluşturma */ }
  }
  setInterval(() => {
    const t = dt.todayISO();
    if (t !== S.today && S.plan) { S.today = t; rebuild(); renderShell(); route(); return; }
    // Pini saat ilerledikçe sıradaki maddeye geçer (yazı yazılırken sayfa yenilenmez)
    if (S.view && S.view.name === 'day' && clampDay(S.view.date || S.today) === S.today && !(document.activeElement && document.activeElement.closest('input, textarea, select'))) {
      const day = planDay(S.today);
      if (day && piniKeyFor(day) !== S.piniKey) rerender();
    }
  }, 60000);

  const planDay = d => { const i = S.plan.byDate[d]; return i === undefined ? null : S.plan.days[i]; };
  const clampDay = d => d < S.plan.start ? S.plan.start : d > S.plan.ayt ? S.plan.ayt : d;
  const speed = () => Number(S.settings.speed) || 1.25;
  const initials = () => ((S.user.firstName || '?')[0] + (S.user.lastName || '')[0]).toLocaleUpperCase('tr');
  const avatarHTML = cls => `<span class="avatar ${cls || ''}">${S.profile.avatar ? `<img src="${esc(S.profile.avatar)}" alt="">` : esc(initials())}</span>`;

  // ---------- sınav ve geri sayım ----------
  const examK = () => Y.examKind(S.profile);
  const examDef = () => Y.EXAMS[examK()];
  const adminMode = () => !!S.isAdmin && !S.remote;
  const examTimeOf = date => { const ses = Y.sessionOf(examK(), date); return ses ? ses.time : examK() === 'lgs' ? '09:30' : '10:15'; };
  const examTarget = () => { const d = S.settings.examDate || Y.DEFAULTS.examDate; return Date.parse(`${d}T${examTimeOf(d)}:00+03:00`); };
  function cdTarget() {
    if (S.settings && S.profile) return examTarget();
    const ses = Y.nextSession(S.authExam || 'yks', dt.todayISO());
    return Date.parse(`${ses.date}T${ses.time}:00+03:00`);
  }
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cdParts(target) {
    let ms = Math.max(0, (target || examTarget()) - Date.now());
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4); ms -= m * 6e4;
    return { d, h, m, s: Math.floor(ms / 1000) };
  }
  const p2 = n => String(n).padStart(2, '0');
  function tick() {
    const target = cdTarget(), c = cdParts(target);
    document.querySelectorAll('[data-cd]').forEach(el => {
      const k = el.dataset.cd;
      const v = k === 'd' ? String(c.d) : k === 'h' ? p2(c.h) : k === 'm' ? p2(c.m) : k === 's' ? p2(c.s) : '';
      if (el.textContent === v) return;
      const first = el.textContent === '–';
      el.textContent = v;
      // Değişen rakam kısa bir sıçrama yapar
      if (el.dataset.anim != null && !first && !reduceMotion) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    });
    // Hazırlık yolculuğu: programın başlangıcından sınava kadar geçen süre
    const bars = document.querySelectorAll('[data-cd-pct]');
    if (bars.length && S.plan) {
      const from = Date.parse(S.plan.start + 'T00:00:00+03:00'), pct = Math.max(0, Math.min(100, (Date.now() - from) / Math.max(1, target - from) * 100));
      bars.forEach(el => { el.style.width = pct.toFixed(2) + '%'; });
      document.querySelectorAll('[data-cd-pcttxt]').forEach(el => { el.textContent = '%' + Math.floor(pct); });
    }
  }
  setInterval(tick, 1000);
  const fmtLong = d => dt.fmtDate(d) + ' ' + Y.WD[dt.dow(d)];
  function examLines() {
    const k = examK(), E = Y.EXAMS[k];
    if (k === 'yks') return `<div class="exams"><span><i></i>TYT: ${fmtLong(S.plan.exam)}, 10:15</span><span class="ayt"><i></i>AYT: ${fmtLong(S.plan.ayt)}, 10:15</span></div>`;
    const ses = Y.sessionOf(k, S.plan.exam);
    const later = E.sessions.filter(x => x.date > S.today && x.date !== S.plan.exam);
    return `<div class="exams"><span><i></i>${esc(ses ? ses.label : E.name)}: ${fmtLong(S.plan.exam)}, ${examTimeOf(S.plan.exam)}</span>${later.map(x => `<span class="ayt"><i></i>${esc(x.label)}: ${fmtLong(x.date)}</span>`).join('')}</div>`;
  }
  const cdBoxes = () => `<div class="cd-boxes" aria-live="off"><div><b data-cd="d" data-anim>–</b><small>gün</small></div><div><b data-cd="h" data-anim>–</b><small>saat</small></div><div><b data-cd="m" data-anim>–</b><small>dakika</small></div><div class="cd-sec"><b data-cd="s" data-anim>–</b><small>saniye</small></div></div>`;
  // Hazırlanılan sınavın canlı geri sayım kartı
  function countdownCard(d) {
    const E = examDef();
    return `<section class="countdown" aria-label="${esc(E.dat)} kalan süre">
      <div class="cd-info"><span class="cd-badge">${esc(E.name)} ${S.plan.exam.slice(0, 4)}</span><h2>${esc(E.dat)} kalan süre</h2><p>${quoteHTML(quoteFor(d || S.today))}</p>${examLines()}
        <div class="cd-prog"><span><i data-cd-pct></i></span><small>Hazırlık yolunun <b data-cd-pcttxt>%0</b> kadarı geride</small></div></div>
      ${cdBoxes()}<span class="cd-pini">${PINI}</span></section>`;
  }

  // ---------- kabuk: solda alt alta menü ----------
  function navItems() {
    if (adminMode()) return [['yonetim', '#yonetim', ICON.shield, 'Yönetim paneli']];
    const isCoach = S.role === 'counselor' || S.role === 'mentor';
    const items = [
      ['bugun', '#bugun', ICON.day, 'Günlük program'],
      ['hafta', '#hafta', ICON.week, 'Haftalık program'],
      ['ay', '#ay', ICON.month, 'Aylık program'],
      ['deneme', '#' + examDef().types[0], ICON.chart, 'Deneme analizleri'],
      ['kaynaklar', '#kaynaklar', ICON.lib, 'Kaynaklarım'],
      ['odak', '#odak', ICON.timer, 'Odaklanma'],
    ];
    if (!S.remote) items.push(['oda', '#oda', ICON.users, 'Çalışma odası'], ['online', '#online', ICON.video, 'Online Ders'], ['plus', '#plus', ICON.crown, 'StudyHere+']);
    if (isCoach && !S.remote) items.push(['ogrencilerim', '#ogrencilerim', ICON.users, 'Öğrencilerim']);
    return items;
  }
  function renderShell() {
    const theme = document.documentElement.getAttribute('data-theme') || 'beyaz';
    const isCoach = S.role === 'counselor' || S.role === 'mentor';
    const admin = adminMode();
    const themeName = (THEMES.find(x => x[0] === theme) || THEMES[0])[1];
    const showFab = !S.remote && !admin;
    const E = examDef();
    const home = admin ? '#yonetim' : '#bugun';
    const sideCd = admin ? '<div class="side-admin">' + ICON.shield + '<span><b>Yönetim hesabı</b><small>Kullanıcıları, rolleri ve paketleri buradan atarsın.</small></span></div>'
      : `<a class="side-cd" href="#bugun" title="${esc(E.full)}"><small>${esc(E.dat)} kalan</small><b><span data-cd="d" data-anim>–</span> gün</b><span class="hms"><span data-cd="h">–</span>:<span data-cd="m">–</span>:<span data-cd="s" data-anim>–</span></span></a>`;
    root.innerHTML = `
      ${S.remote ? `<div class="remote-bar" role="status">${ICON.users}<span><b>${esc(S.remote.name)}</b> (@${esc(S.remote.username)}) öğrencisinin hesabındasın. Yaptığın değişiklikler öğrencinin programına kaydedilir.</span><button class="btn sm" type="button" data-act="remote-exit">Kendi hesabıma dön</button></div>` : ''}
      <div class="shell">
        <aside class="side" id="side" aria-label="Ana menü">
          <div class="side-head"><a class="logo" href="${home}" aria-label="StudyHere ana sayfa">${LOGO}</a><button class="side-x" type="button" data-act="nav-close" aria-label="Menüyü kapat" title="Menüyü kapat">×</button></div>
          ${sideCd}
          <nav class="snav" aria-label="Ana menü">${navItems().map(([k, h, ic, l]) => `<a href="${h}" data-nav="${k}" class="${k === 'plus' ? 'nav-plus' : ''}">${ic}<span>${k === 'plus' ? 'Study<b>Here+</b>' : esc(l)}</span></a>`).join('')}</nav>
          <div class="side-foot">${admin ? '' : `<span>${esc(E.name)} · ${esc(E.full)}</span>`}</div>
        </aside>
        <div class="side-scrim" data-act="nav-close" aria-hidden="true"></div>
        <div class="main">
          <header class="top"><div class="top-in">
            <button class="nav-tog" type="button" data-act="nav-toggle" aria-label="Menüyü aç/kapat" aria-controls="side" aria-expanded="false">${ICON.menu}<span>Menü</span></button>
            <a class="logo logo-sm" href="${home}" aria-label="StudyHere ana sayfa">${LOGO}</a>
            <span class="sp"></span>
            <div class="top-r">
              ${admin ? '' : `<span class="cd-pill" title="${esc(E.dat)} kalan süre"><em>${esc(E.name)}</em><b data-cd="d">–</b><span>g</span><b data-cd="h">–</b><span>s</span><b data-cd="m">–</b><span>d</span><span class="cd-s"><b data-cd="s">–</b><span>sn</span></span></span>`}
              <a class="focus-pill" id="focusPill" href="#odak" hidden></a>
              <button class="icon-btn mode-btn" type="button" data-act="theme-next" aria-label="${theme === 'siyah' ? 'Gündüz moduna geç' : 'Gece moduna geç'}" title="${themeName} · ${theme === 'siyah' ? 'Gündüz moduna geç' : 'Gece moduna geç'}">${theme === 'siyah' ? ICON.sun : ICON.moon}</button>
              <button class="avatar" type="button" data-act="menu" aria-haspopup="true" aria-expanded="false" aria-label="Profil menüsü">${S.profile.avatar ? `<img src="${esc(S.profile.avatar)}" alt="">` : esc(initials())}</button>
              <div class="menu" id="userMenu" hidden>
                <div class="who"><b>${esc(S.user.firstName + ' ' + S.user.lastName)}</b><span>@${esc(S.user.username)}${S.remote ? ' · öğrenci hesabı' : ' · ' + esc(admin ? 'Yönetici' : ROLE_LABEL[S.role] || 'Öğrenci')}</span></div>
                ${admin ? `<a href="#yonetim" data-act="menu-close">${ICON.shield} Yönetim paneli</a><a href="/admin/eposta">${ICON.send} E-posta ayarları</a>` : `
                <a href="#profil" data-act="menu-close">${ICON.user} Profilim</a>
                ${isCoach && !S.remote ? `<a href="#ogrencilerim" data-act="menu-close">${ICON.users} Öğrencilerim</a><a href="#koc/${esc(S.user.username)}" data-act="menu-close">${ICON.crown} Koç profilim</a>` : ''}
                ${S.remote ? '' : `<a href="#plus" data-act="menu-close">${ICON.crown} StudyHere+${S.sub ? ' · aktif' : ''}</a>`}
                <a href="#profil/ayarlar" data-act="menu-close">${ICON.gear} Program ayarları</a>`}
                <div class="menu-sec">Görünüm</div>
                <div class="themes">${THEMES.map(([k, n, ic]) => themeBtn(k, n, ic, theme)).join('')}</div>
                ${S.remote ? `<button type="button" data-act="remote-exit">${ICON.out} Kendi hesabıma dön</button>` : `<button type="button" data-act="logout">${ICON.out} Çıkış yap</button>`}
              </div>
              <span class="save" id="saveState" aria-live="polite"></span>
            </div>
          </div></header>
          <main class="wrap" id="view"></main>
        </div>
      </div>
      ${showFab ? `<button class="bot-fab" type="button" data-act="chat" aria-label="Pini ile konuş">${PINI}<span class="dot"></span>${S.plan && S.plan.empty ? '<span class="tip">Merhaba, ben Pini! Programını birlikte kuralım.</span>' : ''}</button>
      <section class="bot-panel" id="botPanel" hidden aria-label="Pini sohbeti"></section>` : ''}`;
    // Menü ilk açılışta kapalı; geniş ekranda son seçim hatırlanır
    if (!navInit) { navInit = true; let o = false; try { o = !narrow() && localStorage.getItem('sh-nav') === '1'; } catch (e) {} document.body.classList.toggle('nav-open', o); }
    setNav(document.body.classList.contains('nav-open'), true);
    tick();
    if (S.chat.open && showFab) renderChat();
    if (window.SH && SH.onShell) SH.onShell.forEach(fn => { try { fn(); } catch (e) {} });
  }
  let navInit = false;
  const narrowMQ = window.matchMedia('(max-width: 1023px)');
  const narrow = () => narrowMQ.matches;
  function setNav(open, quiet) {
    document.body.classList.toggle('nav-open', open);
    const b = document.querySelector('[data-act="nav-toggle"]');
    if (b) { b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç'); }
    const side = document.getElementById('side'); if (side) side.inert = !open;
    if (!quiet && !narrow()) try { localStorage.setItem('sh-nav', open ? '1' : '0'); } catch (e) {}
  }
  // Dar ekrana geçince açık menü içeriği kapatmasın
  if (narrowMQ.addEventListener) narrowMQ.addEventListener('change', () => { if (narrow()) setNav(false, true); });
  let prevView = null;
  function route(scrollTop) {
    const [p, a, b] = location.hash.replace(/^#/, '').split('/');
    let nav = 'bugun';
    const types = examDef().types;
    if (adminMode() && p !== 'yonetim') { nav = 'yonetim'; S.view = { name: 'yonetim' }; if (location.hash !== '#yonetim') history.replaceState(null, '', '#yonetim'); }
    else if (p === 'gun' && /^\d{4}-\d{2}-\d{2}$/.test(a || '')) S.view = { name: 'day', date: a };
    else if (p === 'hafta') { nav = 'hafta'; S.view = { name: 'week', date: a }; }
    else if (p === 'ay') { nav = 'ay'; S.view = { name: 'month', ym: a }; }
    else if (EXAM_TYPES.includes(p) || p === 'deneme') { nav = 'deneme'; S.view = { name: 'exams', type: types.includes(p) ? p : types[0], newDate: a === 'yeni' ? b : null, editId: a === 'duzenle' ? b : null }; }
    else if (p === 'profil') { nav = ''; S.view = { name: 'profile', section: a }; }
    else if (VIEWS[p]) { nav = VIEWS[p].nav || p; S.view = { name: p, a, b }; }
    else S.view = { name: 'day', date: S.today };
    if (prevView && prevView !== S.view.name && VIEWS[prevView] && VIEWS[prevView].unmount) { try { VIEWS[prevView].unmount(); } catch (e) {} }
    prevView = S.view.name;
    if (S.view.name !== 'day') S.layoutEdit = null;
    document.querySelectorAll('[data-nav]').forEach(x => { if (x.dataset.nav === nav) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    if (narrow()) setNav(false, true);
    const um = document.getElementById('userMenu'); if (um) um.hidden = true;
    renderView();
    if (S.view.name === 'profile' && S.view.section === 'ayarlar') { const el = document.getElementById('ayarlar'); if (el) el.scrollIntoView({ block: 'start' }); }
    else if (scrollTop) window.scrollTo(0, 0);
  }
  function renderView() {
    const v = S.view, el = document.getElementById('view');
    if (!el) return;
    if (v.name === 'day') el.innerHTML = viewDay(v.date);
    else if (v.name === 'week') el.innerHTML = viewWeek(v.date);
    else if (v.name === 'month') el.innerHTML = viewMonth(v.ym);
    else if (v.name === 'exams') el.innerHTML = viewExams(v.type, v.newDate, v.editId);
    else if (v.name === 'profile') el.innerHTML = viewProfile();
    else if (VIEWS[v.name]) { el.innerHTML = VIEWS[v.name].render(v); if (VIEWS[v.name].mount) VIEWS[v.name].mount(el, v); }
    if (v.name === 'exams') {
      const f = el.querySelector('form[data-form="exam"]');
      if (f) { updateExamNets(f); if (v.newDate || v.editId) f.closest('.card').scrollIntoView({ block: 'start' }); }
    }
    tick();
    document.title = (({ day: 'Günlük program', week: 'Haftalık program', month: 'Aylık program', exams: v.name === 'exams' ? examCfg(v.type).title : '', profile: 'Profilim' }[v.name]) || (VIEWS[v.name] && VIEWS[v.name].title) || '') + ' · StudyHere';
  }
  function rerender() { const y = window.scrollY; renderView(); window.scrollTo(0, y); }
  window.addEventListener('hashchange', () => { if (S.plan) route(true); });

  // ---------- ortak hesaplar ----------
  const topicName = t => t.split(' – ')[0].replace(/\s+\d+$/, '').replace(/\s*\(kitaptan\)$/, '').replace(/\s*\(\d+\/\d+\)$/, '');
  function quoteFor(d) {
    const list = Y.QUOTES;
    return list[Math.abs(dt.diffDays('2026-01-01', d)) % list.length];
  }
  // "Söz — Yazar" biçimindeki alıntıyı tırnak içinde söz + altında yazar olarak yazar
  function quoteHTML(q) {
    const i = String(q).lastIndexOf(' — ');
    const text = i > 0 ? q.slice(0, i) : q, who = i > 0 ? q.slice(i + 3) : '';
    return `“${esc(text)}”${who ? `<cite class="qcite">— ${esc(who)}</cite>` : ''}`;
  }
  function bySubject(days) {
    const out = {};
    for (const day of days) for (const t of Y.dayTasks(day, S.progress)) {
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
      const add = name => { if (name) (groups[b.cls] = groups[b.cls] || new Set()).add(name); };
      if (b.own && b.topic && !b.key.startsWith('ex-')) b.topic.split(' · ').forEach(add);
      else if (b.topic && b.tasks.some(t => t.kind === 'task' && /^k:/.test(t.key))) add(b.topic);
      for (const t of b.tasks) if ((t.kind === 'video' || t.kind === 'book') && !t.opt) add(topicName(t.title));
    }
    return Object.entries(groups).map(([cls, set]) => ({ cls, names: [...set] }));
  }

  // Bir bloğun çalışılan konuları (haftalık görünüm için)
  const stripBook = t => String(t || '').split(' — ')[0].replace(/ soruları$/, '');
  function blockTopics(b, full) {
    const out = [], add = n => { n = (n || '').trim(); if (n && !out.includes(n)) out.push(n); };
    const short = x => full ? x : Y.topicShort(x);
    if (b.tasks.some(t => t.kind === 'deneme')) { add(b.title); return out; }
    if (b.topic && b.key && !b.key.startsWith('ex-') && (b.own || b.tasks.some(t => t.kind === 'task' && /^k:/.test(t.key)))) b.topic.split(' · ').forEach(x => add(short(x)));
    for (const t of b.tasks) if ((t.kind === 'video' || t.kind === 'book') && !t.opt) add(short(t.title));
    if (!out.length) for (const t of b.tasks) if (t.kind === 'soru' || t.kind === 'task') add(stripBook(t.title).replace(/^Konu tekrarı: /, ''));
    return out;
  }
  const subjLabelOf = (b, t) => t && t.subj && Y.SUBJ[t.subj] && (t.kind === 'video' || t.kind === 'book') ? Y.SUBJ[t.subj].name : b.title;
  function weekTopicList(days) {
    const groups = new Map();
    const add = (label, cls, name, d) => {
      if (!groups.has(label)) groups.set(label, { cls, items: new Map() });
      const g = groups.get(label).items;
      if (!g.has(name)) g.set(name, new Set());
      g.get(name).add(Y.WD3[dt.dow(d)]);
    };
    for (const day of days) for (const b of day.blocks) {
      if (b.brk || !b.tasks || !b.tasks.length || b.tasks.every(t => t.kind === 'deneme') || b.key === 'end' || b.key === 'rut' || b.weekTopics) continue;
      const vids = b.tasks.filter(t => (t.kind === 'video' || t.kind === 'book') && !t.opt && !S.progress.hidden[t.key]);
      if (vids.length) for (const t of vids) add(subjLabelOf(b, t), (Y.SUBJ[t.subj] || {}).cls || b.cls, Y.topicShort(t.title), day.date);
      else for (const n of blockTopics(b, true)) add(b.title, b.cls, n, day.date);
    }
    return [...groups.entries()].map(([label, g]) => ({ label, cls: g.cls, items: [...g.items.entries()].map(([n, ds]) => ({ n, days: [...ds] })) }));
  }

  // ---------- GÜNLÜK ----------
  function taskRow(t, d) {
    const st = S.progress;
    const done = Y.isComplete(t, st);
    const movedTo = st.carried[t.key];
    const away = movedTo && movedTo !== 'yok' && !done;
    const here = !!S.piniKey && t.key === S.piniKey;
    const cls = [done ? 'done' : '', t.kind === 'soru' ? 'soru' : '', away ? 'away' : '', here ? 'pini-on' : ''].join(' ');
    let title = t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener"${ytParse(t.url) ? ` data-play="${esc(t.key)}"` : ''}>${esc(t.title)}</a>` : `<span>${t.kind === 'book' ? '<span class="badge">KİTAP</span>' : ''}${esc(t.title)}</span>`;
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
    return `<li class="${cls}">${here ? `<span class="pini-cur" title="Pini: şu an buradasın">${PINI}</span>` : ''}<input type="checkbox" data-done="${esc(t.key)}" ${done ? 'checked' : ''} aria-label="${esc(t.title)} tamamlandı">
      <span class="t">${title}${sub ? `<span class="sub">${sub}</span>` : ''}</span><span class="r">${right}${rm}</span></li>`;
  }
  // Pini'nin durduğu madde: bugünün saatine göre şu anki bloktaki ilk bitmemiş görev; o blok bittiyse sıradaki
  function piniKeyFor(day) {
    const st = S.progress, n = new Date(), hm = p2(n.getHours()) + ':' + p2(n.getMinutes());
    const blocks = day.blocks.filter(b => !b.brk && b.tasks && b.tasks.length);
    let i = -1;
    blocks.forEach((b, k) => { if ((b.time || '00:00') <= hm) i = k; });
    const order = i > 0 ? blocks.slice(i).concat(blocks.slice(0, i)) : blocks;
    for (const b of order) for (const t of b.tasks) if (!t.opt && !st.hidden[t.key] && !Y.isComplete(t, st)) return t.key;
    return null;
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
  const EMPTY_SVG = `<div class="empty-art" aria-hidden="true"><svg viewBox="0 0 170 150"><rect x="8" y="22" width="132" height="118" rx="16" fill="#1f6fff" opacity=".12"/><rect x="8" y="22" width="132" height="30" rx="16" fill="#1f6fff"/><rect x="34" y="10" width="9" height="24" rx="4.5" fill="#0b1220"/><rect x="104" y="10" width="9" height="24" rx="4.5" fill="#0b1220"/>
    <g fill="#1f6fff" opacity=".35"><rect x="24" y="64" width="22" height="16" rx="4"/><rect x="54" y="64" width="22" height="16" rx="4"/><rect x="84" y="64" width="22" height="16" rx="4"/><rect x="24" y="88" width="22" height="16" rx="4"/><rect x="54" y="88" width="22" height="16" rx="4"/><rect x="24" y="112" width="22" height="16" rx="4"/></g><rect x="84" y="88" width="22" height="16" rx="4" fill="#0b1220"/></svg>${PINI}</div>`;
  const EX_PROMPTS_BY = {
    yks: ['3 ayda AYT matematiği bitirmek istiyorum, günde 4 saatim var', 'Okuldan sonra 17:00–21:00 çalışabilirim, TYT’ye odaklanmak istiyorum', 'Haftada 2 TYT, 1 AYT denemesi ekle'],
    lgs: ['Okuldan sonra 2 saat çalışabilirim, LGS matematiğe ağırlık ver', 'Fen ve inkılapta eksiklerim var', 'Haftada 2 LGS denemesi ekle'],
    yds: ['YDS’de 70 almak istiyorum, günde 2 saatim var', 'Kelime ve okumaya ağırlık ver', 'Haftada 1 YDS denemesi ekle'],
    ales: ['İşten sonra 19:00–21:00 çalışabilirim', 'Sayısalım zayıf, problemlere ağırlık ver', 'Haftada 1 ALES denemesi ekle'],
    kpss: ['Genel kültürde tarih ve coğrafyaya ağırlık ver', 'Günde 4 saat çalışabilirim', 'Haftada 2 KPSS denemesi ekle'],
  };
  function emptyHero() {
    return `<section class="empty-hero">${EMPTY_SVG}<div>
      <h2>Programın henüz boş</h2>
      <p>${esc(examDef().name)} için hazır bir program seç, kitaplığındaki kitapları ve YouTube listelerini programa ekle ya da gün sayfasına kendi görevlerini yaz. StudyHere+ ile programını uzman danışman, derece öğrencisi ya da yapay zekâ senin için kurar.</p>
      <div class="acts"><a class="btn primary" href="#kaynaklar/hazir">${ICON.cal} Hazır programlar</a><a class="btn" href="#kaynaklar">${ICON.lib} Kitaplığım ve videolarım</a>
        ${S.aiAllowed ? `<button class="btn" type="button" data-act="chat" data-prompt="Merhaba! Bana özel bir program hazırlar mısın?">${ICON.spark} Pini ile kur</button>` : `<a class="btn" href="#plus">${ICON.crown} StudyHere+</a>`}</div>
      ${S.aiAllowed ? `<div class="ex-prompts">${EX_PROMPTS_BY[examK()].map(p => `<button type="button" data-act="chat" data-prompt="${esc(p)}">“${esc(p)}”</button>`).join('')}</div>` : ''}
    </div></section>`;
  }
  function viewDay(dIn) {
    const d = clampDay(dIn || S.today);
    const day = planDay(d);
    const st = S.progress;
    const i = S.plan.byDate[d];
    const prev = S.plan.days[i - 1], next = S.plan.days[i + 1];
    const s = Y.dayStats(day, st, speed());
    const extra = st.extra[d] || [];
    const carried = extra.filter(t => t.parent && !st.hidden[t.key]);
    const custom = extra.filter(t => !t.parent && t.kind === 'custom');
    const hidden = Y.dayTasks({ date: d, blocks: day.blocks }, { ...st, hidden: {} }).filter(t => st.hidden[t.key]);
    const subj = bySubject([day]);
    const navBtn = (x, label, arrow) => x ? `<a class="icon-btn" href="#gun/${x.date}" aria-label="${label}">${arrow}</a>` : `<button class="icon-btn" type="button" disabled aria-label="${label} yok">${arrow}</button>`;
    S.piniKey = d === S.today ? piniKeyFor(day) : null;
    let h = `
      ${countdownCard(d)}
      ${S.plan.empty ? emptyHero() : ''}
      <div class="day-head">
        <div><h1 class="wd">${Y.WD[dt.dow(d)]}</h1><div class="dt">${dt.fmtDate(d)}${d === S.today ? ' · bugün' : ''}</div></div>
        <div class="day-nav">${navBtn(prev, 'Önceki gün', '←')}${navBtn(next, 'Sonraki gün', '→')}
          <a class="btn sm" href="#gun/${clampDay(S.today)}">Bugün</a>
          <input type="date" data-goto value="${d}" min="${S.plan.start}" max="${S.plan.ayt}" aria-label="Tarihe git">
          ${day.blocks.length ? `<button class="btn sm" type="button" data-act="layout-edit" data-date="${d}">${ICON.clock} Saatleri düzenle</button>` : ''}</div>
        <div class="chips">
          <span class="chip ph${day.phase}"><b>${esc(day.phaseName)}</b></span>
          <span class="chip"><b>${day.w}.</b> hafta</span>
          ${day.tag ? `<span class="chip"><b>${esc(day.tag)}</b></span>` : ''}
          ${st.closed[d] ? '<span class="chip"><b>Gün kapatıldı</b></span>' : ''}
        </div>
      </div>
      <div class="daystats">
        <div class="stat c-mat">${CH.ring({ pct: s.target ? s.solved / s.target : 0, label: `%${s.target ? Math.min(999, Math.round(s.solved / s.target * 100)) : 0}`, size: 64 })}<div class="txt"><small>Çözülen soru</small><b><span data-live="solved">${s.solved}</span> / ${s.target}</b><span>günlük hedef</span></div></div>
        <div class="stat c-kim">${CH.ring({ pct: s.pct, label: `%${Math.round(s.pct * 100)}`, size: 64 })}<div class="txt"><small>Görevler</small><b><span data-live="done">${s.done}</span> / ${s.total}</b><span>tamamlandı</span></div></div>
        <div class="stat c-fiz"><span class="ico">${ICON.book}</span><div class="txt"><small>Video (${speed()}x)</small><b>${s.videos ? fmtMin(s.videoMin / speed()) : '—'}</b><span>${s.videosDone}/${s.videos} izlendi</span></div></div>
        <div class="stat c-bio"><span class="ico">${ICON.cal}</span><div class="txt"><small>Tahmini süre</small><b>${s.estMin ? fmtMin(s.estMin) : '—'}</b><span>bloklar + sorular</span></div></div>
      </div>
      ${S.layoutEdit === d ? layoutEditor(day) : ''}
      <div class="timeline">`;
    if (carried.length) h += row('Devreden', `<div class="block carry"><header><h3>Devreden görevler</h3><span class="est">${carried.length} görev</span><span class="topic">Önceki günlerden kalanlar bugüne eklendi. Bitiremezsen tekrar sonraki günlere geçer (soru açığı yalnızca bir kez devreder).</span></header><ul class="tasks">${carried.map(t => taskRow(t, d)).join('')}</ul></div>`);
    for (const b of day.blocks) h += blockHTML(b, day);
    h += row('+', `<div class="block custom"><header><h3>Kendi görevlerim</h3><span class="topic">Ek test, okul ödevi, tekrar… Soru hedefi yazarsan günün toplamına eklenir. Tekrarlayan bir ders eklemek için Pini’ye yaz.</span></header>
      ${custom.length ? `<ul class="tasks">${custom.map(t => taskRow(t, d)).join('')}</ul>` : ''}
      <form class="add-form" data-form="custom" data-date="${d}">
        <input class="inp" name="title" maxlength="140" placeholder="Görev (ör. Limit fasikülü 3. test)" aria-label="Görev adı" required>
        <input class="inp" name="target" type="number" min="0" max="999" placeholder="Soru hedefi" aria-label="Soru hedefi">
        <button class="btn primary" type="submit">Ekle</button>
      </form></div>`);
    h += `</div>
      <div class="dayend">
        <div class="card"><h3><span class="ico c-mat">${ICON.chart}</span>Günün toplamı</h3>
          <div class="total-big"><span data-live="solved2">${s.solved}</span> <small>soru · hedef ${s.target}</small></div>
          <div class="by-subj" data-live="subj">${subjChips(subj)}</div>
          <p class="muted" style="margin:10px 0 0;font-size:13px">Soru kutularına sayı yazdıkça toplam kendiliğinden güncellenir. İşaretlenen denemelerin soru sayısı da toplama eklenir.</p></div>
        <div class="card"><h3><span class="ico c-tyt">${ICON.pen}</span>Gün notu</h3>
          <div class="field"><textarea data-note="${d}" maxlength="3000" placeholder="Bugün neyi iyi yaptın, nerede zorlandın?" aria-label="Gün notu">${esc(st.notes[d] || '')}</textarea></div>
          ${d <= S.today && !st.closed[d] && d <= S.plan.lastStudy ? `<div class="form-actions"><button class="btn" type="button" data-act="close-day" data-date="${d}">Günü kapat, kalanları sonraki günlere dağıt</button></div>` : ''}
          ${hidden.length ? `<details class="hidden-list"><summary>Kaldırılan görevler (${hidden.length})</summary><ul class="tasks">${hidden.map(t => `<li><span></span><span class="t">${esc(t.title)}</span><span class="r"><button class="btn sm" type="button" data-unhide="${esc(t.key)}">Geri al</button></span></li>`).join('')}</ul></details>` : ''}
        </div>
      </div>`;
    return h;
  }
  function layoutEditor(day) {
    const wdName = Y.WD[dt.dow(day.date)];
    const rows = day.blocks.map((b, i) => `<div class="le-row ${b.brk ? 'is-brk' : ''}"><input class="inp" type="time" name="t${i}" value="${esc(b.time)}" aria-label="${esc(b.title)} saati" required><input class="inp" name="n${i}" value="${esc(b.title)}" maxlength="60" aria-label="Ad" required><span class="le-kind">${b.brk ? 'Mola' : 'Ders'}</span>${b.brk ? `<label class="le-off"><input type="checkbox" name="off${i}"> Kaldır</label>` : '<span></span>'}</div>`).join('');
    return `<form class="card layout-ed" data-form="layout" data-date="${day.date}">
      <h3><span class="ico c-den">${ICON.clock}</span>Saat ve mola düzeni</h3>
      <p class="hint">Ders saatlerini, mola saatlerini ve adlarını değiştir; istemediğin molayı kaldır ya da yeni mola ekle. Görevlerin ve işaretlerin korunur.</p>
      <div class="le-rows">${rows}</div>
      <div class="le-row le-add"><input class="inp" type="time" name="addTime" aria-label="Yeni mola saati"><input class="inp" name="addTitle" maxlength="60" placeholder="Yeni mola: ör. Yemek arası, Spor, Namaz" aria-label="Yeni mola adı"><span class="le-kind">Yeni</span><span></span></div>
      <div class="form-grid" style="margin-top:12px"><div class="field"><label for="le-scope">Değişiklik nerede geçerli olsun?</label><select id="le-scope" name="scope"><option value="all">Her gün</option><option value="wd${dt.dow(day.date)}">Her ${wdName}</option><option value="${day.date}">Yalnızca bu gün (${dt.fmtShort(day.date)})</option></select></div></div>
      <div class="form-actions"><button class="btn primary" type="submit">Kaydet</button><button class="btn" type="button" data-act="layout-cancel">Vazgeç</button><button class="btn danger" type="button" data-act="layout-reset" data-date="${day.date}">Seçili kapsamdaki değişiklikleri sıfırla</button><span class="msg" data-msg hidden></span></div></form>`;
  }
  function saveLayout(form) {
    const d = form.dataset.date, day = planDay(d);
    if (!day) return;
    const fd = new FormData(form), scope = fd.get('scope');
    const L = S.program.layout = Y.normLayout(S.program.layout);
    const sameWd = x => /^\d{4}-\d{2}-\d{2}$/.test(x) && 'wd' + dt.dow(x) === scope;
    let n = 0;
    day.blocks.forEach((b, i) => {
      const time = fd.get('t' + i), title = String(fd.get('n' + i) || '').trim() || b.title, off = !!fd.get('off' + i);
      if (time === b.time && title === b.title && !off) return;
      n++;
      if (b.addId && scope === b.addScope) {
        if (off) L.breaks = L.breaks.filter(x => x.id !== b.addId);
        else { const x = L.breaks.find(x => x.id === b.addId); if (x) { x.time = time; x.title = title; } }
        return;
      }
      if (scope === 'all') L.rules = L.rules.filter(r => r.match !== b.lid);
      else if (/^wd/.test(scope)) L.rules = L.rules.filter(r => !(r.match === b.lid && (r.scope === scope || sameWd(r.scope))));
      else L.rules = L.rules.filter(r => !(r.match === b.lid && r.scope === scope));
      L.rules.push(off ? { scope, match: b.lid, off: true } : { scope, match: b.lid, time, title: title !== b.title0 ? title : undefined });
    });
    const at = fd.get('addTime'), an = String(fd.get('addTitle') || '').trim();
    if (at) { L.breaks.push({ id: Date.now().toString(36), scope, time: at, title: an || 'Mola' }); n++; }
    S.program.layout = Y.normLayout(L);
    S.layoutEdit = null;
    save('program'); rebuild(); rerender();
    toast(n ? 'Saat düzeni kaydedildi.' : 'Değişiklik yok.');
  }
  function resetLayout(date, scope) {
    const day = planDay(date); if (!day) return;
    const ids = new Set(day.blocks.map(b => b.lid));
    const L = Y.normLayout(S.program.layout);
    L.rules = L.rules.filter(r => !(r.scope === scope && ids.has(r.match)));
    L.breaks = L.breaks.filter(x => !(x.scope === scope && ids.has('add' + x.id + '@')));
    S.program.layout = L; S.layoutEdit = null;
    save('program'); rebuild(); rerender(); toast('Seçili kapsamdaki saat değişiklikleri sıfırlandı.');
  }
  // ---------- uygulama içi YouTube oynatıcı ----------
  function ytParse(url) {
    try {
      const u = new URL(url), h = u.hostname.replace(/^(www|m)\./, '');
      if (h !== 'youtube.com' && h !== 'youtu.be') return null;
      const v = h === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v');
      const list = u.searchParams.get('list');
      const r = { v: /^[\w-]{11}$/.test(v || '') ? v : null, list: /^[\w-]{10,64}$/.test(list || '') ? list : null };
      return r.v || r.list ? r : null;
    } catch (e) { return null; }
  }
  function closePlayer() { const m = document.getElementById('player'); if (m) m.remove(); }
  function openPlayer(url, key, title) {
    const p = ytParse(url);
    if (!p) { window.open(url, '_blank', 'noopener'); return; }
    const src = p.v ? `https://www.youtube-nocookie.com/embed/${p.v}?autoplay=1&rel=0${p.list ? '&list=' + p.list : ''}` : `https://www.youtube-nocookie.com/embed/videoseries?list=${p.list}`;
    closePlayer();
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'player';
    m.innerHTML = `<div class="modal-card player" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><b>${esc(title)}</b><span class="sp"></span>${key ? `<label class="chk"><input type="checkbox" data-done="${esc(key)}" ${S.progress.done[key] ? 'checked' : ''}> İzledim</label>` : ''}<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">YouTube’da aç</a><button class="icon-btn" type="button" data-act="player-close" aria-label="Kapat">✕</button></header><div class="ratio"><iframe src="${esc(src)}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>`;
    document.body.appendChild(m);
  }
  const subjChips = subj => Object.keys(subj).length ? Object.entries(subj).map(([k, n]) => `<span class="c-${SUBJ_CLS[k] || 'rut'}">${esc(SUBJ_LABEL[k] || k)}: <b>${n}</b></span>`).join('') : '<span class="muted" style="background:none;padding:0">Henüz soru girilmedi.</span>';
  function updateLive() {
    if (!S.view || S.view.name !== 'day') return;
    const d = clampDay(S.view.date || S.today), day = planDay(d);
    const s = Y.dayStats(day, S.progress, speed());
    document.querySelectorAll('[data-live="solved"],[data-live="solved2"]').forEach(el => { el.textContent = s.solved; });
    document.querySelectorAll('[data-live="done"]').forEach(el => { el.textContent = s.done; });
    const sj = document.querySelector('[data-live="subj"]'); if (sj) sj.innerHTML = subjChips(bySubject([day]));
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
      if (!day) { bars.push({ label: Y.WD3[dt.dow(d)], value: 0 }); return `<div class="wday" style="cursor:default;opacity:.5"><div class="h"><b>${Y.WD[dt.dow(d)]}</b><span>${dt.fmtShort(d)}</span></div><div class="q">Program dışı</div></div>`; }
      const s = Y.dayStats(day, st, speed());
      const sa = Y.dayStats(day, st, speed(), agg);
      solved += sa.solved; target += sa.target; done += sa.done; total += sa.total; vids += sa.videos; vidsDone += sa.videosDone;
      if (d < S.today || st.closed[d]) gap += Math.max(0, sa.target - sa.solved);
      bars.push({ label: Y.WD3[dt.dow(d)], value: s.solved, target: s.target, title: dt.fmtShort(d), current: d === S.today });
      for (const t of Y.planTasks(day)) if (t.kind === 'deneme' && t.exam && !st.hidden[t.key]) { genelP++; if (Y.isComplete(t, st) || agg.has(t.key)) genelD++; }
      const items = day.blocks.filter(b => !b.brk && b.tasks && b.tasks.some(t => Y.countable(t) && !st.hidden[t.key])).map(b => {
        const ts = b.tasks.filter(t => Y.countable(t) && !st.hidden[t.key]);
        const dn = ts.filter(t => Y.isComplete(t, st)).length;
        const tp = blockTopics(b);
        return `<li class="c-${b.cls} ${dn === ts.length ? 'ok' : ''}" title="${esc(b.title)}"><i></i><span>${esc(tp.length ? tp.join(', ') : b.title)}</span><em>${dn}/${ts.length}</em></li>`;
      });
      const ex = (st.extra[d] || []).filter(t => !st.hidden[t.key]);
      if (ex.length) { const dn = ex.filter(t => Y.isComplete(t, st)).length; items.unshift(`<li class="c-den ${dn === ex.length ? 'ok' : ''}"><i></i><span>Devreden + kendi</span><em>${dn}/${ex.length}</em></li>`); }
      return `<button type="button" class="wday ${d === S.today ? 'today' : ''}" data-goday="${d}">
        <div class="h"><b>${Y.WD[dt.dow(d)]}</b><span>${dt.fmtShort(d)}</span></div>
        ${day.tag ? `<span class="chip" style="justify-self:start">${esc(day.tag)}</span>` : ''}
        <div class="meter c-kim"><i style="width:${Math.round(s.pct * 100)}%"></i></div>
        <div class="q">${s.solved} / ${s.target} soru · %${Math.round(s.pct * 100)}</div>
        <ul>${items.join('') || '<li class="c-rut"><i></i><span>Boş gün</span><em></em></li>'}</ul></button>`;
    });
    const inPlan = dates.map(planDay).filter(Boolean);
    const topics = weekTopicList(inPlan);
    const subj = bySubject(inPlan);
    const seg = Object.entries(subj).map(([k, v]) => ({ label: SUBJ_LABEL[k] || k, value: v, cls: SUBJ_CLS[k] || 'rut' })).sort((a, b) => b.value - a.value);
    const prevMon = dt.addDays(mon, -7), nextMon = dt.addDays(mon, 7);
    return `
      <div class="page-head">
        <div><h1 class="page-title">${dt.fmtShort(mon)} – ${dt.fmtDate(dates[6])}</h1><div class="sub">${inPlan[0] ? `${inPlan[0].w}. hafta · ${esc(inPlan[0].phaseName)}` : 'Program dışı hafta'}</div></div>
        <div class="day-nav"><a class="icon-btn" href="#hafta/${prevMon}" aria-label="Önceki hafta">←</a><a class="icon-btn" href="#hafta/${nextMon}" aria-label="Sonraki hafta">→</a><a class="btn sm" href="#hafta">Bu hafta</a></div>
      </div>
      <div class="tiles">
        <div class="tile c-mat"><small>Haftalık soru</small><b>${solved}</b><span class="d muted">hedef ${target}</span><div class="meter"><i style="width:${target ? Math.min(100, solved / target * 100) : 0}%"></i></div></div>
        <div class="tile c-kim"><small>Görevler</small><b>%${total ? Math.round(done / total * 100) : 0}</b><span class="d muted">${done}/${total} tamam</span></div>
        <div class="tile c-fiz"><small>Video</small><b>${vidsDone}/${vids}</b><span class="d muted">izlenen / planlanan</span></div>
        <div class="tile c-den"><small>Genel deneme</small><b>${genelD}/${genelP}</b><span class="d muted">çözülen / planlanan</span></div>
        <div class="tile c-bio"><small>Soru açığı</small><b class="${gap ? 'down' : 'up'}">${gap}</b><span class="d muted">geçen günlerde</span></div>
      </div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h3><span class="ico c-mat">${ICON.chart}</span>Günlük soru (hedef kesikli)</h3>${CH.bars({ bars })}</div>
        <div class="card"><h3><span class="ico c-bio">${ICON.target}</span>Derslere göre soru dağılımı</h3>${CH.donut({ segments: seg })}</div>
      </div>
      <div class="week">${cols.join('')}</div>
      <div class="card" style="margin-top:14px"><h3><span class="ico c-geo">${ICON.book}</span>Bu haftanın konuları</h3><p class="hint">Hafta boyunca çalışacağın tüm konular, derslere göre. Yanındaki kısaltma konunun hangi gün olduğunu gösterir.</p>${topics.length ? `<div class="wt">${topics.map(g => `<div class="wt-row c-${g.cls}"><b>${esc(g.label)}</b><div class="wk">${g.items.map(x => `<span>${esc(x.n)} <em>${x.days.join(', ')}</em></span>`).join('')}</div></div>`).join('')}</div>` : '<p class="empty">Bu hafta konu ataması yok.</p>'}</div>`;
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
    const bars = [], monthDays = [];
    for (let k = 1; k <= nd; k++) {
      const d = `${ym}-${String(k).padStart(2, '0')}`;
      const day = planDay(d);
      if (!day) { cells += `<div class="mcell off"><div class="n">${k}</div></div>`; continue; }
      monthDays.push(day);
      const s = Y.dayStats(day, st, speed());
      const sa = Y.dayStats(day, st, speed(), agg);
      solved += sa.solved; target += sa.target;
      if (d <= S.today) { done += sa.done; total += sa.total; elapsed++; }
      if (!best || s.solved > best.n) best = { d, n: s.solved };
      for (const t of Y.planTasks(day)) if (t.kind === 'deneme' && t.exam && !st.hidden[t.key]) { genelP++; if (Y.isComplete(t, st) || agg.has(t.key)) genelD++; }
      bars.push({ label: String(k), value: s.solved, target: s.target, title: dt.fmtShort(d), current: d === S.today });
      const tm = String(day.tag || '').match(/^(TYT|AYT|LGS|YDS|ALES|KPSS)/);
      const tagL = tm ? tm[1] : day.tag === 'Branş' ? 'BR' : day.tag === 'Son prova' ? 'SP' : '';
      cells += `<button type="button" class="mcell p${day.phase} ${d === S.today ? 'today' : ''}" data-goday="${d}" aria-label="${dt.fmtDate(d)}, ${s.solved} soru, yüzde ${Math.round(s.pct * 100)}">
        <span class="n">${k}${tagL ? `<em>${tagL}</em>` : ''}</span>
        <span class="s">${s.solved ? s.solved + ' soru' : (d < S.today ? '0 soru' : (s.target ? s.target + ' hedef' : ''))}</span>
        <span class="meter c-kim"><i style="width:${Math.round(s.pct * 100)}%"></i></span></button>`;
    }
    const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const hasPrev = prev >= S.plan.start.slice(0, 7), hasNext = next <= S.plan.ayt.slice(0, 7);
    const phaseBar = S.plan.phases.map(p => `<div class="p${p.n}" style="flex:${dt.diffDays(p.from, p.to) + 1} 1 0"><b>${esc(p.name)}</b><span>${dt.fmtShort(p.from)} – ${dt.fmtShort(p.to)}</span></div>`).join('');
    const subj = bySubject(monthDays);
    const seg = Object.entries(subj).map(([k, v]) => ({ label: SUBJ_LABEL[k] || k, value: v, cls: SUBJ_CLS[k] || 'rut' })).sort((a, b) => b.value - a.value);
    return `
      <div class="page-head">
        <div><h1 class="page-title">${Y.MONTHS[m - 1]} ${y}</h1><div class="sub">Sınava kadar programın aylık görünümü</div></div>
        <div class="day-nav">${hasPrev ? `<a class="icon-btn" href="#ay/${prev}" aria-label="Önceki ay">←</a>` : ''}${hasNext ? `<a class="icon-btn" href="#ay/${next}" aria-label="Sonraki ay">→</a>` : ''}<a class="btn sm" href="#ay">Bu ay</a></div>
      </div>
      <div class="tiles">
        <div class="tile c-mat"><small>Aylık soru</small><b>${solved}</b><span class="d muted">hedef ${target}</span><div class="meter"><i style="width:${target ? Math.min(100, solved / target * 100) : 0}%"></i></div></div>
        <div class="tile c-geo"><small>Günlük ortalama</small><b>${elapsed ? Math.round(solved / elapsed) : 0}</b><span class="d muted">geçen ${elapsed} gün</span></div>
        <div class="tile c-kim"><small>Tamamlanma</small><b>%${total ? Math.round(done / total * 100) : 0}</b><span class="d muted">geçen günlerde</span></div>
        <div class="tile c-den"><small>Genel deneme</small><b>${genelD}/${genelP}</b><span class="d muted">çözülen / planlanan</span></div>
        <div class="tile c-bio"><small>En iyi gün</small><b>${best && best.n ? best.n : '—'}</b><span class="d muted">${best && best.n ? dt.fmtShort(best.d) : 'henüz yok'}</span></div>
      </div>
      <div class="card" style="margin-bottom:14px"><div class="mcal">${cells}</div>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">Üst renk şeridi programın evresini gösterir. ${examK() === 'yks' ? 'TYT / AYT' : esc(examDef().name)}: genel deneme, BR: branş denemesi günü${examK() === 'yks' ? ', SP: son prova' : ''}.</p></div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h3><span class="ico c-mat">${ICON.chart}</span>Günlük soru sayısı</h3>${CH.bars({ bars })}</div>
        <div class="card"><h3><span class="ico c-bio">${ICON.target}</span>Bu ay derslere göre</h3>${CH.donut({ segments: seg })}</div>
      </div>
      <div class="card"><h3><span class="ico c-geo">${ICON.cal}</span>Sınava kadar program evreleri</h3><div class="phasebar">${phaseBar}</div></div>`;
  }

  // ---------- DENEMELER ----------
  const AYT_BY_FIELD = {
    'Sayısal': { sections: [['mat', 'Matematik', 30], ['geo', 'Geometri', 10], ['fiz', 'Fizik', 14], ['kim', 'Kimya', 13], ['bio', 'Biyoloji', 13]],
      groups: [['Matematik', ['mat', 'geo'], 40, 'mat', 'amat'], ['Fizik', ['fiz'], 14, 'fiz', 'fiz'], ['Kimya', ['kim'], 13, 'kim', 'kim'], ['Biyoloji', ['bio'], 13, 'bio', 'bio']] },
    'Eşit Ağırlık': { sections: [['mat', 'Matematik', 30], ['geo', 'Geometri', 10], ['edb', 'Türk Dili ve Edebiyatı', 24], ['tar1', 'Tarih-1', 10], ['cog1', 'Coğrafya-1', 6]],
      groups: [['Matematik', ['mat', 'geo'], 40, 'mat'], ['Edebiyat', ['edb'], 24, 'tyt'], ['Tarih-1', ['tar1'], 10, 'sos'], ['Coğrafya-1', ['cog1'], 6, 'sos']] },
    'Sözel': { sections: [['edb', 'Türk Dili ve Edebiyatı', 24], ['tar1', 'Tarih-1', 10], ['cog1', 'Coğrafya-1', 6], ['tar2', 'Tarih-2', 11], ['cog2', 'Coğrafya-2', 11], ['fel', 'Felsefe Grubu', 12], ['din', 'Din Kültürü', 6]],
      groups: [['Edebiyat-Sosyal 1', ['edb', 'tar1', 'cog1'], 40, 'tyt'], ['Sosyal Bilimler 2', ['tar2', 'cog2', 'fel', 'din'], 40, 'sos']] },
    'Dil': { sections: [['ydt', 'Yabancı Dil (YDT)', 80]], groups: [['YDT', ['ydt'], 80, 'geo']] },
  };
  // pen: kaç yanlış bir doğruyu götürür (0 = yanlış neti düşürmez)
  const EXAM = {
    tyt: { title: 'TYT Deneme Analizleri', total: 120, pen: 4, minutes: 165,
      sections: [['tr', 'Türkçe', 40], ['tar', 'Tarih', 5], ['cog', 'Coğrafya', 5], ['fel', 'Felsefe', 5], ['din', 'Din Kültürü', 5], ['mat', 'Matematik', 30], ['geo', 'Geometri', 10], ['fiz', 'Fizik', 7], ['kim', 'Kimya', 7], ['bio', 'Biyoloji', 6]],
      groups: [['Türkçe', ['tr'], 40, 'tyt'], ['Sosyal', ['tar', 'cog', 'fel', 'din'], 20, 'sos'], ['Temel Matematik', ['mat', 'geo'], 40, 'mat'], ['Fen', ['fiz', 'kim', 'bio'], 20, 'kim']] },
    lgs: { title: 'LGS Deneme Analizleri', total: 90, pen: 3, minutes: 155,
      sections: [['tr', 'Türkçe', 20], ['ink', 'T.C. İnkılap Tarihi', 10], ['din', 'Din Kültürü', 10], ['ing', 'İngilizce', 10], ['mat', 'Matematik', 20], ['fen', 'Fen Bilimleri', 20]],
      groups: [['Türkçe', ['tr'], 20, 'tyt'], ['Matematik', ['mat'], 20, 'mat'], ['Fen Bilimleri', ['fen'], 20, 'kim'], ['İnkılap Tarihi', ['ink'], 10, 'sos'], ['Din Kültürü', ['din'], 10, 'sos'], ['İngilizce', ['ing'], 10, 'geo']] },
    yds: { title: 'YDS Deneme Analizleri', total: 80, pen: 0, minutes: 180,
      sections: [['kel', 'Kelime bilgisi', 6], ['gram', 'Dilbilgisi', 10], ['cloze', 'Cloze test', 10], ['cumle', 'Cümle tamamlama', 10], ['cev', 'Çeviri (İng ↔ Tr)', 6], ['oku', 'Okuma parçaları', 20], ['diy', 'Diyalog tamamlama', 5], ['yak', 'Anlamca en yakın cümle', 4], ['ptm', 'Paragraf tamamlama', 4], ['boz', 'Anlam bütünlüğünü bozan cümle', 5]],
      groups: [['Kelime + Dilbilgisi', ['kel', 'gram'], 16, 'geo'], ['Cloze + Cümle tamamlama', ['cloze', 'cumle'], 20, 'mat'], ['Çeviri', ['cev'], 6, 'tyt'], ['Okuma ve paragraf', ['oku', 'diy', 'yak', 'ptm', 'boz'], 38, 'kim']] },
    ales: { title: 'ALES Deneme Analizleri', total: 100, pen: 4, minutes: 150,
      sections: [['say', 'Sayısal', 50], ['soz', 'Sözel', 50]], groups: [['Sayısal', ['say'], 50, 'mat'], ['Sözel', ['soz'], 50, 'tyt']] },
    kpss: { title: 'KPSS GY-GK Deneme Analizleri', total: 120, pen: 4, minutes: 130,
      sections: [['tr', 'Türkçe', 30], ['mat', 'Matematik', 30], ['tar', 'Tarih', 27], ['cog', 'Coğrafya', 18], ['vat', 'Vatandaşlık', 9], ['gun', 'Güncel bilgiler', 6]],
      groups: [['Türkçe', ['tr'], 30, 'tyt'], ['Matematik', ['mat'], 30, 'mat'], ['Tarih', ['tar'], 27, 'sos'], ['Coğrafya', ['cog'], 18, 'geo'], ['Vatandaşlık + Güncel', ['vat', 'gun'], 15, 'rut']] },
  };
  const EXAM_TYPES = ['tyt', 'ayt', 'lgs', 'yds', 'ales', 'kpss'];
  const examCfg = type => type === 'ayt' ? Object.assign({ title: `AYT Deneme Analizleri · ${S.profile.field || 'Sayısal'}`, total: 80, pen: 4, minutes: 180 }, AYT_BY_FIELD[S.profile.field] || AYT_BY_FIELD['Sayısal']) : EXAM[type] || EXAM.tyt;
  const penText = pen => pen ? `netler doğru − yanlış/${pen} ile hesaplanır` : 'yanlışlar neti düşürmez; net = doğru sayısı';
  const ERR = [['bilgi', 'Bilgi eksikliği'], ['islem', 'İşlem hatası'], ['dikkat', 'Dikkat / okuma'], ['sure', 'Süre yetmedi']];
  const netOf = (rec, keys, pen) => { pen = pen == null ? 4 : pen; return keys.reduce((a, k) => { const v = (rec.s || {})[k] || [0, 0]; return a + (Number(v[0]) || 0) - (pen ? (Number(v[1]) || 0) / pen : 0); }, 0); };
  const totalNet = (type, rec) => { const c = examCfg(type); return netOf(rec, c.sections.map(s => s[0]), c.pen); };
  const isSay = () => (S.profile.field || 'Sayısal') === 'Sayısal';
  function targetFor(type) { const t = S.profile.targetNets; if (type === 'tyt') return Number(t.tyt) || 0; if (type !== 'ayt') return Number(t[type]) || 0; return isSay() ? (Number(t.amat) || 0) + (Number(t.fiz) || 0) + (Number(t.kim) || 0) + (Number(t.bio) || 0) : Number(t.ayt) || 0; }
  function viewExams(type, newDate, editId) {
    const cfg = examCfg(type);
    const recs = (S.exams[type] || []).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
    const nets = recs.map(r => totalNet(type, r));
    const last = nets[nets.length - 1], prev = nets[nets.length - 2];
    const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const target = targetFor(type);
    const delta = last != null && prev != null ? last - prev : null;
    const pts = recs.map((r, i) => ({ label: dt.fmtShort(r.date), value: nets[i], title: `${dt.fmtShort(r.date)} ${r.name || ''}` }));
    const minis = cfg.groups.map(([name, keys, q, cls, tkey]) => {
      const vals = recs.map(r => netOf(r, keys, cfg.pen));
      const lv = vals[vals.length - 1], pv = vals[vals.length - 2];
      const d = lv != null && pv != null ? lv - pv : null;
      const tgt = tkey && type === 'ayt' && isSay() ? Number(S.profile.targetNets[tkey]) || null : null;
      return `<div class="card mini c-${cls}"><h4>${name}<span class="${d == null ? 'flat' : d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${lv != null ? r2(lv) + ' / ' + q : '—'}${d != null ? ' · ' + sign(d) : ''}</span></h4>
        ${CH.line({ points: recs.map((r, i) => ({ label: dt.fmtShort(r.date), value: vals[i] })), max: q, target: tgt, height: 170 })}</div>`;
    }).join('');
    const lastN = recs.slice(-5);
    const errSum = Object.fromEntries(ERR.map(([k]) => [k, lastN.reduce((a, r) => a + (Number((r.err || {})[k]) || 0), 0)]));
    const errMax = Math.max(1, ...Object.values(errSum));
    const groupRatios = cfg.groups.map(([name, keys, q]) => ({ name, r: recs.length ? avg(recs.slice(-3).map(r => netOf(r, keys, cfg.pen))) / q : 0 })).sort((a, b) => a.r - b.r);
    const editing = editId ? recs.find(r => String(r.id) === String(editId)) : null;
    const f = editing || { date: newDate || clampDay(S.today), name: '', minutes: cfg.minutes, s: {}, err: {}, notes: '' };
    const formRows = cfg.sections.map(([k, n, q]) => {
      const v = (f.s || {})[k] || ['', ''];
      return `<div class="sec-row"><span>${n}</span><input type="number" min="0" max="${q}" name="d_${k}" value="${esc(v[0])}" aria-label="${n} doğru" data-exam-in><input type="number" min="0" max="${q}" name="y_${k}" value="${esc(v[1])}" aria-label="${n} yanlış" data-exam-in><span class="net" data-net="${k}">0</span><span class="q">${q} soru</span></div>`;
    }).join('');
    const table = recs.slice().reverse().map((r, idx) => {
      const i = recs.length - 1 - idx;
      const d = i > 0 ? nets[i] - nets[i - 1] : null;
      return `<tr><td>${dt.fmtShort(r.date)}</td><td>${esc(r.name || '—')}</td>${cfg.groups.map(([, keys]) => `<td>${r2(netOf(r, keys, cfg.pen))}</td>`).join('')}<td class="tot">${r2(nets[i])}</td><td class="${d == null ? 'flat' : d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${d == null ? '—' : sign(d)}</td>
        <td><a class="btn sm" href="#${type}/duzenle/${esc(r.id)}">Düzenle</a> <button class="btn sm danger" type="button" data-exam-del="${esc(r.id)}" data-type="${type}">Sil</button></td></tr>`;
    }).join('');
    return `
      <div class="page-head"><div><h1 class="page-title">${cfg.title}</h1><div class="sub">${recs.length} deneme · ${penText(cfg.pen)}${type === 'ayt' ? ' · alanını Profilim’den değiştirebilirsin' : ''}</div></div>
        ${examK() === 'yks' ? `<div class="day-nav"><a class="btn ${type === 'tyt' ? 'primary' : ''}" href="#tyt">TYT</a><a class="btn ${type === 'ayt' ? 'primary' : ''}" href="#ayt">AYT</a></div>` : ''}</div>
      <div class="tiles">
        <div class="tile c-mat"><small>Son deneme</small><b>${last != null ? r2(last) : '—'}</b><span class="d ${delta == null ? 'flat' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}">${delta == null ? (nets.length ? 'ilk denemen' : 'ilk denemeni gir') : (delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '') + sign(delta) + ' net'}</span></div>
        <div class="tile c-geo"><small>Son 3 ortalama</small><b>${nets.length ? r2(avg(nets.slice(-3))) : '—'}</b><span class="d muted">genel ort. ${nets.length ? r2(avg(nets)) : '—'}</span></div>
        <div class="tile c-fiz"><small>En yüksek</small><b>${nets.length ? r2(Math.max(...nets)) : '—'}</b><span class="d muted">/ ${cfg.total} soru</span></div>
        <div class="tile c-kim"><small>Hedef</small><b>${target}</b><span class="d ${last != null && last >= target ? 'up' : 'muted'}">${last != null ? (last >= target ? 'hedefe ulaştın' : r2(target - last) + ' net kaldı') : 'Profilim’den değiştir'}</span></div>
      </div>
      <div class="card" style="margin-bottom:14px"><h3><span class="ico c-den">${ICON.chart}</span>Toplam net</h3>${CH.line({ points: pts, target, max: null })}</div>
      <div class="minis" style="margin-bottom:14px">${minis}</div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card"><h3><span class="ico c-bio">${ICON.target}</span>Net kaybı nedenleri</h3><p class="hint">Son ${lastN.length || 0} denemede girdiğin hata türleri</p>
          ${lastN.length ? `<div class="errbars">${ERR.map(([k, n]) => `<div><span>${n}</span><span class="meter c-${k === 'bilgi' ? 'bio' : k === 'islem' ? 'fiz' : k === 'dikkat' ? 'tyt' : 'geo'}"><i style="width:${errSum[k] / errMax * 100}%"></i></span><b class="mono">${errSum[k]}</b></div>`).join('')}</div>` : '<p class="empty">Deneme ekledikçe burada görünür.</p>'}</div>
        <div class="card"><h3><span class="ico c-kim">${ICON.spark}</span>Analiz</h3>${recs.length ? `<ul class="analysis">
          <li>En zayıf bölüm (son 3 ortalama): <b>${esc(groupRatios[0].name)}</b>, doğruluk oranı %${Math.round(groupRatios[0].r * 100)}.</li>
          <li>En güçlü bölüm: <b>${esc(groupRatios[groupRatios.length - 1].name)}</b>, %${Math.round(groupRatios[groupRatios.length - 1].r * 100)}.</li>
          ${nets.length >= 2 ? `<li>İlk denemenden bu yana <b>${sign(last - nets[0])}</b> net ${last - nets[0] >= 0 ? 'artış' : 'düşüş'}.</li>` : ''}
          ${Object.values(errSum).some(Boolean) ? `<li>En çok net kaybettiren: <b>${esc(ERR.find(([k]) => errSum[k] === Math.max(...Object.values(errSum)))[1])}</b>.</li>` : ''}
        </ul>` : '<p class="empty">İlk denemeni ekle; zayıf ve güçlü bölümlerin burada çıkacak.</p>'}</div>
      </div>
      <div class="card exam-form" style="margin-bottom:14px">
        <h3><span class="ico c-mat">${ICON.pen}</span>${editing ? 'Denemeyi düzenle' : 'Deneme ekle'}</h3>
        <form data-form="exam" data-type="${type}" data-id="${editing ? esc(editing.id) : ''}">
          <div class="form-grid" style="margin-bottom:10px">
            <div class="field"><label for="ex-date">Tarih</label><input id="ex-date" type="date" name="date" value="${esc(f.date)}" required></div>
            <div class="field"><label for="ex-name">Yayın / deneme adı</label><input id="ex-name" name="name" maxlength="80" value="${esc(f.name)}" placeholder="ör. ${type === 'tyt' ? '3D TYT-5' : type === 'ayt' ? '345 AYT-2' : esc(cfg.title.split(' ')[0]) + ' Deneme-3'}"></div>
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
      <div class="card"><h3><span class="ico c-geo">${ICON.cal}</span>Tüm denemeler</h3>${recs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tarih</th><th>Yayın</th>${cfg.groups.map(g => `<th>${g[0]}</th>`).join('')}<th>Toplam</th><th>Değişim</th><th></th></tr></thead><tbody>${table}</tbody></table></div>` : '<p class="empty">Henüz deneme yok.</p>'}</div>`;
  }
  function updateExamNets(form) {
    const cfg = examCfg(form.dataset.type);
    let tot = 0;
    for (const [k] of cfg.sections) {
      const d = Number(form.elements['d_' + k].value) || 0, y = Number(form.elements['y_' + k].value) || 0;
      const n = d - (cfg.pen ? y / cfg.pen : 0); tot += n;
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
      const ok = daily[i].s.solved >= 30 || (daily[i].s.total && daily[i].s.pct >= 0.4);
      if (ok) streak++; else if (i === daily.length - 1) continue; else break;
    }
    const agg = Y.completeBaseSet(st);
    let tTotal = 0, tDone = 0;
    for (const d of S.plan.days) for (const b of d.blocks) if (b.tasks) for (const t of b.tasks) if ((t.kind === 'video' || t.kind === 'book' || (t.kind === 'task' && /^tk:/.test(t.key))) && !t.opt) { tTotal++; if (agg.has(t.key) || Y.isComplete(t, st)) tDone++; }
    let carriedOpen = 0;
    for (const arr of Object.values(st.extra)) for (const t of arr) if (t.parent && !Y.isComplete(t, st) && !st.carried[t.key] && (t.kind === 'video' || t.kind === 'book' || t.kind === 'task')) carriedOpen++;
    const ex = type => { const recs = (S.exams[type] || []).slice().sort((a, b) => a.date.localeCompare(b.date)); const nets = recs.map(r => totalNet(type, r)); return { n: nets.length, last: nets[nets.length - 1], avg3: nets.length ? nets.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, nets.length) : null, recs }; };
    const K = examK(), E = examDef(), yks = K === 'yks';
    const tyt = ex('tyt'), ayt = ex('ayt'), own = yks ? null : ex(E.types[0]);
    const tips = [];
    if (S.plan.empty) tips.push(`Programın boş. Kaynaklarım > Hazır programlar’dan ${E.name} programını seç ya da sağ alttaki Pini’ye hedefini yaz.`);
    if (yks ? !tyt.n && !ayt.n : !own.n) tips.push('Henüz deneme girmedin. İlk denemenden sonra zayıf bölümlerin otomatik çıkacak.');
    if (own && own.n) { const t = targetFor(E.types[0]); tips.push(own.avg3 >= t ? `${E.name} son 3 ortalaman (${r2(own.avg3)}) hedefinin üstünde. Hedefini yükseltmeyi düşün.` : `${E.name} son 3 ortalaman ${r2(own.avg3)}, hedefin ${t}. En zayıf bölümün Deneme analizleri sayfasında; programda ona daha çok yer aç.`); }
    if (yks && tyt.n) { const t = targetFor('tyt'); tips.push(tyt.avg3 >= t ? `TYT son 3 ortalaman (${r2(tyt.avg3)}) hedefinin üstünde. Hedefini yükseltmeyi düşün.` : `TYT son 3 ortalaman ${r2(tyt.avg3)}, hedefin ${t}. Aradaki ${r2(t - tyt.avg3)} netin en ucuz kaynağı genelde paragraf ve problemdir.`); }
    if (yks && ayt.n && isSay()) {
      const am = ayt.recs.slice(-3).map(r => netOf(r, ['mat', 'geo'])); const amAvg = am.reduce((a, b) => a + b, 0) / am.length; const tg = Number(S.profile.targetNets.amat) || 0;
      tips.push(amAvg >= tg ? `AYT Matematik ortalaman (${r2(amAvg)}) hedefte. Sıralamayı en çok matematik taşır; bu tempoyu koru.` : `AYT Matematik ortalaman ${r2(amAvg)}, hedefin ${tg}. En düşük konularını “Zayıf konularım” listesine ekle.`);
      const fen = ['fiz', 'kim', 'bio'].map(k => ({ k, v: ayt.recs.slice(-3).reduce((a, r) => a + netOf(r, [k]), 0) / Math.min(3, ayt.n), t: Number(S.profile.targetNets[k]) || 0 })).sort((a, b) => (a.v - a.t) - (b.v - b.t));
      if (fen[0].v < fen[0].t) tips.push(`Fen’de hedefe en uzak ders ${SUBJ_LABEL[fen[0].k]} (${r2(fen[0].v)} / ${fen[0].t}).`);
    }
    if (target7 && last7 < target7 * 0.7) tips.push(`Son 7 günde ${last7} soru çözdün, hedef ${target7}. Hedefin %70’inin altındasın; yükün fazlaysa Pini’den programı hafifletmesini iste.`);
    if (carriedOpen > 8) tips.push(`Devreden ${carriedOpen} görev var. Pazar günlerinin devreden kapasitesi daha yüksek; o günleri telafi için kullan.`);
    if (streak >= 3) tips.push(`${streak} gündür aralıksız çalışıyorsun. Zinciri kırma.`);
    return { totalSolved, last7, target7, best, streak, tTotal, tDone, avg: past.length ? Math.round(totalSolved / past.length) : 0, tyt, ayt, own, tips };
  }
  function programCard() {
    const p = S.program;
    const tracks = p.tracks.map(t => `<li><span></span><span class="t"><b>${esc(t.title)}</b><span class="sub">${t.weekdays.map(d => Y.WD3[d]).join(', ')} · ${esc(t.time)} · ${t.minutes} dk${t.questions ? ' · ' + t.questions + ' soru' : ''}${t.teacher ? ' · ' + esc(t.teacher) : ''} · ${dt.fmtShort(t.from)} – ${dt.fmtShort(t.to)}${t.topics.length ? ' · ' + t.topics.length + ' konu' : ''}</span></span><span class="r"><button class="x" type="button" data-track-del="${esc(t.id)}" aria-label="${esc(t.title)} dersini sil">×</button></span></li>`).join('');
    const exams = p.exams.map(x => `<li><span></span><span class="t"><b>${esc(x.title)}</b><span class="sub">Her ${Y.WD[x.weekday]} ${esc(x.time)} · ${dt.fmtShort(x.from)} – ${dt.fmtShort(x.to)}</span></span><span class="r"><button class="x" type="button" data-exam-rule-del="${esc(x.id)}" aria-label="Denemeyi sil">×</button></span></li>`).join('');
    return `<div class="card c-den"><h2><span class="ico">${ICON.cal}</span>Programım${p.name ? ': ' + esc(p.name) : ''}</h2>
      <p class="hint">Dersleri hazır programlardan, kitaplığından, videolarından ya da Pini ile eklersin; buradan silebilirsin.</p>
      ${tracks || exams ? `<ul class="tasks" style="padding:0">${tracks}${exams}</ul>` : '<p class="empty">Henüz yapay zekâ ile eklenmiş ders yok.</p>'}
      <div class="form-actions">
        <a class="btn primary" href="#kaynaklar/hazir">${ICON.cal} Hazır programlar</a>
        ${S.aiAllowed && !S.remote ? `<button class="btn" type="button" data-act="chat" data-prompt="Programımı gözden geçirip iyileştirir misin?">${ICON.spark} Pini ile düzenle</button>` : ''}
        ${examK() === 'yks' ? `<button class="btn" type="button" data-act="${p.template.enabled ? 'template-off' : 'template-on'}">${p.template.enabled ? 'Hazır sayısal programı kapat' : 'Hazır sayısal programı aç'}</button>` : ''}
        ${tracks || exams ? '<button class="btn danger" type="button" data-act="program-clear">Dersleri ve denemeleri sil</button>' : ''}
      </div></div>`;
  }
  function viewProfile() {
    const p = S.profile, u = S.user, a = analysis();
    const allTopics = [...new Set(Object.values(Y.TOPICS).flat().map(t => t.name))];
    const s = S.settings;
    const opt = (list, v) => list.map(x => `<option value="${esc(x)}" ${v === x ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const K = examK(), E = examDef(), yks = K === 'yks';
    const chips = [E.name, p.school, p.grade, yks ? p.field : '', p.city].filter(Boolean);
    const TG = { yks: ['Hedef üniversite', 'ör. Ege Üniversitesi', 1, 0], lgs: ['Hedef lise', 'ör. İzmir Fen Lisesi', 0, 500], yds: ['Hedef (kurum / program)', 'ör. Yüksek lisans başvurusu', 0, 100], ales: ['Hedef üniversite / program', 'ör. Ege Üniversitesi yüksek lisans', 1, 100], kpss: ['Hedef kurum / kadro', 'ör. Öğretmenlik, memurluk', 0, 100] }[K];
    const grades = GRADES_BY[K].concat(p.grade && !GRADES_BY[K].includes(p.grade) ? [p.grade] : []);
    const goal = yks ? (p.university || p.department ? esc([p.university, p.department].filter(Boolean).join(' · ')) + ' · ' : '') + 'hedef sıralama: ' + Number(p.targetRank || 0).toLocaleString('tr-TR')
      : [p.university ? esc(p.university) : '', p.targetScore ? 'hedef puan: ' + esc(p.targetScore) : ''].filter(Boolean).join(' · ') || esc(E.full);
    return `
      <div class="hero">${avatarHTML('lg')}<div><h1>${esc(u.firstName)} ${esc(u.lastName)}</h1>
          <p>${goal}</p>
          ${chips.length ? `<div class="tags" style="margin:10px 0 0">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}</div>
        <div class="big"><span data-cd="d" data-anim>–</span><small>gün kaldı</small>${yks ? `<small class="ex">TYT · ${fmtLong(S.plan.exam)}</small><small class="ex">AYT · ${fmtLong(S.plan.ayt)}</small>` : `<small class="ex">${esc((Y.sessionOf(K, S.plan.exam) || { label: E.name }).label)} · ${fmtLong(S.plan.exam)}</small>`}</div></div>
      <div class="grid2" style="margin-bottom:14px">
        <div class="card c-mat"><h2><span class="ico">${ICON.user}</span>Kişisel bilgiler</h2>
          <div class="photo-row">${avatarHTML('lg')}<div class="stack" style="gap:6px">
            <label class="btn sm" for="avatarIn" style="cursor:pointer">Fotoğraf yükle</label><input id="avatarIn" type="file" accept="image/*" data-avatar hidden>
            ${p.avatar ? '<button class="btn sm danger" type="button" data-act="avatar-del">Fotoğrafı kaldır</button>' : ''}
            <span class="muted" style="font-size:12px">Kare kırpılır, 192 piksele küçültülür.</span></div></div>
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
              <div class="field"><label for="pf-ex">Hazırlandığım sınav</label><select id="pf-ex" name="exam">${Object.entries(Y.EXAMS).map(([k, x]) => `<option value="${k}" ${k === K ? 'selected' : ''}>${esc(x.name)} · ${esc(x.full)}</option>`).join('')}</select></div>
              <div class="field"><label for="pf-sc">${K === 'yks' || K === 'lgs' ? 'Okul' : 'Okul / üniversite'}</label><input id="pf-sc" name="school" value="${esc(p.school)}" maxlength="100" placeholder="${K === 'lgs' ? 'ör. Atatürk Ortaokulu' : K === 'yks' ? 'ör. Bornova Anadolu Lisesi' : 'ör. Ege Üniversitesi'}"></div>
              <div class="field"><label for="pf-gr">${K === 'yks' || K === 'lgs' ? 'Sınıf' : 'Durum'}</label><select id="pf-gr" name="grade"><option value="">Seç</option>${opt(grades, p.grade)}</select></div>
              ${yks ? `<div class="field"><label for="pf-fd">Alan</label><select id="pf-fd" name="field">${opt(FIELDS, p.field)}</select></div>` : `<input type="hidden" name="field" value="${esc(p.field)}">`}
              <div class="field"><label for="pf-ct">Şehir</label><input id="pf-ct" name="city" value="${esc(p.city)}" maxlength="50"></div>
            </div>
            <div class="form-grid">
              <div class="field"><label for="pf-uni">${TG[0]}</label><input id="pf-uni" name="university" value="${esc(p.university)}" maxlength="100" placeholder="${TG[1]}"></div>
              ${TG[2] ? `<div class="field"><label for="pf-dep">Hedef bölüm</label><input id="pf-dep" name="department" value="${esc(p.department)}" maxlength="100" placeholder="ör. Bilgisayar Mühendisliği"></div>` : `<input type="hidden" name="department" value="${esc(p.department)}">`}
              ${yks ? `<div class="field"><label for="pf-rank">Hedef sıralama</label><input id="pf-rank" type="number" name="targetRank" min="1" max="3000000" value="${esc(p.targetRank)}"></div>`
                : `<input type="hidden" name="targetRank" value="${esc(p.targetRank)}"><div class="field"><label for="pf-ts">Hedef ${esc(E.name)} puanı</label><input id="pf-ts" type="number" name="targetScore" min="0" max="${TG[3]}" step="0.01" value="${esc(p.targetScore)}" placeholder="0–${TG[3]}"></div>`}
            </div>
            <div class="form-grid">
              <div class="field"><label for="pf-hr">Günde kaç saat çalışabilirim</label><input id="pf-hr" type="number" step="0.5" min="0" max="16" name="dailyHours" value="${esc(p.dailyHours)}"></div>
              <div class="field"><label for="pf-sh">Okul saatleri</label><input id="pf-sh" name="schoolHours" value="${esc(p.schoolHours)}" maxlength="60" placeholder="ör. Hafta içi 08:20–15:30"></div>
              <div class="field"><label for="pf-rd">Dinlenme günü</label><select id="pf-rd" name="restDay"><option value="">Yok</option>${Y.WD.map((w, i) => `<option value="${i}" ${String(p.restDay) === String(i) ? 'selected' : ''}>${w}</option>`).join('')}</select></div>
            </div>
            <div class="form-grid">
              <div class="field"><label for="pf-rs">Kullandığım kaynaklar</label><input id="pf-rs" name="resources" value="${esc(p.resources)}" maxlength="200" placeholder="ör. 345, Bilgi Sarmal, Orijinal"></div>
              <div class="field"><label for="pf-ft">Sevdiğim hocalar</label><input id="pf-ft" name="favTeachers" list="teacherList" value="${esc(p.favTeachers)}" maxlength="200" placeholder="ör. Eyüp Boncuk, Özcan Aykın"></div>
            </div>
            <datalist id="teacherList">${CAT.TEACHERS.map(t => `<option value="${esc(t.name)}">`).join('')}</datalist>
            <div class="field"><label for="pf-why">Kendimi anlatayım: bu hedef benim için neden önemli?</label><textarea id="pf-why" name="why" maxlength="2000" placeholder="Zor günlerde bunu okuyacaksın; Pini de programını buna göre kurar.">${esc(p.why)}</textarea></div>
            <div class="form-actions"><button class="btn primary" type="submit">Kaydet</button><span class="msg" data-msg hidden></span></div>
          </form></div>
        <div class="stack">
          ${programCard()}
          <div class="card c-kim"><h2><span class="ico">${ICON.target}</span>Hedef netler</h2><p class="hint">${yks ? 'Grafiklerdeki hedef çizgileri bunlardan çizilir. 100 bin sayısal için başlangıç önerisi; ÖSYM puan-sıralama tablolarına göre güncelle. Matematik neti sıralamayı en çok etkiler.' : 'Deneme analizlerindeki hedef çizgisi bundan çizilir. Hedef puanına göre gerçekçi bir net yaz, denemeler ilerledikçe güncelle.'}</p>
            <form data-form="targets"><div class="form-grid">
              ${(!yks ? [[E.types[0], E.name + ' toplam net', examCfg(E.types[0]).total]] : isSay() ? [['tyt', 'TYT toplam', 120], ['amat', 'AYT Matematik', 40], ['fiz', 'AYT Fizik', 14], ['kim', 'AYT Kimya', 13], ['bio', 'AYT Biyoloji', 13]] : [['tyt', 'TYT toplam', 120], ['ayt', 'AYT toplam', 80]]).map(([k, n, q]) => `<div class="field"><label for="tg-${k}">${n} (/${q})</label><input id="tg-${k}" type="number" step="0.25" min="0" max="${q}" name="${k}" value="${esc(p.targetNets[k])}"></div>`).join('')}
            </div><div class="form-actions"><button class="btn primary" type="submit">Hedefleri kaydet</button>${yks ? `<span class="muted">AYT toplam: <b>${targetFor('ayt')}</b></span>` : ''}</div></form></div>
          <div class="card c-geo"><h2><span class="ico">${ICON.chart}</span>Kişisel analiz</h2>
            <div class="kv">
              <div><small>Toplam soru</small><b>${a.totalSolved.toLocaleString('tr-TR')}</b></div>
              <div><small>Son 7 gün</small><b>${a.last7}</b></div>
              <div><small>Günlük ortalama</small><b>${a.avg}</b></div>
              <div><small>Seri</small><b>${a.streak} gün</b></div>
              <div><small>Konu ilerlemesi</small><b>${a.tTotal ? '%' + Math.round(a.tDone / a.tTotal * 100) : '—'}</b></div>
              <div><small>En iyi gün</small><b>${a.best && a.best.s.solved ? a.best.s.solved : '—'}</b></div>
              ${yks ? `<div><small>TYT son / ort.</small><b>${a.tyt.n ? r2(a.tyt.last) + ' / ' + r2(a.tyt.avg3) : '—'}</b></div>
              <div><small>AYT son / ort.</small><b>${a.ayt.n ? r2(a.ayt.last) + ' / ' + r2(a.ayt.avg3) : '—'}</b></div>` : `<div><small>${esc(E.name)} son / ort.</small><b>${a.own.n ? r2(a.own.last) + ' / ' + r2(a.own.avg3) : '—'}</b></div>`}
            </div>
            <ul class="analysis">${a.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
        </div>
      </div>
      <div class="grid3" style="margin-bottom:14px">
        <div class="card c-bio"><h2><span class="ico">${ICON.target}</span>Zayıf konularım</h2><p class="hint">Pini program kurarken bunlara ağırlık verir; hazır programda deneme kampına eklenir.</p>
          <div class="tags">${(p.weakTopics || []).map((t, i) => `<span>${esc(t)}<button class="x" type="button" data-weak-del="${i}" aria-label="${esc(t)} sil">×</button></span>`).join('') || '<span class="muted" style="border:0;background:none;padding:0">Henüz konu yok.</span>'}</div>
          <form data-form="weak" class="inline-add"><input class="inp" name="topic" list="topicList" maxlength="80" placeholder="ör. Türev 3: ekstremum" aria-label="Zayıf konu" required><button class="btn primary" type="submit">Ekle</button></form>
          <datalist id="topicList">${allTopics.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
        <div class="card c-kim"><h2><span class="ico">${ICON.spark}</span>Güçlü yönlerim</h2><p class="hint">Kendine hatırlat: nerede iyisin?</p>
          <div class="field"><textarea data-pf="strengths" maxlength="2000" placeholder="ör. Problemlerde hızlıyım, biyolojide kavramları iyi biliyorum." aria-label="Güçlü yönlerim">${esc(p.strengths)}</textarea></div></div>
        <div class="card c-den"><h2><span class="ico">${ICON.heart}</span>Günün sözü</h2>
          <blockquote class="q-big">${quoteHTML(quoteFor(S.today))}</blockquote>
          <p class="hint" style="margin:8px 0 0">Sözleri StudyHere seçer; her gün yenisi gelir. Odak sayfasında da dönüşümlü görünür.</p></div>
      </div>
      ${profileCards.map(fn => { try { return fn(); } catch (e) { return ''; } }).join('')}
      <div class="grid2" style="margin-bottom:14px">
        <div class="card c-fiz"><h2><span class="ico">${ICON.pen}</span>Haftalık değerlendirme günlüğüm</h2><p class="hint">Her pazar 3 cümle: ne iyi gitti, ne aksadı, gelecek hafta neyi değiştireceğim?</p>
          <form data-form="journal" class="stack"><div class="field"><textarea name="text" maxlength="3000" placeholder="Bu hafta..." aria-label="Değerlendirme" required></textarea></div><div><button class="btn primary" type="submit">Günlüğe ekle</button></div></form>
          <div class="journal">${(p.journal || []).slice().reverse().map((j, i) => `<article><header><span>${dt.fmtDate(j.date)}</span><button class="x" type="button" data-journal-del="${p.journal.length - 1 - i}" aria-label="Kaydı sil">×</button></header>${esc(j.text)}</article>`).join('')}</div></div>
        <div class="stack">
          <div class="card c-den" id="ayarlar"><h2><span class="ico">${ICON.gear}</span>Program ayarları</h2><p class="hint">${S.program.template.enabled ? 'Hazır program açık: tarihleri değiştirirsen videolar yeni aralığa yeniden dağıtılır; işaretlediğin videolar korunur.' : 'Sınav tarihi geri sayımı ve programın bitişini belirler.'}</p>
            <form data-form="settings"><div class="form-grid">
              <div class="field"><label for="st-exam">${yks ? 'TYT sınav günü' : esc(E.name) + ' sınav günü'}</label><input id="st-exam" type="date" name="examDate" value="${esc(s.examDate)}" required>
                ${yks ? `<span class="muted" style="font-size:12px">AYT: ${fmtLong(S.plan.ayt)} (TYT’den bir gün sonra)</span>` : ''}
                <div class="chips" style="margin-top:4px">${E.sessions.map(x => `<button type="button" class="chip${x.date === s.examDate ? ' on' : ''}" data-act="exam-date" data-date="${x.date}">${esc(x.label)} · ${dt.fmtShort(x.date)} ${x.date.slice(0, 4)}</button>`).join('')}</div></div>
              <div class="field"><label for="st-speed">Video hızı</label><select id="st-speed" name="speed">${[1, 1.25, 1.5, 1.75, 2].map(v => `<option value="${v}" ${Number(s.speed) === v ? 'selected' : ''}>${v}x</option>`).join('')}</select></div>
              ${S.program.template.enabled ? `
              <div class="field"><label for="st-start">Hazır program başlangıcı</label><input id="st-start" type="date" name="startDate" value="${esc(s.startDate)}" required></div>
              <div class="field"><label for="st-konu">Konu kampı bitişi</label><input id="st-konu" type="date" name="konuEnd" value="${esc(s.konuEnd)}" required></div>
              <div class="field"><label for="st-pek">Pekiştirme bitişi</label><input id="st-pek" type="date" name="pekEnd" value="${esc(s.pekEnd)}" required></div>
              <div class="field"><label for="st-int">Soru yoğunluğu</label><select id="st-int" name="intensity">${[['derece', 'Derece (tam hedef)'], ['yogun', 'Yoğun (%85)'], ['normal', 'Normal (%70)']].map(([v, n]) => `<option value="${v}" ${s.intensity === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}
            </div><div class="form-actions"><button class="btn primary" type="submit">Ayarları kaydet</button><span class="msg" data-msg hidden></span></div></form>
            <div class="lbl" style="margin-top:14px">Görünüm</div><div class="themes row">${THEMES.map(([k, n, ic]) => themeBtn(k, n, ic, document.documentElement.getAttribute('data-theme'), 'btn sm')).join('')}</div></div>
          <div class="card c-rut"><h2><span class="ico">${ICON.out}</span>Hesap</h2>
            <form data-form="password"><div class="form-grid">
              <div class="field"><label for="pw-c">Mevcut şifre</label><input id="pw-c" type="password" name="current" autocomplete="current-password" required></div>
              <div class="field"><label for="pw-n">Yeni şifre</label><input id="pw-n" type="password" name="next" autocomplete="new-password" minlength="8" required></div>
            </div><div class="form-actions"><button class="btn" type="submit">Şifreyi değiştir</button><button class="btn danger" type="button" data-act="logout">Çıkış yap</button><span class="msg" data-msg hidden></span></div></form></div>
        </div>
      </div>`;
  }

  // ---------- YAPAY ZEKÂ SOHBETİ ----------
  const CHAT_CHIPS = () => ['Programımı oluştur', ...EX_PROMPTS_BY[examK()].slice(0, 2), 'Haftaya 2 deneme ekle', 'Yarın 18:00’e 30 soru ekle', 'Programımı hafiflet'];
  function md(text) {
    const lines = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n');
    let out = '', list = false, para = [];
    const flush = () => { if (para.length) { out += `<p>${para.join('<br>')}</p>`; para = []; } };
    for (const l of lines) {
      const m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
      if (m) { flush(); if (!list) { out += '<ul>'; list = true; } out += `<li>${m[1]}</li>`; continue; }
      if (list) { out += '</ul>'; list = false; }
      if (!l.trim()) flush(); else para.push(l);
    }
    flush(); if (list) out += '</ul>';
    return out;
  }
  function renderChat() {
    const panel = document.getElementById('botPanel');
    if (!panel) return;
    panel.hidden = !S.chat.open;
    if (!S.chat.open) return;
    const c = S.chat;
    const intro = `Merhaba ${S.user.firstName}! Ben **Pini**, StudyHere’in çalışma asistanıyım. ${examDef().name} için neyi, ne zamana kadar bitirmek istediğini ve günde kaç saat çalışabileceğini yaz; sana özel programı ajandana ekleyeyim.`;
    const msgs = c.msgs.map(m => `<div class="bmsg ${m.role === 'user' ? 'me' : 'ai'}">${m.role === 'user' ? '' : `<span class="bav">${PINI}</span>`}${m.role === 'user' ? esc(m.text).replace(/\n/g, '<br>') : md(m.text)}${m.changed ? '<span class="changed">✓ Ajandan güncellendi</span>' : ''}</div>`).join('');
    panel.innerHTML = `
      <div class="bot-head"><span class="av">${PINI}</span><div><b>Pini</b><small><i class="${S.aiConfigured ? '' : 'off'}"></i>${!S.aiAllowed ? 'StudyHere+ Yapay Zekâ paketinde' : S.aiConfigured ? 'Çevrimiçi · çalışma asistanın' : 'Henüz ayarlanmadı'}</small></div><span class="sp"></span>
        <button type="button" data-act="chat-reset" title="Sohbeti temizle" aria-label="Sohbeti temizle">⟲</button><button type="button" data-act="chat-close" title="Kapat" aria-label="Sohbeti kapat">✕</button></div>
      <div class="bot-body" id="botBody">
        <div class="bmsg ai"><span class="bav">${PINI}</span>${md(intro)}</div>
        ${!S.aiAllowed ? `<div class="bmsg ai">Programını yapay zekânın kurması, takip etmesi ve değiştirmesi <b>StudyHere+ Yapay Zekâ</b> paketinde. Ücretsiz planda ajandanı, kitaplığını ve deneme analizlerini kendin düzenlersin; hazır programları da kullanabilirsin.<br><br><a class="btn sm primary" href="#plus" data-act="chat-close">Paketlere bak</a></div>` : ''}
        ${S.aiAllowed && !S.aiConfigured ? '<div class="bmsg ai">Yapay zekâ asistanı sunucuda henüz açılmadı (ANTHROPIC_API_KEY eksik). O zamana kadar hazır programı yükleyebilir ya da gün sayfasından kendi görevlerini ekleyebilirsin.</div>' : ''}
        ${!c.loaded ? '<div class="typing"><i></i><i></i><i></i></div>' : msgs}
        ${c.busy ? '<div class="typing" aria-label="Yazıyor"><i></i><i></i><i></i></div>' : ''}
      </div>
      <div class="bot-chips" ${S.aiAllowed ? '' : 'hidden'}>${CHAT_CHIPS().map(x => `<button type="button" data-chip="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <form class="bot-input" data-form="chat"><textarea name="message" id="botIn" maxlength="2000" placeholder="${S.aiAllowed ? 'Pini’ye yaz… (Enter gönderir)' : 'Bu özellik StudyHere+ Yapay Zekâ paketinde'}" aria-label="Mesaj" ${c.busy || !S.aiAllowed ? 'disabled' : ''}></textarea><button type="submit" aria-label="Gönder" ${c.busy || !S.aiAllowed ? 'disabled' : ''}>${ICON.send}</button></form>
      <div class="bot-foot">${c.left != null ? `Bugün ${c.left} mesaj hakkın kaldı · ` : ''}Pini hata yapabilir; programı her zaman kontrol et.</div>`;
    const body = document.getElementById('botBody'); if (body) body.scrollTop = body.scrollHeight;
  }
  async function openChat(prompt) {
    S.chat.open = true;
    const fab = document.querySelector('.bot-fab .tip'); if (fab) fab.remove();
    renderChat();
    if (!S.chat.loaded && S.aiAllowed) {
      try { const r = await api('GET', '/api/ai/history'); S.chat.msgs = r.messages || []; S.chat.left = r.left; S.aiConfigured = r.aiConfigured; } catch (e) { /* boş geç */ }
      S.chat.loaded = true; renderChat();
    }
    const inp = document.getElementById('botIn');
    if (inp) { if (prompt) inp.value = prompt; inp.focus(); }
  }
  async function sendChat(text) {
    text = (text || '').trim();
    if (!text || S.chat.busy) return;
    S.chat.msgs.push({ role: 'user', text }); S.chat.busy = true; renderChat();
    try {
      const r = await api('POST', '/api/ai/chat', { message: text });
      S.chat.msgs.push({ role: 'assistant', text: r.reply, changed: r.changed }); S.chat.left = r.left;
      if (r.changed && r.program) {
        S.program = Y.normProgram(r.program, S.today);
        if (r.settings) S.settings = Object.assign({}, Y.DEFAULTS, r.settings);
        rebuild(); renderView(); toast('Ajandan güncellendi.');
        const tip = document.querySelector('.bot-fab .tip'); if (tip) tip.remove();
      }
    } catch (e) {
      S.chat.msgs.push({ role: 'assistant', text: e.message });
    } finally { S.chat.busy = false; renderChat(); const inp = document.getElementById('botIn'); if (inp) inp.focus(); }
  }

  // ---------- GİRİŞ / KAYIT ----------
  // Giriş ekranı: sınav seçilince geri sayım o sınava döner
  function authBrand() {
    const k = S.authExam || 'yks', E = Y.EXAMS[k], ses = Y.nextSession(k, dt.todayISO());
    return `<section class="auth-brand">
      <h1 class="auth-logo">${LOGO}</h1>
      <div class="auth-exams" role="group" aria-label="Geri sayım için sınav seç">${Object.entries(Y.EXAMS).map(([x, e]) => `<button type="button" data-auth-exam="${x}" aria-pressed="${x === k}">${e.name}</button>`).join('')}</div>
      <div class="auth-cdl"><b>${esc(E.dat)} kalan süre</b><span>${esc(ses.label)} · ${fmtLong(ses.date)}, ${ses.time}</span></div>
      <div class="auth-cd"><div><b data-cd="d" data-anim>–</b><small>gün</small></div><div><b data-cd="h" data-anim>–</b><small>saat</small></div><div><b data-cd="m" data-anim>–</b><small>dakika</small></div><div class="cd-sec"><b data-cd="s" data-anim>–</b><small>saniye</small></div></div>
      <p>Kareli ajandan, kitaplığın, odak zamanlayıcın ve çalışma arkadaşların tek yerde. LGS, YKS, YDS, ALES ve KPSS’ye hazırlananlar için.</p>
      <ul><li>Günlük, haftalık, aylık program; hazırlandığın sınava göre kurulur</li><li>Kaynaklarım: kitabından ve video listenden günlük görev</li><li>Odaklanma zamanlayıcısı, çalışma odaları, deneme analizleri</li><li>Pini: programını seninle kuran çalışma asistanın</li></ul>
      <span class="auth-pini">${PINI}</span></section>`;
  }
  function setAuthExam(k) {
    if (!Y.EXAMS[k]) return;
    S.authExam = k;
    const b = root.querySelector('.auth-brand'); if (b) b.outerHTML = authBrand();
    const sel = root.querySelector('[data-reg-exam]'); if (sel && sel.value !== k) sel.value = k;
    const f = root.querySelector('[data-reg-field]'); if (f) f.hidden = k !== 'yks';
    tick();
  }
  function renderAuth(mode, info) {
    S.auth = Object.assign(S.auth, info || {});
    const brand = authBrand();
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
        <div class="form-grid"><div class="field"><label for="rg-x">Hangi sınava hazırlanıyorsun?</label><select id="rg-x" name="exam" required data-reg-exam>${Object.entries(Y.EXAMS).map(([k, e]) => `<option value="${k}" ${k === (S.authExam || 'yks') ? 'selected' : ''}>${e.name} · ${esc(e.full)}</option>`).join('')}</select></div>
          <div class="field" data-reg-field ${(S.authExam || 'yks') === 'yks' ? '' : 'hidden'}><label for="rg-fd">Alanın</label><select id="rg-fd" name="field">${FIELDS.map(f => `<option>${f}</option>`).join('')}</select></div></div>
        <div class="form-grid"><div class="field"><label for="rg-p">Şifre</label><input id="rg-p" type="password" name="password" autocomplete="new-password" minlength="8" required></div><div class="field"><label for="rg-p2">Şifre tekrar</label><input id="rg-p2" type="password" name="password2" autocomplete="new-password" minlength="8" required></div></div>
        <p class="muted" style="margin:0;font-size:13px">Programın seçtiğin sınava göre kurulur. Şifre en az 8 karakter, en az bir harf ve bir rakam. Kayıttan sonra e-postana 6 haneli doğrulama kodu gelir.</p>
        <button class="btn primary" type="submit">Kayıt ol ve kod gönder</button><p class="msg" data-msg hidden></p>
        <p class="switch">Zaten hesabın var mı? <button type="button" data-auth="login">Giriş yap</button></p></form>`;
    else if (mode === 'verify') form = `<form class="auth-card" data-form="verify"><h2>E-postanı doğrula</h2>
        <p style="margin:0"><b>${esc(S.auth.emailMasked || 'e-posta adresine')}</b> adresine 6 haneli bir kod gönderdik. Kod 15 dakika geçerli. Gelen kutunda yoksa spam klasörüne bak.</p>
        ${S.auth.mailSent === false ? '<p class="msg">Sunucuda e-posta ayarı yapılmamış: kod, sunucunun çalıştığı konsol penceresine yazıldı.</p>' : ''}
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
    document.body.classList.remove('nav-open');
    root.innerHTML = `<div class="auth">${brand}<section class="auth-form">${form}</section></div>`;
    document.title = 'Giriş · StudyHere';
    tick();
    const first = root.querySelector('.auth-card input:not([disabled])'); if (first) first.focus();
  }
  function showMsg(form, text, kind) { const el = form.querySelector('[data-msg]'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.className = 'msg' + (kind ? ' ' + kind : ''); }

  // ---------- profil fotoğrafı ----------
  function loadAvatar(file) {
    if (!file || !/^image\//.test(file.type)) return toast('Bir resim dosyası seç.');
    if (file.size > 15 * 1024 * 1024) return toast('Resim 15 MB’tan küçük olmalı.');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const N = 192, c = document.createElement('canvas'); c.width = N; c.height = N;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, N, N);
        S.profile.avatar = c.toDataURL('image/jpeg', 0.85);
        save('profile'); renderShell(); route(); toast('Profil fotoğrafın güncellendi.');
      };
      img.onerror = () => toast('Bu resim açılamadı.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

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
    for (const day of S.plan.days) for (const t of Y.dayTasks(day, { ...S.progress, hidden: {} })) if (t.key === key) return { t, day };
    return null;
  }
  function setTheme(next) {
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('sh-theme', next); } catch (e) {}
    const y = window.scrollY; renderShell(); route(); window.scrollTo(0, y);
  }
  // Hazırlanılan sınav değişti: geri sayım yeni sınavın ilk oturumuna, hazır program yeni sınava geçer (kendi kitap ve videoların kalır)
  function switchExam() {
    const k = examK(), E = examDef(), R = window.STUDY_READY;
    const ses = Y.nextSession(k, S.today);
    S.settings.examDate = ses.date; save('settings');
    if (k !== 'yks') S.program.template.enabled = false;
    let msg = `Hazırlandığın sınav ${E.name} oldu; geri sayım ${fmtLong(ses.date)} tarihine kuruldu.`;
    if (R && (S.program.ready || S.plan.empty)) {
      const key = R.recommend(S.profile);
      R.apply(S.program, key, { from: S.today, examDate: ses.date });
      msg += ` Programın “${R.PROGRAMS[key].name}” olarak yeniden kuruldu.`;
    }
    save('program'); rebuild();
    return msg;
  }
  function enableTemplate(on) {
    S.program.template.enabled = on;
    if (on) {
      const t = S.today > Y.DEFAULTS.startDate ? S.today : Y.DEFAULTS.startDate;
      if (!S.settings.startDate || S.settings.startDate < t) { S.settings.startDate = t; save('settings'); }
    }
    save('program'); rebuild(); renderShell(); route();
    toast(on ? 'Hazır YKS 2027 sayısal programı ajandana eklendi.' : 'Hazır program kapatıldı.');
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
    } else if (el.matches('[data-avatar]')) {
      loadAvatar(el.files && el.files[0]);
    } else if (el.matches('[data-reg-exam]')) {
      setAuthExam(el.value);
    }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.count != null) {
      const v = el.value === '' ? null : Math.max(0, Math.min(9999, Math.floor(Number(el.value) || 0)));
      if (v == null) delete S.progress.counts[el.dataset.count]; else S.progress.counts[el.dataset.count] = v;
      const li = el.closest('li'), f = findTask(el.dataset.count);
      if (li && f) { const c = Y.isComplete(f.t, S.progress); li.classList.toggle('done', c); const cb = li.querySelector('input[type="checkbox"]'); if (cb) cb.checked = c; }
      save('progress'); updateLive();
    } else if (el.dataset.note != null) {
      if (el.value.trim()) S.progress.notes[el.dataset.note] = el.value; else delete S.progress.notes[el.dataset.note];
      save('progress');
    } else if (el.dataset.pf) {
      S.profile[el.dataset.pf] = el.value; save('profile');
    } else if (el.matches('[data-exam-in]')) {
      updateExamNets(el.form);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'botIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(e.target.value); return; }
    if (e.key === 'Escape' && document.getElementById('player')) { closePlayer(); return; }
    if (e.key === 'Escape' && narrow() && document.body.classList.contains('nav-open')) { setNav(false, true); const t = document.querySelector('[data-act="nav-toggle"]'); if (t) t.focus(); return; }
    if (e.key === 'Escape') { const m = document.getElementById('userMenu'); if (m && !m.hidden) { m.hidden = true; return; } if (S.chat.open) { S.chat.open = false; renderChat(); } return; }
    if (!S.view || S.view.name !== 'day' || e.target.closest('input, textarea, select') || e.altKey || e.ctrlKey || e.metaKey) return;
    const d = clampDay(S.view.date || S.today), i = S.plan.byDate[d];
    if (e.key === 'ArrowLeft' && S.plan.days[i - 1]) location.hash = '#gun/' + S.plan.days[i - 1].date;
    if (e.key === 'ArrowRight' && S.plan.days[i + 1]) location.hash = '#gun/' + S.plan.days[i + 1].date;
  });
  document.addEventListener('click', async e => {
    const menu = document.getElementById('userMenu');
    if (menu && !menu.hidden && !e.target.closest('#userMenu, [data-act="menu"]')) { menu.hidden = true; const b = document.querySelector('[data-act="menu"]'); if (b) b.setAttribute('aria-expanded', 'false'); }
    if (e.target.id === 'player') { closePlayer(); return; }
    const t = e.target.closest('button, a[data-act], a[data-play], [data-goday], .side-scrim');
    if (!t) return;
    if (t.dataset.play != null) { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); const f = findTask(t.dataset.play); openPlayer(t.getAttribute('href'), t.dataset.play, f ? f.t.title : t.textContent); return; }
    if (t.dataset.themeSet) { setTheme(t.dataset.themeSet); return; }
    const st = S.progress;
    if (t.dataset.goday) { location.hash = '#gun/' + t.dataset.goday; return; }
    if (t.dataset.auth) { renderAuth(t.dataset.auth); return; }
    if (t.dataset.authExam) { setAuthExam(t.dataset.authExam); return; }
    if (t.dataset.chip) { sendChat(t.dataset.chip); return; }
    if (t.dataset.hide) { st.hidden[t.dataset.hide] = 1; save('progress'); rerender(); toast('Görev kaldırıldı. Gün sonundaki listeden geri alabilirsin.'); return; }
    if (t.dataset.unhide) { delete st.hidden[t.dataset.unhide]; save('progress'); rerender(); return; }
    if (t.dataset.del) {
      st.extra[t.dataset.date] = (st.extra[t.dataset.date] || []).filter(x => x.key !== t.dataset.del);
      delete st.done[t.dataset.del]; delete st.counts[t.dataset.del];
      save('progress'); rerender(); return;
    }
    if (t.dataset.weakDel != null) { S.profile.weakTopics.splice(Number(t.dataset.weakDel), 1); save('profile'); rebuild(); rerender(); return; }
    if (t.dataset.journalDel != null) { if (!twoStep(t, 'j' + t.dataset.journalDel, 'Sil?')) return; S.profile.journal.splice(Number(t.dataset.journalDel), 1); save('profile'); rerender(); return; }
    if (t.dataset.trackDel) { if (!twoStep(t, 'tr' + t.dataset.trackDel, '?')) return; S.program.tracks = S.program.tracks.filter(x => x.id !== t.dataset.trackDel); save('program'); rebuild(); rerender(); toast('Ders programdan çıkarıldı.'); return; }
    if (t.dataset.examRuleDel) { if (!twoStep(t, 'er' + t.dataset.examRuleDel, '?')) return; S.program.exams = S.program.exams.filter(x => x.id !== t.dataset.examRuleDel); save('program'); rebuild(); rerender(); return; }
    if (t.dataset.examDel) {
      if (!twoStep(t, 'e' + t.dataset.examDel, 'Emin misin?')) return;
      S.exams[t.dataset.type] = (S.exams[t.dataset.type] || []).filter(r => String(r.id) !== t.dataset.examDel);
      save('exams'); rerender(); toast('Deneme silindi.'); return;
    }
    const act = t.dataset.act;
    if (!act) return;
    if (act === 'menu') { e.preventDefault(); const m = document.getElementById('userMenu'); m.hidden = !m.hidden; t.setAttribute('aria-expanded', String(!m.hidden)); }
    else if (act === 'menu-close') { const m = document.getElementById('userMenu'); if (m) m.hidden = true; }
    else if (act === 'nav-toggle') setNav(!document.body.classList.contains('nav-open'));
    else if (act === 'nav-close') setNav(false);
    else if (act === 'exam-date') { const i = document.getElementById('st-exam'); if (i) i.value = t.dataset.date; t.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === t)); }
    else if (act === 'theme-next') { const cur = document.documentElement.getAttribute('data-theme'); const i = THEMES.findIndex(x => x[0] === cur); setTheme(THEMES[(i + 1) % THEMES.length][0]); }
    else if (act === 'player-close') closePlayer();
    else if (act === 'remote-exit') exitRemote();
    else if (act === 'layout-edit') { S.layoutEdit = S.layoutEdit === t.dataset.date ? null : t.dataset.date; rerender(); const f = document.querySelector('form[data-form="layout"]'); if (f) f.scrollIntoView({ block: 'nearest' }); }
    else if (act === 'layout-cancel') { S.layoutEdit = null; rerender(); }
    else if (act === 'layout-reset') { const f = t.closest('form'); if (!twoStep(t, 'lr' + t.dataset.date, 'Emin misin? Tekrar tıkla')) return; resetLayout(t.dataset.date, f.elements.scope.value); }
    else if (act === 'chat') { e.preventDefault(); if (S.chat.open && !t.dataset.prompt) { S.chat.open = false; renderChat(); } else openChat(t.dataset.prompt); }
    else if (act === 'chat-close') { S.chat.open = false; renderChat(); }
    else if (act === 'chat-reset') {
      if (!twoStep(t, 'chatreset', '?')) return;
      try { await api('POST', '/api/ai/reset'); S.chat.msgs = []; renderChat(); } catch (err) { toast(err.message); }
    }
    else if (act === 'template-on') enableTemplate(true);
    else if (act === 'template-off') { if (!twoStep(t, 'tploff', 'Emin misin? Tekrar tıkla')) return; enableTemplate(false); }
    else if (act === 'program-clear') {
      if (!twoStep(t, 'pclear', 'Emin misin? Tekrar tıkla')) return;
      S.program.tracks = []; S.program.exams = []; save('program'); rebuild(); rerender(); toast('Dersler ve denemeler silindi.');
    }
    else if (act === 'avatar-del') { S.profile.avatar = ''; save('profile'); renderShell(); route(); }
    else if (act === 'close-day') {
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
      if (kind === 'chat') { const v = form.elements.message.value; form.elements.message.value = ''; sendChat(v); return; }
      if (kind === 'login') {
        busy(true);
        const r = await api('POST', '/api/auth/login', { username: fd.username, password: fd.password });
        if (r.needVerify) {
          renderAuth('verify', { username: r.username, emailMasked: r.emailMasked, mailSent: r.mailSent });
          if (r.reused) showMsg(root.querySelector('form'), 'Daha önce gönderilen kod hâlâ geçerli; onu kullan. Gelmediyse “Kodu tekrar gönder”e bas.', 'ok');
          return;
        }
        boot();
      } else if (kind === 'register') {
        if (fd.password !== fd.password2) return showMsg(form, 'Şifreler aynı değil.', 'err');
        busy(true);
        const r = await api('POST', '/api/auth/register', fd);
        renderAuth('verify', { username: r.username, emailMasked: r.emailMasked, mailSent: r.mailSent });
      } else if (kind === 'verify') {
        busy(true);
        await api('POST', '/api/auth/verify', { username: S.auth.username, code: fd.code });
        location.hash = '#bugun'; await boot();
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
        const nf = document.querySelector('form[data-form="custom"] input[name="title"]'); if (nf) nf.focus();
      } else if (kind === 'exam') {
        const type = form.dataset.type, cfg = examCfg(type);
        const rec = { id: form.dataset.id || Date.now().toString(36), date: fd.date, name: (fd.name || '').trim(), minutes: Number(fd.minutes) || null, field: type === 'ayt' ? (S.profile.field || 'Sayısal') : undefined, s: {}, err: {}, notes: fd.notes || '' };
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
        const fieldChanged = fd.field !== S.profile.field;
        const examChanged = !!Y.EXAMS[fd.exam] && fd.exam !== examK();
        Object.assign(S.profile, {
          exam: Y.EXAMS[fd.exam] ? fd.exam : examK(), targetScore: fd.targetScore != null ? String(fd.targetScore).trim() : S.profile.targetScore,
          school: fd.school.trim(), grade: fd.grade, field: fd.field || S.profile.field, city: fd.city.trim(), university: fd.university.trim(), department: String(fd.department || '').trim(),
          targetRank: Number(fd.targetRank) || 100000, dailyHours: fd.dailyHours, schoolHours: fd.schoolHours.trim(), restDay: fd.restDay,
          resources: fd.resources.trim(), favTeachers: fd.favTeachers.trim(), why: fd.why,
        });
        save('profile');
        const msg = examChanged ? switchExam() : fieldChanged ? 'Profil kaydedildi. AYT deneme sayfan yeni alanına göre güncellendi.' : 'Profil kaydedildi.';
        renderShell(); route(); toast(msg);
      } else if (kind === 'targets') {
        for (const k of ['tyt', 'amat', 'fiz', 'kim', 'bio', 'ayt', 'lgs', 'yds', 'ales', 'kpss']) if (fd[k] != null) S.profile.targetNets[k] = Math.max(0, Number(fd[k]) || 0);
        save('profile'); rerender(); toast('Hedef netler kaydedildi.');
      } else if (kind === 'weak') {
        const v = (fd.topic || '').trim(); if (!v) return;
        if (!S.profile.weakTopics.includes(v)) S.profile.weakTopics.push(v);
        save('profile'); rebuild(); rerender();
      } else if (kind === 'layout') {
        saveLayout(form);
      } else if (kind === 'journal') {
        const v = (fd.text || '').trim(); if (!v) return;
        S.profile.journal.push({ date: S.today, text: v }); save('profile'); rerender();
      } else if (kind === 'settings') {
        const n = { examDate: fd.examDate, speed: Number(fd.speed) };
        if (S.program.template.enabled) {
          Object.assign(n, { startDate: fd.startDate, konuEnd: fd.konuEnd, pekEnd: fd.pekEnd, intensity: fd.intensity });
          if (!(n.startDate < n.konuEnd && n.konuEnd < n.pekEnd && n.pekEnd < n.examDate)) return showMsg(form, 'Tarihler sırayla olmalı: başlangıç < konu kampı bitişi < pekiştirme bitişi < sınav.', 'err');
          if (dt.diffDays(n.pekEnd, n.examDate) < 8) return showMsg(form, 'Pekiştirme, sınavdan en az 8 gün önce bitmeli.', 'err');
        }
        if (n.examDate <= S.today) return showMsg(form, 'Sınav tarihi bugünden sonra olmalı.', 'err');
        Object.assign(S.settings, n); save('settings'); rebuild(); renderShell(); route(); toast('Ayarlar kaydedildi; program güncellendi.');
      } else if (window.SH && SH.forms[kind]) {
        busy(true); await SH.forms[kind](form, fd);
      } else if (kind === 'password') {
        busy(true);
        await api('POST', '/api/auth/password', { current: fd.current, next: fd.next });
        form.reset(); showMsg(form, 'Şifren değişti.', 'ok');
      }
    } catch (err) {
      showMsg(form, err.message, 'err');
    } finally { busy(false); }
  });

  window.SH = {
    S, Y, CH, CAT, dt, esc, r2, fmtMin, mmss, ICON, BOT_SVG, PINI, LOGO, ROLE_LABEL, SUBJ_LABEL, SUBJ_CLS, FIELDS, GRADES, GRADES_BY, examK, examDef, adminMode, countdownCard, EXAM_TYPES,
    api, save, toast, flushAll, rebuild, renderShell, route, rerender, renderView, planDay, clampDay, speed, quoteFor, quoteHTML, taskRow, blockHTML, findTask,
    twoStep, showMsg, openPlayer, ytParse, enterRemote, exitRemote, applyData, avatarHTML, initials, examLines, cdBoxes, fmtLong, normLibrary, blockTopics,
    views: VIEWS, forms: {}, profileCards, onShell: [],
  };
  document.addEventListener('DOMContentLoaded', boot);
})();
