/* =========================================================================
   TINGALFA · widgets.js
   Pestañas ASTM, filtros de trabajos y lightbox.
   El recorrido del proceso vive en scenario.js (v2, 8 etapas).
   ========================================================================= */
(function () {
  'use strict';

  var doc = document;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= Pestañas (normas ASTM) ================= */
  Array.prototype.slice.call(doc.querySelectorAll('[data-tabs]')).forEach(function (wrap) {
    var tabs = Array.prototype.slice.call(wrap.querySelectorAll('.tab'));
    var panels = Array.prototype.slice.call(wrap.querySelectorAll('.panel'));
    var ind = wrap.querySelector('.tab-ind');
    var current = tabs[0];

    function place(tab) {
      if (!ind || !tab) return;
      ind.style.transform = 'translateX(' + tab.offsetLeft + 'px) scaleX(' + tab.offsetWidth + ')';
    }
    function select(tab, focus) {
      current = tab;
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p) {
        p.hidden = p.id !== tab.getAttribute('aria-controls');
      });
      place(tab);
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
    select(tabs[0]);
    window.addEventListener('resize', function () { place(current); });
  });

  /* ================= Filtros de trabajos ================= */
  var filterBar = doc.getElementById('filtros');
  var gallery = doc.getElementById('galeria');

  if (filterBar && gallery) {
    var buttons = Array.prototype.slice.call(filterBar.querySelectorAll('.filter'));
    var works = Array.prototype.slice.call(gallery.querySelectorAll('.work'));
    var countEl = doc.getElementById('galeria-count');

    function applyFilter(cat) {
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-filter') === cat ? 'true' : 'false');
      });
      var visible = 0;
      works.forEach(function (w) {
        var match = cat === 'todas' || w.getAttribute('data-cat') === cat;
        if (match) {
          visible++;
          if (w.hidden) {
            w.hidden = false;
            w.classList.add('is-out');
            window.requestAnimationFrame(function () { w.classList.remove('is-out'); });
          } else {
            w.classList.remove('is-out');
          }
        } else if (!w.hidden) {
          w.classList.add('is-out');
          window.setTimeout(function () {
            if (w.classList.contains('is-out')) w.hidden = true;
          }, reduce ? 0 : 180);
        }
      });
      if (countEl) countEl.textContent = visible + (visible === 1 ? ' trabajo' : ' trabajos');
    }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () { applyFilter(b.getAttribute('data-filter')); });
    });

    // Permite llegar filtrado desde otra página: trabajos.html?filtro=mobiliario
    var wanted = new URLSearchParams(window.location.search).get('filtro');
    var exists = buttons.some(function (b) { return b.getAttribute('data-filter') === wanted; });
    applyFilter(exists ? wanted : 'todas');
  }

  /* ================= Lightbox ================= */
  var lb = doc.getElementById('lightbox');
  var triggers = Array.prototype.slice.call(doc.querySelectorAll('[data-full]'));

  if (lb && triggers.length) {
    var lbImg = doc.getElementById('lb-img');
    var lbCap = doc.getElementById('lb-cap');
    var lbClose = doc.getElementById('lb-close');
    var lbPrev = doc.getElementById('lb-prev');
    var lbNext = doc.getElementById('lb-next');
    var index = 0;
    var opener = null;

    function show(i) {
      index = (i + triggers.length) % triggers.length;
      var t = triggers[index];
      var inner = t.querySelector('img');
      lbImg.src = t.getAttribute('data-full');
      lbImg.alt = inner ? inner.alt : '';
      lbCap.textContent = t.getAttribute('data-cap') || '';
    }
    function open(i, trigger) {
      opener = trigger || null;
      show(i);
      lb.hidden = false;
      doc.body.style.overflow = 'hidden';
      lbClose.focus();
    }
    function close() {
      if (lb.hidden) return;
      lb.hidden = true;
      lbImg.removeAttribute('src');
      doc.body.style.overflow = '';
      if (opener && opener.focus) opener.focus();
    }

    triggers.forEach(function (t, i) {
      t.addEventListener('click', function () { open(i, t); });
    });
    lbClose.addEventListener('click', close);
    if (lbPrev) lbPrev.addEventListener('click', function () { show(index - 1); });
    if (lbNext) lbNext.addEventListener('click', function () { show(index + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    doc.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
  }

  /* ================= Video institucional ================= */
  /* La portada reemplaza al iframe de YouTube hasta que alguien pide el video:
     así no aparece el cartel de error del reproductor cuando el embed no está
     disponible (archivo abierto con file://, vista previa sin dominio). */
  Array.prototype.slice.call(doc.querySelectorAll('[data-video]')).forEach(function (box) {
    var btn = box.querySelector('.video-facade');
    var id = box.getAttribute('data-video');
    if (!btn || !id) return;

    var embedded = false;
    var watch = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
    /* YouTube rechaza el reproductor cuando el sitio llega por IP o por file://,
       asique en ese caso (vista previa en red local) se abre en YouTube. */
    var host = location.hostname || '';
    var porIp = location.protocol === 'file:' || /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.charAt(0) === '[';

    btn.addEventListener('click', function () {
      if (embedded) return;
      if (porIp) {
        window.open(watch, '_blank', 'noopener');
        return;
      }

      var frame = doc.createElement('iframe');
      frame.src = 'https://www.youtube.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
      frame.title = 'AAGIC — Asociación Argentina de Galvanizado por Inmersión en Caliente';
      frame.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
      frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      frame.setAttribute('allowfullscreen', '');
      frame.setAttribute('loading', 'eager');
      box.innerHTML = '';
      box.appendChild(frame);
      frame.focus();
      embedded = true;
    });
  });
})();
