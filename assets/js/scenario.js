/* =========================================================================
   TINGALFA · scenario.js  (v2)
   Escenario de 8 etapas: puente grúa, cubas, crisol, centrífuga y capas Fe–Zn.
   Solo transform/opacity. Respeta prefers-reduced-motion.
   ========================================================================= */
(function () {
  'use strict';

  var root = document.getElementById('recorrido');
  if (!root) return;

  var svg = document.getElementById('scene');
  var crane = document.getElementById('g-crane');
  var hook = document.getElementById('g-hook');
  var halo = document.getElementById('zinc-halo');
  var centrifuge = document.getElementById('centrifuge');
  var stations = Array.prototype.slice.call(root.querySelectorAll('[data-station]'));
  var buttons = Array.prototype.slice.call(root.querySelectorAll('.stage-btn'));
  var viewer = document.getElementById('layers');
  var nameEl = document.getElementById('sc-name');
  var idxEl = document.getElementById('sc-idx');
  var liveEl = document.getElementById('sc-live');
  var playBtn = document.getElementById('sc-play');
  var prevBtn = document.getElementById('sc-prev');
  var nextBtn = document.getElementById('sc-next');

  // El paso a paso corre con el visor 3D: este esquema queda solo de reserva.
  if (!svg || !playBtn || document.getElementById('sc-panel-3d')) return;
  var modeBtns = Array.prototype.slice.call(root.querySelectorAll('button[data-mode]'));

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stage = 0;
  var mode = 'estructural';
  var playing = false;
  var timer = null;
  var manualUntil = 0;

  // Posición del puente grúa y descenso del gancho por etapa
  var SHOTS = [
    { x: 78, y: 16 },
    { x: 190, y: 128 },
    { x: 300, y: 128 },
    { x: 408, y: 128 },
    { x: 512, y: 42 },
    { x: 648, y: 136 },
    { x: 786, y: 58 },
    { x: 890, y: 40 }
  ];

  var NAMES = buttons.map(function (b) {
    return b.getAttribute('data-name') || '';
  });

  function setStage(i, opts) {
    opts = opts || {};
    if (i < 0) i = 0;
    if (i > buttons.length - 1) i = buttons.length - 1;
    stage = i;

    buttons.forEach(function (b, j) {
      if (j === i) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    stations.forEach(function (s, j) {
      if (j === i) s.classList.add('is-active');
      else s.classList.remove('is-active');
    });

    if (crane && hook) {
      // En movimiento reducido no hay viaje animado: la grúa salta a la estación
      // (posición instantánea) para que el esquema siga siendo legible.
      crane.style.transform = 'translate3d(' + SHOTS[i].x + 'px,0,0)';
      hook.style.transform = 'translate3d(0,' + SHOTS[i].y + 'px,0)';
    }
    if (halo) halo.style.opacity = i === 5 ? '1' : '0';
    if (svg) svg.classList.toggle('is-zinc', i === 5);
    if (centrifuge) {
      var spinning = i === 6 && mode === 'roscada';
      centrifuge.classList.toggle('is-spinning', spinning);
    }
    if (viewer) viewer.classList.toggle('is-active', i === 5);

    if (nameEl) nameEl.textContent = NAMES[i] || '';    if (idxEl) idxEl.textContent = '0' + (i + 1);
    if (liveEl) {
      liveEl.textContent = 'Etapa 0' + (i + 1) + ' de 0' + buttons.length + ' — ' + (NAMES[i] || '');
    }

    // El modo cambia el texto de la etapa 07
    var stage7 = buttons[6];
    if (stage7) {
      var d = stage7.querySelector('.d');
      if (d) {
        d.textContent = mode === 'roscada'
          ? 'En cestas metálicas, la pieza se centrifuga inmediatamente después de extraerla del baño: se quita el exceso de zinc y quedan roscas limpias y espesor uniforme.'
          : 'En piezas estructurales no se centrifuga: se extrae, se deja escurrir el exceso de zinc y se controla que no queden acumulaciones.';
      }
    }
    // En móvil el plano se desplaza solo para mostrar la estación activa
    var scroller = root.querySelector('.sc-scroll');
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 8) {
      var target = SHOTS[i].x - scroller.clientWidth / 2;
      scroller.scrollLeft = Math.max(0, Math.min(target, scroller.scrollWidth - scroller.clientWidth));
    }

    if (opts.focus) buttons[i].focus();
  }

  /* ---------- Modo de pieza ---------- */
  function setMode(next) {
    mode = next;
    if (svg) svg.setAttribute('data-mode', mode);
    modeBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false');
    });
    setStage(stage);
  }
  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });

  /* ---------- Transporte ---------- */
  function play() {
    if (playing) return;
    playing = true;
    // Si el escenario no está a la vista, lo llevamos al centro para que se vea
    var panel = root.querySelector('.sc-panel');
    if (panel) {
      var r = panel.getBoundingClientRect();
      if (r.top < 60 || r.top > window.innerHeight - 200) {
        var top = r.top + window.scrollY - 90;
        window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.setAttribute('aria-label', 'Pausar recorrido');
      playBtn.textContent = 'Pausar';
    }
    timer = window.setInterval(function () {
      setStage(stage + 1 >= buttons.length ? 0 : stage + 1);
    }, 2500);
  }
  function pause() {
    playing = false;
    if (timer) { window.clearInterval(timer); timer = null; }
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.setAttribute('aria-label', 'Reproducir recorrido');
      playBtn.textContent = 'Reproducir';
    }
  }
  if (playBtn) {
    playBtn.addEventListener('click', function () { playing ? pause() : play(); });
  }
  if (prevBtn) {
    prevBtn.addEventListener('click', function () {
      pause();
      setStage(stage - 1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', function () {
      pause();
      setStage(stage + 1);
    });
  }

  buttons.forEach(function (b, i) {
    b.addEventListener('click', function () {
      pause();
      manualUntil = Date.now() + 4000;
      setStage(i);
    });
  });

  // Teclado: flechas dentro del escenario y de la lista
  root.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      pause();
      setStage(stage + 1, { focus: e.target.classList.contains('stage-btn') });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      pause();
      setStage(stage - 1, { focus: e.target.classList.contains('stage-btn') });
    }
  });

  /* ---------- Scroll sincronizado (sin pelear con el autoplay) ---------- */
  var lastY = -1;
  function onScroll() {
    var y = window.scrollY;
    if (y === lastY) return;
    lastY = y;
    // Mientras reproduce, manda el autoplay (el scroll no lo cancela ni lo pisa).
    if (playing) return;
    if (Date.now() < manualUntil) return;
    var mid = window.innerHeight * 0.55;
    var current = 0;
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].getBoundingClientRect().top <= mid) current = i;
    }
    if (buttons[buttons.length - 1].getBoundingClientRect().bottom < mid) current = buttons.length - 1;
    if (current !== stage) setStage(current);
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // Manipulación directa (rueda, arrastre táctil) detiene la reproducción.
  // Se usa `touchmove` y no `touchstart`: un toque en el botón Reproducir/Pausar
  // dispara touchstart → click, y con `touchstart` se pausaba y volvía a reproducir
  // en el mismo gesto (el control quedaba "roto" en móvil).
  ['wheel', 'touchmove'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (playing) pause(); }, { passive: true });
  });

  setMode('estructural');
  if (reduce && crane && hook) {
    crane.classList.add('no-anim');
    hook.classList.add('no-anim');
  }
  setStage(0);
  onScroll();
})();
