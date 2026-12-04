/* StudyHere+ · paketler, koç (uzman danışman / derece öğrencisi) sayfaları, öğrencilerim, yönetim paneli ve profil kartları. */
(function () {
  'use strict';
  const SH = window.SH;
  const { S, Y, dt, esc, ICON, api, toast, twoStep, showMsg, fmtMin, ROLE_LABEL } = SH;
  const PKG = {
    counselor: { name: 'Uzman Danışman', tag: 'Paket 1', cls: 'mat', price: 2499, lead: 'Uzman danışman hocan programını hazırlar ve takip eder.',
      items: ['Alanına, hedefine ve okul saatlerine göre kişisel program', 'Hocan hesabına erişir: programı, saatleri ve görevleri uzaktan düzenler', 'Deneme netlerini ve analizlerini düzenli takip', 'Kitaplığına göre kaynak ve konu planı', 'Kendi profil sayfası olan, seçebileceğin hocalar'] },
    mentor: { name: 'Derece Öğrencisi', tag: 'Paket 2', cls: 'den', price: 1499, lead: 'Derece yapmış bir öğrenci programını kendi tecrübesiyle hazırlar.',
      items: ['Derece öğrencisinin kendi uyguladığı yöntemlerle kişisel program', 'Hesabına erişip programını ve kaynaklarını günceller', 'Haftalık takip: biten konular, çözülen sorular, denemeler', 'Motivasyon ve sınav stratejisi desteği', 'Profilinden üniversitesini ve derecesini görebilirsin'] },
    ai: { name: 'Yapay Zekâ Asistanı', tag: 'Paket 3', cls: 'geo', price: 299, lead: 'Pini programını kurar, takip eder, istediğin an değiştirir.',
      items: ['Sohbetle kişisel program: “3 ayda AYT matematiği bitir”', 'Programı istediğin an değiştirir: “haftaya 2 deneme ekle”', 'Kitaplığındaki kitaplara ve video listelerine göre plan', 'Hocalardan konu videosu önerileri', '7/24 yanında'] },
  };
  const FREE = ['Günlük, haftalık ve aylık ajanda', 'Kitaplığım ve Videolarım', 'Hazır programlar (LGS, YKS, YDS, ALES, KPSS)', 'Deneme analizleri ve grafikler', 'Odak zamanlayıcısı ve çalışma odası', 'Her şeyi kendin kontrol eder, düzenlersin'];
  // Tahmini ücret tarifesi (TL, KDV dahil). Şimdilik ödeme alınmıyor; fiyatlar temsilîdir. Yıllık = 10 aylık ücret (2 ay hediye).
  const YEAR_MONTHS = 10;
  const PERIOD = { monthly: 'Aylık', yearly: 'Yıllık' };
  const tl = n => Math.round(n).toLocaleString('tr-TR') + ' ₺';
  const priceOf = (P, per) => per === 'yearly' ? P.price * YEAR_MONTHS : P.price;
  function priceBox(P, per) {
    if (per === 'yearly') return `<div class="price"><div><b>${tl(priceOf(P, 'yearly'))}</b><span>/yıl</span></div><small>Ayda yaklaşık ${tl(priceOf(P, 'yearly') / 12)} · ${tl(P.price * 12 - priceOf(P, 'yearly'))} tasarruf</small></div>`;
    return `<div class="price"><div><b>${tl(P.price)}</b><span>/ay</span></div><small>Yıllıkta ${tl(priceOf(P, 'yearly'))} (2 ay hediye)</small></div>`;
  }
  const isCoach = () => S.role === 'counselor' || S.role === 'mentor';
  const fmtTs = ts => ts ? dt.fmtDate(new Date(ts + 3 * 3600e3).toISOString().slice(0, 10)) : '';
  const ago = ts => { if (!ts) return 'hiç'; const m = Math.round((Date.now() - ts) / 60e3); return m < 2 ? 'az önce' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.round(m / 60) + ' saat önce' : Math.round(m / 1440) + ' gün önce'; };
  const ini = (f, l) => ((f || '?')[0] + (l || '')[0]).toLocaleUpperCase('tr');
  const av = (o, cls) => `<span class="avatar ${cls || ''}">${o.avatar ? `<img src="${esc(o.avatar)}" alt="">` : esc(ini(o.firstName, o.lastName))}</span>`;
  const st = { plus: null, students: null, coach: {}, admin: null, loading: {}, period: 'monthly' };
  const onView = n => S.view && S.view.name === n;
  async function load(key, url, view, assign) {
    if (st.loading[key]) return;
    st.loading[key] = true;
    try { assign(await api('GET', url)); } catch (e) { assign({ error: e.message }); }
    st.loading[key] = false;
    if (onView(view)) SH.rerender();
  }

  // ---------- koç kartı ----------
  function coachCard(c, opts) {
    opts = opts || {};
    return `<article class="coach c-${c.role === 'mentor' ? 'den' : 'mat'}">
      ${av(c, 'lg')}
      <div><b>${esc(c.firstName + ' ' + c.lastName)}</b><small>${esc(ROLE_LABEL[c.role] || '')}${c.title ? ' · ' + esc(c.title) : ''}</small>
        <p class="muted">${[c.university, c.department].filter(Boolean).map(esc).join(' · ')}${c.rank ? ` · <b>${esc(c.rank)}</b>` : ''}</p>
        ${c.subjects ? `<p class="small">${esc(c.subjects)}</p>` : ''}
        ${opts.bio && c.bio ? `<p class="bio">${esc(c.bio)}</p>` : ''}
        <div class="chips">${c.experience ? `<span class="chip">${esc(c.experience)}</span>` : ''}${c.students != null ? `<span class="chip">${c.students} öğrenci</span>` : ''}<a class="chip" href="#koc/${esc(c.username)}">Profili gör</a>${opts.pick ? `<button class="chip on" type="button" data-plus="pick" data-u="${esc(c.username)}" data-p="${esc(c.role)}">Bu ${c.role === 'mentor' ? 'öğrenciyi' : 'hocayı'} seç</button>` : ''}</div>
      </div></article>`;
  }

  // ---------- StudyHere+ sayfası ----------
  function viewPlus() {
    if (S.remote) return '<p class="muted">Paketler öğrencinin kendi hesabından yönetilir.</p>';
    if (!st.plus) return '<p class="muted">Yükleniyor…</p>';
    if (st.plus.error) return `<p class="msg err">${esc(st.plus.error)}</p>`;
    const p = st.plus, sub = p.sub, req = p.request;
    const wish = st.wish || (req && req.package) || '';
    const coaches = p.coaches || [];
    const status = sub ? `<section class="card plus-status c-${PKG[sub.package].cls}"><h2>${ICON.crown} Aktif paketin: ${esc(PKG[sub.package].name)}${PERIOD[sub.period] ? ` <span class="chip">${PERIOD[sub.period]}</span>` : ''}</h2>
        <p class="muted">${sub.startedAt ? fmtTs(sub.startedAt) + ' tarihinden beri' : ''}${sub.endsAt ? ' · ' + fmtTs(sub.endsAt) + ' tarihine kadar' : ''}</p>
        ${sub.coach ? coachCard(sub.coach, { bio: true }) : sub.package === 'ai' ? '<p>Sağ alttaki <b>Pini</b> balonundan programını kurdurabilir ve değiştirebilirsin.</p>' : '<p class="muted">Koçun atanıyor.</p>'}
        <div class="form-actions"><button class="btn danger" type="button" data-plus="cancel" data-id="${sub.id}">Paketi iptal et</button></div></section>`
      : req ? `<section class="card plus-status"><h2>${ICON.clock} Başvurun inceleniyor: ${esc(PKG[req.package].name)}</h2><p class="muted">${fmtTs(req.createdAt)} tarihinde ${PERIOD[req.period] ? PERIOD[req.period].toLocaleLowerCase('tr') + ' abonelik için ' : ''}başvurdun.${req.wish ? ' Seçtiğin koç: <b>' + esc(req.wish.firstName + ' ' + req.wish.lastName) + '</b>.' : ''} Onaylandığında paketin açılır ve koçun programına erişebilir.</p>
        <div class="form-actions"><button class="btn danger" type="button" data-plus="cancel" data-id="${req.id}">Başvuruyu geri çek</button></div></section>` : '';
    const per = st.period;
    const card = (k, P) => `<article class="card pkg c-${P.cls}${sub && sub.package === k ? ' active' : ''}"><span class="tag">${P.tag}</span><h2>${esc(P.name)}</h2>${priceBox(P, per)}<p>${esc(P.lead)}</p><ul>${P.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="form-actions">${sub && sub.package === k ? '<span class="chip on">Aktif</span>' : req && req.package === k ? '<span class="chip">Başvuru beklemede</span>' : `<button class="btn ${k === 'ai' ? 'blue' : 'primary'}" type="button" data-plus="choose" data-p="${k}">Başvur</button>`}</div></article>`;
    const form = wish && !(sub && sub.package === wish) ? `<form class="card plus-form" data-form="plusreq" id="plusForm"><h2>${ICON.crown} ${esc(PKG[wish].name)} paketine başvur</h2>
        <input type="hidden" name="package" value="${wish}">
        <div class="lbl">Abonelik dönemi</div>
        <div class="per-pick">${['monthly', 'yearly'].map(k => `<label><input type="radio" name="period" value="${k}"${(req && req.package === wish && req.period ? req.period : per) === k ? ' checked' : ''}><span><b>${PERIOD[k]}</b> · ${tl(priceOf(PKG[wish], k))}${k === 'yearly' ? ' /yıl' : ' /ay'}</span></label>`).join('')}</div>
        ${wish !== 'ai' ? `<div class="field"><label for="plC">${wish === 'mentor' ? 'Derece öğrencisi' : 'Danışman'} (isteğe bağlı)</label><select id="plC" name="coach"><option value="">Bana uygun olanı siz seçin</option>${coaches.filter(c => c.role === wish).map(c => `<option value="${esc(c.username)}"${st.wishCoach === c.username ? ' selected' : ''}>${esc(c.firstName + ' ' + c.lastName)}${c.title ? ' · ' + esc(c.title) : ''}</option>`).join('')}</select></div>` : ''}
        <div class="field"><label for="plN">Kendinden kısaca bahset</label><textarea id="plN" name="note" maxlength="600" placeholder="ör. 12. sınıfım, sayısal, hedefim ilk 10 bin. Okuldan sonra 17:00–22:00 çalışabiliyorum.">${esc((req && req.package === wish && req.note) || '')}</textarea></div>
        <p class="hint">Başvurun site yöneticisine iletilir. Onaylandığında paketin açılır${wish !== 'ai' ? '; koçun profilin, programın, kitaplığın ve deneme sonuçlarına erişir, programını uzaktan düzenleyebilir' : ''}. Paketi istediğin an iptal edebilirsin. <b>Şimdilik ödeme alınmıyor;</b> fiyatlar tahminî ve temsilîdir.</p>
        <p class="msg" data-msg hidden></p>
        <div class="form-actions"><button class="btn primary" type="submit">Başvuruyu gönder</button><button class="btn ghost" type="button" data-plus="choose" data-p="">Vazgeç</button></div></form>` : '';
    const byRole = r => coaches.filter(c => c.role === r);
    return `${status}
      <div class="per-bar"><div class="per-tog" role="group" aria-label="Ödeme dönemi">${['monthly', 'yearly'].map(k => `<button type="button" data-plus="period" data-v="${k}" aria-pressed="${per === k}">${PERIOD[k]}${k === 'yearly' ? ' <em>2 ay hediye</em>' : ''}</button>`).join('')}</div><p class="muted small">Tahminî ücret tarifesi (KDV dahil). <b>Şu an ödeme alınmıyor;</b> fiyatlar temsilîdir, başvurun onaylanınca paket ücretsiz açılır.</p></div>
      <div class="pkg-grid">
        <article class="card pkg free${!sub ? ' active' : ''}"><span class="tag">Ücretsiz</span><h2>Destek paketi</h2><div class="price"><div><b>0 ₺</b><span>/her zaman</span></div><small>Kredi kartı gerekmez</small></div><p>Ajandanı ve kaynaklarını kendin yönetirsin.</p><ul>${FREE.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="form-actions">${!sub ? '<span class="chip on">Şu an kullanıyorsun</span>' : ''}</div></article>
        ${Object.entries(PKG).map(([k, P]) => card(k, P)).join('')}
      </div>
      ${form}
      ${byRole('counselor').length ? `<section class="coach-list"><h2 class="sec-title">${ICON.crown} Uzman danışmanlarımız</h2><div class="coaches">${byRole('counselor').map(c => coachCard(c, { pick: !sub || sub.package !== 'counselor' })).join('')}</div></section>` : ''}
      ${byRole('mentor').length ? `<section class="coach-list"><h2 class="sec-title">${ICON.target} Derece öğrencilerimiz</h2><div class="coaches">${byRole('mentor').map(c => coachCard(c, { pick: !sub || sub.package !== 'mentor' })).join('')}</div></section>` : ''}`;
  }
  SH.views.plus = {
    nav: 'plus', title: 'StudyHere+',
    render() {
      return `<section class="plus-hero"><div><h1>StudyHere<b>+</b></h1><p>Programını bir uzman danışman, bir derece öğrencisi ya da yapay zekâ senin için hazırlasın ve takip etsin.</p></div></section>${viewPlus()}`;
    },
    mount() { if (!st.plus && !S.remote) load('plus', '/api/plus', 'plus', r => { st.plus = r; }); },
  };
  SH.forms.plusreq = async (form, fd) => {
    try { await api('POST', '/api/plus/request', { package: fd.package, coach: fd.coach || '', note: fd.note || '', period: fd.period === 'yearly' ? 'yearly' : 'monthly' }); st.wish = ''; st.wishCoach = ''; st.plus = null; toast('Başvurun alındı. Onaylandığında paketin açılacak.'); SH.rerender(); SH.views.plus.mount(); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };

  // ---------- Öğrencilerim (koç) ----------
  SH.views.ogrencilerim = {
    nav: 'ogrencilerim', title: 'Öğrencilerim',
    render() {
      const head = `<div class="page-head"><div><h1 class="page-title">Öğrencilerim</h1><div class="sub">${esc(ROLE_LABEL[S.role] || '')} hesabı · öğrencilerinin programını açıp uzaktan düzenleyebilirsin.</div></div><div class="day-nav"><a class="btn sm" href="#koc/${esc(S.user.username)}">${ICON.user} Koç profilim</a></div></div>`;
      if (!isCoach() && !S.isAdmin) return head + '<p class="muted">Bu sayfa uzman danışman ve derece öğrencisi hesapları içindir.</p>';
      const r = st.students;
      if (!r) return head + '<p class="muted">Yükleniyor…</p>';
      if (r.error) return head + `<p class="msg err">${esc(r.error)}</p>`;
      const list = r.students || [];
      return head + `<div class="tiles"><div class="tile c-mat"><small>Öğrenci</small><b>${list.length}</b></div><div class="tile c-den"><small>Son 24 saatte aktif</small><b>${list.filter(s => Date.now() - s.lastActive < 864e5).length}</b></div></div>
        ${list.length ? `<div class="students">${list.map(s => `<article class="card student">
          <header>${av(s, 'lg')}<div><b>${esc(s.firstName + ' ' + s.lastName)}</b><small>@${esc(s.username)} · ${esc(s.field || 'Alan yok')}${s.grade ? ' · ' + esc(s.grade) : ''}</small></div></header>
          <dl class="dl"><dt>Hedef</dt><dd>${esc([s.university, s.department].filter(Boolean).join(' · ') || '—')}</dd><dt>Okul</dt><dd>${esc([s.school, s.city].filter(Boolean).join(', ') || '—')}</dd>
            <dt>Paket</dt><dd>${esc((PKG[s.package] || {}).name || s.package)} · ${fmtTs(s.startedAt)}’ten beri</dd><dt>Son etkinlik</dt><dd>${ago(s.lastActive)}</dd><dt>Denemeler</dt><dd>${s.exams.tyt} TYT · ${s.exams.ayt} AYT</dd></dl>
          ${s.note ? `<p class="bio">“${esc(s.note)}”</p>` : ''}
          <div class="form-actions"><button class="btn primary" type="button" data-plus="open" data-id="${s.id}">${ICON.cal} Programını aç ve düzenle</button></div></article>`).join('')}</div>`
        : '<section class="card"><p class="muted">Henüz sana atanmış öğrenci yok. Öğrenciler StudyHere+ sayfasından seni seçip başvurduğunda ve yönetici onayladığında burada görünür.</p></section>'}`;
    },
    mount() { if (!st.students) load('students', '/api/coach/students', 'ogrencilerim', r => { st.students = r; }); },
    unmount() { st.students = null; },
  };

  // ---------- koç profili ----------
  SH.views.koc = {
    nav: '', title: 'Koç profili',
    render(v) {
      const u = v.a || S.user.username, r = st.coach[u];
      if (!r) return '<p class="muted">Yükleniyor…</p>';
      if (r.error) return `<div class="page-head"><div><h1 class="page-title">Koç profili</h1></div></div><p class="msg err">${esc(r.error)}</p>`;
      const c = r.coach;
      const edit = r.mine ? `<form class="card" data-form="coachprof"><h2>${ICON.pen} Profilini düzenle</h2><p class="hint">Öğrenciler StudyHere+ sayfasında bu bilgileri görür ve seni seçebilir.</p>
        <div class="form-grid">
          <div class="field"><label for="cpT">Unvan</label><input id="cpT" name="title" maxlength="80" value="${esc(c.title)}" placeholder="${c.role === 'mentor' ? 'ör. YKS 2025 Türkiye 312.' : 'ör. Rehber öğretmen, 12 yıl'}"></div>
          <div class="field"><label for="cpU">Üniversite</label><input id="cpU" name="university" maxlength="100" value="${esc(c.university)}"></div>
          <div class="field"><label for="cpD">Bölüm</label><input id="cpD" name="department" maxlength="100" value="${esc(c.department)}"></div>
          <div class="field"><label for="cpR">Derece / sıralama</label><input id="cpR" name="rank" maxlength="60" value="${esc(c.rank)}" placeholder="ör. SAY 312."></div>
          <div class="field"><label for="cpX">Deneyim</label><input id="cpX" name="experience" maxlength="60" value="${esc(c.experience)}" placeholder="ör. 40+ öğrenci"></div>
          <div class="field"><label for="cpC">Şehir</label><input id="cpC" name="city" maxlength="60" value="${esc(c.city)}"></div>
        </div>
        <div class="field"><label for="cpS">Uzman olduğun dersler</label><input id="cpS" name="subjects" maxlength="200" value="${esc(c.subjects)}" placeholder="ör. AYT Matematik, Fizik, program planlama"></div>
        <div class="field"><label for="cpB">Hakkında</label><textarea id="cpB" name="bio" maxlength="1200">${esc(c.bio)}</textarea></div>
        <label class="tog"><input type="checkbox" name="open" ${c.open ? 'checked' : ''}> Yeni öğrenci kabul ediyorum (StudyHere+ sayfasında görün)</label>
        <p class="msg" data-msg hidden></p><div class="form-actions"><button class="btn primary" type="submit">Kaydet</button><a class="btn ghost" href="#ogrencilerim">Öğrencilerim</a></div></form>` : '';
      return `<section class="coach-hero c-${c.role === 'mentor' ? 'den' : 'mat'}">${av(c, 'xl')}<div><small>${esc(ROLE_LABEL[c.role])}</small><h1>${esc(c.firstName + ' ' + c.lastName)}</h1><p>${esc(c.title || '')}</p>
          <div class="chips">${c.university ? `<span class="chip">${esc(c.university)}</span>` : ''}${c.department ? `<span class="chip">${esc(c.department)}</span>` : ''}${c.rank ? `<span class="chip on">${esc(c.rank)}</span>` : ''}${c.students != null ? `<span class="chip">${c.students} öğrenci</span>` : ''}</div></div></section>
        <div class="grid2"><section class="card"><h2>Hakkında</h2><p>${c.bio ? esc(c.bio).replace(/\n/g, '<br>') : '<span class="muted">Henüz bir şey yazılmadı.</span>'}</p>${c.subjects ? `<p class="muted">Dersler: ${esc(c.subjects)}</p>` : ''}${c.experience ? `<p class="muted">Deneyim: ${esc(c.experience)}</p>` : ''}</section>
        <section class="card"><h2>${ICON.crown} ${r.mine ? 'Öğrencilerin' : 'Birlikte çalış'}</h2>${r.mine ? `<p>Şu an <b>${c.students}</b> öğrencin var.</p><a class="btn primary" href="#ogrencilerim">${ICON.users} Öğrencilerim</a>` : `<p class="muted">${esc(c.firstName)} ile çalışmak için StudyHere+ sayfasından ${c.role === 'mentor' ? 'Derece Öğrencisi' : 'Uzman Danışman'} paketine başvurup onu seçebilirsin.</p><a class="btn primary" href="#plus">StudyHere+</a>`}</section></div>
        ${edit}`;
    },
    mount(el, v) { const u = v.a || S.user.username; if (!st.coach[u]) load('coach' + u, '/api/coaches/' + encodeURIComponent(u), 'koc', r => { st.coach[u] = r; }); },
    unmount() { st.coach = {}; },
  };
  SH.forms.coachprof = async (form, fd) => {
    try { const r = await api('PUT', '/api/coach/profile', Object.assign({}, fd, { open: !!form.elements.open.checked })); st.coach[S.user.username] = { coach: r.me, mine: true }; toast('Profilin kaydedildi.'); SH.rerender(); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };

  // ---------- Yönetim paneli ----------
  const pkgSel = (name, cur) => `<select name="${name}" class="inp">${Object.entries(PKG).map(([k, P]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(P.name)}</option>`).join('')}</select>`;
  const coachSel = (a, role, cur) => `<select name="coach" class="inp"><option value="">${role === 'ai' ? '—' : 'Koç seç'}</option>${a.coaches.filter(c => !role || c.role === role).map(c => `<option value="${esc(c.username)}"${c.username === cur ? ' selected' : ''}>${esc(c.name)} (${esc(ROLE_LABEL[c.role])}, ${c.students})</option>`).join('')}</select>`;
  const who = u => `<b>${esc(u.name)}</b> <small class="muted">@${esc(u.username)}</small>`;
  SH.views.yonetim = {
    nav: 'yonetim', title: 'Yönetim',
    render() {
      const head = `<div class="page-head"><div><h1 class="page-title">Yönetim paneli</h1><div class="sub">Kullanıcı atamaları: paket başvuruları, roller, aktif paketler ve çalışma odası bildirimleri.</div></div><div class="day-nav"><a class="btn sm" href="/admin/eposta">${ICON.send} E-posta ayarları</a></div></div>`;
      if (!S.isAdmin) return head + '<p class="muted">Yetkin yok.</p>';
      const a = st.admin;
      if (!a) return head + '<p class="muted">Yükleniyor…</p>';
      if (a.error) return head + `<p class="msg err">${esc(a.error)}</p>`;
      return head + `<div class="tiles"><div class="tile c-mat"><small>Üye</small><b>${a.counts.users}</b></div><div class="tile c-den"><small>Bekleyen başvuru</small><b>${a.counts.pending}</b></div><div class="tile c-geo"><small>Aktif paket</small><b>${a.counts.active}</b></div><div class="tile c-bio"><small>Açık bildirim</small><b>${a.counts.reports}</b></div></div>
        <p class="msg">Ödeme sistemi henüz bağlı değil: ödemeyi aldıktan sonra başvuruyu buradan onaylarsın. Onaylanan pakette koç, öğrencinin hesabına erişir.</p>
        <section class="card"><h2>${ICON.clock} Bekleyen başvurular</h2>${a.requests.length ? `<div class="adm-list">${a.requests.map(r => `<form class="adm-row" data-form="admreq"><input type="hidden" name="id" value="${r.id}">
            <div>${who(r.user)}<small>${esc(PKG[r.package].name)}${PERIOD[r.period] ? ' · ' + PERIOD[r.period] + ' (' + tl(priceOf(PKG[r.package], r.period)) + ')' : ''} · ${fmtTs(r.createdAt)}${r.wish ? ' · seçtiği koç: ' + esc(r.wish.name) : ''}</small>${r.note ? `<p class="bio">“${esc(r.note)}”</p>` : ''}</div>
            ${r.package !== 'ai' ? coachSel(a, r.package, r.wish && r.wish.username) : ''}<select name="months" class="inp" aria-label="Süre">${[['1', '1 ay'], ['3', '3 ay'], ['6', '6 ay'], ['12', '12 ay'], ['0', 'Süresiz']].map(([v, l]) => `<option value="${v}"${v === (r.period === 'yearly' ? '12' : '1') ? ' selected' : ''}>${l}</option>`).join('')}</select>
            <button class="btn sm primary" type="submit" name="action" value="approve">Onayla</button><button class="btn sm danger" type="button" data-plus="reject" data-id="${r.id}">Reddet</button></form>`).join('')}</div>` : '<p class="muted">Bekleyen başvuru yok.</p>'}</section>
        <section class="card"><h2>${ICON.crown} Aktif paketler</h2>${a.subs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Öğrenci</th><th>Paket</th><th>Koç</th><th>Bitiş</th><th></th></tr></thead><tbody>${a.subs.map(s => `<tr><td>${who(s.user)}</td><td>${esc(PKG[s.package].name)}${PERIOD[s.period] ? ` <small class="muted">· ${PERIOD[s.period]}</small>` : ''}</td><td>${s.coach ? esc(s.coach.name) : '—'}</td><td>${s.endsAt ? fmtTs(s.endsAt) : 'Süresiz'}</td><td><button class="btn sm" type="button" data-plus="adm-open" data-id="${s.user.id}">Hesabı aç</button> <button class="btn sm danger" type="button" data-plus="end" data-id="${s.id}">Bitir</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aktif paket yok.</p>'}</section>
        <div class="grid2">
          <form class="card" data-form="admrole"><h2>${ICON.shield} Rol ver</h2><p class="hint">Öğretmen, uzman danışman ve derece öğrencisi hesapları önce normal üye olarak kayıt olur; sonra buradan rol verilir. Öğretmenler Online Ders sayfasında grup kurup ders açar.</p>
            <div class="form-grid"><div class="field"><label for="arU">Kullanıcı adı</label><input id="arU" name="username" required list="admUsers"></div><div class="field"><label for="arR">Rol</label><select id="arR" name="role"><option value="teacher">Öğretmen (Online Ders)</option><option value="counselor">Uzman danışman</option><option value="mentor">Derece öğrencisi</option><option value="student">Öğrenci (rolü kaldır)</option></select></div></div>
            <p class="msg" data-msg hidden></p><div class="form-actions"><button class="btn primary" type="submit">Kaydet</button></div></form>
          <form class="card" data-form="admgrant"><h2>${ICON.plus} Paket tanımla</h2><p class="hint">Başvuru olmadan doğrudan paket aç (ör. ödemesi alınmış öğrenci).</p>
            <div class="form-grid"><div class="field"><label for="agU">Kullanıcı adı</label><input id="agU" name="username" required list="admUsers"></div><div class="field"><label>Paket</label>${pkgSel('package', 'counselor')}</div><div class="field"><label>Koç</label>${coachSel(a, '', '')}</div><div class="field"><label>Süre</label><select name="months" class="inp"><option value="1">1 ay</option><option value="3">3 ay</option><option value="6">6 ay</option><option value="12">12 ay</option><option value="0">Süresiz</option></select></div></div>
            <p class="msg" data-msg hidden></p><div class="form-actions"><button class="btn primary" type="submit">Paketi aç</button></div></form>
        </div>
        <datalist id="admUsers">${a.users.map(u => `<option value="${esc(u.username)}">${esc(u.name)}</option>`).join('')}</datalist>
        <section class="card"><h2>${ICON.users} Koçlar</h2>${a.coaches.length ? `<ul class="rooms">${a.coaches.map(c => `<li><span>${who(c)}<small>${esc(ROLE_LABEL[c.role])} · ${c.students} öğrenci</small></span><a class="btn sm" href="#koc/${esc(c.username)}">Profil</a></li>`).join('')}</ul>` : '<p class="muted">Henüz koç yok. Yukarıdan rol ver.</p>'}</section>
        <section class="card"><h2>${ICON.shield} Çalışma odası bildirimleri</h2>${a.reports.length ? `<div class="adm-list">${a.reports.map(r => `<div class="adm-row"><div><small>${fmtTs(r.createdAt)} · oda: ${esc(r.room ? r.room.topic : '?')} · bildiren: ${esc(r.reporter.name)}</small>
            ${r.message ? `<p><b>${esc(r.message.author.name)}:</b> ${esc(r.message.body || '')}${r.message.image ? `<br><img class="rep-img" src="${esc(r.message.image)}" alt="Bildirilen fotoğraf">` : ''}${r.message.kind === 'removed' ? ' <i>(kaldırıldı)</i>' : ''}</p>` : ''}</div>
            <button class="btn sm danger" type="button" data-plus="rep-remove" data-id="${r.id}">Mesajı kaldır</button><button class="btn sm" type="button" data-plus="rep-close" data-id="${r.id}">Sorun yok</button></div>`).join('')}</div>` : '<p class="muted">Açık bildirim yok.</p>'}</section>
        <form class="card" data-form="password"><h2>${ICON.shield} Yönetici şifresi</h2><p class="hint">Demo/yönetici hesabının şifresini buradan değiştir (en az 8 karakter).</p>
          <div class="form-grid"><div class="field"><label for="apw-c">Mevcut şifre</label><input id="apw-c" type="password" name="current" autocomplete="current-password" required></div><div class="field"><label for="apw-n">Yeni şifre</label><input id="apw-n" type="password" name="next" autocomplete="new-password" minlength="8" required></div></div>
          <div class="form-actions"><button class="btn primary" type="submit">Şifreyi değiştir</button><span class="msg" data-msg hidden></span></div></form>
        <section class="card"><h2>Son üyeler</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ad</th><th>Kullanıcı adı</th><th>Rol</th><th>Kayıt</th></tr></thead><tbody>${a.users.slice(0, 60).map(u => `<tr><td>${esc(u.name)}</td><td>@${esc(u.username)}</td><td>${esc(ROLE_LABEL[u.role] || u.role)}</td><td>${fmtTs(u.createdAt)}</td></tr>`).join('')}</tbody></table></div></section>`;
    },
    mount() { if (!st.admin && S.isAdmin) load('admin', '/api/admin/overview', 'yonetim', r => { st.admin = r; }); },
    unmount() { st.admin = null; },
  };
  const reloadAdmin = () => { st.admin = null; SH.views.yonetim.mount(); };
  SH.forms.admreq = async (form, fd) => {
    try { await api('POST', '/api/admin/request', { id: Number(fd.id), action: 'approve', coach: fd.coach || '', months: Number(fd.months) }); toast('Başvuru onaylandı, paket açıldı.'); reloadAdmin(); }
    catch (e) { toast(e.message); }
  };
  SH.forms.admrole = async (form, fd) => {
    try { await api('POST', '/api/admin/role', fd); showMsg(form, 'Rol kaydedildi.', 'ok'); setTimeout(reloadAdmin, 600); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };
  SH.forms.admgrant = async (form, fd) => {
    try { await api('POST', '/api/admin/grant', Object.assign({}, fd, { months: Number(fd.months) })); showMsg(form, 'Paket açıldı.', 'ok'); setTimeout(reloadAdmin, 600); }
    catch (e) { showMsg(form, e.message, 'err'); }
  };

  // ---------- profil kartları ----------
  function streak() {
    if (!S.plan) return 0;
    let n = 0;
    for (let d = S.today; ; d = dt.addDays(d, -1)) {
      const day = SH.planDay(d);
      const s = day ? Y.dayStats(day, S.progress, SH.speed()) : null;
      const active = (s && (s.done > 0 || s.solved > 0)) || ((S.progress.focus || {})[d] > 0) || (S.progress.extra[d] || []).some(x => S.progress.done[x.key]);
      if (!active) { if (d === S.today) continue; break; }
      n++;
      if (n > 400) break;
    }
    return n;
  }
  SH.profileCards.push(() => {
    const mon = dt.mondayOf(S.today);
    let wkSolved = 0, wkDone = 0, wkFocus = 0;
    for (let i = 0; i < 7; i++) { const d = dt.addDays(mon, i), day = SH.planDay(d); if (day) { const s = Y.dayStats(day, S.progress, SH.speed()); wkSolved += s.solved; wkDone += s.done; } wkFocus += (S.progress.focus || {})[d] || 0; }
    const vids = S.library.videos.reduce((a, e) => a + e.videos.filter(x => S.progress.done['uv:v' + e.id + ':' + x.v]).length, 0);
    const sub = S.sub;
    const touch = S.coachTouch;
    const plusCard = S.remote ? '' : sub ? `<div class="card c-${PKG[sub.package].cls}"><h2><span class="ico">${ICON.crown}</span>StudyHere+ · ${esc(PKG[sub.package].name)}</h2>
        ${sub.coach ? coachCard(sub.coach) : '<p>Programını <b>Pini</b> ile kurup değiştirebilirsin.</p>'}
        ${touch ? `<p class="hint" style="margin:8px 0 0">${esc(touch.by)} programını ${ago(touch.at)} güncelledi.</p>` : ''}
        <div class="form-actions"><a class="btn sm" href="#plus">Paketim</a></div></div>`
      : isCoach() ? `<div class="card c-den"><h2><span class="ico">${ICON.crown}</span>${esc(ROLE_LABEL[S.role])} hesabı</h2><p class="muted">Öğrencilerinin programlarını açıp düzenleyebilir, profilini güncelleyebilirsin.</p><div class="form-actions"><a class="btn primary sm" href="#ogrencilerim">${ICON.users} Öğrencilerim</a><a class="btn sm" href="#koc/${esc(S.user.username)}">Koç profilim</a></div></div>`
      : `<div class="card c-den"><h2><span class="ico">${ICON.crown}</span>StudyHere+</h2><p class="muted">Programını bir uzman danışman, bir derece öğrencisi ya da yapay zekâ hazırlasın ve takip etsin.</p><div class="form-actions"><a class="btn primary sm" href="#plus">Paketlere bak</a></div></div>`;
    return `<div class="grid2" style="margin-bottom:14px">
      <div class="card c-mat"><h2><span class="ico">${ICON.chart}</span>Bu hafta</h2>
        <div class="tiles mini-tiles"><div class="tile c-mat"><small>Çözülen soru</small><b>${wkSolved}</b></div><div class="tile c-geo"><small>Biten görev</small><b>${wkDone}</b></div><div class="tile c-den"><small>Odak</small><b>${fmtMin(wkFocus)}</b></div><div class="tile c-bio"><small>Seri</small><b>${streak()} gün</b></div></div>
        <p class="hint" style="margin:0">Kitaplığında ${S.library.books.length} kitap, ${S.library.videos.length} video listesi var; ${vids} video izledin. <a href="#kaynaklar">Kaynaklarım</a> · <a href="#odak">Odak</a></p></div>
      ${plusCard}</div>`;
  });

  // ---------- olaylar ----------
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-plus]');
    if (!t) return;
    const a = t.dataset.plus, id = Number(t.dataset.id);
    try {
      if (a === 'period') { st.period = t.dataset.v === 'yearly' ? 'yearly' : 'monthly'; SH.rerender(); return; }
      if (a === 'choose') { st.wish = t.dataset.p; st.wishCoach = ''; SH.rerender(); const f = document.getElementById('plusForm'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (a === 'pick') { st.wish = t.dataset.p; st.wishCoach = t.dataset.u; SH.rerender(); const f = document.getElementById('plusForm'); if (f) f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (a === 'cancel') {
        if (!twoStep(t, 'pc' + id, 'Emin misin? Tekrar tıkla')) return;
        await api('POST', '/api/plus/cancel', { id });
        const me = await api('GET', '/api/me'); S.sub = me.sub || null; S.aiAllowed = !!me.aiAllowed; S.coachTouch = me.coachTouch || null;
        st.plus = null; toast('İptal edildi.'); SH.renderShell(); SH.route();
      }
      else if (a === 'open' || a === 'adm-open') {
        t.disabled = true;
        const r = await api('GET', '/api/coach/students/' + id);
        SH.enterRemote(r.student, r.data);
      }
      else if (a === 'reject') { if (!twoStep(t, 'rj' + id, 'Emin misin?')) return; await api('POST', '/api/admin/request', { id, action: 'reject' }); toast('Başvuru reddedildi.'); reloadAdmin(); }
      else if (a === 'end') { if (!twoStep(t, 'en' + id, 'Emin misin?')) return; await api('POST', '/api/admin/sub', { id, action: 'end' }); toast('Paket bitirildi.'); reloadAdmin(); }
      else if (a === 'rep-remove' || a === 'rep-close') { await api('POST', '/api/admin/report', { id, action: a === 'rep-remove' ? 'remove' : 'close' }); toast(a === 'rep-remove' ? 'Mesaj kaldırıldı.' : 'Bildirim kapatıldı.'); reloadAdmin(); }
    } catch (err) { toast(err.message); t.disabled = false; }
  });
})();
