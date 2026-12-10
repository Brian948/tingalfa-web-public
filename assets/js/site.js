/* =========================================================================
   TINGALFA · site.js
   Header, navegación, drawer móvil, revelado seguro, cifras y formulario
   ========================================================================= */
(function () {
  'use strict';

  var doc = document;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Navegación: estado activo ---------- */
  var PAGE = doc.body.getAttribute('data-page') || '';
  var SERVICE_PAGES = ['galvanizado', 'estructuras', 'mobiliario', 'guia'];

  doc.querySelectorAll('[data-nav]').forEach(function (link) {
    if (link.getAttribute('data-nav') === PAGE) link.setAttribute('aria-current', 'page');
  });
  var dropBtn = doc.querySelector('.drop-btn');
  if (dropBtn && SERVICE_PAGES.indexOf(PAGE) > -1) dropBtn.setAttribute('aria-current', 'true');

  /* ---------- Header al scrollear + WhatsApp pasado el pliegue ---------- */
  var header = doc.getElementById('site-header');
  var wa = doc.getElementById('wa-pill');
  var lastSolid = null;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var solid = y > 8;
    if (solid !== lastSolid && header) {
      header.classList.toggle('is-scrolled', solid);
      lastSolid = solid;
    }
    if (wa) wa.classList.toggle('is-visible', y > 420);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Dropdown de Servicios ---------- */
  var drop = doc.getElementById('drop-servicios');
  if (dropBtn && drop) {
    function closeDrop() {
      drop.classList.remove('is-open');
      dropBtn.setAttribute('aria-expanded', 'false');
    }
    dropBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var open = drop.classList.contains('is-open');
      if (open) { closeDrop(); }
      else {
        drop.classList.add('is-open');
        dropBtn.setAttribute('aria-expanded', 'true');
      }
    });
    doc.addEventListener('click', function (e) {
      if (!e.target.closest('.has-drop')) closeDrop();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrop();
    });
    drop.addEventListener('focusout', function (e) {
      if (!drop.contains(e.relatedTarget) && e.relatedTarget !== dropBtn) closeDrop();
    });
  }

  /* ---------- Drawer móvil ---------- */
  var toggle = doc.getElementById('nav-toggle');
  var drawer = doc.getElementById('drawer');
  var scrim = doc.getElementById('drawer-scrim');
  var drawerClose = doc.getElementById('drawer-close');
  var lastFocus = null;

  function openDrawer() {
    if (!drawer) return;
    lastFocus = doc.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Cerrar menú');
    doc.body.classList.add('nav-open');
    if (drawerClose) drawerClose.focus();
  }
  function closeDrawer() {
    if (!drawer || !drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menú');
    doc.body.classList.remove('nav-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  if (toggle && drawer) {
    toggle.addEventListener('click', function () {
      if (drawer.classList.contains('is-open')) closeDrawer(); else openDrawer();
    });
    if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
    if (scrim) scrim.addEventListener('click', closeDrawer);
    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeDrawer();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
      if (e.key === 'Tab' && drawer.classList.contains('is-open')) {
        var f = drawer.querySelectorAll('a[href],button:not([disabled])');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- Revelado sin zonas en blanco ---------- */
  var items = Array.prototype.slice.call(doc.querySelectorAll('[data-reveal]'));

  function revealAll() {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }

  function sweep() {
    var vh = window.innerHeight;
    items.forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.98 && r.bottom > -1) el.classList.add('is-in');
    });
  }

  if (items.length) {
    if (!('IntersectionObserver' in window) || reduceQuery.matches) {
      revealAll();
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.01, rootMargin: '0px' });

      items.forEach(function (el) { io.observe(el); });
      sweep();
      // Red de seguridad: nada queda oculto pase lo que pase con el observer
      window.setTimeout(sweep, 1200);
      window.setTimeout(revealAll, 4000);
      window.addEventListener('load', sweep);
      var sweepTimer = null;
      window.addEventListener('scroll', function () {
        if (sweepTimer) return;
        sweepTimer = window.setTimeout(function () { sweepTimer = null; sweep(); }, 120);
      }, { passive: true });
    }
  }

  /* ---------- Cifras -------------------------------------------------- */
  function animateCount(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target)) return;
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduceQuery.matches) { el.textContent = target + suffix; return; }
    var start = performance.now();
    var dur = 620;
    function tick(now) {
      var p = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    // Red de seguridad: si el navegador congela rAF (pestaña en segundo plano),
    // el número igual queda en su valor final.
    window.setTimeout(function () { el.textContent = target + suffix; }, 900);
  }

  var counters = doc.querySelectorAll('[data-count]');
  if (counters.length) {
    if (!('IntersectionObserver' in window)) {
      counters.forEach(animateCount);
    } else {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            cio.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });
      counters.forEach(function (c) { cio.observe(c); });
    }
  }

  /* ---------- Cinta técnica: duplicar para loop continuo ---------- */
  var mq = doc.getElementById('mq-track');
  if (mq && !reduceQuery.matches) {
    mq.innerHTML = mq.innerHTML + mq.innerHTML;
  }

  /* ---------- Parallax GPU (lámina del hero) ---------- */
  var paraEls = Array.prototype.slice.call(doc.querySelectorAll('[data-parallax]'));
  if (paraEls.length && !reduceQuery.matches) {
    var lastPara = 0;
    window.addEventListener('scroll', function () {
      var now = Date.now();
      if (now - lastPara < 60) return;
      lastPara = now;
      var y = window.scrollY;
      paraEls.forEach(function (el) {
        var f = parseFloat(el.getAttribute('data-parallax')) || 0.04;
        el.style.transform = 'translate3d(0,' + (y * f).toFixed(1) + 'px,0)';
      });
    }, { passive: true });
  }

  /* ---------- Año dinámico ---------- */
  doc.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- Formulario de cotización (sin backend) ---------- */
  var form = doc.getElementById('cotizacion');
  if (form) {
    var status = doc.getElementById('form-status');
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    /* "preview" mientras se revisa; el build publicable cambia el meta a "live". */
    var LIVE = (doc.querySelector('meta[name="site-mode"]') || {}).content === 'live';

    /* Arma la consulta como texto plano para WhatsApp o correo. */
    function buildMessage() {
      var f = form.elements;
      var out = ['Consulta desde la web de Tingalfa', 'Nombre: ' + f.nombre.value.trim()];
      if (f.empresa && f.empresa.value.trim()) out.push('Empresa: ' + f.empresa.value.trim());
      out.push('Correo: ' + f.email.value.trim());
      if (f.telefono && f.telefono.value.trim()) out.push('Teléfono: ' + f.telefono.value.trim());
      if (f.unidad && f.unidad.selectedIndex > 0) out.push('Unidad: ' + f.unidad.options[f.unidad.selectedIndex].text);
      if (f.localidad && f.localidad.value.trim()) out.push('Localidad: ' + f.localidad.value.trim());
      if (f.provincia && f.provincia.value) out.push('Provincia: ' + f.provincia.options[f.provincia.selectedIndex].text);
      return out.concat(['', f.mensaje.value.trim()]).join('\n');
    }

    function setError(field, message) {
      var box = doc.getElementById('error-' + field.id);
      if (!box) return;
      box.textContent = message || '';
      box.classList.toggle('is-visible', Boolean(message));
      field.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    function validate() {
      var firstBad = null;
      [form.elements.nombre, form.elements.email, form.elements.mensaje].forEach(function (f) {
        if (!f) return;
        var msg = '';
        if (!f.value.trim()) msg = 'Completá este campo.';
        else if (f.type === 'email' && !emailRe.test(f.value.trim())) msg = 'Revisá el correo: falta el formato nombre@dominio.com';
        setError(f, msg);
        if (msg && !firstBad) firstBad = f;
      });
      var unidad = form.elements.unidad;
      if (unidad && !unidad.value) {
        var ub = doc.getElementById('error-unidad');
        if (ub) { ub.textContent = 'Elegí una unidad de negocio.'; ub.classList.add('is-visible'); }
        if (unidad) unidad.setAttribute('aria-invalid', 'true');
        if (!firstBad) firstBad = unidad;
      } else {
        var ub2 = doc.getElementById('error-unidad');
        if (ub2) { ub2.textContent = ''; ub2.classList.remove('is-visible'); }
        if (unidad) unidad.removeAttribute('aria-invalid');
      }
      return firstBad;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = validate();
      if (bad) {
        bad.focus();
        status.hidden = true;
        return;
      }
      // En la version publicada no hay servidor de correo: se arma el mensaje y se
      // abre WhatsApp con el texto listo, para no perder la consulta.
      if (LIVE) {
        var texto = buildMessage();
        var waUrl = 'https://api.whatsapp.com/send?phone=541152484393&text=' + encodeURIComponent(texto);
        var mailUrl = 'mailto:ventas@tingalfa.com.ar?subject=' + encodeURIComponent('Consulta desde la web') +
          '&body=' + encodeURIComponent(texto);
        window.open(waUrl, '_blank', 'noopener');
        status.hidden = false;
        status.innerHTML = '<strong>Listo: abrimos WhatsApp con tu consulta escrita.</strong> ' +
          'Revisala y enviá el mensaje. Si no se abrió, <a href="' + waUrl + '" target="_blank" rel="noopener">tocá acá</a>' +
          ' o mandala por correo a <a href="' + mailUrl + '">ventas@tingalfa.com.ar</a>.';
        status.focus();
        return;
      }

      // No hay backend en la vista previa: nunca se simula un envío exitoso.
      status.hidden = false;
      status.innerHTML = '<strong>Modo vista previa: la consulta se validó localmente y no se envió.</strong> ' +
        'Este prototipo no tiene servidor de correo. Para enviarla de verdad, escribinos por ' +
        '<a href="https://api.whatsapp.com/send?phone=541152484393" target="_blank" rel="noopener">WhatsApp</a> o por ' +
        '<a href="mailto:ventas@tingalfa.com.ar">ventas@tingalfa.com.ar</a>.';
      status.focus();
    });

    form.addEventListener('reset', function () {
      status.hidden = true;
      ['nombre', 'email', 'mensaje', 'unidad'].forEach(function (n) {
        var el = form.elements[n];
        if (el) el.removeAttribute('aria-invalid');
        var box = doc.getElementById('error-' + n);
        if (box) { box.textContent = ''; box.classList.remove('is-visible'); }
      });
    });
  }
})();
