/* Kağıt teması (beyaz, saman, siyah) sayfa çizilmeden önce uygulanır; seçim bu tarayıcıda saklanır. */
(function () {
  var OLD = { light: 'beyaz', dark: 'siyah' };
  try {
    var t = localStorage.getItem('sh-theme') || OLD[localStorage.getItem('yks-theme')] || '';
    if (t !== 'beyaz' && t !== 'saman' && t !== 'siyah') t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'siyah' : 'beyaz';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) { document.documentElement.setAttribute('data-theme', 'beyaz'); }
})();
