/* StudyHere · Hata defterim: yanlış yapılan sorunun fotoğrafı deftere bantla yapıştırılır;
   neden yanlış yapıldığı kırmızı kalemle, notlar post-it olarak yanında durur. */
(function () {
  'use strict';
  const SH = window.SH;
  const { S, Y, esc, ICON, api, toast, twoStep } = SH;

  const SUBJ = { mat: 'Matematik', geo: 'Geometri', fiz: 'Fizik', kim: 'Kimya', bio: 'Biyoloji', tur: 'Türkçe', edb: 'Edebiyat', tar: 'Tarih', cog: 'Coğrafya', fel: 'Felsefe', din: 'Din Kültürü', dil: 'Yabancı Dil', fen: 'Fen Bilimleri', ink: 'İnkılap Tarihi', ing: 'İngilizce', vat: 'Vatandaşlık', gun: 'Güncel Bilgiler', gen: 'Diğer' };
  const BY_EXAM = {
    yks: ['mat', 'geo', 'fiz', 'kim', 'bio', 'tur', 'edb', 'tar', 'cog', 'fel', 'din', 'dil', 'gen'],
    lgs: ['tur', 'mat', 'fen', 'ink', 'din', 'ing', 'gen'],
    yds: ['ing', 'gen'],
    ales: ['mat', 'geo', 'tur', 'gen'],
    kpss: ['tur', 'mat', 'tar', 'cog', 'vat', 'gun', 'gen'],
  };
  const REASONS = [
    ['bilgi', 'Bilgi eksikliği', 'Konuyu ya da kuralı bilmiyordum'],
    ['islem', 'İşlem hatası', 'Yöntem doğruydu, hesapta yanıldım'],
    ['dikkat', 'Dikkat / okuma', 'Soruyu yanlış okudum, bir ayrıntıyı kaçırdım'],
    ['sure', 'Süre yetmedi', 'Yetişmedi, acele ettim'],
    ['yorum', 'Soruyu anlayamadım', 'Ne istendiğini çözemedim'],
    ['celdirici', 'Çeldiriciye düştüm', 'İki şık arasında kalıp yanlışı seçtim'],
  ];
  const REASON = Object.fromEntries(REASONS.map(r => [r[0], r]));
  const COLORS = [['sari', 'Sarı'], ['pembe', 'Pembe'], ['mavi', 'Mavi'], ['yesil', 'Yeşil']];
  const MAX_NOTES = 8;

  const H = { items: [], loaded: false, f: { subj: '', st: 'all', q: '' }, draft: null, fresh: 0 };
  const onView = () => S.view && S.view.name === 'hata';
  const subjects = () => BY_EXAM[SH.examK()] || BY_EXAM.yks;
  const cls = s => Y.SUBJ_CLASS[s] || 'rut';
  const newDraft = () => ({ img: '' });
  // Her soru biraz farklı açıyla yapıştırılmış gibi dursun (id'ye göre sabit)
  const tilt = id => (((id * 37) % 7) - 3) * 0.5;
  const rot = (id, i) => ((((id + i * 3) * 53) % 9) - 4) * 0.7;
  const tape = id => 'tp' + (id % 3);
  const clip = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  const fmtDay = ms => new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  const find = id => H.items.find(x => x.id === Number(id));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  async function load() {
    const r = await api('GET', '/api/mistakes');
    H.items = r.items || [];
    H.loaded = true;
  }

  // ---------- parçalar ----------
  function photoHTML(x, big) {
    if (!x.img) return `<div class="hd-photo none${big ? ' big' : ''}"><span>Fotoğraf yok</span></div>`;
    const img = `<img src="${esc(x.img)}" alt="${esc((SUBJ[x.subject] || '') + (x.topic ? ' · ' + x.topic : ''))} sorusunun fotoğrafı" loading="lazy">`;
    return `<figure class="hd-photo ${tape(x.id)}${big ? ' big' : ''}"${big ? ` style="--tilt:${tilt(x.id) * 0.4}deg"` : ''}><span class="tape a" aria-hidden="true"></span><span class="tape b" aria-hidden="true"></span>${big ? `<button type="button" class="hd-zoom" data-hd="zoom" aria-label="Fotoğrafı büyüt">${img}</button>` : img}</figure>`;
  }
  function itemHTML(x) {
    const r = REASON[x.reason], n1 = x.notes[0];
    const label = [SUBJ[x.subject], x.topic, r && r[1], x.learned ? 'öğrenildi' : ''].filter(Boolean).join(', ');
    return `<a class="hd-item${x.learned ? ' learned' : ''}${x.id === H.fresh ? ' fresh' : ''}" href="#hata/${x.id}" style="--tilt:${tilt(x.id)}deg" aria-label="${esc(label)}">
      <div class="hd-meta"><span class="hd-subj c-${cls(x.subject)}">${esc(SUBJ[x.subject] || 'Diğer')}</span><time>${esc(fmtDay(x.createdAt))}</time></div>
      ${x.topic ? `<div class="hd-topic">${esc(x.topic)}</div>` : ''}
      ${photoHTML(x)}
      ${n1 ? `<div class="postit ${n1.color} sm" style="--r:${rot(x.id, 0)}deg">${esc(clip(n1.text, 130))}${x.notes.length > 1 ? `<i>+${x.notes.length - 1} not</i>` : ''}</div>` : ''}
      ${r || x.why ? `<div class="hd-why">${r ? `<b>${esc(r[1])}</b>` : ''}${x.why ? `<span>${esc(clip(x.why, 120))}</span>` : ''}</div>` : ''}
      ${x.learned ? '<span class="hd-stamp">Öğrendim</span>' : ''}
    </a>`;
  }
  function filtered() {
    const q = H.f.q.trim().toLocaleLowerCase('tr');
    return H.items.filter(x => (!H.f.subj || x.subject === H.f.subj)
      && (H.f.st === 'all' || (H.f.st === 'open' ? !x.learned : x.learned))
      && (!q || [SUBJ[x.subject], x.topic, x.source, x.why, REASON[x.reason] && REASON[x.reason][1], ...x.notes.map(n => n.text)].join(' ').toLocaleLowerCase('tr').includes(q)));
  }
  function gridInner() {
    const list = filtered();
    return list.length ? `<div class="hd-grid">${list.map(itemHTML).join('')}</div>` : '<p class="hd-none">Bu seçime uyan soru yok.</p>';
  }
  function paintGrid() { const g = document.getElementById('hdGrid'); if (g) g.innerHTML = gridInner(); }
  function toolsHTML() {
    const have = [...new Set(H.items.map(x => x.subject))].sort((a, b) => (SUBJ[a] || '').localeCompare(SUBJ[b] || '', 'tr'));
    const open = H.items.filter(x => !x.learned).length;
    return `<div class="hd-tools">
      <div class="chips" role="group" aria-label="Derse göre">${[['', 'Tümü']].concat(have.map(k => [k, SUBJ[k] || 'Diğer'])).map(([k, l]) => `<button type="button" class="chip${H.f.subj === k ? ' on' : ''}" data-hd="f-subj" data-v="${k}" aria-pressed="${H.f.subj === k}">${esc(l)}</button>`).join('')}</div>
      <div class="hd-seg" role="group" aria-label="Duruma göre">${[['all', 'Hepsi'], ['open', `Tekrar edilecek · ${open}`], ['done', `Öğrendim · ${H.items.length - open}`]].map(([k, l]) => `<button type="button" data-hd="f-st" data-v="${k}" aria-pressed="${H.f.st === k}">${esc(l)}</button>`).join('')}</div>
      <label class="hd-q"><span aria-hidden="true">${ICON.search}</span><input type="search" data-hd-q value="${esc(H.f.q)}" placeholder="Defterde ara: konu, not…" aria-label="Defterde ara"></label>
    </div>`;
  }
  function emptyHTML() {
    return `<div class="hd-empty">
      <div class="postit sari" style="--r:-2deg"><b>Hata defterin boş.</b><br>Yanlış yaptığın bir sorunun fotoğrafını çek ya da ekran görüntüsünü al, buraya yapıştır. Nedenini yaz; tekrar ederken aynı hatayı yapmazsın.</div>
      <a class="btn primary" href="#hata/yeni">${ICON.plus} İlk soruyu ekle</a>
      <span class="hd-empty-pini" aria-hidden="true">${SH.PINI}</span>
    </div>`;
  }
  function headHTML(title, sub, right, back) {
    return `<div class="page-head"><div>${back ? '<a class="hd-back" href="#hata">← Hata defterim</a>' : ''}<h1 class="page-title">${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${right || ''}</div>`;
  }

  // ---------- sayfalar ----------
  function listHTML() {
    const all = H.items, open = all.filter(x => !x.learned).length;
    const counts = {}; for (const x of all) if (x.reason) counts[x.reason] = (counts[x.reason] || 0) + 1;
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return headHTML('Hata defterim', 'Yanlış yaptığın soruyu deftere yapıştır; neden yanlış yaptığını ve notlarını yanına yaz. Tekrar ederken buraya dön.', `<a class="btn primary" href="#hata/yeni">${ICON.plus} Soru ekle</a>`)
      + (all.length ? toolsHTML() : '')
      + `<section class="hd-book"><div class="hd-paper">
        <header class="hd-paper-head"><span class="hd-title">Hata Defteri</span><span class="hd-owner">${esc(S.user.firstName)} ${esc(S.user.lastName)}</span>
          ${all.length ? `<span class="hd-count">${all.length} soru · ${open} tekrar bekliyor${top ? ` · en sık: ${esc(REASON[top[0]][1].toLocaleLowerCase('tr'))}` : ''}</span>` : ''}</header>
        ${all.length ? `<div id="hdGrid">${gridInner()}</div>` : emptyHTML()}
      </div></section>`;
  }
  function reasonsHTML(cur, asRadio) {
    return `<div class="hd-reasons"${asRadio ? '' : ' role="radiogroup" aria-label="Neden yanlış yaptım?"'}>${REASONS.map(([k, l, t]) => asRadio
      ? `<label class="hd-reason" title="${esc(t)}"><input type="radio" name="reason" value="${k}"${cur === k ? ' checked' : ''}><span>${esc(l)}</span></label>`
      : `<button type="button" class="hd-reason" role="radio" aria-checked="${cur === k}" data-hd="reason" data-v="${k}" title="${esc(t)}"><span>${esc(l)}</span></button>`).join('')}</div>`;
  }
  const subjOptions = cur => subjects().concat(cur && !subjects().includes(cur) ? [cur] : []).map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(SUBJ[k] || 'Diğer')}</option>`).join('');
  function notesHTML(x) {
    const list = x.notes.map((n, i) => `<div class="postit ${n.color}" style="--r:${rot(x.id, i)}deg">
        <textarea data-hd-note="${esc(n.id)}" maxlength="500" rows="4" aria-label="Not ${i + 1}">${esc(n.text)}</textarea>
        <div class="pi-bar">${COLORS.map(([c, l]) => `<button type="button" class="pi-dot ${c}" data-hd="note-color" data-id="${esc(n.id)}" data-v="${c}" aria-label="${l} renk" aria-pressed="${n.color === c}"></button>`).join('')}<span class="sp"></span><button type="button" class="pi-x" data-hd="note-del" data-id="${esc(n.id)}" aria-label="Notu sil" title="Notu sil">✕</button></div>
      </div>`).join('');
    const add = x.notes.length < MAX_NOTES ? `<form class="postit new ${COLORS[x.notes.length % COLORS.length][0]}" data-form="hdnote" style="--r:${rot(x.id, x.notes.length)}deg">
        <textarea name="text" maxlength="500" rows="4" required placeholder="Yeni not yaz… (formül, ipucu, benzer soru)" aria-label="Yeni not"></textarea>
        <div class="pi-bar"><span class="sp"></span><button class="btn sm" type="submit">Yapıştır</button></div></form>` : '';
    return list + add;
  }
  function detailHTML(x) {
    const title = esc(SUBJ[x.subject] || 'Diğer') + (x.topic ? ' · ' + esc(x.topic) : '');
    const right = `<div class="hd-acts"><span class="hd-saved" id="hdSaved" aria-live="polite"></span>
      <button class="btn${x.learned ? '' : ' primary'}" type="button" data-hd="learned">${x.learned ? 'Tekrar edilecek yap' : '✓ Öğrendim'}</button>
      <button class="btn danger" type="button" data-hd="del">Sil</button></div>`;
    return headHTML(title, `Deftere yapıştırıldı: ${esc(fmtDay(x.createdAt))}${x.learned ? ' · <b>öğrenildi</b>' : ''}`, right, true)
      + `<section class="hd-book"><div class="hd-paper hd-detail">
        <div class="hd-left">
          ${photoHTML(x, true)}
          ${x.learned ? '<span class="hd-stamp big">Öğrendim</span>' : ''}
          <div class="hd-photo-acts"><label class="btn sm">${ICON.plus} ${x.img ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}<input type="file" accept="image/*" data-hd-file hidden></label>${x.img ? '<button class="btn sm ghost" type="button" data-hd="img-del">Fotoğrafı kaldır</button>' : ''}</div>
        </div>
        <div class="hd-right">
          <div class="form-grid hd-fields">
            <div class="field"><label for="hdS">Ders</label><select id="hdS" data-hd-field="subject">${subjOptions(x.subject)}</select></div>
            <div class="field"><label for="hdT">Konu</label><input id="hdT" data-hd-field="topic" maxlength="90" value="${esc(x.topic)}" placeholder="ör. Türev"></div>
            <div class="field"><label for="hdK">Kaynak</label><input id="hdK" data-hd-field="source" maxlength="90" value="${esc(x.source)}" placeholder="ör. 345 AYT Mat, 3. deneme"></div>
          </div>
          <section class="hd-sec"><h2 class="hd-h">Neden yanlış yaptım?</h2>
            ${reasonsHTML(x.reason)}
            <textarea class="hd-lined" data-hd-field="why" rows="3" maxlength="1000" aria-label="Neden yanlış yaptığını yaz" placeholder="ör. Zincir kuralında içteki fonksiyonun türevini almayı unuttum.">${esc(x.why)}</textarea>
          </section>
          <section class="hd-sec"><h2 class="hd-h">Notlarım</h2>
            <div class="hd-notes" id="hdNotes">${notesHTML(x)}</div>
            <p class="hd-hint">Notu tıklayıp değiştirebilirsin; boşaltırsan silinir.</p>
          </section>
        </div>
      </div></section>`;
  }
  function dropHTML() {
    const d = H.draft;
    if (d.img) return `<figure class="hd-photo big tp1"><span class="tape a" aria-hidden="true"></span><span class="tape b" aria-hidden="true"></span><img src="${esc(d.img)}" alt="Eklediğin soru"></figure>
      <div class="hd-photo-acts"><label class="btn sm">${ICON.plus} Değiştir<input type="file" accept="image/*" data-hd-draft-file hidden></label><button class="btn sm ghost" type="button" data-hd="draft-img-x">Kaldır</button></div>`;
    return `<label class="hd-drop-in"><span class="hd-drop-ico" aria-hidden="true">📷</span><b>Sorunun fotoğrafını ekle</b><span>Fotoğraf seç ya da sürükleyip bırak. Ekran görüntüsünü Ctrl+V ile de yapıştırabilirsin.</span><span class="btn sm">Fotoğraf seç</span><input type="file" accept="image/*" data-hd-draft-file hidden></label>`;
  }
  function paintDrop() { const el = document.getElementById('hdDrop'); if (el) { el.innerHTML = dropHTML(); el.classList.toggle('has', !!H.draft.img); } }
  function newHTML() {
    if (!H.draft) H.draft = newDraft();
    return headHTML('Deftere soru ekle', 'Fotoğrafı ekle, nedenini ve notunu yaz; soru defterine bantla yapıştırılsın.', '', true)
      + `<form class="hd-book" data-form="hdnew" autocomplete="off"><div class="hd-paper hd-detail hd-new">
        <div class="hd-left"><div class="hd-drop${H.draft.img ? ' has' : ''}" id="hdDrop">${dropHTML()}</div></div>
        <div class="hd-right">
          <div class="form-grid hd-fields">
            <div class="field"><label for="hnS">Ders</label><select id="hnS" name="subject">${subjOptions(subjects()[0])}</select></div>
            <div class="field"><label for="hnT">Konu</label><input id="hnT" name="topic" maxlength="90" placeholder="ör. Türev"></div>
            <div class="field"><label for="hnK">Kaynak <small class="muted">(isteğe bağlı)</small></label><input id="hnK" name="source" maxlength="90" placeholder="ör. 345 AYT Mat, 3. deneme"></div>
          </div>
          <fieldset class="hd-sec"><legend class="hd-h">Neden yanlış yaptım?</legend>
            ${reasonsHTML('', true)}
            <textarea class="hd-lined" name="why" rows="3" maxlength="1000" aria-label="Neden yanlış yaptığını yaz" placeholder="ör. Zincir kuralında içteki fonksiyonun türevini almayı unuttum."></textarea>
          </fieldset>
          <fieldset class="hd-sec"><legend class="hd-h">Notum</legend>
            <div class="postit sari new-note" style="--r:-1.2deg"><textarea name="note" maxlength="500" rows="4" aria-label="Not" placeholder="Formül, ipucu ya da bir dahakine dikkat edeceğin şey…"></textarea></div>
          </fieldset>
          <p class="msg" data-msg hidden></p>
          <div class="form-actions"><button class="btn primary" type="submit">Deftere yapıştır</button><a class="btn ghost" href="#hata">Vazgeç</a></div>
        </div>
      </div></form>`;
  }
  function render(v) {
    if (S.remote) return headHTML('Hata defterim', '') + '<p class="muted">Hata defteri öğrencinin kendi hesabıyla kullanılır.</p>';
    if (v.a === 'yeni') return newHTML();
    if (!H.loaded) return headHTML('Hata defterim', '') + '<p class="muted">Yükleniyor…</p>';
    if (v.a) { const x = find(v.a); return x ? detailHTML(x) : headHTML('Soru bulunamadı', 'Bu soru silinmiş olabilir.', '', true); }
    return listHTML();
  }
  async function mount(el, v) {
    if (S.remote) return;
    if (!H.loaded) {
      try { await load(); } catch (e) { toast(e.message); return; }
      if (onView() && S.view.a !== 'yeni') SH.rerender();
    }
    if (H.fresh && !v.a) setTimeout(() => { H.fresh = 0; }, 1200);
  }
  SH.views.hata = { nav: 'hata', title: 'Hata defterim', render, mount, unmount() { closeZoom(); } };

  // ---------- kaydetme ----------
  let savedT = null;
  function saved(text) {
    const el = document.getElementById('hdSaved'); if (!el) return;
    el.textContent = text; el.classList.toggle('err', text !== 'Kaydedildi ✓');
    clearTimeout(savedT); if (text === 'Kaydedildi ✓') savedT = setTimeout(() => { el.textContent = ''; }, 2200);
  }
  async function patch(x, body) {
    saved('Kaydediliyor…');
    try {
      const r = await api('PATCH', '/api/mistakes/' + x.id, body);
      const i = H.items.findIndex(y => y.id === x.id); if (i >= 0) H.items[i] = r.item;
      saved('Kaydedildi ✓');
      return r.item;
    } catch (e) { saved('Kaydedilemedi'); toast(e.message); return null; }
  }
  const curItem = () => (onView() && S.view.a && S.view.a !== 'yeni' ? find(S.view.a) : null);
  function paintNotes(x) { const el = document.getElementById('hdNotes'); if (el) el.innerHTML = notesHTML(x); }

  async function shrink(file) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Yalnızca fotoğraf eklenebilir.');
    const src = await SH.readFile(file);
    for (const w of [1600, 1300, 1050, 850]) {
      const out = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, w / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => rej(new Error('Fotoğraf okunamadı.')); img.src = src;
      });
      if (out.length < 650000) return out;
    }
    throw new Error('Fotoğraf çok büyük.');
  }
  async function setDraftImage(file) {
    try { H.draft.img = await shrink(file); paintDrop(); } catch (e) { toast(e.message); }
  }

  SH.forms.hdnew = async (form, fd) => {
    const d = H.draft || newDraft();
    const note = String(fd.note || '').trim();
    const r = await api('POST', '/api/mistakes', {
      image: d.img || undefined, subject: fd.subject, topic: fd.topic, source: fd.source, reason: fd.reason || '', why: fd.why,
      notes: note ? [{ id: uid(), text: note, color: 'sari' }] : [],
    });
    if (!H.loaded) { try { await load(); } catch (e) { H.items.unshift(r.item); H.loaded = true; } }
    else H.items.unshift(r.item);
    H.fresh = r.item.id; H.draft = null;
    H.f = { subj: '', st: 'all', q: '' };
    toast('Soru deftere yapıştırıldı.');
    location.hash = '#hata';
  };
  SH.forms.hdnote = async (form, fd) => {
    const x = curItem(), text = String(fd.text || '').trim();
    if (!x || !text) return;
    const color = (form.className.match(/\b(sari|pembe|mavi|yesil)\b/) || [, 'sari'])[1];
    const item = await patch(x, { notes: x.notes.concat([{ id: uid(), text, color }]) });
    if (item) { paintNotes(item); const n = document.querySelector('#hdNotes form textarea'); if (n) n.focus(); }
  };

  // ---------- büyütme ----------
  function closeZoom() { const m = document.getElementById('hdZoom'); if (m) m.remove(); }
  function openZoom(x) {
    closeZoom();
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'hdZoom';
    m.innerHTML = `<div class="modal-card img-view" role="dialog" aria-modal="true" aria-label="Soru fotoğrafı"><header><b>${esc(SUBJ[x.subject] || 'Soru')}${x.topic ? ' · ' + esc(x.topic) : ''}</b><span class="sp"></span><button class="icon-btn" type="button" data-hd="zoom-x" aria-label="Kapat">✕</button></header><img src="${esc(x.img)}" alt="Soru fotoğrafı"></div>`;
    document.body.appendChild(m);
    const b = m.querySelector('[data-hd="zoom-x"]'); if (b) b.focus();
  }

  // ---------- olaylar ----------
  document.addEventListener('click', async e => {
    if (e.target.id === 'hdZoom') { closeZoom(); return; }
    const t = e.target.closest('[data-hd]');
    if (!t) return;
    const a = t.dataset.hd;
    if (a === 'zoom-x') return closeZoom();
    if (a === 'f-subj') { H.f.subj = t.dataset.v; return SH.rerender(); }
    if (a === 'f-st') { H.f.st = t.dataset.v; return SH.rerender(); }
    if (a === 'draft-img-x') { H.draft.img = ''; return paintDrop(); }
    const x = curItem();
    if (!x) return;
    if (a === 'zoom') openZoom(x);
    else if (a === 'reason') {
      const v = x.reason === t.dataset.v ? '' : t.dataset.v;
      document.querySelectorAll('[data-hd="reason"]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === v)));
      x.reason = v; patch(x, { reason: v });
    } else if (a === 'learned') {
      const item = await patch(x, { learned: !x.learned });
      if (item) { toast(item.learned ? 'Harika! Soru “öğrendim” olarak işaretlendi.' : 'Soru yeniden tekrar listesinde.'); SH.rerender(); }
    } else if (a === 'del') {
      if (!twoStep(t, 'hddel' + x.id, 'Emin misin? Tekrar tıkla')) return;
      try { await api('DELETE', '/api/mistakes/' + x.id); } catch (err) { return toast(err.message); }
      H.items = H.items.filter(y => y.id !== x.id);
      toast('Soru defterden çıkarıldı.'); location.hash = '#hata';
    } else if (a === 'img-del') {
      if (!twoStep(t, 'hdimg' + x.id, 'Kaldırılsın mı?')) return;
      if (await patch(x, { image: '' })) SH.rerender();
    } else if (a === 'note-color') {
      const notes = x.notes.map(n => n.id === t.dataset.id ? Object.assign({}, n, { color: t.dataset.v }) : n);
      const box = t.closest('.postit'); if (box) { box.classList.remove('sari', 'pembe', 'mavi', 'yesil'); box.classList.add(t.dataset.v); }
      t.parentElement.querySelectorAll('.pi-dot').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
      x.notes = notes; patch(x, { notes });
    } else if (a === 'note-del') {
      const notes = x.notes.filter(n => n.id !== t.dataset.id);
      x.notes = notes; paintNotes(x); patch(x, { notes });
    }
  });
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.matches('[data-hd-draft-file]')) { const f = el.files && el.files[0]; el.value = ''; if (f) setDraftImage(f); return; }
    const x = curItem();
    if (!x) return;
    if (el.matches('[data-hd-file]')) {
      const f = el.files && el.files[0]; el.value = '';
      if (!f) return;
      try { const img = await shrink(f); if (await patch(x, { image: img })) SH.rerender(); } catch (err) { toast(err.message); }
    } else if (el.matches('[data-hd-field]')) {
      const k = el.dataset.hdField, v = el.value.trim();
      if ((x[k] || '') === v) return;
      x[k] = v; patch(x, { [k]: v });
      if (k === 'subject' || k === 'topic') { const h = document.querySelector('.page-head .page-title'); if (h) h.textContent = (SUBJ[x.subject] || 'Diğer') + (x.topic ? ' · ' + x.topic : ''); }
    } else if (el.matches('[data-hd-note]')) {
      const text = el.value.trim();
      const notes = text ? x.notes.map(n => n.id === el.dataset.hdNote ? Object.assign({}, n, { text }) : n) : x.notes.filter(n => n.id !== el.dataset.hdNote);
      x.notes = notes;
      const item = await patch(x, { notes });
      if (item && !text) paintNotes(item);
    }
  });
  document.addEventListener('input', e => {
    if (e.target.matches('[data-hd-q]')) { H.f.q = e.target.value; paintGrid(); }
  });
  // Ekran görüntüsünü yapıştır (Ctrl+V) ve sürükle-bırak: yalnızca "soru ekle" sayfasında
  const onNew = () => onView() && S.view.a === 'yeni' && H.draft;
  document.addEventListener('paste', e => {
    if (!onNew()) return;
    const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
    if (!f) return;
    e.preventDefault(); setDraftImage(f);
  });
  document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('#hdDrop'); if (z && onNew()) { e.preventDefault(); z.classList.add('over'); } });
  document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('#hdDrop'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
  document.addEventListener('drop', e => {
    const z = e.target.closest && e.target.closest('#hdDrop');
    if (!z || !onNew()) return;
    e.preventDefault(); z.classList.remove('over');
    const f = [...(e.dataTransfer.files || [])].find(x => /^image\//.test(x.type));
    if (f) setDraftImage(f); else toast('Yalnızca fotoğraf eklenebilir.');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeZoom(); });
})();
