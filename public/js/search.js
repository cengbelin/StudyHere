/* StudyHere · Arama: üst şeritteki arama çubuğu ve arama sayfası.
   Video kaynak araması sonraki adımda bağlanacak; şimdilik arama sayfası bunu "yakında" olarak gösterir. */
(function () {
  'use strict';
  const SH = window.SH;
  const { S, esc, ICON } = SH;
  const dec = v => { try { return decodeURIComponent(v || ''); } catch (e) { return ''; } };

  SH.forms.search = async (form, fd) => {
    const q = String(fd.q || '').trim().slice(0, 120);
    S.searchQ = q;
    document.querySelectorAll('.top-search input[name="q"]').forEach(i => { if (i !== form.q) i.value = q; });
    location.hash = '#ara' + (q ? '/' + encodeURIComponent(q) : '');
  };

  function render(v) {
    const q = dec(v.a);
    S.searchQ = q;
    return `<div class="page-head"><div><h1 class="page-title">Video kaynağı ara</h1><div class="sub">Konu, ders ya da hoca adıyla ara.</div></div></div>
      <form class="card search-big" role="search" data-form="search" autocomplete="off">
        <span class="ts-ico" aria-hidden="true">${ICON.search}</span>
        <input type="search" name="q" value="${esc(q)}" maxlength="120" placeholder="ör. türev, paragraf, hücre bölünmesi" aria-label="Video kaynağı ara">
        <button class="btn primary" type="submit">Ara</button>
      </form>
      <section class="card search-soon">
        <span class="ss-pini" aria-hidden="true">${SH.PINI}</span>
        <div><h2>Video araması çok yakında</h2>
          <p>${q ? `“<b>${esc(q)}</b>” için sonuçlar burada listelenecek. ` : ''}StudyHere içinde konu anlatımı ve soru çözümü videolarını aramayı hazırlıyoruz. Şimdilik videolarını <a href="#kaynaklar/videolar">Kaynaklarım › Videolarım</a> bölümüne YouTube bağlantısıyla ekleyebilirsin.</p></div>
      </section>`;
  }
  function mount(el, v) {
    const top = document.querySelector('.top-search input[name="q"]');
    if (top) top.value = dec(v.a);
    if (!v.a) { const i = el.querySelector('.search-big input'); if (i) i.focus(); }
  }
  SH.views.ara = { nav: 'ara', title: 'Video kaynağı ara', render, mount };
})();
