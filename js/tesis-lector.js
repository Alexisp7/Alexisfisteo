// Lector de la tesis: el PDF se dibuja con pdf.js como hojas blancas, una debajo de otra,
// con las secciones a la izquierda y las subsecciones de la sección actual a la derecha.
(() => {
  const raiz = document.querySelector('.lt[data-manifiesto]');
  if (!raiz) return;
  const base = new URL('.', document.baseURI);
  const url = p => new URL(p, base).href;

  const izq = raiz.querySelector('.lt-izq');
  const col = raiz.querySelector('.lt-hojas');
  const der = raiz.querySelector('.lt-der');
  const html = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content; };

  fetch(url(raiz.dataset.manifiesto)).then(r => r.json()).then(M => arma(M));

  // altura de la barra del sitio si queda fija arriba
  let arriba = 24;
  const barra = document.querySelector('body > header.header');
  if (barra && /fixed|sticky/.test(getComputedStyle(barra).position)) arriba = barra.offsetHeight + 20;
  raiz.style.setProperty('--lt-arriba', arriba + 'px');

  function arma(M) {
    const W = M.ancho, H = M.alto;
    // ---------- hojas (con su alto ya conocido: la página aparece completa antes de dibujarse)
    const hojas = M.hojas.map(([pag, top, bot, orig], i) => {
      const el = document.createElement('div');
      el.className = 'lt-hoja';
      if (top < H - 1) el.classList.add('corte-arriba');
      if (bot > 1) el.classList.add('corte-abajo');
      const prev = M.hojas[i - 1];
      if (prev && prev[0] === pag) { el.classList.add('sigue'); col.lastElementChild.classList.add('parte'); }
      el.dataset.pag = orig;
      col.append(el);
      return { el, pag, top, bot, hecho: 0, lienzo: null };
    });
    let s = 1; // px por punto PDF
    const mide = () => {
      s = col.clientWidth / W;
      hojas.forEach(h => { h.el.style.height = ((h.top - h.bot) * s).toFixed(2) + 'px'; });
    };
    mide();

    // ---------- índice izquierdo (secciones) y derecho (subsecciones)
    const secs = M.secciones.filter(x => x.d);
    izq.append(html('<p class="lt-k">Secciones</p>'));
    const ol = document.createElement('ol');
    M.secciones.forEach(x => {
      if (x.grupo) { ol.append(html(`<li class="lt-grupo">${x.grupo}</li>`)); return; }
      ol.append(html(`<li><a href="#${x.d}" data-d="${x.d}"><b>${x.n}</b><span>${x.t.replace('Antescedentes', 'Antecedentes')}</span></a></li>`));
    });
    izq.append(ol);
    const enlIzq = [...izq.querySelectorAll('a')];

    // ---------- posiciones
    const posDe = d => {
      const v = M.dests[d];
      if (!v) return null;
      const [pag, y] = v;
      const h = hojas.find(h => h.pag === pag && y <= h.top + 8 && y >= h.bot - 1) || hojas.find(h => h.pag === pag);
      if (!h) return null;
      return h.el.offsetTop + Math.max(0, (h.top - y) * s);
    };
    const ir = (d, suave = true) => {
      const y = posDe(d);
      if (y == null) return false;
      const yDoc = col.getBoundingClientRect().top + scrollY + y - arriba;
      scrollTo({ top: yDoc, behavior: suave && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
      history.replaceState(null, '', '#' + d);
      return true;
    };
    raiz.addEventListener('click', e => {
      const a = e.target.closest('a[data-d]');
      if (!a) return;
      e.preventDefault();
      ir(a.dataset.d);
    });

    // ---------- seguimiento de la lectura
    let marcas = [], actual = -1, sub = -1;
    const recalcula = () => {
      marcas = secs.map(x => ({ y: posDe(x.d) ?? 0, subs: x.sub.map(e => ({ ...e, y: posDe(e.d) ?? 0 })) }));
    };
    const pintaDer = i => {
      const x = secs[i];
      der.textContent = '';
      der.append(html(`<p class="lt-k">En esta sección</p><p class="lt-actual"><b>${x.n}</b> ${x.t}</p>`));
      if (!x.sub.length) return;
      const o = document.createElement('ol');
      x.sub.forEach(e => o.append(html(`<li class="k${e.k}"><a href="#${e.d}" data-d="${e.d}">${e.n ? `<b>${e.n}</b>` : ''}<span>${e.t}</span></a></li>`)));
      der.append(o);
    };
    const sigue = () => {
      const y = scrollY - (col.getBoundingClientRect().top + scrollY) + innerHeight * 0.3;
      let i = 0;
      marcas.forEach((m, k) => { if (m.y <= y) i = k; });
      if (i !== actual) {
        actual = i; sub = -2;
        enlIzq.forEach((a, k) => a.toggleAttribute('aria-current', k === i));
        if (izq.scrollWidth > izq.clientWidth + 4 && enlIzq[i]) izq.scrollTo({ left: enlIzq[i].offsetLeft - 12, behavior: 'smooth' });
        pintaDer(i);
      }
      let j = -1;
      (marcas[i]?.subs || []).forEach((m, k) => { if (m.y <= y) j = k; });
      if (j !== sub) {
        sub = j;
        der.querySelectorAll('a').forEach((a, k) => a.toggleAttribute('aria-current', k === j));
        const a = der.querySelectorAll('a')[j];
        if (a) {
          const r = a.getBoundingClientRect(), R = der.getBoundingClientRect();
          if (r.top < R.top + 60 || r.bottom > R.bottom - 20) der.scrollTo({ top: a.offsetTop - der.clientHeight / 3 });
        }
      }
    };
    let pend = 0;
    addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; sigue(); }); }, { passive: true });

    // ---------- pdf.js
    let pdf = null, lib = null;
    const cola = new Set();
    let ocupado = false;
    const visibles = new Set();
    const io = new IntersectionObserver(ents => {
      ents.forEach(en => {
        const h = hojas[+en.target.dataset.i];
        if (en.isIntersecting) { visibles.add(h); cola.add(h); } else { visibles.delete(h); suelta(h); }
      });
      bombea();
    }, { rootMargin: '1400px 0px' });
    hojas.forEach((h, i) => { h.el.dataset.i = i; io.observe(h.el); });

    const suelta = h => {
      if (!h.lienzo) return;
      h.el.replaceChildren(); h.lienzo = null; h.hecho = 0;
    };
    const centro = h => Math.abs(h.el.getBoundingClientRect().top + h.el.offsetHeight / 2 - innerHeight / 2);
    async function bombea() {
      if (ocupado || !pdf) return;
      const lista = [...cola].filter(h => visibles.has(h) && h.hecho !== s);
      cola.clear();
      if (!lista.length) return;
      lista.sort((a, b) => centro(a) - centro(b));
      ocupado = true;
      try {
        for (const h of lista) if (visibles.has(h) && h.hecho !== s) await dibuja(h);
      } finally { ocupado = false; }
      if (cola.size) bombea();
    }

    async function dibuja(h) {
      const esc = s, dpr = Math.min(window.devicePixelRatio || 1, 3);
      const page = await pdf.getPage(h.pag);
      const vp = page.getViewport({ scale: esc * dpr });
      const cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const ancho = W * esc, alto = H * esc, dy = -(H - h.top) * esc;
      const capa = document.createElement('div');
      capa.className = 'lt-pag';
      capa.style.cssText = `width:${ancho}px;height:${alto}px;transform:translateY(${dy}px)`;
      cv.style.cssText = `width:${ancho}px;height:${alto}px`;
      capa.append(cv);
      await page.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: vp, background: '#fff' }).promise;
      if (!visibles.has(h) || esc !== s) return;
      // texto seleccionable
      const vpc = page.getViewport({ scale: esc });
      const tl = document.createElement('div');
      tl.className = 'textLayer';
      tl.style.setProperty('--total-scale-factor', esc);
      capa.append(tl);
      try { await new lib.TextLayer({ textContentSource: page.streamTextContent(), container: tl, viewport: vpc }).render(); } catch (e) {}
      // enlaces
      const anot = await page.getAnnotations({ intent: 'display' });
      for (const a of anot) {
        if (a.subtype !== 'Link') continue;
        let destino = null;
        if (typeof a.dest === 'string' && M.dests[a.dest]) destino = a.dest;
        if (!destino && !a.url) continue;
        const [x1, y1, x2, y2] = a.rect;
        const el = document.createElement('a');
        el.className = 'lt-enlace';
        el.style.cssText = `left:${x1 * esc}px;top:${(H - y2) * esc}px;width:${(x2 - x1) * esc}px;height:${(y2 - y1) * esc}px`;
        if (destino) { el.href = '#' + destino; el.dataset.d = destino; }
        else { el.href = a.url; el.target = '_blank'; el.rel = 'noopener'; }
        capa.append(el);
      }
      h.el.replaceChildren(capa);
      h.lienzo = cv; h.hecho = esc;
      requestAnimationFrame(() => capa.classList.add('lista'));
    }

    import(url('js/pdfjs/pdf.min.mjs')).then(async m => {
      lib = m;
      m.GlobalWorkerOptions.workerSrc = url('js/pdfjs/pdf.worker.min.mjs');
      pdf = await m.getDocument({ url: url(M.pdf), disableAutoFetch: false }).promise;
      bombea();
    });

    // ---------- tamaño
    let ancho = col.clientWidth;
    new ResizeObserver(() => {
      if (Math.abs(col.clientWidth - ancho) < 1) return;
      ancho = col.clientWidth;
      const ref = marcaLectura();
      mide(); recalcula();
      hojas.forEach(h => { if (visibles.has(h)) cola.add(h); });
      vuelve(ref);
      bombea();
    }).observe(col);
    // conserva el punto de lectura al cambiar de tamaño
    const marcaLectura = () => {
      const y = scrollY - (col.getBoundingClientRect().top + scrollY);
      const h = hojas.find(h => h.el.offsetTop + h.el.offsetHeight > y);
      return h ? { h, f: (y - h.el.offsetTop) / h.el.offsetHeight } : null;
    };
    const vuelve = ref => {
      if (!ref || scrollY < col.getBoundingClientRect().top + scrollY) return;
      scrollTo({ top: col.getBoundingClientRect().top + scrollY + ref.h.el.offsetTop + ref.f * ref.h.el.offsetHeight, behavior: 'auto' });
    };

    recalcula(); sigue();
    const d = decodeURIComponent(location.hash.slice(1));
    if (d && M.dests[d]) requestAnimationFrame(() => ir(d, false));
  }
})();
