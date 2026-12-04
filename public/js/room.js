/* StudyHere · Çalışma odası: ders ve konu seç, aynı konuyu çalışan en fazla 4 kişiyle eşleş, sohbet et, soru paylaş. */
(function () {
  'use strict';
  const SH = window.SH, RD = window.STUDY_READY;
  const { S, Y, CAT, esc, ICON, api, toast, twoStep } = SH;
  const SUBJ = CAT.SUBJECTS;
  const ORDER = ['mat', 'geo', 'fiz', 'kim', 'bio', 'tur', 'par', 'pro', 'edb', 'tar', 'cog', 'fel', 'din', 'dil', 'gen'];
  const cls = s => Y.SUBJ_CLASS[s] || 'rut';
  const R = { room: null, members: [], msgs: [], lastId: 0, solved: new Set(), replyTo: null, question: false, img: '', sending: false, pick: { subject: 'mat', topic: '' }, open: [], gen: 0, loaded: false };
  const onView = () => S.view && S.view.name === 'oda';

  function topicsFor(s) {
    const T = RD.TOPICS, sos = k => (Y.SOSYAL[k] || []);
    return ({
      mat: T.tytmat.concat(T.aytmat), geo: T.geo, fiz: T.fiz, kim: T.kim, bio: T.bio, tur: T.tur, par: ['Paragraf soruları'],
      pro: T.tytmat.filter(n => /problem|oran|yüzde|karışım|grafik/i.test(n)), edb: T.edb, tar: sos('Tarih').concat(T.tar1, T.tar2),
      cog: sos('Coğrafya').concat(T.cog1, T.cog2), fel: sos('Felsefe').concat(T.fel2), din: sos('Din Kültürü').concat(T.din), dil: T.ydt, gen: ['TYT deneme soruları', 'AYT deneme soruları', 'Genel tekrar'],
    })[s] || [];
  }
  const time = ts => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  // ---------- sunucu durumu ----------
  function apply(st, full) {
    if (!st || !st.room) { R.room = null; R.members = []; R.msgs = []; R.lastId = 0; return; }
    if (full || !R.room || R.room.id !== st.room.id) { R.msgs = []; R.lastId = 0; }
    R.room = st.room; R.members = st.members || [];
    const have = new Set(R.msgs.map(m => m.id));
    for (const m of st.messages || []) if (!have.has(m.id)) R.msgs.push(m);
    R.msgs.sort((a, b) => a.id - b.id);
    if (R.msgs.length > 300) R.msgs = R.msgs.slice(-300);
    R.lastId = R.msgs.length ? R.msgs[R.msgs.length - 1].id : R.lastId;
    R.solved = new Set(st.solved || []);
    for (const id of st.removed || []) { const m = R.msgs.find(x => x.id === id); if (m) { m.kind = 'removed'; m.body = ''; m.image = ''; } }
  }
  async function poll() {
    const g = R.gen;
    if (!onView() || !R.room) return;
    try {
      const st = await api('GET', `/api/rooms/${R.room.id}?after=${R.lastId}`);
      if (g !== R.gen) return;
      const before = R.lastId, mem = R.members.map(m => m.id + (m.online ? '1' : '0')).join();
      apply(st);
      if (R.lastId !== before) paintMsgs(true);
      if (mem !== R.members.map(m => m.id + (m.online ? '1' : '0')).join()) paintMembers();
      else paintSolved();
    } catch (e) {
      if (e.status === 410) { R.room = null; toast('Odadan çıkmış görünüyorsun. Yeniden eşleşebilirsin.'); SH.rerender(); return; }
    }
    schedule();
  }
  let timer = null;
  function schedule() { clearTimeout(timer); if (onView() && R.room) timer = setTimeout(poll, document.visibilityState === 'visible' ? 3000 : 15000); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && onView() && R.room) { clearTimeout(timer); poll(); } });

  // ---------- çizim ----------
  function memberHTML() {
    const n = R.members.length;
    return `${R.members.map(m => `<span class="mem${m.online ? ' on' : ''}${m.me ? ' me' : ''}" title="${m.online ? 'Çevrimiçi' : 'Bir süredir sessiz'}"><i></i>${esc(m.name)}${m.me ? ' (sen)' : ''}</span>`).join('')}
      <span class="muted">${n}/${R.room ? R.room.max : 5}</span>${n < 2 ? '<span class="wait">Eşleşme bekleniyor… aynı konuyu seçenler geldikçe odaya katılır.</span>' : ''}`;
  }
  function msgHTML(m) {
    if (m.kind === 'system') return `<li class="sys" data-id="${m.id}"><span>${esc(m.body)}</span></li>`;
    if (m.kind === 'removed') return `<li class="msg removed" data-id="${m.id}"><div class="bub"><i>Bu mesaj moderasyon nedeniyle kaldırıldı.</i></div></li>`;
    const reply = m.replyTo ? R.msgs.find(x => x.id === m.replyTo) : null;
    const solved = R.solved.has(m.id);
    return `<li class="msg${m.user.me ? ' me' : ''}${m.kind === 'question' ? ' q' : ''}${solved ? ' solved' : ''}" data-id="${m.id}">
      <div class="who">${esc(m.user.name)} · ${time(m.at)}${m.kind === 'question' ? ` <b class="qb">${solved ? '✓ ÇÖZÜLDÜ' : 'SORU'}</b>` : ''}</div>
      <div class="bub">${reply ? `<div class="rq">↪ ${esc(reply.user.name)}: ${esc((reply.body || (reply.image ? '📷 Fotoğraf' : '')).slice(0, 90))}</div>` : ''}
        ${m.image ? `<button type="button" class="mimg" data-room="img" data-id="${m.id}"><img src="${esc(m.image)}" alt="Paylaşılan fotoğraf" loading="lazy"></button>` : ''}${m.body ? `<p>${esc(m.body)}</p>` : ''}</div>
      <div class="macts"><button type="button" data-room="reply" data-id="${m.id}">Yanıtla</button>${m.kind === 'question' && m.user.me ? `<button type="button" data-room="solve" data-id="${m.id}" data-v="${solved ? '0' : '1'}">${solved ? 'Çözülmedi' : 'Çözüldü'}</button>` : ''}${!m.user.me ? `<button type="button" data-room="report" data-id="${m.id}">Bildir</button>` : ''}</div>
    </li>`;
  }
  function paintMembers() { const el = document.getElementById('roomMem'); if (el) el.innerHTML = memberHTML(); }
  function paintSolved() { document.querySelectorAll('#roomMsgs li.q').forEach(li => { const id = Number(li.dataset.id); if (R.solved.has(id) !== li.classList.contains('solved')) paintMsgs(false); }); }
  function paintMsgs(stick) {
    const el = document.getElementById('roomMsgs');
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    el.innerHTML = R.msgs.length ? R.msgs.map(msgHTML).join('') : '<li class="sys"><span>Henüz mesaj yok. Selam ver, bugün hangi testleri çözeceğini yaz!</span></li>';
    if (stick === 'force' || (stick && near)) el.scrollTop = el.scrollHeight;
  }
  function composerExtras() {
    const r = R.replyTo && R.msgs.find(x => x.id === R.replyTo);
    return `${r ? `<div class="rbar">↪ <b>${esc(r.user.name)}</b> kişisine yanıt: ${esc((r.body || 'Fotoğraf').slice(0, 80))}<button type="button" data-room="reply-x" aria-label="Yanıtı iptal et">✕</button></div>` : ''}
      ${R.img ? `<div class="rbar img"><img src="${esc(R.img)}" alt=""> Fotoğraf eklendi<button type="button" data-room="img-x" aria-label="Fotoğrafı kaldır">✕</button></div>` : ''}`;
  }
  function paintComposer() { const el = document.getElementById('roomExtras'); if (el) el.innerHTML = composerExtras(); const q = document.querySelector('[data-room="q"]'); if (q) q.setAttribute('aria-pressed', String(R.question)); }

  function pickerHTML() {
    const tps = topicsFor(R.pick.subject);
    return `<div class="grid2 room-pick">
      <form class="card" data-form="roomjoin" autocomplete="off">
        <h2>${ICON.users} Ne çalışacaksın?</h2>
        <p class="hint">Ders ve konunu seç; aynı konuyu çalışan en fazla 4 kişiyle aynı odaya düşersin. Birlikte soru çözer, takıldığın soruyu fotoğrafıyla paylaşırsın.</p>
        <div class="form-grid">
          <div class="field"><label for="rmS">Ders</label><select id="rmS" name="subject" data-room-subj>${ORDER.map(k => `<option value="${k}"${k === R.pick.subject ? ' selected' : ''}>${esc(SUBJ[k])}</option>`).join('')}</select></div>
          <div class="field"><label for="rmT">Konu</label><input id="rmT" name="topic" list="rmTl" required maxlength="90" value="${esc(R.pick.topic)}" placeholder="Konu seç ya da yaz"><datalist id="rmTl">${tps.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
        </div>
        <div class="chips topic-chips">${tps.slice(0, 12).map(t => `<button type="button" class="chip" data-room="topic" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <p class="msg" data-msg hidden></p>
        <div class="form-actions"><button class="btn primary" type="submit">${ICON.users} Eşleş ve odaya gir</button></div>
      </form>
      <div class="stack">
        <section class="card"><h2>Açık odalar · ${esc(SUBJ[R.pick.subject])}</h2>
          ${R.open.length ? `<ul class="rooms">${R.open.map(r => `<li class="c-${cls(r.subject)}"><span><b>${esc(r.topic)}</b><small>${esc(SUBJ[r.subject])} · ${r.members}/${r.max} kişi</small></span><button class="btn sm" type="button" data-room="join" data-id="${r.id}">Katıl</button></li>`).join('')}</ul>` : '<p class="muted">Bu derste şu an açık oda yok. İlk odayı sen aç; başkaları geldikçe katılır.</p>'}
        </section>
        <section class="card safety"><h2>${ICON.shield} Oda kuralları</h2><ul>
          <li>Telefon, adres, okul, sosyal medya gibi kişisel bilgilerini paylaşma.</li>
          <li>Saygılı ol; ders dışı, rahatsız edici ya da reklam içerikli mesaj gönderme.</li>
          <li>Uygunsuz bir mesaj görürsen “Bildir” de; yöneticiler inceler ve kaldırır.</li>
          <li>Odada en fazla 5 kişi olur. 10 dakika sessiz kalan odadan çıkmış sayılır.</li></ul></section>
      </div></div>`;
  }
  function roomHTML() {
    const r = R.room;
    return `<section class="room c-${cls(r.subject)}">
      <header class="room-head"><div><small>${esc(SUBJ[r.subject] || '')}</small><h2>${esc(r.topic)}</h2></div><span class="sp"></span>
        <button class="btn sm" type="button" data-room="leave">${ICON.out} Odadan çık</button></header>
      <div class="room-mem" id="roomMem">${memberHTML()}</div>
      <ul class="room-msgs" id="roomMsgs" aria-live="polite"></ul>
      <form class="room-input" data-form="roommsg" autocomplete="off">
        <div id="roomExtras">${composerExtras()}</div>
        <div class="ri">
          <label class="icon-btn" title="Fotoğraf ekle">📷<input type="file" accept="image/*" data-room-file hidden></label>
          <button class="icon-btn qbtn" type="button" data-room="q" aria-pressed="${R.question}" title="Soru olarak işaretle">?</button>
          <textarea name="text" id="roomIn" rows="1" maxlength="1000" placeholder="${R.question ? 'Sorunu yaz ya da fotoğrafını ekle…' : 'Mesaj yaz… (Enter gönderir)'}" aria-label="Mesaj"></textarea>
          <button class="btn primary" type="submit" ${R.sending ? 'disabled' : ''}>${ICON.send}</button>
        </div>
      </form></section>`;
  }
  function render() {
    const head = `<div class="page-head"><div><h1 class="page-title">Çalışma Odası</h1><div class="sub">Aynı dersi ve konuyu çalışanlarla eşleş, birlikte soru çöz.</div></div></div>`;
    if (S.remote) return head + '<p class="muted">Çalışma odası öğrencinin kendi hesabıyla kullanılır.</p>';
    if (!R.loaded) return head + '<p class="muted">Yükleniyor…</p>';
    return head + (R.room ? roomHTML() : pickerHTML());
  }
  async function loadOpen() {
    try { const r = await api('GET', '/api/rooms/open?subject=' + encodeURIComponent(R.pick.subject)); R.open = r.rooms || []; } catch (e) { R.open = []; }
  }
  async function mount() {
    if (S.remote) return;
    const g = ++R.gen;
    if (!R.loaded) {
      try { apply(await api('GET', '/api/rooms/current'), true); } catch (e) {}
      if (!R.room) await loadOpen();
      R.loaded = true;
      if (g === R.gen && onView()) SH.rerender();
      return;
    }
    if (R.room) { paintMsgs('force'); schedule(); }
    else if (g === R.gen) { const before = JSON.stringify(R.open); await loadOpen(); if (onView() && before !== JSON.stringify(R.open) && !R.room) SH.rerender(); }
  }
  SH.views.oda = { nav: 'oda', title: 'Çalışma Odası', render, mount, unmount() { R.gen++; clearTimeout(timer); R.loaded = false; } };

  // ---------- gönderme ----------
  SH.forms.roomjoin = async (form, fd) => {
    R.pick.topic = String(fd.topic || '').trim();
    try { apply(await api('POST', '/api/rooms/join', { subject: fd.subject, topic: R.pick.topic }), true); SH.rerender(); }
    catch (e) { SH.showMsg(form, e.message, 'err'); }
  };
  async function send() {
    const ta = document.getElementById('roomIn');
    const text = ta ? ta.value.trim() : '';
    if ((!text && !R.img) || R.sending || !R.room) return;
    R.sending = true;
    try {
      const st = await api('POST', `/api/rooms/${R.room.id}/messages`, { text, image: R.img || undefined, kind: R.question ? 'question' : 'text', replyTo: R.replyTo || undefined, after: R.lastId });
      if (ta) ta.value = '';
      R.img = ''; R.replyTo = null; R.question = false;
      apply(st); paintMsgs('force'); paintComposer();
      if (ta) ta.placeholder = 'Mesaj yaz… (Enter gönderir)';
    } catch (e) { toast(e.message); if (e.status === 410) { R.room = null; SH.rerender(); } }
    R.sending = false;
  }
  SH.forms.roommsg = () => send();

  async function shrink(file) {
    const src = await SH.readFile(file);
    for (const w of [1400, 1100, 850, 650]) {
      const out = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => { const k = Math.min(1, w / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.78)); };
        img.onerror = () => rej(new Error('Fotoğraf okunamadı.')); img.src = src;
      });
      if (out.length < 460000) return out;
    }
    throw new Error('Fotoğraf çok büyük.');
  }
  function viewImage(src) {
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'roomImg';
    m.innerHTML = `<div class="modal-card img-view" role="dialog" aria-modal="true" aria-label="Fotoğraf"><header><b>Paylaşılan fotoğraf</b><span class="sp"></span><button class="icon-btn" type="button" data-room="img-close" aria-label="Kapat">✕</button></header><img src="${esc(src)}" alt="Paylaşılan fotoğraf"></div>`;
    document.body.appendChild(m);
  }

  document.addEventListener('click', async e => {
    if (e.target.id === 'roomImg') { e.target.remove(); return; }
    const t = e.target.closest('[data-room]');
    if (!t) return;
    const a = t.dataset.room, id = Number(t.dataset.id);
    if (a === 'topic') { const i = document.getElementById('rmT'); if (i) { i.value = t.dataset.v; i.focus(); } R.pick.topic = t.dataset.v; }
    else if (a === 'join') { try { apply(await api('POST', '/api/rooms/join', { roomId: id }), true); SH.rerender(); } catch (err) { toast(err.message); await loadOpen(); SH.rerender(); } }
    else if (a === 'leave') {
      if (!twoStep(t, 'roomleave', 'Emin misin?')) return;
      try { await api('POST', `/api/rooms/${R.room.id}/leave`); } catch (err) {}
      R.room = null; R.msgs = []; R.lastId = 0; await loadOpen(); SH.rerender();
    }
    else if (a === 'reply') { R.replyTo = id; paintComposer(); const i = document.getElementById('roomIn'); if (i) i.focus(); }
    else if (a === 'reply-x') { R.replyTo = null; paintComposer(); }
    else if (a === 'img-x') { R.img = ''; paintComposer(); }
    else if (a === 'q') { R.question = !R.question; paintComposer(); const i = document.getElementById('roomIn'); if (i) { i.placeholder = R.question ? 'Sorunu yaz ya da fotoğrafını ekle…' : 'Mesaj yaz… (Enter gönderir)'; i.focus(); } }
    else if (a === 'solve') { try { apply(await api('POST', `/api/rooms/${R.room.id}/solve`, { messageId: id, solved: t.dataset.v === '1', after: R.lastId })); paintMsgs(true); } catch (err) { toast(err.message); } }
    else if (a === 'report') {
      if (!twoStep(t, 'rep' + id, 'Bildirilsin mi?')) return;
      try { await api('POST', `/api/rooms/${R.room.id}/report`, { messageId: id, reason: 'Uygunsuz içerik' }); toast('Bildirildi. Teşekkürler, yöneticiler inceleyecek.'); } catch (err) { toast(err.message); }
    }
    else if (a === 'img') { const m = R.msgs.find(x => x.id === id); if (m && m.image) viewImage(m.image); }
    else if (a === 'img-close') { const m = document.getElementById('roomImg'); if (m) m.remove(); }
  });
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.matches('[data-room-subj]')) { R.pick.subject = el.value; R.pick.topic = ''; await loadOpen(); SH.rerender(); }
    else if (el.matches('[data-room-file]')) {
      const f = el.files && el.files[0]; el.value = '';
      if (!f) return;
      try { R.img = await shrink(f); paintComposer(); } catch (err) { toast(err.message); }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'roomIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    if (e.key === 'Escape') { const m = document.getElementById('roomImg'); if (m) m.remove(); }
  });
})();
