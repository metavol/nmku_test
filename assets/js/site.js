// 金沢大学 核医学  共通スクリプト（メニュー開閉・ヘッダー・スライド・表のはみ出し対策）
(function () {
  var doc = document.documentElement, body = document.body;
  var header = document.querySelector('.site-header');

  // スクロールしたらヘッダーに背景をつける
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // スマホ用メニュー
  var btn = document.querySelector('.menu-btn');
  if (btn) {
    btn.addEventListener('click', function () {
      var open = body.classList.toggle('menu-open');
      btn.setAttribute('aria-expanded', open);
      btn.querySelector('.menu-btn-label').textContent = open ? '閉じる' : 'メニュー';
    });
    document.querySelectorAll('.gnav-toggle').forEach(function (t) {
      t.addEventListener('click', function () {
        t.setAttribute('aria-expanded', t.getAttribute('aria-expanded') !== 'true');
      });
    });
    document.querySelectorAll('.gnav a').forEach(function (a) {
      a.addEventListener('click', function () { body.classList.remove('menu-open'); btn.setAttribute('aria-expanded', false); });
    });
  }

  // トップの写真が複数あるときは自動で切り替える（site.config.json の hero.slides）
  var hero = document.querySelector('.hero');
  if (hero) {
    var slides = hero.querySelectorAll('.hero-slide');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (slides.length > 1 && !reduce) {
      var i = 0;
      setInterval(function () {
        slides[i].classList.remove('is-active');
        i = (i + 1) % slides.length;
        slides[i].classList.add('is-active');
      }, (Number(hero.dataset.seconds) || 7) * 1000);
    }
  }

  // 本文の表はスマホで横スクロールできるように包む
  document.querySelectorAll('.prose table').forEach(function (t) {
    if (t.parentElement.closest('table') || t.parentElement.classList.contains('table-scroll')) return;
    var w = document.createElement('div');
    w.className = 'table-scroll';
    t.parentNode.insertBefore(w, t);
    w.appendChild(t);
    var row = t.querySelector('tr');
    if (row && row.children.length >= 4) t.classList.add('is-wide');   // 列の多い表はスマホで横スクロール
  });
})();
