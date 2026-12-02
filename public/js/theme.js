/* Tema (gündüz/gece) sayfa çizilmeden önce uygulanır; seçim bu tarayıcıda saklanır. */
(function () {
  try {
    var t = localStorage.getItem('yks-theme');
    if (t !== 'light' && t !== 'dark') t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) { document.documentElement.setAttribute('data-theme', 'light'); }
})();
