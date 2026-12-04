(() => {
  const raiz = document.querySelector('.ap');
  if (!raiz) return;

  // Pestañas (tareas / apuntes de clase)
  raiz.querySelectorAll('.ap-pestanas').forEach(barra => {
    const tabs = [...barra.querySelectorAll('[role="tab"]')];
    const elegir = t => {
      tabs.forEach(x => {
        const on = x === t;
        x.setAttribute('aria-selected', on);
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => elegir(t));
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length];
        n.focus(); elegir(n);
      });
    });
  });

  // Índice: marca la subsección visible
  const enlaces = [...raiz.querySelectorAll('.ap-indice a')];
  if ('IntersectionObserver' in window && enlaces.length) {
    const io = new IntersectionObserver(ents => {
      ents.forEach(en => {
        if (!en.isIntersecting) return;
        enlaces.forEach(a => a.setAttribute('aria-current', a.hash === '#' + en.target.id));
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    raiz.querySelectorAll('.ap-sub').forEach(s => io.observe(s));
  }

  // Vista previa de la primera página al pasar el cursor
  const vista = raiz.querySelector('.ap-vista');
  const img = vista.querySelector('img');
  const fino = matchMedia('(hover:hover) and (pointer:fine)');
  let actual = null, x = 0, y = 0, raf = 0;
  const mover = () => {
    raf = 0;
    const w = vista.offsetWidth, h = vista.offsetHeight;
    let px = x + 28, py = y - h / 2;
    if (px + w > innerWidth - 16) px = x - w - 28;
    py = Math.max(16, Math.min(py, innerHeight - h - 16));
    vista.style.transform = `translate3d(${px}px,${py}px,0)`;
  };
  raiz.querySelectorAll('.ap-fila').forEach(f => {
    f.addEventListener('pointerenter', e => {
      if (!fino.matches) return;
      actual = f;
      img.onload = () => {
        if (actual !== f) return;
        vista.classList.toggle('horizontal', img.naturalWidth > img.naturalHeight);
        mover(); vista.classList.add('on');
      };
      x = e.clientX; y = e.clientY;
      img.src = f.dataset.vista;
      if (img.complete && img.naturalWidth) img.onload();
    });
    f.addEventListener('pointermove', e => {
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(mover);
    });
    f.addEventListener('pointerleave', () => {
      if (actual === f) { actual = null; vista.classList.remove('on'); }
    });
  });

  // Visor PDF
  const visor = raiz.querySelector('.ap-visor');
  if (!visor || !visor.showModal) return;
  const marco = visor.querySelector('iframe');
  const titulo = visor.querySelector('h2');
  const nueva = visor.querySelector('.ap-visor-nueva');
  const bajar = visor.querySelector('.ap-visor-bajar');
  const movil = matchMedia('(max-width:640px), (pointer:coarse)');
  let origen = null;
  raiz.querySelectorAll('.ap-ver').forEach(a => {
    a.addEventListener('click', e => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (movil.matches) return; // en el teléfono se abre el visor del sistema
      e.preventDefault();
      origen = a;
      vista.classList.remove('on');
      titulo.textContent = a.dataset.ver;
      marco.title = a.dataset.ver;
      nueva.href = bajar.href = a.href;
      marco.src = a.getAttribute('href') + '#view=FitH';
      visor.showModal();
      document.documentElement.classList.add('ap-abierto');
    });
  });
  visor.querySelector('.ap-visor-cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
  visor.addEventListener('close', () => {
    marco.src = 'about:blank';
    document.documentElement.classList.remove('ap-abierto');
    if (origen) origen.focus();
  });
})();
