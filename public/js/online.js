/* StudyHere · Online Ders: öğretmen profilleri, öğretmenin kurduğu öğrenci grupları, Google Meet ile canlı ve özel dersler. */
(function () {
  'use strict';
  const SH = window.SH;
  if (!SH) return;
  const { S, Y, esc, ICON, api, toast, twoStep, showMsg, PINI } = SH;
  const MEET_NEW = 'https://meet.google.com/new';
  const EXAMS = (Y && Y.EXAMS) || {};
  const st = { data: null, loading: false, teacher: {}, tLoading: {} };
  const onView = n => S.view && S.view.name === n;
  const fmtWhen = ms => new Date(ms).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const fmtDay = ms => new Date(ms).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short' });
  const fmtHour = ms => new Date(ms).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
  const live = l => Date.now() >= l.startsAt - 10 * 60e3 && Date.now() <= l.startsAt + l.minutes * 60e3;
  function rel(ms) {
    const m = Math.round((ms - Date.now()) / 60e3);
    if (m <= 0) return 'başladı';
    if (m < 60) return m + ' dk sonra';
    const h = Math.round(m / 60);
    return h < 36 ? h + ' saat sonra' : Math.round(h / 24) + ' gün sonra';
  }
  const ini = (f, l) => ((f || '?')[0] + (l || '')[0]).toLocaleUpperCase('tr');
  const av = (t, cls) => `<span class="avatar ${cls || ''}">${t.avatar ? `<img src="${esc(t.avatar)}" alt="">` : esc(ini(t.firstName, t.lastName))}</span>`;
  const examChips = list => (list || []).map(k => EXAMS[k] ? `<span class="chip">${esc(EXAMS[k].name)}</span>` : '').join('');
  const meetBtn = (url, label, cls) => url
    ? `<a class="btn ${cls || 'primary'}" href="${esc(url)}" target="_blank" rel="noopener">${ICON.video} ${label || 'Derse katıl'}</a>`
    : `<span class="chip" title="Öğretmen Meet bağlantısını ekleyince burada çıkar">Meet bağlantısı bekleniyor</span>`;
  const stat = (n, l) => `<div class="tile"><small>${l}</small><b>${n}</b></div>`;

  async function load(force) {
    if (st.loading) return;
    if (st.data && !force) return;
    st.loading = true;
    try { st.data = await api('GET', '/api/online'); } catch (e) { st.data = { error: e.message }; }
    st.loading = false;
    if (onView('online')) SH.rerender();
  }
  const reload = () => load(true);

  // ---------- parçalar ----------
  function lessonCard(l, teacherSide) {
    const on = live(l);
    return `<article class="ol-lesson${on ? ' live' : ''}">
      <div class="ol-when"><b>${esc(fmtDay(l.startsAt))}</b><span>${esc(fmtHour(l.startsAt))}</span><small>${l.minutes} dk</small></div>
      <div class="ol-body"><div class="ol-top">${on ? '<span class="ol-live">● Şimdi canlı</span>' : `<span class="muted small">${esc(rel(l.startsAt))}</span>`}${l.private ? '<span class="chip">Özel ders</span>' : ''}</div>
        <b>${esc(l.topic || l.group)}</b><small>${esc(l.group)}${l.teacher ? ' · ' + esc(l.teacher.name) : ''} · ${esc(fmtWhen(l.startsAt))}</small></div>
      <div class="ol-act">${meetBtn(l.meetUrl, teacherSide ? 'Dersi başlat' : 'Derse katıl', on ? 'primary' : '')}${teacherSide ? `<button class="btn sm danger" type="button" data-ol="cancel-lesson" data-id="${l.id}">İptal</button>` : ''}</div>
    </article>`;
  }
  function teacherCard(t) {
    return `<article class="ol-teacher">
      ${av(t, 'lg')}
      <div><b>${esc(t.firstName + ' ' + t.lastName)}</b><small>Öğretmen${t.title ? ' · ' + esc(t.title) : ''}</small>
        ${t.subjects ? `<p class="small">${esc(t.subjects)}</p>` : ''}
        <div class="ol-nums"><span><b>${t.students}</b> öğrenci</span><span><b>${t.groups}</b> grup</span><span><b>${t.lessonsDone}</b> ders</span></div>
        <div class="chips">${examChips(t.exams)}${t.experience ? `<span class="chip">${esc(t.experience)}</span>` : ''}${t.open ? '' : '<span class="chip">Şu an yeni öğrenci almıyor</span>'}</div>
        <div class="ol-cta"><a class="btn sm" href="#ogretmen/${esc(t.username)}">Profili gör</a>${t.open && t.username !== S.user.username ? `<a class="btn sm primary" href="#ogretmen/${esc(t.username)}">Özel ders iste</a>` : ''}</div>
      </div></article>`;
  }
  const meetHelp = `<div class="ol-meet">
      <span class="ol-meet-ico">${ICON.video}</span>
      <div><b>Google Meet ile ders</b><p class="small muted">1) “Google Meet’i aç” yeni sekmede toplantı oluşturur. 2) Toplantı bağlantısını kopyala (meet.google.com/abc-defg-hij). 3) Grubuna ya da derse yapıştır; öğrencilerin “Derse katıl” ile girer.</p></div>
      <a class="btn primary" href="${MEET_NEW}" target="_blank" rel="noopener">${ICON.video} Google Meet’i aç</a></div>`;
  const meetField = (id, val, label) => `<div class="field"><label for="${id}">${label || 'Google Meet bağlantısı'}</label><div class="ol-inline"><input id="${id}" name="meetUrl" inputmode="url" placeholder="https://meet.google.com/abc-defg-hij" value="${esc(val || '')}"><a class="btn sm" href="${MEET_NEW}" target="_blank" rel="noopener" title="Yeni Google Meet toplantısı aç">Meet aç</a></div></div>`;

  // ---------- öğrenci: derslerim ----------
  function viewMine(d) {
    const reqs = d.requests.filter(r => r.status === 'pending' || Date.now() - r.createdAt < 14 * 864e5);
    const RS = { pending: 'Bekliyor', accepted: 'Kabul edildi', declined: 'Reddedildi', cancelled: 'İptal edildi' };
    if (!d.lessons.length && !d.groups.length && !reqs.length) {
      return `<section class="ol-empty"><span class="ol-pini">${PINI}</span><div><h2>Henüz bir dersin yok</h2><p class="muted">Öğretmenler sekmesinden bir öğretmenin profiline girip özel ders isteyebilirsin. Öğretmenin seni bir gruba eklediğinde dersler ve “Derse katıl” düğmesi burada görünür.</p><a class="btn primary" href="#online/ogretmenler">${ICON.users} Öğretmenleri gör</a></div></section>`;
    }
    return `<section class="card"><h2>${ICON.cal} Yaklaşan dersler</h2>${d.lessons.length ? `<div class="ol-lessons">${d.lessons.map(l => lessonCard(l)).join('')}</div>` : '<p class="muted">Planlı ders yok. Öğretmenin ders planlayınca burada görünür.</p>'}</section>
      ${d.groups.length ? `<section class="card"><h2>${ICON.users} Gruplarım</h2><div class="ol-groups">${d.groups.map(g => `<article class="ol-group"><div><b>${esc(g.name)}</b>${g.private ? ' <span class="chip">Özel ders</span>' : ''}<small>${g.teacher ? esc(g.teacher.name) + ' · ' : ''}${g.size} öğrenci</small>${g.note ? `<p class="small muted">${esc(g.note)}</p>` : ''}</div><div class="ol-act">${g.meetUrl ? meetBtn(g.meetUrl, 'Grubun Meet odası', '') : ''}${g.teacher ? `<a class="btn sm" href="#ogretmen/${esc(g.teacher.username)}">Öğretmen</a>` : ''}</div></article>`).join('')}</div></section>` : ''}
      ${reqs.length ? `<section class="card"><h2>${ICON.send} Özel ders taleplerim</h2><ul class="rooms">${reqs.map(r => `<li><span><b>${r.teacher ? esc(r.teacher.name) : 'Öğretmen'}</b><small>${esc(RS[r.status] || r.status)}${r.note ? ' · “' + esc(r.note.slice(0, 80)) + '”' : ''}</small></span>${r.status === 'pending' ? `<button class="btn sm" type="button" data-ol="cancel-req" data-id="${r.id}">Geri çek</button>` : ''}</li>`).join('')}</ul></section>` : ''}`;
  }

  // ---------- öğretmenler ----------
  function viewTeachers(d) {
    if (!d.teachers.length) return `<section class="ol-empty"><span class="ol-pini">${PINI}</span><div><h2>Henüz öğretmen yok</h2><p class="muted">Öğretmen hesapları yönetim panelinden “Öğretmen” rolü verilerek açılır. Öğretmenler buraya profilleriyle gelir; öğrenci sayılarını ve bilgilerini burada görürsün.</p></div></section>`;
    return `<div class="ol-teachers">${d.teachers.map(teacherCard).join('')}</div>`;
  }

  // ---------- öğretmen panosu ----------
  function groupCard(g) {
    // Türkiye saatiyle bugün; saat 18:00'i geçtiyse varsayılan tarih yarın
    const trNow = new Date(Date.now() + 3 * 3600e3), today = trNow.toISOString().slice(0, 10);
    const defDay = trNow.getUTCHours() >= 18 ? new Date(trNow.getTime() + 864e5).toISOString().slice(0, 10) : today;
    return `<article class="card ol-gcard">
      <header><div><h2>${esc(g.name)}${g.private ? ' <span class="chip">Özel ders</span>' : ''}</h2><small class="muted">${g.members.length} öğrenci · ${g.lessons.length} planlı ders</small></div>
        <div class="ol-act">${g.meetUrl ? meetBtn(g.meetUrl, 'Meet odasını aç', 'primary') : `<a class="btn" href="${MEET_NEW}" target="_blank" rel="noopener">${ICON.video} Google Meet’i aç</a>`}</div></header>
      ${g.note ? `<p class="small muted">${esc(g.note)}</p>` : ''}
      ${g.meetUrl ? '' : '<p class="msg">Bu grubun Meet bağlantısı yok. Meet’i açıp toplantı bağlantısını aşağıdaki “Grubu düzenle”ye yapıştır; ya da her derse ayrı bağlantı ekle.</p>'}
      <div class="ol-cols">
        <div><h3>Öğrenciler</h3>
          ${g.members.length ? `<ul class="ol-members">${g.members.map(m => `<li><span><b>${esc(m.name)}</b> <small class="muted">@${esc(m.username)}</small></span><button class="x" type="button" data-ol="remove-member" data-g="${g.id}" data-u="${esc(m.username)}" title="Gruptan çıkar" aria-label="${esc(m.name)} gruptan çıkar">×</button></li>`).join('')}</ul>` : '<p class="muted small">Henüz öğrenci yok.</p>'}
          <form class="ol-inline" data-form="olmember"><input type="hidden" name="groupId" value="${g.id}"><input name="username" placeholder="Öğrencinin kullanıcı adı" required aria-label="Öğrencinin kullanıcı adı"><button class="btn sm" type="submit">${ICON.plus} Ekle</button><span class="msg" data-msg hidden></span></form>
        </div>
        <div><h3>Planlı dersler</h3>
          ${g.lessons.length ? `<div class="ol-lessons sm">${g.lessons.map(l => lessonCard(Object.assign({}, l, { group: g.name, private: g.private }), true)).join('')}</div>` : '<p class="muted small">Planlı ders yok.</p>'}
          <details class="ol-plan"${g.lessons.length ? '' : ' open'}><summary>${ICON.cal} Ders planla</summary>
            <form data-form="ollesson"><input type="hidden" name="groupId" value="${g.id}">
              <div class="form-grid">
                <div class="field"><label>Tarih</label><input type="date" name="date" min="${today}" value="${defDay}" required></div>
                <div class="field"><label>Saat</label><input type="time" name="time" value="19:00" required></div>
                <div class="field"><label>Süre</label><select name="minutes"><option value="40">40 dk</option><option value="60" selected>60 dk</option><option value="90">90 dk</option><option value="120">120 dk</option></select></div>
                <div class="field"><label>Tekrar</label><select name="repeat"><option value="1">Tek ders</option><option value="4">4 hafta, her hafta</option><option value="8">8 hafta, her hafta</option><option value="12">12 hafta, her hafta</option></select></div>
              </div>
              <div class="form-grid" style="margin-top:10px"><div class="field"><label>Konu</label><input name="topic" maxlength="120" placeholder="Ör. Türev: maksimum-minimum problemleri"></div>${meetField('lm' + g.id, '', 'Bu derse özel Meet bağlantısı (boşsa grubunki)')}</div>
              <div class="form-actions"><button class="btn primary" type="submit">Dersi ekle</button><span class="msg" data-msg hidden></span></div>
            </form></details>
        </div>
      </div>
      <details class="ol-plan"><summary>${ICON.gear} Grubu düzenle</summary>
        <form data-form="olgroup"><input type="hidden" name="id" value="${g.id}"><div class="form-grid"><div class="field"><label>Grup adı</label><input name="name" required maxlength="60" value="${esc(g.name)}"></div>${meetField('gm' + g.id, g.meetUrl)}</div>
          <div class="field" style="margin-top:10px"><label>Not</label><input name="note" maxlength="300" value="${esc(g.note || '')}" placeholder="Ör. Her salı 19:00, AYT matematik"></div>
          <div class="form-actions"><button class="btn primary" type="submit">Kaydet</button><button class="btn danger" type="button" data-ol="close-group" data-id="${g.id}">Grubu kapat</button><span class="msg" data-msg hidden></span></div></form>
      </details>
    </article>`;
  }
  function viewTeach(d) {
    const T = d.teach, p = T.profile || {}, info = T.info || {};
    const planned = T.groups.reduce((a, g) => a + g.lessons.length, 0);
    return `<div class="tiles">${stat(p.students || 0, 'Öğrenci')}${stat(T.groups.length, 'Açık grup')}${stat(planned, 'Planlı ders')}${stat(T.requests.length, 'Bekleyen talep')}</div>
      ${meetHelp}
      ${T.requests.length ? `<section class="card"><h2>${ICON.send} Özel ders talepleri</h2><div class="adm-list">${T.requests.map(r => `<div class="adm-row"><div><b>${esc(r.student.name)}</b> <small class="muted">@${esc(r.student.username)}</small>${r.note ? `<p class="bio">“${esc(r.note)}”</p>` : ''}</div><button class="btn sm primary" type="button" data-ol="answer" data-v="accept" data-id="${r.id}">Kabul et (özel grup aç)</button><button class="btn sm danger" type="button" data-ol="answer" data-v="decline" data-id="${r.id}">Reddet</button></div>`).join('')}</div></section>` : ''}
      <form class="card ol-new" data-form="olgroup"><h2>${ICON.plus} Yeni grup oluştur</h2><p class="hint">Öğrencilerini gruba kullanıcı adıyla eklersin; dersleri planlar, Meet bağlantısını paylaşırsın.</p>
        <div class="form-grid"><div class="field"><label for="ng-n">Grup adı</label><input id="ng-n" name="name" required maxlength="60" placeholder="Ör. 12. sınıf AYT Matematik"></div>${meetField('ng-m', '')}</div>
        <div class="field" style="margin-top:10px"><label for="ng-t">Not</label><input id="ng-t" name="note" maxlength="300" placeholder="Ör. Haftada 2 ders, salı ve perşembe 19:00"></div>
        <div class="form-actions"><button class="btn primary" type="submit">Grubu oluştur</button><span class="msg" data-msg hidden></span></div></form>
      ${T.groups.map(groupCard).join('') || '<p class="muted">Henüz grubun yok. Yukarıdan ilk grubunu oluştur.</p>'}
      <form class="card" data-form="olprofile"><h2>${ICON.user} Öğretmen profilim</h2><p class="hint">Öğrenciler Öğretmenler sekmesinde ve profil sayfanda bu bilgileri, öğrenci ve grup sayını görür. <a href="#ogretmen/${esc(S.user.username)}">Profilimi gör</a></p>
        <div class="form-grid">
          <div class="field"><label>Unvan</label><input name="title" maxlength="80" value="${esc(info.title || '')}" placeholder="Ör. Matematik öğretmeni"></div>
          <div class="field"><label>Dersler</label><input name="subjects" maxlength="200" value="${esc(info.subjects || '')}" placeholder="Ör. TYT-AYT Matematik, Geometri"></div>
          <div class="field"><label>Deneyim</label><input name="experience" maxlength="60" value="${esc(info.experience || '')}" placeholder="Ör. 8 yıl"></div>
          <div class="field"><label>Okul / kurum</label><input name="school" maxlength="100" value="${esc(info.school || '')}"></div>
          <div class="field"><label>Şehir</label><input name="city" maxlength="60" value="${esc(info.city || '')}"></div>
          <div class="field"><label>Uygun saatler</label><input name="hours" maxlength="120" value="${esc(info.hours || '')}" placeholder="Ör. Hafta içi 18:00–22:00"></div>
        </div>
        <div class="lbl" style="margin-top:10px">Hazırladığı sınavlar</div>
        <div class="wdpick">${Object.entries(EXAMS).map(([k, e]) => `<label><input type="checkbox" name="exams" value="${k}"${(info.exams || []).includes(k) ? ' checked' : ''}><span>${esc(e.name)}</span></label>`).join('')}</div>
        <div class="field" style="margin-top:10px"><label>Hakkımda</label><textarea name="bio" maxlength="1500" placeholder="Öğretim yaklaşımın, öğrencilerinin başarıları…">${esc(info.bio || '')}</textarea></div>
        <label class="tog" style="margin-top:8px"><input type="checkbox" name="open"${info.open === false ? '' : ' checked'}> Yeni özel ders taleplerine açığım</label>
        <div class="form-actions"><button class="btn primary" type="submit">Profili kaydet</button><span class="msg" data-msg hidden></span></div></form>`;
  }

  SH.views.online = {
    nav: 'online', title: 'Online Ders',
    render(v) {
      const head = `<div class="page-head"><div><h1 class="page-title">Online Ders</h1><div class="sub">Öğretmenlerinle Google Meet üzerinden canlı grup dersleri ve özel dersler.</div></div></div>`;
      const d = st.data;
      if (!d) return head + '<p class="muted">Yükleniyor…</p>';
      if (d.error) return head + `<p class="msg err">${esc(d.error)}</p>`;
      const teacher = d.role === 'teacher' && d.teach;
      const tabs = (teacher ? [['panel', 'Öğretmen panelim', ICON.shield]] : []).concat([['derslerim', 'Derslerim', ICON.cal], ['ogretmenler', 'Öğretmenler', ICON.users]]);
      let tab = v && v.a;
      if (!tabs.some(x => x[0] === tab)) tab = teacher ? 'panel' : (d.lessons.length || d.groups.length ? 'derslerim' : 'ogretmenler');
      const nav = `<nav class="tabs" aria-label="Online Ders">${tabs.map(([k, l, ic]) => `<a href="#online/${k}"${k === tab ? ' aria-current="page"' : ''}>${ic} ${l}${k === 'derslerim' && d.lessons.some(live) ? ' <span class="ol-dot" title="Şu an canlı ders var"></span>' : ''}</a>`).join('')}</nav>`;
      const body = tab === 'panel' ? viewTeach(d) : tab === 'derslerim' ? viewMine(d) : viewTeachers(d);
      return head + nav + body;
    },
    mount() { load(); },
    unmount() { st.data = null; },
  };

  // ---------- öğretmen profil sayfası ----------
  SH.views.ogretmen = {
    nav: 'online', title: 'Öğretmen',
    render(v) {
      const u = v && v.a, r = st.teacher[u];
      const back = '<p><a class="btn sm" href="#online/ogretmenler">← Öğretmenler</a></p>';
      if (!r) return back + '<p class="muted">Yükleniyor…</p>';
      if (r.error) return back + `<p class="msg err">${esc(r.error)}</p>`;
      const t = r.teacher;
      const RS = { pending: 'Talebin öğretmene iletildi, yanıt bekleniyor.', accepted: 'Talebin kabul edildi; dersler “Derslerim”de.', declined: 'Önceki talebin reddedildi. Yeni bir not ile tekrar isteyebilirsin.', cancelled: '' };
      const req = r.request && RS[r.request.status] ? `<p class="msg${r.request.status === 'accepted' ? ' ok' : ''}">${RS[r.request.status]}</p>` : '';
      const form = r.mine ? `<p class="muted">Bu senin profilin. Bilgilerini Online Ders › Öğretmen panelim’den düzenlersin.</p>`
        : !t.open ? '<p class="msg">Bu öğretmen şu an yeni özel ders almıyor.</p>'
        : (r.request && r.request.status === 'pending') ? req
        : `${req}<form data-form="olreq"><input type="hidden" name="teacher" value="${esc(t.username)}"><div class="field"><label for="rq-n">Öğretmene notun</label><textarea id="rq-n" name="note" maxlength="500" placeholder="Ör. AYT matematikte türev ve integralde zorlanıyorum; haftada 2 ders, akşam 19:00 sonrası uygunum."></textarea></div>
            <div class="form-actions"><button class="btn primary" type="submit">${ICON.send} Özel ders iste</button><span class="msg" data-msg hidden></span></div></form>`;
      return back + `<section class="ol-hero">
          ${av(t, 'xl')}
          <div><small>Öğretmen${t.title ? ' · ' + esc(t.title) : ''}</small><h1>${esc(t.firstName + ' ' + t.lastName)}</h1>
            <p>${[t.school, t.city].filter(Boolean).map(esc).join(' · ')}</p>
            <div class="chips">${examChips(t.exams)}${t.experience ? `<span class="chip">${esc(t.experience)} deneyim</span>` : ''}${r.isStudent ? '<span class="chip on">Öğretmenin</span>' : ''}</div></div>
          <div class="ol-hero-nums"><div><b>${t.students}</b><small>öğrenci</small></div><div><b>${t.groups}</b><small>grup</small></div><div><b>${t.lessonsDone}</b><small>verilen ders</small></div></div>
        </section>
        <div class="grid2">
          <section class="card"><h2>${ICON.user} Hakkında</h2>${t.subjects ? `<p><b>Dersler:</b> ${esc(t.subjects)}</p>` : ''}${t.hours ? `<p><b>Uygun saatler:</b> ${esc(t.hours)}</p>` : ''}${t.bio ? `<p class="bio">${esc(t.bio)}</p>` : '<p class="muted">Öğretmen henüz kendini tanıtan bir yazı eklemedi.</p>'}</section>
          <section class="card"><h2>${ICON.video} Özel ders</h2><p class="muted small">Talebin kabul edilince öğretmen seninle özel bir grup açar, dersleri planlar; dersler Google Meet’te yapılır ve “Derslerim”de “Derse katıl” düğmesi çıkar.</p>${form}</section>
        </div>`;
    },
    mount(el, v) {
      const u = v && v.a;
      if (!u || st.tLoading[u]) return;
      st.tLoading[u] = true;
      api('GET', '/api/teachers/' + encodeURIComponent(u)).then(r => { st.teacher[u] = r; }, e => { st.teacher[u] = { error: e.message }; })
        .then(() => { st.tLoading[u] = false; if (onView('ogretmen')) SH.rerender(); });
    },
    unmount() { st.teacher = {}; },
  };

  // ---------- formlar ----------
  SH.forms.olgroup = async (form, fd) => {
    try { await api('POST', '/api/online/group', { id: fd.id ? Number(fd.id) : undefined, name: fd.name, note: fd.note, meetUrl: fd.meetUrl }); toast(fd.id ? 'Grup kaydedildi.' : 'Grup oluşturuldu. Şimdi öğrencilerini ekle.'); reload(); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };
  SH.forms.olmember = async (form, fd) => {
    try { const r = await api('POST', '/api/online/member', { groupId: Number(fd.groupId), username: fd.username, action: 'add' }); toast(r.member.name + ' gruba eklendi.'); reload(); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };
  SH.forms.ollesson = async (form, fd) => {
    try { await api('POST', '/api/online/lesson', Object.assign({}, fd, { groupId: Number(fd.groupId), minutes: Number(fd.minutes), repeat: Number(fd.repeat) })); toast(Number(fd.repeat) > 1 ? fd.repeat + ' ders planlandı.' : 'Ders planlandı.'); reload(); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };
  SH.forms.olprofile = async (form, fd) => {
    const exams = [...form.querySelectorAll('input[name="exams"]:checked')].map(x => x.value);
    try { await api('PUT', '/api/online/profile', { title: fd.title, subjects: fd.subjects, experience: fd.experience, school: fd.school, city: fd.city, hours: fd.hours, bio: fd.bio, exams, open: !!form.querySelector('input[name="open"]:checked') }); showMsg(form, 'Profil kaydedildi.', 'ok'); setTimeout(reload, 700); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };
  SH.forms.olreq = async (form, fd) => {
    try { await api('POST', '/api/online/request', { teacher: fd.teacher, note: fd.note }); toast('Talebin öğretmene iletildi.'); delete st.teacher[fd.teacher]; st.data = null; SH.views.ogretmen.mount(null, { a: fd.teacher }); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-ol]');
    if (!t) return;
    const a = t.dataset.ol, id = Number(t.dataset.id);
    try {
      if (a === 'answer') { await api('POST', '/api/online/request/answer', { id, action: t.dataset.v }); toast(t.dataset.v === 'accept' ? 'Talep kabul edildi; öğrenciyle özel grup açıldı.' : 'Talep reddedildi.'); reload(); }
      else if (a === 'cancel-req') { await api('POST', '/api/online/request/cancel', { id }); reload(); }
      else if (a === 'remove-member') { if (!twoStep(t, 'rm' + t.dataset.g + t.dataset.u, '?')) return; await api('POST', '/api/online/member', { groupId: Number(t.dataset.g), username: t.dataset.u, action: 'remove' }); reload(); }
      else if (a === 'cancel-lesson') { if (!twoStep(t, 'cl' + id, 'Emin misin?')) return; await api('POST', '/api/online/lesson/cancel', { id }); toast('Ders iptal edildi.'); reload(); }
      else if (a === 'close-group') { if (!twoStep(t, 'cg' + id, 'Emin misin? Tekrar tıkla')) return; await api('POST', '/api/online/group/close', { id }); toast('Grup kapatıldı.'); reload(); }
    } catch (err) { toast(err.message); }
  });
  // Canlı ders rozeti ve "x dk sonra" yazıları dakikada bir tazelenir
  // (yarım doldurulmuş bir form varsa dokunulmaz; açık paneller açık kalır)
  const dirty = () => [...document.querySelectorAll('main input, main textarea, main select')].some(el =>
    el.type === 'checkbox' || el.type === 'radio' ? el.checked !== el.defaultChecked
      : el.tagName === 'SELECT' ? [...el.options].some(o => o.selected !== o.defaultSelected) : el.value !== el.defaultValue);
  setInterval(() => {
    if (!onView('online') || !st.data || document.activeElement.matches('input, textarea, select') || dirty()) return;
    const open = [...document.querySelectorAll('details.ol-plan')].map(d => d.open);
    SH.rerender();
    document.querySelectorAll('details.ol-plan').forEach((d, i) => { if (open[i] != null) d.open = open[i]; });
  }, 60e3);
})();
