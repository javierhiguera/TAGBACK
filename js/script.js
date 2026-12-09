(function () {
  'use strict';
  window.__tagback = true;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var wordIndex = 0;
  function split(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 1) return split(child);
      if (child.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(' '));
        var w = document.createElement('span');
        var inner = document.createElement('span');
        w.className = 'w';
        inner.textContent = part;
        inner.style.setProperty('--i', wordIndex++);
        w.appendChild(inner);
        frag.appendChild(w);
      });
      node.replaceChild(frag, child);
    });
  }
  $$('[data-split]').forEach(function (el) { wordIndex = 0; split(el); });

  function countUp(el) {
    var end = Number(el.dataset.count), start = null;
    if (reduce) return;
    requestAnimationFrame(function tick(t) {
      if (start === null) start = t;
      var p = clamp((t - start) / 1400, 0, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))).toLocaleString('es-AR');
      if (p < 1) requestAnimationFrame(tick);
    });
  }

  function startReveals() {
    var targets = $$('[data-split], [data-reveal], [data-curtain], #footerBig');
    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) { el.classList.add('is-in'); });
      $$('.benefit').forEach(function (el) { el.classList.add('is-lit'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        $$('[data-count]', e.target).forEach(countUp);
        io.unobserve(e.target);
      });
    }, { threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });

    var lit = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        e.target.classList.toggle('is-lit', e.isIntersecting || e.boundingClientRect.top < 0);
      });
    }, { rootMargin: '0px 0px -25% 0px' });
    $$('.benefit').forEach(function (el) { lit.observe(el); });
  }

  var intro = $('#intro');
  var introDone = false;
  function endIntro() {
    if (introDone) return;
    introDone = true;
    intro.classList.add('is-done');
    document.body.classList.remove('is-locked');
    setTimeout(startReveals, reduce ? 0 : 300);
    setTimeout(function () { intro.remove(); }, 900);
  }
  var seen = null;
  try { seen = sessionStorage.getItem('tb-intro'); } catch (e) {}
  if (reduce || seen || location.hash) {
    introDone = true;
    intro.remove();
    startReveals();
  } else {
    try { sessionStorage.setItem('tb-intro', '1'); } catch (e) {}
    document.body.classList.add('is-locked');
    setTimeout(endIntro, 3800);
    intro.addEventListener('click', endIntro);
    document.addEventListener('keydown', endIntro, { once: true });
  }

  var header = $('#header'), nav = $('#nav'), burger = $('#burger');
  function menu(open) {
    nav.classList.toggle('is-open', open);
    header.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('is-locked', open);
  }
  burger.addEventListener('click', function () { menu(!nav.classList.contains('is-open')); });
  $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); burger.focus(); }
  });

  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        $$('a', nav).forEach(function (a) { a.classList.toggle('is-active', a.hash === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { spy.observe(s); });
  }

  var progress = $('#progress');
  var processEl = $('#proceso'), track = $('#processTrack');
  var sols = $$('.sol');
  var distance = 0, lastY = window.scrollY;

  function layout() {
    var horizontal = !reduce && window.innerHeight >= 540;
    processEl.classList.toggle('is-horizontal', horizontal);
    processEl.style.height = '';
    track.style.transform = '';
    distance = 0;
    if (horizontal) {
      distance = Math.max(0, track.scrollWidth - window.innerWidth);
      processEl.style.height = (window.innerHeight + distance) + 'px';
    }
    stackTops();
    onScroll();
  }

  function stackTops() {
    sols.forEach(function (card, i) {
      var top = Math.min(84 + i * 10, window.innerHeight - card.offsetHeight - 12);
      card.style.top = top + 'px';
    });
  }

  function onScroll() {
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    progress.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
    header.classList.toggle('is-scrolled', y > 20);
    header.classList.toggle('is-hidden', y > lastY && y > 300);
    lastY = y;
    if (reduce) return;

    if (y < vh * 1.5) {
      $$('.shot').forEach(function (el) {
        el.style.setProperty('--sy', (y * Number(el.dataset.depth) / 180) + 'px');
      });
    }

    if (distance) {
      var p = clamp(-processEl.getBoundingClientRect().top / distance, 0, 1);
      track.style.transform = 'translate3d(' + (-p * distance) + 'px,0,0)';
      $('#processLine').style.transform = 'scaleX(' + p + ')';
    }

    $$('.work__media').forEach(function (box) {
      var r = box.getBoundingClientRect(), img = $('img:not(.mock__frame)', box);
      if (!img || box.classList.contains('work__media--mock') || r.bottom < 0 || r.top > vh) return;
      var k = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.transform = 'translate3d(0,' + clamp(k * -50, -r.height * 0.07, r.height * 0.07) + 'px,0)';
    });

    sols.forEach(function (card, i) {
      var next = sols[i + 1];
      if (!next) { card.style.transform = ''; return; }
      var gap = next.getBoundingClientRect().top - card.getBoundingClientRect().top;
      var covered = clamp(1 - gap / card.offsetHeight, 0, 1);
      card.style.transform = 'scale(' + (1 - covered * 0.05) + ')';
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  layout();

  var VIEWS = [
    { text: 'Una propuesta concreta y una acción clara: consultar, pedir un presupuesto o reservar.',
      b: [[5,5,90,7,'','Tu marca'],[5,17,56,34,'l','Tu propuesta'],[65,17,30,34,'s','Imagen'],[5,55,28,8,'o','Consultar'],[5,69,28,25,'','Beneficio'],[36,69,28,25,'','Beneficio'],[67,69,28,25,'','Beneficio'],[36,55,28,8,'','Reservar']] },
    { text: 'Catálogo, fichas de producto y flujo de compra según el alcance definido.',
      b: [[5,5,66,7,'','Tu tienda'],[5,17,28,36,'l','Producto'],[36,17,28,36,'l','Producto'],[67,17,28,36,'l','Producto'],[5,57,28,37,'l','Producto'],[36,57,28,37,'l','Producto'],[67,57,28,37,'s','Ficha'],[75,5,20,7,'o','Carrito']] },
    { text: 'Menú por categorías, carrito, pedido por WhatsApp y panel para administrarlos.',
      b: [[29,4,42,9,'','Tu menú'],[29,16,13,7,'s','Pizzas'],[43,16,13,7,'','Combos'],[57,16,14,7,'','Bebidas'],[29,26,42,17,'l','Plato'],[29,45,42,17,'l','Plato'],[29,64,42,17,'l','Plato'],[29,84,42,12,'o','Pedir por WhatsApp']] },
    { text: 'Usuarios, paneles, operaciones y datos, con acceso mediante enlace.',
      b: [[5,5,22,89,'','Menú'],[31,5,64,11,'l','Hola, usuario'],[31,20,31,24,'s','Usuarios'],[64,20,31,24,'','Permisos'],[31,48,64,31,'','Operaciones'],[31,83,31,11,'o','Guardar'],[64,83,31,11,'','Cancelar'],[8,81,16,9,'l','Perfil']] },
    { text: 'Clientes, productos, pedidos, turnos e inventario en un entorno privado.',
      b: [[5,5,90,9,'','Panel de gestión'],[5,18,21,22,'l','Clientes'],[28,18,21,22,'l','Pedidos'],[51,18,21,22,'l','Turnos'],[74,18,21,22,'o','Inventario'],[5,44,90,15,'','Registro'],[5,61,90,15,'','Registro'],[5,78,90,16,'s','Seguimiento']] }
  ];
  var blocks = $$('#screen b'), tabs = $$('[data-view]'), current = 0, timer = null, onScreen = false;
  function show(n) {
    current = n;
    VIEWS[n].b.forEach(function (v, i) {
      var el = blocks[i];
      el.style.left = v[0] + '%'; el.style.top = v[1] + '%';
      el.style.width = v[2] + '%'; el.style.height = v[3] + '%';
      el.className = v[4];
      el.textContent = v[5];
    });
    tabs.forEach(function (t, i) { t.setAttribute('aria-selected', i === n); });
    $('#morphText').textContent = VIEWS[n].text;
  }
  function play(wait) {
    clearTimeout(timer);
    if (reduce || !onScreen) return;
    timer = setTimeout(function () {
      $('#morphText').setAttribute('aria-live', 'off');
      show((current + 1) % VIEWS.length);
      play(3200);
    }, wait);
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      $('#morphText').setAttribute('aria-live', 'polite');
      show(Number(t.dataset.view));
      play(7000);
    });
  });
  $('#morphText').setAttribute('aria-live', 'off');
  show(0);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      play(3200);
    }, { threshold: 0.2 }).observe($('#morph'));
  }

  $$('.work__media img:not(.mock__frame), .mock__screen img, .mini__media img').forEach(function (img) {
    var hide = function () { img.style.display = 'none'; };
    img.addEventListener('error', hide);
    if (img.complete && !img.naturalWidth && img.getAttribute('loading') !== 'lazy') hide();
  });

  $$('img[src$="tagback.svg"]').forEach(function (img) {
    var hide = function () { img.style.display = 'none'; };
    img.addEventListener('error', hide);
    if (img.complete && !img.naturalWidth) hide();
  });

  if (!reduce) {
    $$('.card, .step, .mini').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--lx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--ly', (e.clientY - r.top) + 'px');
      });
    });
  }

  if (!reduce) {
    $('.hero').addEventListener('pointermove', function (e) {
      var x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
      $$('.shot').forEach(function (el) {
        var d = Number(el.dataset.depth);
        el.style.setProperty('--mx', (x * d) + 'px');
        el.style.setProperty('--my', (y * d) + 'px');
      });
    });
  }

  if (!window.matchMedia('(hover: hover)').matches && 'IntersectionObserver' in window) {
    var middle = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-on', e.isIntersecting); });
    }, { rootMargin: '-38% 0px -38% 0px' });
    $$('.card, .plan, .step, .benefit').forEach(function (el) { middle.observe(el); });
  }

  var form = $('#form'), status = $('#formStatus');
  $$('[data-open]').forEach(function (card) {
    card.addEventListener('click', function () {
      var d = document.getElementById(card.dataset.open);
      d.showModal();
      d.scrollTop = 0;
      document.body.classList.add('is-locked');
    });
  });
  $$('.drawer').forEach(function (d) {
    d.addEventListener('close', function () { document.body.classList.remove('is-locked'); });
    d.addEventListener('click', function (e) {
      if (e.target === d && e.clientX < d.getBoundingClientRect().left) d.close();
    });
    $('[data-close]', d).addEventListener('click', function () { d.close(); });
  });
  $$('[data-plan]').forEach(function (button) {
    button.addEventListener('click', function () {
      var msg = form.elements.mensaje;
      if (!msg.value || /^Quiero consultar por el plan /.test(msg.value)) {
        msg.value = 'Quiero consultar por el plan ' + button.dataset.plan + '. ';
      }
      button.closest('dialog').close();
      document.body.classList.remove('is-locked');
      setTimeout(function () {
        $('#contacto').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        form.elements.nombre.focus({ preventScroll: true });
      }, 50);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form);
    var endpoint = form.dataset.endpoint;

    if (!endpoint) {
      var body = 'Nombre: ' + data.get('nombre') + '\nCorreo: ' + data.get('email') +
        '\nTeléfono: ' + data.get('telefono') + '\n\n' + data.get('mensaje');
      location.href = 'mailto:' + form.dataset.email + '?subject=' +
        encodeURIComponent('Consulta desde la web') + '&body=' + encodeURIComponent(body);
      status.textContent = 'Se abrió tu programa de correo para completar el envío.';
      return;
    }

    var button = $('button[type="submit"]', form);
    button.disabled = true;
    status.textContent = 'Enviando…';
    fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.reset();
        status.textContent = '¡Gracias! Recibimos tu consulta.';
      })
      .catch(function () {
        status.textContent = 'No se pudo enviar. Escribinos a ' + form.dataset.email + '.';
      })
      .then(function () { button.disabled = false; });
  });

  function clock() {
    try {
      $('#clock').textContent = '· ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' });
    } catch (e) {}
  }
  clock();
  setInterval(clock, 30000);

  var cookies = $('#cookies');
  if (!store.get('tb-cookies')) setTimeout(function () { cookies.hidden = false; }, 3500);
  $$('[data-cookie]').forEach(function (b) {
    b.addEventListener('click', function () {
      store.set('tb-cookies', b.dataset.cookie);
      cookies.hidden = true;
      document.dispatchEvent(new CustomEvent('tb:cookies', { detail: b.dataset.cookie }));
    });
  });
})();

/* Fondo global: malla de degradado fluida (renderizada en baja resolución y suavizada) */
(function () {
  'use strict';
  var fx = document.getElementById('fx'), cv = document.getElementById('fxCanvas');
  if (!fx || !cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CW = 128, CH = 72, img, data, running = true;
  cv.width = CW; cv.height = CH;
  img = ctx.createImageData(CW, CH); data = img.data;

  // Paleta (crema base + azul de marca en distintas profundidades)
  var BASE = [244, 242, 236], SKY = [207, 220, 240], MID = [139, 163, 199], DEEP = [88, 116, 163], GLOW = [255, 255, 255];
  var mx = 0.7, my = 0.4, tx = 0.7, ty = 0.4, sc = 0;

  function sstep(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  function render(now) {
    var t = now * 0.00006, p = 0, x, y, u, v;
    var off = sc * 0.00018;
    for (y = 0; y < CH; y++) {
      v = y / CH + off;
      for (x = 0; x < CW; x++) {
        u = x / CW;
        // dominios deformados: ondas suaves que se doblan entre sí
        var w1 = Math.sin(u * 3.1 + t * 2.1 + Math.sin(v * 2.6 - t * 1.7) * 1.4);
        var w2 = Math.sin(v * 3.4 - t * 1.6 + Math.sin(u * 2.2 + t * 1.3) * 1.6);
        var w3 = Math.sin((u + v) * 2.3 + t * 1.2 + Math.sin(u * 4.1 - t) * 0.8);
        var a = sstep(0.1, 1.0, w1 * 0.6 + w2 * 0.5);          // velo azul medio
        var b = sstep(0.25, 1.1, w2 * 0.5 + w3 * 0.6);         // velo celeste
        var c = sstep(0.75, 1.3, w1 * 0.5 + w3 * 0.7 - w2 * 0.2); // acento profundo, escaso
        var dx = u - mx, dy = (y / CH) - my, g = Math.exp(-(dx * dx * 1.6 + dy * dy * 3.2) * 9) * 0.55; // luz que sigue al mouse

        var r = BASE[0], gg = BASE[1], bb = BASE[2], k;
        k = b * 0.55; r += (SKY[0] - r) * k; gg += (SKY[1] - gg) * k; bb += (SKY[2] - bb) * k;
        k = a * 0.42; r += (MID[0] - r) * k; gg += (MID[1] - gg) * k; bb += (MID[2] - bb) * k;
        k = c * 0.30; r += (DEEP[0] - r) * k; gg += (DEEP[1] - gg) * k; bb += (DEEP[2] - bb) * k;
        k = g;        r += (GLOW[0] - r) * k; gg += (GLOW[1] - gg) * k; bb += (GLOW[2] - bb) * k;
        data[p++] = r; data[p++] = gg; data[p++] = bb; data[p++] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function frame(now) {
    if (!running) return;
    mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
    render(now);
    requestAnimationFrame(frame);
  }

  window.addEventListener('scroll', function () { sc = window.pageYOffset; if (reduce) render(performance.now()); }, { passive: true });
  window.addEventListener('pointermove', function (e) {
    tx = e.clientX / window.innerWidth; ty = e.clientY / window.innerHeight;
    fx.style.setProperty('--gx', e.clientX + 'px');
    fx.style.setProperty('--gy', e.clientY + 'px');
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running && !reduce) requestAnimationFrame(frame);
  });

  render(performance.now());
  if (!reduce) requestAnimationFrame(frame);
})();
