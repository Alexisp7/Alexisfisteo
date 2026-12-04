// Páginas de la tesis: marca en el índice lateral la sección que se está leyendo.
(function () {
  var enlaces = Array.prototype.slice.call(document.querySelectorAll('.ts-toc a[href^="#"]'));
  if (!enlaces.length || !('IntersectionObserver' in window)) return;
  var mapa = {}, visibles = {};
  enlaces.forEach(function (a) { mapa[decodeURIComponent(a.getAttribute('href').slice(1))] = a; });
  function marca() {
    var mejor = null, y = Infinity;
    Object.keys(visibles).forEach(function (id) { if (visibles[id] < y) { y = visibles[id]; mejor = id; } });
    if (!mejor) return;
    enlaces.forEach(function (a) { a.classList.toggle('on', a === mapa[mejor]); });
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var id = e.target.parentNode.id;
      if (e.isIntersecting) visibles[id] = e.boundingClientRect.top; else delete visibles[id];
    });
    marca();
  }, { rootMargin: '0px 0px -70% 0px' });
  Object.keys(mapa).forEach(function (id) {
    var s = document.getElementById(id), h = s && s.querySelector('h2, h3');
    if (h) io.observe(h);
  });
})();
