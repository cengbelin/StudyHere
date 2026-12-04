/* StudyHere · Kaynaklarım: Kitaplığım (kapaklı kitaplar, kitaba göre görevler), Videolarım (YouTube listeleri), Hazır programlar. */
(function () {
  'use strict';
  const SH = window.SH, R = window.STUDY_READY;
  const { S, Y, CAT, dt, esc, ICON, api, save, toast, rebuild, rerender, openPlayer, twoStep, showMsg, fmtMin } = SH;
  const SUBJ = CAT.SUBJECTS;
  const ORDER = ['mat', 'pro', 'geo', 'fiz', 'kim', 'bio', 'tur', 'par', 'edb', 'tar', 'cog', 'fel', 'din', 'dil', 'gen'];
  const LEVELS = ['TYT', 'AYT', 'TYT-AYT', 'Genel'];
  const KINDS = ['Soru bankası', 'Konu anlatımlı', 'Deneme', 'Fasikül', 'Diğer'];
  const WDS = [1, 2, 3, 4, 5, 6, 0];
  const wdShort = d => Y.WD3[d];
  const cls = s => Y.SUBJ_CLASS[s] || 'rut';
  const uid = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
  const lookups = new Set();
  const ui = { add: false, edit: null, analysis: null, analyzing: false, open: {} };
  const onLib = () => S.view && S.view.name === 'kaynaklar';
  const refresh = () => { if (onLib()) rerender(); };
  const examDate = () => S.settings.examDate || Y.DEFAULTS.examDate;
  const lastStudy = () => dt.addDays(examDate(), -1);
  const trackOf = id => S.program.tracks.find(t => t.id === id);
  const opt = (list, cur, labels) => list.map(x => `<option value="${esc(x)}"${x === cur ? ' selected' : ''}>${esc(labels ? labels[x] : x)}</option>`).join('');
  const wdBoxes = (sel, name) => `<div class="wdpick">${WDS.map(d => `<label><input type="checkbox" name="${name || 'wd'}" value="${d}"${sel.includes(d) ? ' checked' : ''}><span>${wdShort(d)}</span></label>`).join('')}</div>`;

  // ---------- resim küçültme (kapaklar veritabanında küçük tutulur) ----------
  function resize(src, maxW) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxW / img.width, (maxW * 1.5) / img.height);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => rej(new Error('Resim okunamadı.'));
      img.src = src;
    });
  }
  const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Dosya okunamadı.')); r.readAsDataURL(f); });
  SH.resizeImage = resize; SH.readFile = readFile;

  // ---------- kitaba göre varsayılan konular ----------
  function defaultTopics(subject, level) {
    const T = R.TOPICS, L = level || '';
    const both = (a, b) => L === 'AYT' ? T[b] : L === 'TYT' ? T[a] : T[a].concat(T[b]);
    const sos = k => Y.SOSYAL[k] || [];
    switch (subject) {
      case 'mat': return both('tytmat', 'aytmat');
      case 'pro': return T.tytmat.filter(n => /problem|oran|yüzde|karışım|grafik/i.test(n));
      case 'geo': return T.geo;
      case 'fiz': return both('tytfiz', 'aytfiz');
      case 'kim': return both('tytkim', 'aytkim');
      case 'bio': return both('tytbio', 'aytbio');
      case 'tur': return T.tur;
      case 'edb': return T.edb;
      case 'tar': return L === 'TYT' ? sos('Tarih') : L === 'AYT' ? T.tar1.concat(T.tar2) : T.tar1;
      case 'cog': return L === 'TYT' ? sos('Coğrafya') : T.cog1.concat(T.cog2);
      case 'fel': return L === 'TYT' ? sos('Felsefe') : T.fel2;
      case 'din': return L === 'TYT' ? sos('Din Kültürü') : T.din;
      case 'dil': return T.ydt;
      default: return [];
    }
  }

  // ---------- kapak bulma ----------
  async function lookup(id) {
    const b = S.library.books.find(x => x.id === id);
    if (!b || lookups.has(id)) return;
    lookups.add(id); refresh();
    try {
      const r = await api('POST', '/api/books/lookup', { title: b.title, publisher: b.publisher, subject: b.subject, level: b.level });
      const cur = S.library.books.find(x => x.id === id);
      if (!cur) return;
      if (r.cover) { try { cur.cover = await resize(r.cover, 260); cur.coverSource = r.coverSource || ''; } catch (e) { /* bozuk resim */ } }
      if (!cur.publisher && r.publisher) cur.publisher = r.publisher;
      if (!cur.kind && r.kind) cur.kind = r.kind;
      if (!cur.level && r.level) cur.level = r.level;
      if (Array.isArray(r.topics) && r.topics.length >= 3 && !(cur.topics || []).length) cur.topics = r.topics;
      save('library');
      toast(cur.cover ? `Kapak eklendi: ${cur.title}` : (r.note || 'Kapak bulunamadı. “Kapak yükle” ile kendin ekleyebilirsin.'));
    } catch (e) { toast(e.message); }
    finally { lookups.delete(id); refresh(); }
  }

  // ---------- görünüm parçaları ----------
  const tabs = a => `<nav class="tabs" aria-label="Kaynaklarım">${[['', 'Kitaplığım', ICON.lib], ['videolar', 'Videolarım', ICON.video], ['hazir', 'Hazır programlar', ICON.cal]].map(([k, l, ic]) => `<a href="#kaynaklar${k ? '/' + k : ''}"${(a || '') === k ? ' aria-current="page"' : ''}>${ic}${l}</a>`).join('')}</nav>`;
  function coverHTML(b) {
    const busy = lookups.has(b.id) ? '<span class="cover-busy"><i></i>Yapay zekâ kapağı arıyor…</span>' : '';
    if (b.cover) return `<div class="cover"><img src="${esc(b.cover)}" alt="${esc(b.title)} kapağı" loading="lazy">${busy}</div>`;
    return `<div class="cover gen c-${cls(b.subject)}"><span>${esc(SUBJ[b.subject] || 'Kitap')}${b.level ? ' · ' + esc(b.level) : ''}</span><b>${esc(b.title)}</b><small>${esc(b.publisher || '')}</small>${busy}</div>`;
  }
  function trackChip(t) {
    if (!t) return '';
    return `<span class="chip on">${ICON.cal} ${t.weekdays.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(wdShort).join(', ')} · ${esc(t.time)} · ${(t.topics || []).length} konu</span>`;
  }
  function bookCard(b) {
    const t = trackOf('b' + b.id);
    return `<article class="book c-${cls(b.subject)}">
      ${coverHTML(b)}
      <div class="bi">
        <b class="bt">${esc(b.title)}</b>
        <small>${[b.publisher, b.kind, b.level].filter(Boolean).map(esc).join(' · ') || 'Bilgi ekle'}</small>
        <div class="chips">${trackChip(t)}</div>
        <div class="bacts">
          <button class="btn sm ${t ? '' : 'primary'}" type="button" data-lib="plan" data-id="${esc(b.id)}">${ICON.cal}${t ? 'Planı düzenle' : 'Programa ekle'}</button>
          <button class="btn sm" type="button" data-lib="edit" data-id="${esc(b.id)}">${ICON.pen}Düzenle</button>
          <button class="btn sm" type="button" data-lib="cover" data-id="${esc(b.id)}" ${lookups.has(b.id) ? 'disabled' : ''}>${ICON.spark}Kapağı bul</button>
          <label class="btn sm">Kapak yükle<input type="file" accept="image/jpeg,image/png,image/webp" data-lib-file="${esc(b.id)}" hidden></label>
          <button class="btn sm danger" type="button" data-lib="del" data-id="${esc(b.id)}">Sil</button>
        </div>
        <label class="tog"><input type="checkbox" data-lib-inplan="${esc(b.id)}" ${b.inPlan !== false ? 'checked' : ''}> Günlük soru görevlerinde bu kitabı kullan</label>
      </div></article>`;
  }
  function bookForm(b) {
    const e = b || { subject: 'mat', level: 'TYT', kind: 'Soru bankası' };
    return `<form class="card add-book" data-form="book" autocomplete="off">
      <h2>${ICON.lib} ${b ? 'Kitabı düzenle' : 'Kitap ekle'}</h2>
      <p class="hint">Kitabın adını yaz; yapay zekâ kapağını ve konu listesini internetten bulup ekler. Bulamazsa kapağı kendin yükleyebilirsin.</p>
      <input type="hidden" name="id" value="${esc(b ? b.id : '')}">
      <div class="form-grid">
        <div class="field" style="grid-column:1/-1"><label for="bkT">Kitabın adı</label><input id="bkT" name="title" required maxlength="160" value="${esc(e.title || '')}" placeholder="ör. 345 TYT Matematik Soru Bankası"></div>
        <div class="field"><label for="bkP">Yayınevi</label><input id="bkP" name="publisher" maxlength="80" value="${esc(e.publisher || '')}" placeholder="ör. 345 Yayınları"></div>
        <div class="field"><label for="bkS">Ders</label><select id="bkS" name="subject">${opt(ORDER, e.subject, SUBJ)}</select></div>
        <div class="field"><label for="bkL">Seviye</label><select id="bkL" name="level">${opt(LEVELS, e.level)}</select></div>
        <div class="field"><label for="bkK">Tür</label><select id="bkK" name="kind">${opt(KINDS, e.kind)}</select></div>
        <div class="field"><label for="bkC">Kapak (isteğe bağlı)</label><input id="bkC" name="coverFile" type="file" accept="image/jpeg,image/png,image/webp"></div>
      </div>
      <p class="msg" data-msg hidden></p>
      <div class="form-actions"><button class="btn primary" type="submit">${b ? 'Kaydet' : ICON.plus + 'Kitaplığa ekle'}</button><button class="btn ghost" type="button" data-lib="add-close">Vazgeç</button></div>
    </form>`;
  }
  function viewBooks() {
    const books = S.library.books;
    const groups = ORDER.map(k => [k, books.filter(b => (b.subject || 'gen') === k)]).filter(([, l]) => l.length);
    const inPlan = books.filter(b => trackOf('b' + b.id)).length;
    return `<div class="lib-head">
        <div class="tiles mini-tiles"><div class="tile c-mat"><small>Kitap</small><b>${books.length}</b></div><div class="tile c-den"><small>Programda</small><b>${inPlan}</b></div><div class="tile c-geo"><small>Ders</small><b>${groups.length}</b></div></div>
        <button class="btn primary add-plus" type="button" data-lib="add" aria-label="Kitap ekle">${ICON.plus} Kitap ekle</button>
      </div>
      ${ui.add || ui.edit ? bookForm(ui.edit ? books.find(b => b.id === ui.edit) : null) : ''}
      ${!books.length && !ui.add ? `<section class="card empty-lib"><h2>${ICON.lib} Kitaplığın boş</h2><p class="muted">Elindeki soru bankalarını ve konu anlatımlı kitapları ekle. Kitapları programa eklediğinde görevler “<b>Trigonometri (1/2) — 345 AYT Matematik</b>” gibi doğrudan kitabından gelir; günlük soru görevlerine de kitabının adı yazılır.</p><button class="btn primary" type="button" data-lib="add">${ICON.plus} İlk kitabını ekle</button></section>` : ''}
      ${groups.map(([k, l]) => `<section class="shelf c-${cls(k)}"><h2><i></i>${esc(SUBJ[k])}<span class="muted">${l.length} kitap</span></h2><div class="books">${l.map(bookCard).join('')}</div></section>`).join('')}`;
  }

  // ---------- kitap → program ----------
  function planModal(id) {
    const b = S.library.books.find(x => x.id === id);
    if (!b) return;
    const t = trackOf('b' + b.id);
    const long = dt.diffDays(S.today, lastStudy()) > 70;
    const topics = (t && t.topics.map(x => x.name)) || (b.topics && b.topics.length ? b.topics : defaultTopics(b.subject, b.level));
    const v = t || { weekdays: [2, 4, 6], time: '20:00', minutes: 60, questions: b.kind === 'Konu anlatımlı' ? 15 : 30, from: S.today, to: long ? dt.addDays(examDate(), -29) : lastStudy() };
    closeModal();
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'libModal';
    m.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(b.title)} programa ekle"><header><b>${esc(b.title)}</b><span class="sp"></span><button class="icon-btn" type="button" data-lib="modal-close" aria-label="Kapat">✕</button></header>
      <form class="body stack" data-form="bookplan" autocomplete="off"><input type="hidden" name="id" value="${esc(b.id)}">
        <p class="muted" style="margin:0">Konular seçtiğin günlere sırayla dağıtılır. Her gün görevin “<b>${esc(topics[0] || 'Konu')} — ${esc(b.title)}</b>: konu özetini oku, testleri çöz” şeklinde görünür.</p>
        <div class="field"><span class="lbl">Hangi günler?</span>${wdBoxes(v.weekdays)}</div>
        <div class="form-grid">
          <div class="field"><label for="bpT">Saat</label><input id="bpT" type="time" name="time" value="${esc(v.time)}" required></div>
          <div class="field"><label for="bpM">Süre (dk)</label><input id="bpM" type="number" name="minutes" min="10" max="300" value="${v.minutes}"></div>
          <div class="field"><label for="bpQ">Soru / gün</label><input id="bpQ" type="number" name="questions" min="0" max="300" value="${v.questions}"></div>
          <div class="field"><label for="bpF">Başlangıç</label><input id="bpF" type="date" name="from" value="${esc(v.from)}" min="${esc(dt.addDays(S.today, -60))}" max="${esc(lastStudy())}"></div>
          <div class="field"><label for="bpE">Bitiş</label><input id="bpE" type="date" name="to" value="${esc(v.to)}" max="${esc(lastStudy())}"></div>
        </div>
        <div class="field"><label for="bpK">Konular (her satıra bir konu, sırayla işlenir)</label><textarea id="bpK" name="topics" rows="8">${esc(topics.join('\n'))}</textarea></div>
        <p class="msg" data-msg hidden></p>
        <div class="form-actions"><button class="btn primary" type="submit">${t ? 'Planı güncelle' : 'Programa ekle'}</button>${t ? `<button class="btn danger" type="button" data-lib="plan-del" data-id="${esc(b.id)}">Programdan çıkar</button>` : ''}<button class="btn ghost" type="button" data-lib="modal-close">Vazgeç</button></div>
      </form></div>`;
    document.body.appendChild(m);
    const first = m.querySelector('input[name="wd"]'); if (first) first.focus();
  }
  function closeModal() { const m = document.getElementById('libModal'); if (m) m.remove(); }
  function lastDayOf(trackId) {
    let last = null;
    for (const d of S.plan.days) if (d.blocks.some(b => b.key === 'tr-' + trackId)) last = d.date;
    return last;
  }

  SH.forms.book = async (form, fd) => {
    const title = String(fd.title || '').trim();
    if (title.length < 2) return showMsg(form, 'Kitabın adını yaz.', 'err');
    const file = form.elements.coverFile.files[0];
    let cover = '';
    if (file) { try { cover = await resize(await readFile(file), 260); } catch (e) { return showMsg(form, e.message, 'err'); } }
    if (fd.id) {
      const b = S.library.books.find(x => x.id === fd.id);
      if (!b) return;
      const renamed = b.title !== title;
      Object.assign(b, { title, publisher: String(fd.publisher || '').trim(), subject: fd.subject, level: fd.level, kind: fd.kind });
      if (cover) b.cover = cover;
      const t = trackOf('b' + b.id); if (t) { t.title = title; t.subject = b.subject; t.source = title; save('program'); }
      ui.edit = null; save('library'); rebuild(true); rerender(); toast('Kitap güncellendi.');
      if (renamed && !cover && !b.cover) lookup(b.id);
      return;
    }
    if (S.library.books.length >= 80) return showMsg(form, 'Kitaplığa en fazla 80 kitap eklenebilir.', 'err');
    const b = { id: uid(), title, publisher: String(fd.publisher || '').trim(), subject: fd.subject, level: fd.level, kind: fd.kind, cover, topics: [], inPlan: true, addedAt: Date.now() };
    S.library.books.push(b);
    ui.add = false; save('library'); rebuild(true); rerender();
    toast(cover ? 'Kitap eklendi.' : 'Kitap eklendi. Yapay zekâ kapağını arıyor…');
    if (!cover) lookup(b.id);
  };
  SH.forms.bookplan = async (form, fd) => {
    const b = S.library.books.find(x => x.id === fd.id);
    if (!b) return;
    const wd = new FormData(form).getAll('wd').map(Number);
    if (!wd.length) return showMsg(form, 'En az bir gün seç.', 'err');
    const topics = String(fd.topics || '').split('\n').map(s => s.trim().slice(0, 100)).filter(Boolean).slice(0, 150);
    const from = fd.from || S.today, to = fd.to && fd.to <= lastStudy() ? fd.to : lastStudy();
    if (to < from) return showMsg(form, 'Bitiş tarihi başlangıçtan önce olamaz.', 'err');
    const id = 'b' + b.id;
    const track = { id, bookId: b.id, subject: b.subject || 'gen', title: b.title, teacher: '', time: fd.time || '20:00', minutes: Math.max(10, Math.min(300, Number(fd.minutes) || 60)),
      questions: Math.max(0, Math.min(300, Number(fd.questions) || 0)), weekdays: wd, from, to, source: b.title, topics: topics.map(name => ({ name })), lists: null, note: topics.length ? '' : `${b.title}: sıradaki testleri çöz` };
    const i = S.program.tracks.findIndex(t => t.id === id);
    if (i >= 0) S.program.tracks[i] = track; else S.program.tracks.push(track);
    if (!S.program.start || S.program.start > from) S.program.start = from;
    b.topics = topics;
    save('program'); save('library'); rebuild(true); closeModal(); rerender();
    const last = lastDayOf(id);
    toast(`${b.title} programına eklendi: haftada ${wd.length} gün${last ? ', son konu ' + dt.fmtShort(last) : ''}.`);
  };

  // ---------- Videolarım ----------
  const ytThumb = v => `https://i.ytimg.com/vi/${v}/mqdefault.jpg`;
  const watchUrl = (v, list) => `https://www.youtube.com/watch?v=${v}${list ? '&list=' + list : ''}`;
  function analysisCard(a) {
    const avg = a.videos.length ? a.totalMin / a.videos.length : 15;
    const sg = a.suggestion || {};
    return `<form class="card vid-an" data-form="vidadd" autocomplete="off">
      <div class="vid-top">${a.thumb ? `<img src="${esc(a.thumb)}" alt="" loading="lazy">` : ''}<div>
        <span class="chip">${a.kind === 'playlist' ? 'Oynatma listesi' : 'Video'}</span>${a.ai ? '<span class="chip on">' + ICON.spark + ' Yapay zekâ analizi</span>' : ''}
        <h2>${esc(a.title)}</h2><p class="muted">${esc(a.channel)}${a.channel ? ' · ' : ''}${a.videos.length} video · toplam ${fmtMin(a.totalMin)}${a.partial ? ` · listenin ilk ${a.videos.length} videosu okundu${a.total > a.videos.length ? ` (toplam ${a.total})` : ''}` : ''}</p>
        ${a.summary ? `<p>${esc(a.summary)}</p>` : ''}${!a.ai && a.aiAvailable === false ? '<p class="muted">Yapay zekâ kapalı olduğu için ders başlıktan tahmin edildi; kontrol et.</p>' : ''}
      </div></div>
      <div class="form-grid">
        <div class="field"><label for="vaS">Ders</label><select id="vaS" name="subject">${opt(ORDER, a.subject, SUBJ)}</select></div>
        <div class="field"><label for="vaP">Günde kaç video?</label><input id="vaP" type="number" name="perDay" min="1" max="12" value="${sg.perDay || 2}"></div>
        <div class="field"><label for="vaT">Saat</label><input id="vaT" type="time" name="time" value="20:30" required></div>
        <div class="field"><label for="vaQ">Sonra soru</label><input id="vaQ" type="number" name="questions" min="0" max="100" value="${sg.questions || 0}"></div>
        <div class="field"><label for="vaF">Başlangıç</label><input id="vaF" type="date" name="from" value="${esc(S.today)}" max="${esc(lastStudy())}"></div>
      </div>
      <div class="field"><span class="lbl">Hangi günler?</span>${wdBoxes(sg.weekdays && sg.weekdays.length ? sg.weekdays : [1, 2, 3, 4, 5, 6])}</div>
      <p class="muted">Ortalama video ${Math.round(avg)} dk. Videolar sırayla günlere yerleşir; her video programda tıklanınca site içinde açılır.</p>
      <details><summary>Videolar (${a.videos.length})</summary><ol class="vlist">${a.videos.map(x => `<li><span>${esc(x.title)}</span><small>${x.min} dk${x.topic ? ' · ' + esc(x.topic) : ''}</small></li>`).join('')}</ol></details>
      <p class="msg" data-msg hidden></p>
      <div class="form-actions"><button class="btn primary" type="submit">${ICON.cal} Programa ekle</button><button class="btn ghost" type="button" data-lib="an-close">Vazgeç</button></div>
    </form>`;
  }
  function videoCard(e) {
    const tr = trackOf('v' + e.id);
    const keyOf = x => 'uv:v' + e.id + ':' + x.v;
    const watched = e.videos.filter(x => S.progress.done[keyOf(x)]).length;
    const next = e.videos.find(x => !S.progress.done[keyOf(x)]);
    const pct = e.videos.length ? Math.round(watched * 100 / e.videos.length) : 0;
    const open = ui.open[e.id];
    return `<article class="vcard c-${cls(e.subject)}">
      <div class="vthumb">${e.thumb ? `<img src="${esc(e.thumb)}" alt="" loading="lazy">` : ''}<span>${e.videos.length} video</span></div>
      <div class="vi"><b>${esc(e.title)}</b><small>${esc(SUBJ[e.subject] || '')}${e.channel ? ' · ' + esc(e.channel) : ''}</small>
        <div class="meter"><i style="width:${pct}%"></i></div><small>${watched}/${e.videos.length} izlendi${tr ? ` · programda: ${tr.weekdays.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(wdShort).join(', ')} ${esc(tr.time)}, günde ${tr.perDay}` : ' · programda değil'}</small>
        <div class="bacts">
          ${next ? `<button class="btn sm primary" type="button" data-lib="vnext" data-id="${esc(e.id)}">${ICON.play}Sıradakini izle</button>` : '<span class="chip on">Tamamlandı</span>'}
          <button class="btn sm" type="button" data-lib="vlist" data-id="${esc(e.id)}" aria-expanded="${open ? 'true' : 'false'}">${open ? 'Listeyi gizle' : 'Videolar'}</button>
          <button class="btn sm" type="button" data-lib="vtrack" data-id="${esc(e.id)}">${tr ? 'Programdan çıkar' : 'Programa ekle'}</button>
          <button class="btn sm danger" type="button" data-lib="vdel" data-id="${esc(e.id)}">Sil</button>
        </div></div>
      ${open ? `<ol class="vlist play">${e.videos.map(x => `<li class="${S.progress.done[keyOf(x)] ? 'done' : ''}"><button type="button" data-lib="vplay" data-id="${esc(e.id)}" data-v="${esc(x.v)}">${ICON.play}<span>${esc(x.title)}</span></button><small>${x.min} dk${x.topic ? ' · ' + esc(x.topic) : ''}</small></li>`).join('')}</ol>` : ''}
    </article>`;
  }
  function viewVideos() {
    const list = S.library.videos;
    return `<form class="card vid-add" data-form="vidan" autocomplete="off">
        <h2>${ICON.video} YouTube’dan ekle</h2>
        <p class="hint">Bir ders videosunun ya da oynatma listesinin bağlantısını yapıştır. Yapay zekâ videoları inceler, derse ve konulara ayırır, günlere dağıtılmış bir plan önerir.</p>
        <div class="inline-add"><input class="inp" name="url" type="url" required placeholder="https://www.youtube.com/playlist?list=…" aria-label="YouTube bağlantısı" value="${esc(ui.vidUrl || '')}"><button class="btn primary" type="submit" ${ui.analyzing ? 'disabled' : ''}>${ui.analyzing ? 'İnceleniyor…' : ICON.spark + 'Analiz et'}</button></div>
        <p class="msg ${ui.vidErr ? 'err' : ''}" data-msg ${ui.vidErr ? '' : 'hidden'} role="alert">${esc(ui.vidErr || '')}</p>
      </form>
      ${ui.analysis ? analysisCard(ui.analysis) : ''}
      ${list.length ? `<section class="vids">${list.map(videoCard).join('')}</section>` : (!ui.analysis ? '<p class="muted center">Henüz video eklemedin. Örneğin bir hocanın “AYT Matematik kampı” listesini ekleyebilirsin.</p>' : '')}`;
  }
  SH.forms.vidan = async (form, fd) => {
    const url = String(fd.url || '').trim();
    if (!/youtu\.?be/.test(url)) return showMsg(form, 'Bir YouTube bağlantısı yapıştır.', 'err');
    ui.analyzing = true; ui.analysis = null; ui.vidUrl = url; ui.vidErr = ''; rerender();
    try { const r = await api('POST', '/api/videos/analyze', { url }); ui.analysis = Object.assign(r, { url }); ui.vidUrl = ''; }
    catch (e) { ui.vidErr = e.message; }
    ui.analyzing = false; rerender();
    const c = document.querySelector('.vid-an'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  function addVideoTrack(e) {
    const avg = e.videos.reduce((s, x) => s + x.min, 0) / Math.max(1, e.videos.length);
    const track = { id: 'v' + e.id, subject: e.subject, title: e.title, teacher: e.channel || '', channel: e.channel || '', listId: e.listId || '', time: e.time || '20:30',
      minutes: Math.round(avg * (e.perDay || 1)), questions: e.questions || 0, weekdays: e.weekdays || [1, 2, 3, 4, 5, 6], from: e.from && e.from >= S.today ? e.from : S.today, to: lastStudy(),
      perDay: e.perDay || 1, source: 'Konu testi', topics: [], lists: null, note: '', videos: e.videos.map(x => ({ v: x.v, title: x.title, min: x.min, topic: x.topic || '' })) };
    S.program.tracks = S.program.tracks.filter(t => t.id !== track.id).concat(track);
    if (!S.program.start || S.program.start > track.from) S.program.start = track.from;
  }
  SH.forms.vidadd = async (form, fd) => {
    const a = ui.analysis;
    if (!a) return;
    const wd = new FormData(form).getAll('wd').map(Number);
    if (!wd.length) return showMsg(form, 'En az bir gün seç.', 'err');
    if (S.library.videos.length >= 40) return showMsg(form, 'En fazla 40 liste eklenebilir. Bitirdiklerini silebilirsin.', 'err');
    const e = { id: uid(), url: a.url, kind: a.kind, listId: a.listId, title: a.title, channel: a.channel, thumb: a.thumb, summary: a.summary || '', subject: fd.subject || a.subject,
      videos: a.videos.map(x => ({ v: x.v, title: x.title, min: x.min, topic: x.topic || '' })), perDay: Math.max(1, Math.min(12, Number(fd.perDay) || 1)), weekdays: wd, time: fd.time || '20:30',
      from: fd.from || S.today, questions: Math.max(0, Math.min(100, Number(fd.questions) || 0)), addedAt: Date.now() };
    S.library.videos.unshift(e);
    addVideoTrack(e);
    ui.analysis = null; save('library'); save('program'); rebuild(true); rerender();
    const last = lastDayOf('v' + e.id);
    toast(`${e.videos.length} video programa eklendi${last ? '; son video ' + dt.fmtShort(last) + ' gününde' : ''}.`);
  };

  // ---------- Hazır programlar ----------
  function weekPreview(P) {
    return `<div class="wkprev">${WDS.map(d => {
      const items = P.tracks.filter(t => t[4].includes(d)).sort((a, b) => a[5].localeCompare(b[5])).map(t => `<span class="c-${cls(t[1])}"><i></i>${esc(t[5])} ${esc(t[2])}</span>`);
      const ex = P.exams.filter(x => x[1] === d).map(x => `<span class="c-den"><i></i>${esc(x[2])} ${esc(x[4] || x[0] + ' deneme')}${x[3] ? ' (son ' + Math.round(x[3] / 30) + ' ay)' : ''}</span>`);
      return `<div><b>${wdShort(d)}</b>${items.concat(ex).join('') || '<span class="muted">Dinlenme</span>'}</div>`;
    }).join('')}</div>`;
  }
  function viewReady() {
    const K = SH.examK(), E = SH.examDef();
    const rec = R.recommend(S.profile);
    const cur = S.program.ready;
    const keys = R.forExam(K);
    return `<p class="muted">${esc(E.name)} için basit ve uygulanabilir günlük düzen: her gün kısa bir rutin, pazar deneme. Konular sınava 4 hafta kalana kadar günlere dağıtılır, son 4 hafta genel tekrardır. Uyguladıktan sonra saatleri gün sayfasındaki “Saatleri düzenle” ile değiştirebilir, kitaplığındaki kitapları ekleyebilirsin.</p>
      <div class="ready-grid">${keys.map(k => [k, R.PROGRAMS[k]]).map(([k, P]) => `<article class="card ready c-${P.color}${cur === k ? ' active' : ''}">
        <header><h2>${esc(P.name)}</h2>${cur === k ? '<span class="chip on">Aktif</span>' : rec === k ? `<span class="chip">${K === 'yks' ? 'Alanına uygun' : 'Sınavına uygun'}</span>` : ''}</header>
        <p class="muted">${esc(P.desc)}</p>
        ${weekPreview(P)}
        <div class="form-actions">${cur === k ? `<a class="btn" href="#hafta">Haftalık programa git</a><button class="btn danger" type="button" data-lib="ready-off">Programdan kaldır</button>` : `<button class="btn ${rec === k || !rec ? 'primary' : ''}" type="button" data-lib="ready" data-id="${k}">Bu programı kullan</button>`}</div>
      </article>`).join('')}
      ${K !== 'yks' ? '' : `<article class="card ready c-mat${S.program.template.enabled ? ' active' : ''}">
        <header><h2>Yoğun Sayısal Derece Programı</h2>${S.program.template.enabled ? '<span class="chip on">Aktif</span>' : '<span class="chip">Günde ~8-10 saat</span>'}</header>
        <p class="muted">Video listeli konu kampı (897 ders), Mart-Nisan pekiştirme, Mayıs’tan itibaren deneme kampı. Sınava tam gaz hazırlanan sayısal öğrenciler için.</p>
        <div class="form-actions">${S.program.template.enabled ? '<button class="btn danger" type="button" data-act="template-off">Kapat</button>' : '<button class="btn" type="button" data-act="template-on">Aç</button>'}</div>
      </article>`}</div>
      <p class="muted small" style="margin-top:12px">Başka bir sınava mı hazırlanıyorsun? Profilim’den “Hazırlandığım sınav”ı değiştir; programın ve geri sayımın ona göre kurulur.</p>`;
  }

  // ---------- görünüm ----------
  SH.views.kaynaklar = {
    nav: 'kaynaklar', title: 'Kaynaklarım',
    render(v) {
      const a = v.a || '';
      const sub = a === 'videolar' ? 'YouTube videoların ve oynatma listelerin; programda tıklayınca site içinde açılır.' : a === 'hazir' ? SH.examDef().name + ' için hazır günlük programlar.' : 'Kitaplarını ders ders düzenle; görevlerin kitabından gelsin.';
      const body = a === 'videolar' ? viewVideos() : a === 'hazir' ? viewReady() : viewBooks();
      return `<div class="page-head"><div><h1 class="page-title">Kaynaklarım</h1><div class="sub">${sub}</div></div></div>${tabs(a)}${body}`;
    },
    unmount() { closeModal(); },
  };

  // ---------- olaylar ----------
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-lib]');
    if (!t) { if (e.target.id === 'libModal') closeModal(); return; }
    const act = t.dataset.lib, id = t.dataset.id;
    const books = S.library.books;
    if (act === 'add') { ui.add = !ui.add; ui.edit = null; rerender(); const f = document.querySelector('form[data-form="book"] input[name="title"]'); if (f) f.focus(); }
    else if (act === 'add-close') { ui.add = false; ui.edit = null; rerender(); }
    else if (act === 'edit') { ui.edit = id; ui.add = false; rerender(); const f = document.querySelector('form[data-form="book"]'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    else if (act === 'cover') lookup(id);
    else if (act === 'plan') planModal(id);
    else if (act === 'modal-close') closeModal();
    else if (act === 'plan-del') { S.program.tracks = S.program.tracks.filter(x => x.id !== 'b' + id); save('program'); rebuild(true); closeModal(); rerender(); toast('Kitap programdan çıkarıldı.'); }
    else if (act === 'del') {
      if (!twoStep(t, 'bk' + id, 'Silinsin mi?')) return;
      S.library.books = books.filter(b => b.id !== id);
      S.program.tracks = S.program.tracks.filter(x => x.id !== 'b' + id);
      save('library'); save('program'); rebuild(true); rerender(); toast('Kitap silindi.');
    }
    else if (act === 'an-close') { ui.analysis = null; rerender(); }
    else if (act === 'vlist') { ui.open[id] = !ui.open[id]; rerender(); }
    else if (act === 'vnext' || act === 'vplay') {
      const v = S.library.videos.find(x => x.id === id);
      if (!v) return;
      const x = act === 'vplay' ? v.videos.find(y => y.v === t.dataset.v) : v.videos.find(y => !S.progress.done['uv:v' + v.id + ':' + y.v]);
      if (x) openPlayer(watchUrl(x.v, v.listId), 'uv:v' + v.id + ':' + x.v, x.title);
    }
    else if (act === 'vtrack') {
      const v = S.library.videos.find(x => x.id === id);
      if (!v) return;
      if (trackOf('v' + id)) { S.program.tracks = S.program.tracks.filter(x => x.id !== 'v' + id); toast('Liste programdan çıkarıldı.'); }
      else { addVideoTrack(v); toast('Liste programa eklendi.'); }
      save('program'); rebuild(true); rerender();
    }
    else if (act === 'vdel') {
      if (!twoStep(t, 'vd' + id, 'Silinsin mi?')) return;
      S.library.videos = S.library.videos.filter(x => x.id !== id);
      S.program.tracks = S.program.tracks.filter(x => x.id !== 'v' + id);
      save('library'); save('program'); rebuild(true); rerender(); toast('Liste silindi.');
    }
    else if (act === 'ready') {
      if (S.program.ready && S.program.ready !== id && !twoStep(t, 'rd' + id, 'Mevcut hazır programın yerine geçsin mi?')) return;
      S.program.template.enabled = false;
      R.apply(S.program, id, { from: S.today, examDate: examDate() });
      save('program'); rebuild(); SH.renderShell(); location.hash = '#hafta';
      toast(R.PROGRAMS[id].name + ' programı ajandana eklendi.');
    }
    else if (act === 'ready-off') {
      if (!twoStep(t, 'rdoff', 'Emin misin?')) return;
      R.remove(S.program); save('program'); rebuild(); SH.renderShell(); SH.route(); toast('Hazır program kaldırıldı. Kendi eklediğin kitap ve videolar duruyor.');
    }
  });
  document.addEventListener('change', async e => {
    const el = e.target;
    if (el.matches('[data-lib-inplan]')) {
      const b = S.library.books.find(x => x.id === el.dataset.libInplan);
      if (b) { b.inPlan = el.checked; save('library'); rebuild(true); toast(el.checked ? 'Günlük soru görevlerinde bu kitap kullanılacak.' : 'Bu kitap günlük soru görevlerinde kullanılmayacak.'); }
    } else if (el.matches('[data-lib-file]')) {
      const b = S.library.books.find(x => x.id === el.dataset.libFile), f = el.files && el.files[0];
      if (!b || !f) return;
      if (f.size > 12e6) return toast('Resim çok büyük.');
      try { b.cover = await resize(await readFile(f), 260); b.coverSource = 'Kendi yüklediğin'; save('library'); rerender(); toast('Kapak güncellendi.'); } catch (err) { toast(err.message); }
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('libModal')) closeModal(); });
})();
