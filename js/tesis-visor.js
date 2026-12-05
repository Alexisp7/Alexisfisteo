// Visor de la tesis: cada capítulo es un PDF que se abre a toda la ventana.
(() => {
  const indice = document.querySelector('.ti');
  if (!indice) return;
  const partes = [...indice.querySelectorAll('a.ti-a')];
  const movil = matchMedia('(pointer:coarse) and (max-width:900px)');
  const v = document.createElement('dialog');
  v.className = 'tv';
  v.setAttribute('aria-label', 'Visor de la tesis');
  v.innerHTML = `
    <header class="tv-barra">
      <button class="tv-cerrar" type="button" aria-label="Volver al índice"><i aria-hidden="true">←</i><span>Índice</span></button>
      <p class="tv-titulo"><b class="tv-n"></b><span class="tv-t"></span></p>
      <nav class="tv-pasos">
        <button class="tv-ant" type="button" aria-label="Capítulo anterior">‹</button>
        <span class="tv-pos"></span>
        <button class="tv-sig" type="button" aria-label="Capítulo siguiente">›</button>
      </nav>
      <a class="tv-bajar" download>Descargar</a>
    </header>
    <iframe class="tv-marco" title="PDF"></iframe>`;
  document.body.append(v);
  const marco = v.querySelector('iframe'), bajar = v.querySelector('.tv-bajar');
  const ant = v.querySelector('.tv-ant'), sig = v.querySelector('.tv-sig');
  let actual = -1, origen = null;
  const abre = (i, pagina) => {
    const a = partes[i];
    actual = i;
    v.querySelector('.tv-n').textContent = a.querySelector('.ti-n').textContent;
    v.querySelector('.tv-t').textContent = a.dataset.ver;
    v.querySelector('.tv-pos').textContent = `${i + 1} / ${partes.length}`;
    ant.disabled = i === 0; sig.disabled = i === partes.length - 1;
    const pdf = a.getAttribute('href');
    bajar.href = pdf;
    marco.title = a.dataset.ver;
    marco.src = `${pdf}#${pagina ? 'page=' + pagina + '&' : ''}view=FitH`;
    if (!v.open) { v.showModal(); document.documentElement.classList.add('tv-abierto'); }
  };
  indice.addEventListener('click', e => {
    const a = e.target.closest('a[href*="arch/tesis/"]');
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (movil.matches) return; // en el teléfono abre el lector del sistema, que ya ocupa toda la pantalla
    e.preventDefault();
    const pdf = a.getAttribute('href').split('#')[0];
    const i = partes.findIndex(p => p.getAttribute('href') === pdf);
    const m = /page=(\d+)/.exec(a.hash);
    origen = a;
    abre(i, m && +m[1]);
  });
  ant.addEventListener('click', () => actual > 0 && abre(actual - 1));
  sig.addEventListener('click', () => actual < partes.length - 1 && abre(actual + 1));
  v.querySelector('.tv-cerrar').addEventListener('click', () => v.close());
  v.addEventListener('close', () => {
    marco.src = 'about:blank';
    document.documentElement.classList.remove('tv-abierto');
    if (origen) origen.focus({ preventScroll: true });
  });
})();
