/* Görünüm: Gündüz modu (beyaz), Gece modu (siyah) sayfa çizilmeden önce uygulanır; seçim bu tarayıcıda saklanır. */
(function () {
  var OLD = { light: 'beyaz', dark: 'siyah' };
  try {
    var t = localStorage.getItem('sh-theme') || OLD[localStorage.getItem('yks-theme')] || '';
    if (t === 'saman') t = 'beyaz';
    if (t !== 'beyaz' && t !== 'siyah') t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'siyah' : 'beyaz';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) { document.documentElement.setAttribute('data-theme', 'beyaz'); }
})();
