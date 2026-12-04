/* StudyHere · Odak: saat, zamanlayıcı (pomodoro) ve kronometre; flip / halka / dijital saat stilleri ve renkleri; motivasyon sözleri; saate göre programdaki görev. */
(function () {
  'use strict';
  const SH = window.SH;
  const { S, Y, dt, esc, ICON, save, toast, fmtMin, taskRow } = SH;
  const PRESETS = [[25, 5], [50, 10], [90, 15]];
  // Saat görünümü: stil ve renk (tarayıcıda kullanıcıya göre saklanır)
  const STYLES = [['flip', 'Flip saat'], ['ring', 'Halka'], ['dijital', 'Dijital']];
  const COLORS = [['gece', 'Gece', '#141b2d'], ['sari', 'Sarı', '#ffc21a'], ['mavi', 'Mavi', '#1f6fff'], ['beyaz', 'Beyaz', '#ffffff'], ['yesil', 'Yeşil', '#15803d'], ['turuncu', 'Turuncu', '#ea580c']];
  const p2 = n => String(n).padStart(2, '0');
  const fmtMs = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + p2(m) : p2(m)) + ':' + p2(s % 60); };
  const fmtSw = ms => { const t = Math.max(0, Math.floor(ms / 100)); const s = Math.floor(t / 10); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + p2(m) : p2(m)) + ':' + p2(s % 60) + '.' + (t % 10); };
  const nowHM = () => { const d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const storeKey = () => 'sh-focus-' + (S.user ? S.user.username : '');

  const DEF = { mode: 'timer', focusMin: 25, breakMin: 5, phase: 'focus', running: false, endAt: 0, left: 25 * 60e3, segAt: 0, cycles: 0, sw: { on: false, at: 0, acc: 0, laps: [] }, task: '', q: 0, style: 'flip', color: 'gece' };
  let F = null;
  function state() {
    if (F) return F;
    try { F = Object.assign({}, DEF, JSON.parse(localStorage.getItem(storeKey()) || 'null') || {}); } catch (e) { F = Object.assign({}, DEF); }
    F.sw = Object.assign({ on: false, at: 0, acc: 0, laps: [] }, F.sw || {});
    if (!STYLES.some(x => x[0] === F.style)) F.style = 'flip';
    if (!COLORS.some(x => x[0] === F.color)) F.color = 'gece';
    if (F.running && F.endAt < Date.now() - 6 * 3600e3) { F.running = false; F.left = F.focusMin * 60e3; F.phase = 'focus'; }
    return F;
  }
  const persist = () => { try { localStorage.setItem(storeKey(), JSON.stringify(F)); } catch (e) {} };

  // ---------- odak süresi kaydı (progress.focus: { tarih: dakika }) ----------
  function account(until) {
    if (!F.segAt || S.remote) { F.segAt = 0; return; }
    const min = (Math.min(Date.now(), until || Date.now()) - F.segAt) / 60e3;
    F.segAt = 0;
    if (min < 0.2 || min > 600) return;
    const f = S.progress.focus || (S.progress.focus = {});
    const d = dt.todayISO();
    f[d] = Math.round(((f[d] || 0) + min) * 10) / 10;
    save('progress');
  }
  const focusOn = d => Math.round((S.progress.focus || {})[d] || 0);
  function weekFocus() { const mon = dt.mondayOf(dt.todayISO()); let s = 0; for (let i = 0; i < 7; i++) s += (S.progress.focus || {})[dt.addDays(mon, i)] || 0; return Math.round(s); }

  // ---------- ses, ekran kilidi, bildirim ----------
  let actx = null;
  function beep(n) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      for (let i = 0; i < (n || 3); i++) {
        const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * 0.32;
        o.type = 'sine'; o.frequency.value = i % 2 ? 660 : 880; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
        o.start(t0); o.stop(t0 + 0.28);
      }
    } catch (e) {}
  }
  let lock = null;
  async function wake(on) {
    try {
      if (on && 'wakeLock' in navigator && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      else if (!on && lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; }
  }
  document.addEventListener('visibilitychange', () => { if (F && (F.running || F.sw.on)) wake(true); });

  // ---------- zamanlayıcı ----------
  function tStart() { if (F.running) return; F.running = true; F.endAt = Date.now() + F.left; if (F.phase === 'focus') F.segAt = Date.now(); persist(); wake(true); }
  function tPause() { if (!F.running) return; F.left = Math.max(0, F.endAt - Date.now()); F.running = false; if (F.phase === 'focus') account(); persist(); wake(false); }
  function tReset() { if (F.running && F.phase === 'focus') account(); F.running = false; F.phase = 'focus'; F.left = F.focusMin * 60e3; persist(); wake(false); }
  function tDone() {
    if (F.phase === 'focus') {
      account(F.endAt); F.cycles++; F.phase = 'break'; F.left = F.breakMin * 60e3; F.running = true; F.endAt = Date.now() + F.left;
      beep(3); notify('Odak oturumu bitti', `${F.focusMin} dk tamam. ${F.breakMin} dk mola zamanı.`);
    } else {
      F.phase = 'focus'; F.left = F.focusMin * 60e3; F.running = false; wake(false);
      beep(2); notify('Mola bitti', 'Hazırsan yeni odak oturumunu başlat.');
    }
    persist(); if (onView()) SH.rerender();
  }
  function notify(title, body) {
    toast(title + ': ' + body);
    try { if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') new Notification(title, { body, icon: '/favicon.svg' }); } catch (e) {}
  }
  // ---------- kronometre ----------
  const swNow = () => F.sw.acc + (F.sw.on ? Date.now() - F.sw.at : 0);
  function swToggle() {
    if (F.sw.on) { F.sw.acc = swNow(); F.sw.on = false; account(); wake(false); }
    else { F.sw.on = true; F.sw.at = Date.now(); F.segAt = Date.now(); wake(true); }
    persist();
  }

  // ---------- programdaki şimdiki görev ----------
  function nowBlocks() {
    const d = dt.todayISO(), day = S.plan && SH.planDay(d);
    if (!day) return { day: null };
    const blocks = day.blocks.filter(b => b.time);
    const hm = nowHM();
    let cur = null, next = null;
    for (const b of blocks) { if (b.time <= hm) cur = b; else { next = b; break; } }
    return { day, cur, next };
  }
  function openTasks(day) {
    if (!day) return [];
    return day.blocks.filter(b => !b.brk).flatMap(b => b.tasks.filter(t => !S.progress.hidden[t.key] && !Y.isComplete(t, S.progress)).map(t => ({ t, b })));
  }

  // ---------- görünüm ----------
  const onView = () => S.view && S.view.name === 'odak';
  function quote() { const Q = Y.QUOTES; return Q[((F.q % Q.length) + Q.length) % Q.length]; }
  function display() {
    if (F.mode === 'clock') { const d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + '<small>:' + p2(d.getSeconds()) + '</small>'; }
    if (F.mode === 'sw') return fmtSw(swNow());
    return fmtMs(F.running ? F.endAt - Date.now() : F.left);
  }
  // Flip saat: rakam kartları; değişen rakam üst yarısı düşerek döner
  function parts() {
    if (F.mode === 'clock') { const d = new Date(); return { groups: [p2(d.getHours()), p2(d.getMinutes()), p2(d.getSeconds())], small: true, suffix: '' }; }
    if (F.mode === 'sw') { const [a, b] = fmtSw(swNow()).split('.'); return { groups: a.split(':'), small: false, suffix: '.' + b }; }
    return { groups: fmtMs(F.running ? F.endAt - Date.now() : F.left).split(':'), small: false, suffix: '' };
  }
  const sigOf = p => p.groups.map(g => g.length).join(',') + (p.small ? 's' : '') + (p.suffix ? 'x' : '');
  const card = ch => `<span class="fd" data-v="${ch}"><span class="h t"><i>${ch}</i></span><span class="h b"><i>${ch}</i></span><span class="h t fl"><i>${ch}</i></span><span class="h b fl"><i>${ch}</i></span></span>`;
  const flipHTML = p => p.groups.map((g, i) => `${i ? '<span class="fsep" aria-hidden="true">:</span>' : ''}<span class="fg${p.small && i === p.groups.length - 1 ? ' sm' : ''}">${[...g].map(card).join('')}</span>`).join('') + (p.suffix ? `<span class="fsuf">${p.suffix}</span>` : '');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function flipTo(c, nv) {
    const ov = c.dataset.v;
    c.dataset.v = nv;
    const [t, b, ft, fb] = c.children;
    t.firstChild.textContent = nv; fb.firstChild.textContent = nv;
    if (reduce.matches) { b.firstChild.textContent = nv; return; }
    b.firstChild.textContent = ov; ft.firstChild.textContent = ov;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    clearTimeout(c._t);
    c._t = setTimeout(() => { b.firstChild.textContent = c.dataset.v; c.classList.remove('go'); }, 540);
  }
  function flipUpdate(el, p) {
    const sig = sigOf(p);
    if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.innerHTML = flipHTML(p); return; }
    const chars = p.groups.join('');
    el.querySelectorAll('.fd').forEach((c, i) => { if (c.dataset.v !== chars[i]) flipTo(c, chars[i]); });
    const sf = el.querySelector('.fsuf'); if (sf && sf.textContent !== p.suffix) sf.textContent = p.suffix;
    el.setAttribute('aria-label', p.groups.join(':'));
  }
  function clockHTML(pct) {
    const c = 'c-' + F.color;
    if (F.style === 'flip') { const p = parts(); return `<div class="fclock flip ${c}" style="--p:${pct}"><div class="flip" id="fDisp" data-sig="${sigOf(p)}" role="timer" aria-label="${p.groups.join(':')}">${flipHTML(p)}</div>${F.mode === 'timer' ? '<div class="fbar"><i></i></div>' : ''}</div>`; }
    if (F.style === 'dijital') return `<div class="fclock dig ${F.mode} ${c}" style="--p:${pct}"><div class="fdisp" id="fDisp" aria-live="off">${display()}</div>${F.mode === 'timer' ? '<div class="fbar"><i></i></div>' : ''}</div>`;
    return `<div class="fclock ${F.mode} ${c}" style="--p:${pct}"><div class="fdisp" id="fDisp" aria-live="off">${display()}</div></div>`;
  }
  const styleBar = () => `<div class="fstyle" role="group" aria-label="Saat görünümü">
      <div class="fseg">${STYLES.map(([k, l]) => `<button type="button" data-fx="style" data-v="${k}" aria-pressed="${F.style === k}">${l}</button>`).join('')}</div>
      <div class="fcolors">${COLORS.map(([k, l, col]) => `<button type="button" class="fsw" style="--c:${col}" data-fx="color" data-v="${k}" aria-pressed="${F.color === k}" title="${l}" aria-label="Saat rengi: ${l}"></button>`).join('')}</div>
    </div>`;
  function ringPct() {
    if (F.mode !== 'timer') return 0;
    const total = (F.phase === 'focus' ? F.focusMin : F.breakMin) * 60e3;
    const left = F.running ? F.endAt - Date.now() : F.left;
    return Math.max(0, Math.min(1, 1 - left / total));
  }
  function nowBar() {
    const { day, cur, next } = nowBlocks();
    if (!day) return '<div class="fnow"><span class="muted">Bugün için programda görev yok.</span></div>';
    const taskSel = F.task && SH.findTask(F.task);
    const curTxt = cur ? (cur.brk ? `☕ ${esc(cur.title)}` : `<b>${esc(cur.title)}</b>${cur.topic ? ' · ' + esc(cur.topic) : ''}`) : 'Program henüz başlamadı';
    return `<div class="fnow">
      <div><small>ŞU AN ${cur ? esc(cur.time) : ''}</small><span>${curTxt}</span></div>
      ${taskSel ? `<div class="ftask"><small>ODAKLANDIĞIN GÖREV</small><span>${esc(taskSel.t.title)}</span></div>` : ''}
      ${next ? `<div><small>SIRADAKİ ${esc(next.time)}</small><span>${esc(next.title)}</span></div>` : ''}
    </div>`;
  }
  function controls() {
    if (F.mode === 'clock') return `<div class="fsub">${esc(dt.fmtDate(dt.todayISO()))} ${esc(Y.WD[new Date().getDay()])}</div>${SH.cdBoxes()}${SH.examLines()}`;
    if (F.mode === 'sw') return `<div class="fctl"><button class="btn primary big" type="button" data-fx="sw">${F.sw.on ? 'Duraklat' : swNow() ? 'Devam et' : 'Başlat'}</button><button class="btn big" type="button" data-fx="lap" ${F.sw.on ? '' : 'disabled'}>Tur</button><button class="btn big" type="button" data-fx="sw-reset" ${swNow() ? '' : 'disabled'}>Sıfırla</button></div>
      ${F.sw.laps.length ? `<ol class="laps">${F.sw.laps.map((l, i) => `<li><span>${i + 1}. tur</span><b>${fmtSw(l - (F.sw.laps[i - 1] || 0))}</b><small>${fmtSw(l)}</small></li>`).reverse().join('')}</ol>` : ''}`;
    return `<div class="fphase ${F.phase}">${F.phase === 'focus' ? 'ODAK' : 'MOLA'} · ${F.cycles} oturum tamamlandı</div>
      <div class="fctl"><button class="btn primary big" type="button" data-fx="timer">${F.running ? 'Duraklat' : F.left < (F.phase === 'focus' ? F.focusMin : F.breakMin) * 60e3 ? 'Devam et' : 'Başlat'}</button><button class="btn big" type="button" data-fx="reset">Sıfırla</button>${F.phase === 'break' ? '<button class="btn big" type="button" data-fx="skip">Molayı geç</button>' : ''}</div>
      <div class="fpresets">${PRESETS.map(([a, b]) => `<button type="button" class="chip${F.focusMin === a && F.breakMin === b ? ' on' : ''}" data-fx="preset" data-a="${a}" data-b="${b}">${a} + ${b} dk</button>`).join('')}
        <label class="chip">Odak <input type="number" min="1" max="240" value="${F.focusMin}" data-fx-in="focusMin" aria-label="Odak dakikası"> dk</label><label class="chip">Mola <input type="number" min="1" max="60" value="${F.breakMin}" data-fx-in="breakMin" aria-label="Mola dakikası"> dk</label></div>`;
  }
  function render() {
    state();
    const { day, cur } = nowBlocks();
    const open = openTasks(day);
    const curTasks = cur && !cur.brk ? cur.tasks.filter(t => !S.progress.hidden[t.key]) : [];
    const pct = ringPct();
    return `<div class="page-head"><div><h1 class="page-title">Odak</h1><div class="sub">Bugün ${fmtMin(focusOn(dt.todayISO()))} odaklandın · bu hafta ${fmtMin(weekFocus())}</div></div>
        <div class="day-nav"><button class="btn sm" type="button" data-fx="full">${ICON.timer} Tam ekran</button>${'Notification' in window && Notification.permission === 'default' ? '<button class="btn sm" type="button" data-fx="notif">Bildirim izni</button>' : ''}</div></div>
      <section class="focus-stage" id="focusStage">
        <nav class="fmodes" role="tablist">${[['clock', 'Saat', ICON.clock], ['timer', 'Zamanlayıcı', ICON.timer], ['sw', 'Kronometre', ICON.play]].map(([k, l, ic]) => `<button type="button" role="tab" aria-selected="${F.mode === k}" data-fx="mode" data-m="${k}">${ic}${l}</button>`).join('')}</nav>
        ${clockHTML(pct)}
        ${styleBar()}
        ${controls()}
        <div class="fqwrap"><blockquote class="fquote" id="fQuote">${SH.quoteHTML(quote())}</blockquote><button class="fqnext" type="button" data-fx="quote" title="Başka bir söz" aria-label="Başka bir söz göster">↻</button></div>
        ${nowBar()}
      </section>
      <div class="grid2 focus-side">
        <section class="card"><h2>${ICON.cal} Şu anki program maddesi</h2>
          ${cur && !cur.brk ? `<p class="muted">${esc(cur.time)} · <b>${esc(cur.title)}</b>${cur.topic ? ' · ' + esc(cur.topic) : ''}</p><ul class="tasks">${curTasks.map(t => taskRow(t, day.date)).join('')}</ul>` : `<p class="muted">${cur ? 'Şu an mola: ' + esc(cur.title) : 'Şu an programında bir blok yok.'} <a href="#bugun">Bugünkü programa git</a></p>`}
        </section>
        <section class="card"><h2>${ICON.target} Odaklanacağın görev</h2>
          <p class="hint">Bir görev seç; zamanlayıcının altında ve tam ekranda görünür.</p>
          <select class="inp" data-fx-task aria-label="Odaklanılacak görev"><option value="">Görev seç…</option>${open.map(({ t, b }) => `<option value="${esc(t.key)}"${F.task === t.key ? ' selected' : ''}>${esc(b.time)} · ${esc(t.title)}</option>`).join('')}</select>
          ${F.task && SH.findTask(F.task) ? `<ul class="tasks" style="margin-top:10px">${taskRow(SH.findTask(F.task).t, day ? day.date : dt.todayISO())}</ul>` : ''}
        </section>
      </div>`;
  }

  // ---------- döngü ----------
  let lastQ = Date.now();
  setInterval(() => {
    if (!F) return;
    if (F.running && F.mode !== 'none' && Date.now() >= F.endAt) tDone();
    if (Date.now() - lastQ > 25000) { lastQ = Date.now(); F.q++; const q = document.getElementById('fQuote'); if (q) { q.classList.remove('in'); void q.offsetWidth; q.innerHTML = SH.quoteHTML(quote()); q.classList.add('in'); } }
    const d = document.getElementById('fDisp');
    if (d) { if (F.style === 'flip') flipUpdate(d, parts()); else d.innerHTML = display(); const c = d.parentElement; if (c) c.style.setProperty('--p', ringPct()); }
    const pill = document.getElementById('focusPill');
    const active = F.running || F.sw.on;
    if (pill) {
      pill.hidden = !active || onView();
      const pb = pill.querySelector('b');
      if (active && pb) pb.textContent = F.running ? fmtMs(F.endAt - Date.now()) : fmtSw(swNow()).slice(0, -2);
      pill.classList.toggle('brk', F.running && F.phase === 'break');
    }
    if (onView() && active) document.title = (F.running ? fmtMs(F.endAt - Date.now()) + (F.phase === 'break' ? ' mola' : '') : fmtSw(swNow()).slice(0, -2)) + ' · Odak · StudyHere';
  }, 250);
  SH.onShell.push(() => {
    state();
    let a = document.getElementById('focusPill');
    if (!a) {
      const r = document.querySelector('.top-r');
      if (!r) return;
      a = document.createElement('a');
      a.href = '#odak'; a.id = 'focusPill'; a.className = 'focus-pill'; a.hidden = true;
      r.insertBefore(a, r.firstChild);
    }
    a.title = 'Odak zamanlayıcısı';
    if (!a.querySelector('b')) a.innerHTML = ICON.timer + '<b></b>';
  });

  SH.views.odak = { nav: 'odak', title: 'Odak', render, mount() { lastQ = Date.now(); } };

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-fx]');
    if (!t || !F) return;
    const a = t.dataset.fx;
    if (a === 'mode') { F.mode = t.dataset.m; }
    else if (a === 'quote') { F.q++; lastQ = Date.now(); }
    else if (a === 'style') { if (STYLES.some(x => x[0] === t.dataset.v)) F.style = t.dataset.v; }
    else if (a === 'color') { if (COLORS.some(x => x[0] === t.dataset.v)) F.color = t.dataset.v; }
    else if (a === 'timer') { if (F.running) tPause(); else tStart(); }
    else if (a === 'reset') tReset();
    else if (a === 'skip') { F.phase = 'focus'; F.running = false; F.left = F.focusMin * 60e3; wake(false); }
    else if (a === 'preset') { if (F.running && F.phase === 'focus') account(); F.focusMin = Number(t.dataset.a); F.breakMin = Number(t.dataset.b); F.running = false; F.phase = 'focus'; F.left = F.focusMin * 60e3; wake(false); }
    else if (a === 'sw') swToggle();
    else if (a === 'lap') { if (F.sw.on) F.sw.laps.push(swNow()); }
    else if (a === 'sw-reset') { if (F.sw.on) account(); F.sw = { on: false, at: 0, acc: 0, laps: [] }; wake(false); }
    else if (a === 'full') { const st = document.getElementById('focusStage'); if (document.fullscreenElement) document.exitFullscreen(); else if (st && st.requestFullscreen) st.requestFullscreen().catch(() => toast('Tam ekran açılamadı.')); return; }
    else if (a === 'notif') { try { Notification.requestPermission().then(() => SH.rerender()); } catch (err) {} return; }
    else return;
    persist(); SH.rerender();
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (!F) return;
    if (el.matches('[data-fx-task]')) { F.task = el.value; persist(); SH.rerender(); }
    else if (el.matches('[data-fx-in]')) {
      const k = el.dataset.fxIn, v = Math.max(1, Math.min(k === 'focusMin' ? 240 : 60, Math.round(Number(el.value) || 0)));
      if (F.running && F.phase === 'focus') account();
      F[k] = v; F.running = false; F.phase = 'focus'; F.left = F.focusMin * 60e3; wake(false); persist(); SH.rerender();
    }
  });
})();
